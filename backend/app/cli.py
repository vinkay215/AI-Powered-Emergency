import argparse
import json
from pathlib import Path
from getpass import getpass
from sqlalchemy import select
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.entities import User, Bed
from app.services.seed import seed


class BedManifestRow(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    bed_code: str = Field(min_length=1, max_length=20)
    zone: str = Field(min_length=1, max_length=30)


def import_beds(db, path):
    rows = TypeAdapter(list[BedManifestRow]).validate_python(json.loads(Path(path).read_text(encoding="utf-8-sig")))
    if not rows or len(rows) > 1000 or len({r.bed_code for r in rows}) != len(rows):
        raise ValueError("Bed manifest must have 1..1000 unique bed codes")
    for row in rows:
        existing = db.scalar(select(Bed).where(Bed.bed_code == row.bed_code))
        if existing and existing.zone != row.zone:
            raise ValueError("Existing bed zone differs; explicit operational review is required")
        if existing is None:
            db.add(Bed(**row.model_dump()))
    db.flush()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["seed", "create-admin", "import-beds"])
    parser.add_argument("--email")
    parser.add_argument("--full-name")
    parser.add_argument("--file")
    args = parser.parse_args()
    with SessionLocal.begin() as db:
        if args.command == "seed" and settings.environment == "production":
            parser.error("Demo seeding is forbidden in production")
        seed(db, demo=args.command == "seed", reference_beds=settings.environment != "production")
        if args.command == "import-beds":
            if not args.file:
                parser.error("--file required (hospital-specific JSON bed inventory)")
            import_beds(db, args.file)
        if args.command == "create-admin":
            if not args.email or not args.full_name:
                parser.error("--email and --full-name required for a named administrator")
            password = getpass("Admin password (>=10 characters): ")
            if len(password) < 10:
                parser.error("Password too short")
            db.add(
                User(
                    email=args.email.lower(),
                    full_name=args.full_name,
                    role="admin",
                    password_hash=hash_password(password),
                )
            )


if __name__ == "__main__":
    main()
