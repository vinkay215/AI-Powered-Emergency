"""Dedicated E2E backend launcher; receives its disposable DATABASE_URL from Playwright."""

from alembic import command
from alembic.config import Config
from pathlib import Path
import uvicorn

if __name__ == "__main__":
    configuration = Config(str(Path(__file__).parents[1] / "alembic.ini"))
    command.upgrade(configuration, "head")
    uvicorn.run("app.main:app", host="127.0.0.1", port=8011)
