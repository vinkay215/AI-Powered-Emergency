"""Durable, atomic account throttling shared by backend workers.

Gateway/network rate limiting is still required against distributed requests.
No username, password, client IP, or token is retained in the throttle table.
"""

from datetime import timedelta
import hashlib
import hmac
from fastapi import HTTPException
from sqlalchemy import case, delete
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from app.core.config import settings
from app.core.database import utcnow
from app.models.entities import LoginThrottle

WINDOW_SECONDS = 60
MAX_ATTEMPTS = 20


def consume_login_attempt(db, username):
    # This owns a small independent login-only transaction before credential checking.
    # An HTTP 401/429 must not roll back the security counter.
    now = utcnow()
    cutoff = now - timedelta(seconds=WINDOW_SECONDS)
    key = hmac.new(settings.secret_key.encode(), username.lower().encode(), hashlib.sha256).hexdigest()
    insert = pg_insert if db.bind.dialect.name == "postgresql" else sqlite_insert
    statement = insert(LoginThrottle).values(key=key, attempts=1, started_at=now)
    expired = LoginThrottle.started_at <= cutoff
    statement = statement.on_conflict_do_update(
        index_elements=[LoginThrottle.key],
        set_={
            "attempts": case((expired, 1), else_=LoginThrottle.attempts + 1),
            "started_at": case((expired, now), else_=LoginThrottle.started_at),
        },
    ).returning(LoginThrottle.attempts)
    attempts = db.scalar(statement)
    db.execute(
        delete(LoginThrottle)
        .where(LoginThrottle.started_at < now - timedelta(days=1))
        .execution_options(synchronize_session=False)
    )
    db.commit()
    if attempts > MAX_ATTEMPTS:
        raise HTTPException(429, "LOGIN_RATE_LIMIT", headers={"Retry-After": str(WINDOW_SECONDS)})
