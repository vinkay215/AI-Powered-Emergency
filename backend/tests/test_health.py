from fastapi.testclient import TestClient

from app.core.database import get_db
from app.main import app


class FakeResult:
    def one(self):
        return ("ai_emergency", "ai_emergency_research", "16.15")


class FakeSession:
    def execute(self, _statement):
        return FakeResult()


def override_database():
    yield FakeSession()


def test_database_health_endpoint_reports_expected_schema():
    app.dependency_overrides[get_db] = override_database
    response = TestClient(app).get("/health/database")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "database": "ai_emergency",
        "schema": "ai_emergency_research",
        "postgres_version": "16.15",
    }
