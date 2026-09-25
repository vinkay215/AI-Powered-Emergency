"""Realtime WebSocket layer (Socket.IO) consumed by the frontend."""

from app.realtime.events import (
    ALERT_NEW,
    BED_UPDATED,
    PREDICTION_READY,
    QUEUE_UPDATED,
    alert_payload,
    bed_updated_payload,
    prediction_ready_payload,
    queue_updated_payload,
)
from app.realtime.manager import capture_event_loop, emit_event, get_sio, reset_for_tests

__all__ = [
    "ALERT_NEW",
    "BED_UPDATED",
    "PREDICTION_READY",
    "QUEUE_UPDATED",
    "alert_payload",
    "bed_updated_payload",
    "capture_event_loop",
    "emit_event",
    "get_sio",
    "prediction_ready_payload",
    "queue_updated_payload",
    "reset_for_tests",
]
