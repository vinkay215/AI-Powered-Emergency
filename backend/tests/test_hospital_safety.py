"""Safety boundaries of the standalone ED production profile."""

from datetime import timedelta
from pathlib import Path
from types import SimpleNamespace
import jwt
import pytest
from pydantic import ValidationError
from sqlalchemy import select
from app.core.config import Settings, settings
from app.core.database import build_engine, Base, utcnow
from app.core.security import permissions_for
from app.cli import import_beds
from app.models.entities import AuthSession, Bed, User
from app.services.ai_service import esi_service
from app.services.readiness import require_production_inventory
from app.services.seed import seed
from test_smoke import reception, assess

PRODUCTION = {
    "environment": "production",
    "secret_key": "s" * 48,
    "pii_encryption_key": "p" * 48,
    "seed_demo": False,
    "database_url": "postgresql+psycopg://user:secret@localhost/isolated",
    "cors_origins": "https://ed.hospital.example",
    "access_token_expire_minutes": 30,
}


def test_production_disables_research_model_by_default():
    config = Settings(_env_file=None, **PRODUCTION)
    assert config.ai_enabled is False


@pytest.mark.parametrize(
    "override",
    [
        {"environment": "prodution"},
        {"seed_demo": True},
        {"secret_key": "short"},
        {"database_url": "sqlite:///local.db"},
        {"ai_enabled": True},
        {"cors_origins": "*"},
        {"cors_origins": "http://ed.hospital.example"},
        {"cors_origins": "https://ed.hospital.example/path"},
        {"access_token_expire_minutes": 2881},
    ],
)
def test_production_rejects_unsafe_settings(override):
    with pytest.raises(ValidationError):
        Settings(_env_file=None, **(PRODUCTION | override))


def test_workspace_permissions_only_nurse_manages_beds(monkeypatch):
    clinical_writes = {
        "intake",
        "triage",
        "predict",
        "review",
        "bed.assign",
        "bed.manage",
        "visit.complete",
        "notifications.acknowledge",
    }
    for environment in ("development", "production"):
        monkeypatch.setattr(settings, "environment", environment)
        admin = permissions_for(SimpleNamespace(role="admin"))
        assert {"read", "users.read", "users.write", "email.manage", "model.manage"} <= admin
        assert not clinical_writes & admin
        nurse = permissions_for(SimpleNamespace(role="nurse"))
        assert {"bed.assign", "bed.manage", "visit.complete"} <= nurse
        for role in ("doctor", "manager"):
            assert not {"bed.assign", "bed.manage", "visit.complete"} & permissions_for(role)
    monkeypatch.setattr(settings, "ai_enabled", False)
    assert "review" in permissions_for("doctor")
    assert "predict" not in permissions_for("doctor")


