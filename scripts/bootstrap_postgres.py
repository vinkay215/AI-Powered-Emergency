#!/usr/bin/env python3
"""Bootstrap local PostgreSQL for AI-Emergency (operational schema).

Creates schema `ai_emergency_research` from SQLAlchemy models, then seeds
roles, beds, and demo accounts. Safe to re-run (idempotent).

Requires env vars from repo-root `.env` (POSTGRES_* / SECRET_KEY).
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
sys.path.insert(0, str(BACKEND))

# Load .env manually so we don't depend on pydantic when creating role first
def _load_dotenv(path: Path) -> None:
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip())


_load_dotenv(ROOT / ".env")
_load_dotenv(ROOT / "backend" / ".env")

from sqlalchemy import create_engine, select, text  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.models.entities import (  # noqa: E402
    Account,
    Base,
    DB_SCHEMA,
    EmergencyBed,
    Role,
    User,
)


DEMO_ROLES = [
    ("admin", "Admin"),
    ("nurse", "Điều dưỡng"),
    ("doctor", "Bác sĩ"),
    ("manager", "Quản lý khoa Cấp cứu"),
]

DEMO_ACCOUNTS = [
    ("admin", "Admin Hệ thống", "admin@hospital.local", "admin1234"),
    ("nurse", "Điều dưỡng Lan", "nurse@hospital.local", "nurse1234"),
    ("doctor", "BS. Minh", "doctor@hospital.local", "doctor1234"),
    ("manager", "QL. Hương", "manager@hospital.local", "manager1234"),
]


def bed_area(index: int) -> str:
    if index < 4:
        return "Resus"
    if index < 14:
        return "Acute"
    return "Observation"


def main() -> int:
    password = settings.postgres_password.get_secret_value()
    if not password:
        print("ERROR: POSTGRES_PASSWORD is empty in .env", file=sys.stderr)
        return 1

    url = settings.sqlalchemy_database_url
    print(f"Connecting to {settings.postgres_host}:{settings.postgres_port}/{settings.postgres_db} …")
    engine = create_engine(
        url,
        pool_pre_ping=True,
        connect_args={
            "options": f"-csearch_path={DB_SCHEMA},public",
            "application_name": "ai-emergency-bootstrap",
        },
    )

    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS pgcrypto"))
        conn.execute(text(f"CREATE SCHEMA IF NOT EXISTS {DB_SCHEMA}"))
        conn.execute(text(f"SET search_path TO {DB_SCHEMA}, public"))

    print(f"Creating tables in schema `{DB_SCHEMA}` …")
    Base.metadata.create_all(bind=engine)

    with Session(engine) as session:
        session.execute(text(f"SET search_path TO {DB_SCHEMA}, public"))

        # Roles
        existing_roles = {
            code: role_id
            for code, role_id in session.execute(select(Role.code, Role.role_id))
        }
        for code, name in DEMO_ROLES:
            if code not in existing_roles:
                role = Role(code=code, name=name)
                session.add(role)
                session.flush()
                existing_roles[code] = role.role_id
                print(f"  + role {code}")
            else:
                print(f"  ~ role {code}")

        # Beds G01–G20
        existing_beds = set(session.scalars(select(EmergencyBed.bed_number)).all())
        for i in range(20):
            bed_number = f"G{str(i + 1).zfill(2)}"
            if bed_number in existing_beds:
                continue
            session.add(
                EmergencyBed(
                    bed_number=bed_number,
                    area=bed_area(i),
                    status="available",
                    is_active=True,
                )
            )
            print(f"  + bed {bed_number}")

        # Demo accounts
        for role_code, display_name, username, password in DEMO_ACCOUNTS:
            exists = session.scalar(
                select(Account.account_id).where(Account.username == username)
            )
            if exists:
                print(f"  ~ account {username}")
                continue
            user = User(
                role_id=existing_roles[role_code],
                display_name=display_name,
                status="active",
            )
            session.add(user)
            session.flush()
            session.add(
                Account(
                    user_id=user.user_id,
                    username=username,
                    password_hash=hash_password(password),
                    status="active",
                )
            )
            print(f"  + account {username} / {password}")

        session.commit()

    print("Bootstrap complete.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
