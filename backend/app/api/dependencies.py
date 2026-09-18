"""FastAPI dependencies shared by API routers."""

import hmac

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.repositories import EmergencyRepository


def get_repository(db: Session = Depends(get_db)) -> EmergencyRepository:
    return EmergencyRepository(db)


def require_provisioning_key(
    x_provisioning_key: str | None = Header(default=None),
) -> None:
    expected = settings.secret_key.get_secret_value()
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Account provisioning is not configured",
        )
    if x_provisioning_key is None or not hmac.compare_digest(
        x_provisioning_key, expected
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid provisioning key",
        )
