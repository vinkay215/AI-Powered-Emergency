"""Runtime settings; no credentials are read from the browser."""

from pathlib import Path
import secrets
from typing import Literal
from urllib.parse import urlsplit
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    app_name: str = "TriageFlow ED"
    environment: Literal["development", "test", "production"] = "development"
    secret_key: str = ""
    pii_encryption_key: str = ""
    tesseract_tessdata_dir: str = ""
    database_url: str = f"sqlite:///{(ROOT / 'data' / 'triageflow-v1.db').as_posix()}"
    ai_model_path: str = "ai/models/esi_model_full.joblib"
    cors_origins: str = "http://localhost:3000"
    access_token_expire_minutes: int = Field(default=480, ge=5, le=2880)
    inference_timeout_seconds: float = Field(default=15, gt=0, le=60)
    smtp_host: str = ""
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    smtp_use_ssl: bool = False
    seed_demo: bool = True
    ai_enabled: bool | None = None
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore", hide_input_in_errors=True)

    @model_validator(mode="after")
    def configure_secret(self):
        if self.environment == "production":
            if len(self.secret_key) < 32 or self.seed_demo:
                raise ValueError("Production requires SECRET_KEY >=32 characters and SEED_DEMO=false")
            if len(self.pii_encryption_key) < 32:
                raise ValueError("Production requires PII_ENCRYPTION_KEY >=32 characters")
            if not self.database_url.startswith(("postgres://", "postgresql://", "postgresql+psycopg://")):
                raise ValueError("Production requires PostgreSQL; SQLite is for development/test only")
            origins = [urlsplit(origin.strip()) for origin in self.cors_origins.split(",")]
            if any(
                o.scheme != "https" or not o.hostname or o.path or o.query or o.fragment or o.username for o in origins
            ):
                raise ValueError("Production requires explicit HTTPS CORS origins without paths or credentials")
            if self.access_token_expire_minutes > 2880:
                raise ValueError("Production requires ACCESS_TOKEN_EXPIRE_MINUTES <=2880 (48 hours)")
            if self.ai_enabled:
                raise ValueError("The supplied research model cannot be enabled in production")
        if self.ai_enabled is None:
            self.ai_enabled = self.environment != "production"
        if not self.secret_key:
            self.secret_key = secrets.token_urlsafe(48)
        return self

    @property
    def model_file(self):
        path = Path(self.ai_model_path)
        return path if path.is_absolute() else ROOT / path


settings = Settings()
