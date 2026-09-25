"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL


REPOSITORY_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(REPOSITORY_ROOT / ".env", REPOSITORY_ROOT / "backend" / ".env"),
        env_file_encoding="utf-8",
        env_ignore_empty=True,
        extra="ignore",
    )

    app_name: str = "AI-Powered-Emergency"
    app_env: str = "development"
    debug: bool = Field(default=False, validation_alias="APP_DEBUG")
    secret_key: SecretStr = SecretStr("")
    access_token_expire_minutes: int = Field(default=60, validation_alias="ACCESS_TOKEN_EXPIRE_MINUTES")
    jwt_algorithm: Literal["HS256"] = Field(default="HS256", validation_alias="JWT_ALGORITHM")

    postgres_host: str = "localhost"
    postgres_port: int = 5432
    postgres_db: str = "ai_emergency"
    postgres_user: str = "ai_admin"
    postgres_password: SecretStr = SecretStr("")
    postgres_schema: Literal["ai_emergency_research"] = "ai_emergency_research"

    ai_model_path: str = "ai/models/esi_model.joblib"

    cors_origins: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:3000",
            "http://localhost:3001",
            "http://localhost:3002",
            "http://localhost:3003",
            "http://127.0.0.1:3000",
            "http://127.0.0.1:3003",
        ],
        validation_alias="CORS_ORIGINS",
    )

    @property
    def sqlalchemy_database_url(self) -> URL:
        """Build a safely escaped URL without interpolating the password."""
        return URL.create(
            drivername="postgresql+psycopg",
            username=self.postgres_user,
            password=self.postgres_password.get_secret_value(),
            host=self.postgres_host,
            port=self.postgres_port,
            database=self.postgres_db,
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
