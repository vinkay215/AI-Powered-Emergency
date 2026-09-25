"""Integration test: real WS server + real socket.io client + emit wiring.

Starts uvicorn in-process (thread) with the real FastAPI app and lifespan so
the loop capture runs, then drives mutation endpoints through dependency
overrides (no database required) and asserts the socket.io events arrive on
a real client connected at `/ws/socket.io` — exactly what the frontend does.
"""

import socket
import threading
import time
from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from uuid import uuid4

import httpx
import pytest
import socketio
import uvicorn

from app.api.dependencies import get_current_user, get_repository
from app.main import app
from app.schemas.emergency import AuthenticatedUser

pytestmark = pytest.mark.integration


class FakeRepository:
    """Persist nothing; return enough ORM-shaped state for the routes."""

    def create_queue_entry(self, visit_id, payload):
        return SimpleNamespace(
            queue_entry_id=uuid4(),
            visit_id=visit_id,
            policy_id=uuid4(),
            effective_esi=payload.effective_esi,
            priority_score=Decimal("3.0"),
            waiting_seconds=payload.waiting_seconds,
            status="waiting",
            entered_at=datetime.now(timezone.utc),
            closed_at=None,
            reassessment_due_at=None,
        )

    def assign_bed(self, bed_id, payload):
        now = datetime.now(timezone.utc)
        return SimpleNamespace(
            assignment_id=uuid4(),
            bed_id=bed_id,
            visit_id=payload.visit_id,
            status=payload.status,
            assigned_at=now,
            patient_entered_at=None,
            patient_left_at=None,
            assigned_by=payload.assigned_by,
            released_by=None,
            release_note=None,
        )

    def create_alert(self, payload):
        now = datetime.now(timezone.utc)
        return SimpleNamespace(
            alert_id=uuid4(),
            visit_id=payload.visit_id,
            prediction_id=payload.prediction_id,
            alert_key=payload.alert_key,
            alert_type=payload.alert_type,
            severity=payload.severity,
            esi_level=payload.esi_level,
            reason=payload.reason,
            status="open",
            created_at=now,
            acknowledged_by=None,
            acknowledged_at=None,
        )

    def get_assessment_with_vitals(self, assessment_id):
        now = datetime.now(timezone.utc)
        assessment = SimpleNamespace(
            assessment_id=assessment_id,
            visit_id=uuid4(),
            chief_complaint="đau ngực",
            pain_score=Decimal("6"),
            consciousness_level="alert",
            ready_for_inference=True,
        )
        vitals = [
            SimpleNamespace(
                measured_at=now,
                temperature_c=Decimal("37.0"),
                heart_rate_bpm=125,
                respiratory_rate_bpm=18,
                spo2_percent=Decimal("94"),
                systolic_bp_mmhg=120,
                diastolic_bp_mmhg=80,
            )
        ]
        return assessment, vitals

    def get_latest_active_model_version(self):
        return SimpleNamespace(model_version_id=uuid4())

    def create_prediction(self, assessment_id, payload):
        now = datetime.now(timezone.utc)
        return SimpleNamespace(
            prediction_id=uuid4(),
            assessment_id=assessment_id,
            model_version_id=payload.model_version_id,
            status="succeeded",
            requested_at=now,
            completed_at=now,
            predicted_esi=payload.predicted_esi,
            confidence=payload.confidence,
            input_snapshot=payload.input_snapshot,
            class_probabilities=payload.class_probabilities,
            xai_explanation=payload.xai_explanation,
            latency_ms=payload.latency_ms,
            error_code=None,
            error_message=None,
        )


@pytest.fixture()
def realtime_server():
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=uuid4(), username="integration", display_name="Integration", role="nurse"
    )
    app.dependency_overrides[get_repository] = lambda: FakeRepository()

    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]

    config = uvicorn.Config(
        app, host="127.0.0.1", port=port, log_level="warning", lifespan="on"
    )
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    deadline = time.monotonic() + 10
    while not server.started and time.monotonic() < deadline:
        time.sleep(0.05)
    assert server.started, "uvicorn did not start"

    yield port

    server.should_exit = True
    thread.join(timeout=5)


@pytest.fixture()
def ws_client(realtime_server):
    client = socketio.Client()
    received: dict[str, list[dict]] = {}
    for event in ("queue:updated", "bed:updated", "alert:new", "ai:prediction_ready"):
        received[event] = []
        client.on(event, lambda data, name=event: received[name].append(data))

    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        try:
            client.connect(
                f"http://127.0.0.1:{realtime_server}",
                socketio_path="/ws/socket.io",
                transports=["websocket"],
                wait_timeout=2,
            )
            break
        except socketio.exceptions.ConnectionError:
            time.sleep(0.2)
    else:
        pytest.fail("socket.io client could not connect")

    yield client, received

    client.disconnect()


def _wait_for(event_list: list, timeout: float = 5.0) -> dict:
    deadline = time.monotonic() + timeout
    while not event_list and time.monotonic() < deadline:
        time.sleep(0.05)
    assert event_list, "no realtime event received"
    return event_list[0]


class TestRealtimeEmission:
    def test_queue_mutation_emits_queue_updated(self, realtime_server, ws_client):
        _, received = ws_client
        response = httpx.post(
            f"http://127.0.0.1:{realtime_server}/api/v1/visits/{uuid4()}/queue",
            json={"effective_esi": 3, "waiting_seconds": 120},
        )
        assert response.status_code == 201
        assert _wait_for(received["queue:updated"])["visitId"]

    def test_bed_assignment_emits_bed_updated(self, realtime_server, ws_client):
        _, received = ws_client
        bed_id = uuid4()
        response = httpx.post(
            f"http://127.0.0.1:{realtime_server}/api/v1/beds/{bed_id}/assignments",
            json={"visit_id": str(uuid4()), "assigned_by": str(uuid4()), "status": "reserved"},
        )
        assert response.status_code == 201
        payload = _wait_for(received["bed:updated"])
        assert payload["bedId"] == str(bed_id)

    def test_alert_creation_emits_alert_new(self, realtime_server, ws_client):
        _, received = ws_client
        response = httpx.post(
            f"http://127.0.0.1:{realtime_server}/api/v1/alerts",
            json={
                "visit_id": str(uuid4()),
                "alert_key": "spo2-low",
                "alert_type": "esi_critical",
                "severity": "critical",
                "esi_level": 1,
                "reason": "SpO2 84%",
            },
        )
        assert response.status_code == 201
        payload = _wait_for(received["alert:new"])
        assert payload["severity"] == "critical"
        assert payload["esi"] == 1
        assert payload["message"] == "SpO2 84%"

    def test_infer_route_emits_prediction_ready(self, realtime_server, ws_client):
        _, received = ws_client
        response = httpx.post(
            f"http://127.0.0.1:{realtime_server}/api/v1/triage-assessments/{uuid4()}/infer"
        )
        assert response.status_code == 201
        body = response.json()
        assert body["predicted_esi"] >= 1
        payload = _wait_for(received["ai:prediction_ready"])
        assert payload["esi"] == body["predicted_esi"]
        assert payload["visitId"]
