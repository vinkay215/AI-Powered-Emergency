"""SQLAlchemy engine and request-scoped sessions.

This module only connects to the existing database. It intentionally contains
no metadata creation, migration, or destructive schema operation.
"""

from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings


engine = create_engine(
    settings.sqlalchemy_database_url,
    pool_pre_ping=True,
    pool_recycle=1800,
    connect_args={
        "options": f"-csearch_path={settings.postgres_schema},public",
        "application_name": settings.app_name,
    },
)

SessionLocal = sessionmaker(
    bind=engine,
    class_=Session,
    autoflush=False,
    expire_on_commit=False,
)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
