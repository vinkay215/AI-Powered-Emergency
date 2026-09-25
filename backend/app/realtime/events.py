"""Realtime event names and payload builders.

The frontend contract lives in `frontend/src/lib/realtime/events.ts` and the
client connects through `frontend/src/lib/realtime/socket-client.ts`. Event
names must stay in sync; payloads use the camelCase keys that the frontend
`AlertEventPayload` / `PredictionReadyPayload` types consume.
"""

from decimal import Decimal
from typing import Any
from uuid import UUID

ALERT_NEW = "alert:new"
PREDICTION_READY = "ai:prediction_ready"
QUEUE_UPDATED = "queue:updated"
BED_UPDATED = "bed:updated"


def _id(value: UUID | None) -> str | None:
    return str(value) if value is not None else None


def _jsonable(value: Decimal | None) -> float | None:
    return float(value) if value is not None else None


def alert_payload(
    *,
    visit_id: UUID,
    esi: int | None = None,
    severity: str | None = None,
    title: str | None = None,
    message: str | None = None,
    patient_id: UUID | None = None,
) -> dict[str, Any]:
    """Build the `alert:new` payload consumed by `classifyAlert`."""
    return {
        "visitId": _id(visit_id),
        "patientId": _id(patient_id),
        "esi": esi,
        "severity": severity,
        "title": title,
        "message": message,
    }


def prediction_ready_payload(
    *,
    visit_id: UUID,
    esi: int | None,
    confidence: Decimal | None,
    assessment_id: UUID | None = None,
    prediction_id: UUID | None = None,
) -> dict[str, Any]:
    """Build the `ai:prediction_ready` payload consumed by `describePrediction`."""
    return {
        "visitId": _id(visit_id),
        "stayId": _id(visit_id),
        "assessmentId": _id(assessment_id),
        "predictionId": _id(prediction_id),
        "esi": esi,
        "confidence": _jsonable(confidence),
    }


def queue_updated_payload(*, visit_id: UUID) -> dict[str, Any]:
    return {"visitId": _id(visit_id)}


def bed_updated_payload(*, bed_id: UUID, visit_id: UUID | None = None) -> dict[str, Any]:
    return {"bedId": _id(bed_id), "visitId": _id(visit_id)}
