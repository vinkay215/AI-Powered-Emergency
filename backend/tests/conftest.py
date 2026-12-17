from contextlib import asynccontextmanager
from pathlib import Path
import pytest
from alembic.config import Config
from alembic import command
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker
from app.core.database import build_engine, get_db
from app.services.ai_service import esi_service
from app.services.seed import seed
from app.main import create_app
from app.services.realtime import realtime_hub
import app.main as main_module
import app.api.routes as routes_module


@pytest.fixture()
def mailbox(monkeypatch):
    sent = []
    monkeypatch.setattr(
        routes_module, "deliver_email", lambda recipient, subject, body: sent.append((recipient, subject, body))
    )
    return sent


@pytest.fixture(scope="session", autouse=True)
def local_model():
    esi_service.load()
    assert esi_service.model is not None, esi_service.health()


@pytest.fixture()
def client(tmp_path, monkeypatch, mailbox):
    engine = build_engine(f"sqlite:///{(tmp_path / 'test.db').as_posix()}")
    factory = sessionmaker(engine, expire_on_commit=False)
    configuration = Config(str(Path(__file__).parents[1] / "alembic.ini"))
    with engine.begin() as connection:
        configuration.attributes["connection"] = connection
        command.upgrade(configuration, "head")
    with factory.begin() as session:
        seed(session)
    monkeypatch.setattr(main_module, "engine", engine)
    application = create_app()

    @asynccontextmanager
    async def isolated_lifespan(_):
        yield

    def database():
        with factory() as session:
            try:
                yield session
                session.commit()
                for event_payload in session.info.pop("realtime_events", []):
                    realtime_hub.publish(event_payload)
            except Exception:
                session.rollback()
                session.info.pop("realtime_events", None)
                raise

    application.router.lifespan_context = isolated_lifespan
    application.dependency_overrides[get_db] = database
    with TestClient(application) as client:
        yield client
    engine.dispose()


@pytest.fixture()
def headers(client):
    def for_role(role):
        response = client.post(
            "/api/v1/auth/login", json={"username": f"{role}@triageflow.local", "password": f"{role.title()}123!demo"}
        )
        assert response.status_code == 200, response.text
        return {"Authorization": f"Bearer {response.json()['access_token']}"}

    return for_role
