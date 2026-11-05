"""Administrator model selection is persisted and enforced at inference."""

from pathlib import Path

from app.services.ai_service import esi_service
from test_smoke import assess, reception


def test_only_admin_can_select_model(client, headers):
    admin = headers("admin")
    catalog = client.get("/api/v1/ai/models", headers=admin)
    assert catalog.status_code == 200
    assert {item["key"] for item in catalog.json()["models"]} == {"full", "optimized"}
    assert catalog.json()["active_key"] == "full"

    for role in ("nurse", "doctor", "manager"):
        auth = headers(role)
        assert client.get("/api/v1/ai/models", headers=auth).status_code == 403
        assert (
            client.patch("/api/v1/ai/models/active", headers=auth, json={"model_key": "optimized"}).status_code == 403
        )
    assert client.patch("/api/v1/ai/models/active", headers=admin, json={"model_key": "unknown"}).status_code == 422
    assert client.patch("/api/v1/ai/models/active", headers=admin, json={"model_key": "baseline"}).status_code == 422


def test_selected_model_persists_and_is_used_for_new_predictions(client, headers):
    admin = headers("admin")
    default_hash = client.get("/api/v1/dashboard/metrics", headers=admin).json()["ai"]["artifact_sha256"]
    switched = client.patch("/api/v1/ai/models/active", headers=admin, json={"model_key": "optimized"})
    assert switched.status_code == 200, switched.text
    selected_hash = switched.json()["health"]["artifact_sha256"]
    assert selected_hash and selected_hash != default_hash

    # Simulate a fresh process that has loaded the configured default.
    esi_service.load()
    metrics = client.get("/api/v1/dashboard/metrics", headers=headers("nurse"))
    assert metrics.status_code == 200
    assert metrics.json()["ai"]["model_key"] == "optimized"
    assert metrics.json()["ai"]["artifact_sha256"] == selected_hash

    auth = headers("nurse")
    visit = reception(client, auth)
    assessment = assess(client, auth, visit["id"])
    result = client.post(f"/api/v1/triage-assessments/{assessment['id']}/esi-prediction", headers=auth)
    assert result.status_code == 201, result.text
    assert result.json()["artifact_sha256"] == selected_hash

    audit = client.get("/api/v1/audit-events", headers=admin)
    assert audit.status_code == 200
    assert any(event["action"] == "AI_MODEL_SWITCH" for event in audit.json())


def test_broken_candidate_keeps_current_model(client, headers, monkeypatch, tmp_path):
    import app.api.routes as routes

    admin = headers("admin")
    before = client.get("/api/v1/dashboard/metrics", headers=admin).json()["ai"]["artifact_sha256"]
    monkeypatch.setattr(
        routes, "model_paths", lambda _: (Path(tmp_path / "missing.joblib"), Path(tmp_path / "missing.json"))
    )
    result = client.patch("/api/v1/ai/models/active", headers=admin, json={"model_key": "optimized"})
    assert result.status_code == 503
    assert client.get("/api/v1/dashboard/metrics", headers=admin).json()["ai"]["artifact_sha256"] == before
    assert client.get("/api/v1/ai/models", headers=admin).json()["active_key"] == "full"