def test_workspace_mutations_denied_at_api(client, headers):
    nurse = headers("nurse")
    visit = reception(client, nurse)
    bed = next(item for item in client.get("/api/v1/beds", headers=nurse).json() if item["status"] == "available")
    admin = headers("admin")
    assert client.get("/api/v1/beds", headers=admin).status_code == 200
    assert client.get(f"/api/v1/visits/{visit['id']}", headers=admin).status_code == 200
    assert client.get("/api/v1/users", headers=admin).status_code == 200
    for role in ("admin", "doctor", "manager"):
        auth = headers(role)
        assert client.patch(f"/api/v1/beds/{bed['id']}", headers=auth, json={"status": "cleaning"}).status_code == 403
        assert (
            client.post(
                f"/api/v1/beds/{bed['id']}/assignments", headers=auth, json={"visit_id": visit["id"]}
            ).status_code
            == 403
        )
        assert (
            client.post(
                f"/api/v1/visits/{visit['id']}/complete", headers=auth, json={"disposition": "discharged"}
            ).status_code
            == 403
        )
    assert (
        client.post(
            "/api/v1/emergency-receptions",
            headers=admin,
            json={"patient": {"full_name": "Không tạo", "age": 30, "gender": "F"}, "chief_complaint": "Test"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/visits/{visit['id']}/clinical-review", headers=admin, json={"final_esi": 2, "reason": "Test"}
        ).status_code
        == 403
    )
    assert client.patch(f"/api/v1/beds/{bed['id']}", headers=nurse, json={"status": "cleaning"}).status_code == 200
    assert client.patch(f"/api/v1/beds/{bed['id']}", headers=nurse, json={"status": "available"}).status_code == 200
    assert (
        client.post(f"/api/v1/beds/{bed['id']}/assignments", headers=nurse, json={"visit_id": visit["id"]}).status_code
        == 201
    )


def test_admin_cannot_acknowledge_clinical_alert(client, headers):
    visit = reception(client, headers("nurse"))
    doctor = headers("doctor")
    assert (
        client.post(
            f"/api/v1/visits/{visit['id']}/clinical-review",
            headers=doctor,
            json={"final_esi": 1, "reason": "Cần cảnh báo"},
        ).status_code
        == 201
    )
    admin = headers("admin")
    note = next(
        item for item in client.get("/api/v1/notifications", headers=admin).json() if item["visit_id"] == visit["id"]
    )
    path = f"/api/v1/notifications/{note['id']}/read"
    assert client.patch(path, headers=admin).status_code == 403
    assert client.patch(path, headers=headers("nurse")).status_code == 200


def test_ai_does_not_set_operational_priority_or_distribution(client, headers):
    auth = headers("nurse")
    visit = reception(client, auth)
    assessment = assess(client, auth, visit["id"])
    predicted = client.post(f"/api/v1/triage-assessments/{assessment['id']}/esi-prediction", headers=auth)
    assert predicted.status_code == 201
    queue = client.get("/api/v1/queue", headers=auth).json()
    assert queue[0]["esi"] is None
    assert queue[0]["esi_source"] == "unassessed"
    metrics = client.get("/api/v1/dashboard/metrics", headers=auth).json()
    assert metrics["unassessed"] == 1
    assert sum(metrics["esi_distribution"].values()) == 0


def test_ai_disabled_still_allows_manual_triage(client, headers, monkeypatch):
    auth, doctor = headers("nurse"), headers("doctor")
    visit = reception(client, auth)
    assessment = assess(client, auth, visit["id"])
    monkeypatch.setattr(settings, "ai_enabled", False)
    assert client.get("/health").json()["status"] == "ok"
    assert client.get("/health").json()["ai"]["status"] == "disabled"
    assert "predict" not in client.get("/api/v1/auth/me", headers=auth).json()["permissions"]
    assert client.post(f"/api/v1/triage-assessments/{assessment['id']}/esi-prediction", headers=auth).status_code == 403
    assert client.get(f"/api/v1/visits/{visit['id']}", headers=auth).json()["predictions"] == []
    decision = client.post(
        f"/api/v1/visits/{visit['id']}/clinical-review",
        headers=doctor,
        json={"final_esi": 2, "reason": "Independent clinical assessment"},
    )
    assert decision.status_code == 201
    monkeypatch.setattr(settings, "ai_enabled", True)
    esi_service.load()


def test_logout_does_not_revoke_other_workstation_session(client, headers):
    first, second = headers("nurse"), headers("nurse")
    assert first != second
    assert client.post("/api/v1/auth/logout", headers=first).status_code == 200
    assert client.get("/api/v1/auth/me", headers=first).status_code == 401
    assert client.get("/api/v1/auth/me", headers=second).status_code == 200


def test_unknown_durable_session_is_rejected(client, headers):
    auth = headers("nurse")
    claims = jwt.decode(auth["Authorization"].split()[1], settings.secret_key, algorithms=["HS256"])
    claims["sid"] = "00000000-0000-0000-0000-000000000000"
    token = jwt.encode(claims, settings.secret_key, algorithm="HS256")
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_expired_durable_session_is_rejected(client, headers):
    from app.core.database import get_db

    auth = headers("nurse")
    token = jwt.decode(auth["Authorization"].split()[1], settings.secret_key, algorithms=["HS256"])
    dependency = client.app.dependency_overrides[get_db]()
    db = next(dependency)
    db.get(AuthSession, token["sid"]).expires_at = utcnow() - timedelta(seconds=1)
    with pytest.raises(StopIteration):
        next(dependency)
    assert client.get("/api/v1/auth/me", headers=auth).status_code == 401


def test_read_access_audited_without_patient_content(client, headers):
    auth = headers("nurse")
    visit = reception(client, auth, "Private clinical patient name")
    client.get(f"/api/v1/visits/{visit['id']}", headers=auth)
    client.get(f"/api/v1/patients/{visit['patient_id']}", headers=auth)
    logs = client.get("/api/v1/audit-events", headers=headers("admin")).json()
    assert {"READ_VISIT", "READ_PATIENT"}.issubset({r["action"] for r in logs})
    assert "Private clinical patient name" not in str(logs)


def test_sensitive_validation_inputs_not_echoed(client):
    marker = "private-password-marker-"
    response = client.post("/api/v1/auth/login", json={"username": "x", "password": marker * 100})
    assert response.status_code == 422
    assert marker not in response.text
    assert response.headers["Cache-Control"] == "no-store"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert len(response.headers["X-Request-ID"]) == 36


def test_login_throttle_survives_failed_request_rollback(client, monkeypatch):
    import app.api.routes as routes

    monkeypatch.setattr(routes, "verify_password", lambda *_: False)
    payload = {"username": "nonexistent@hospital.example", "password": "wrong"}
    for _ in range(20):
        assert client.post("/api/v1/auth/login", json=payload).status_code == 401
    response = client.post("/api/v1/auth/login", json=payload)
    assert response.status_code == 429
    assert response.headers["Retry-After"] == "60"
    # The previous per-IP/BFF limiter could lock the entire department out.
    other = {"username": "other@hospital.example", "password": "wrong"}
    assert client.post("/api/v1/auth/login", json=other).status_code == 401


def test_login_throttle_window_resets_without_personal_data(tmp_path, monkeypatch):
    from sqlalchemy.orm import Session
    from app.models.entities import LoginThrottle
    import app.services.authentication as authentication

    engine = build_engine(f"sqlite:///{(tmp_path / 'throttle.db').as_posix()}")
    Base.metadata.create_all(engine)
    now = utcnow()
    with Session(engine) as db:
        authentication.consume_login_attempt(db, "Person@Hospital.example")
        authentication.consume_login_attempt(db, "person@hospital.example")
        rows = list(db.scalars(select(LoginThrottle)))
        assert len(rows) == 1 and rows[0].attempts == 2
        assert "hospital" not in rows[0].key
        monkeypatch.setattr(authentication, "utcnow", lambda: now + timedelta(seconds=61))
        authentication.consume_login_attempt(db, "person@hospital.example")
        db.refresh(rows[0])
        assert rows[0].attempts == 1
    engine.dispose()


def test_explicit_inventory_and_no_production_demo_seed(tmp_path):
    from sqlalchemy.orm import Session

    engine = build_engine(f"sqlite:///{(tmp_path / 'isolated.db').as_posix()}")
    Base.metadata.create_all(engine)  # Isolated unit fixture, never runtime schema creation.
    with Session(engine) as db:
        seed(db, demo=False, reference_beds=False)
        assert not list(db.scalars(select(Bed)))
        assert not list(db.scalars(select(User)))
        with pytest.raises(RuntimeError, match="BED_INVENTORY_REQUIRED"):
            require_production_inventory(db)
        # This repository-authored sample is not silently seeded or used by production.
        sample = Path(__file__).parents[2] / "docs/deployment/bed-manifest.example.json"
        import_beds(db, sample)
        import_beds(db, sample)
        assert len(list(db.scalars(select(Bed)))) == 2
        with pytest.raises(RuntimeError, match="ADMIN_REQUIRED"):
            require_production_inventory(db)
        db.add(User(email="named@example.org", full_name="Named Staff", role="admin", password_hash="fixture-only"))
        db.flush()
        require_production_inventory(db)
        seed(db, demo=True, reference_beds=False)
        with pytest.raises(RuntimeError, match="ACTIVE_DEMO_ACCOUNT"):
            require_production_inventory(db)
    engine.dispose()
