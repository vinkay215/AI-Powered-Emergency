from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "AI-Powered-Emergency"
    app_env: str = "development"
    debug: bool = True
    secret_key: str = "change-me-in-production"
    database_url: str = (
        "postgresql+psycopg2://emergency:emergency@localhost:5432/emergency_ai"
    )
    ai_model_path: str = "ai/models/esi_model.joblib"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


settings = Settings()
