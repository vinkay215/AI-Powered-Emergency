"""Unit tests for realtime event payloads and the emission facade."""

import asyncio
import threading
import time
from decimal import Decimal
from uuid import uuid4

import socketio

from app.realtime import events
from app.realtime.manager import capture_event_loop, emit_event, get_sio, reset_for_tests


class TestPayloadBuilders:
    def test_alert_payload_uses_frontend_camel_case(self):
        visit_id = uuid4()
        payload = events.alert_payload(
            visit_id=visit_id,
            esi=2,
            severity="critical",
            title="esi_critical",
            message="SpO2 84%",
        )
        assert payload == {
            "visitId": str(visit_id),
            "patientId": None,
            "esi": 2,
            "severity": "critical",
            "title": "esi_critical",
            "message": "SpO2 84%",
        }

    def test_prediction_payload_serializes_confidence_as_float(self):
        visit_id = uuid4()
        payload = events.prediction_ready_payload(
            visit_id=visit_id,
            esi=3,
            confidence=Decimal("0.83"),
        )
        assert payload["visitId"] == str(visit_id)
        assert payload["stayId"] == str(visit_id)
        assert payload["esi"] == 3
        assert payload["confidence"] == 0.83
        assert isinstance(payload["confidence"], float)

    def test_queue_and_bed_payloads(self):
        visit_id = uuid4()
        bed_id = uuid4()
        assert events.queue_updated_payload(visit_id=visit_id) == {
            "visitId": str(visit_id)
        }
        assert events.bed_updated_payload(bed_id=bed_id, visit_id=visit_id) == {
            "bedId": str(bed_id),
            "visitId": str(visit_id),
        }


class TestEmitFacade:
    def teardown_method(self):
        reset_for_tests()

    def test_emit_is_noop_without_captured_loop(self):
        reset_for_tests()
        # Must not raise even though no server loop exists.
        emit_event("queue:updated", {"visitId": "x"})

    def test_emit_schedules_broadcast_on_captured_loop(self, monkeypatch):
        reset_for_tests()
        delivered: list[tuple[str, dict]] = []

        async def fake_emit(self, event, data, *args, **kwargs):
            delivered.append((event, data))

        monkeypatch.setattr(socketio.AsyncServer, "emit", fake_emit)
        get_sio()  # reuse the singleton the FastAPI mount already holds

        loop = asyncio.new_event_loop()
        thread = threading.Thread(target=loop.run_forever, daemon=True)
        thread.start()
        capture_event_loop(loop)
        try:
            emit_event("queue:updated", {"visitId": "abc"})
            deadline = time.monotonic() + 5
            while not delivered and time.monotonic() < deadline:
                time.sleep(0.05)
        finally:
            loop.call_soon_threadsafe(loop.stop)
            thread.join(timeout=5)
            loop.close()

        assert delivered == [("queue:updated", {"visitId": "abc"})]
