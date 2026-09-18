"""Application and PostgreSQL health probes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db


router = APIRouter()


@router.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/health/database")
def database_health(db: Session = Depends(get_db)) -> dict[str, str]:
    try:
        row = db.execute(
            text(
                "SELECT current_database(), current_schema(), "
                "current_setting('server_version')"
            )
        ).one()
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is unavailable",
        ) from exc

    database_name, schema_name, postgres_version = row
    if schema_name != settings.postgres_schema:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connected with an unexpected schema",
        )
    return {
        "status": "ok",
        "database": str(database_name),
        "schema": str(schema_name),
        "postgres_version": str(postgres_version),
    }
