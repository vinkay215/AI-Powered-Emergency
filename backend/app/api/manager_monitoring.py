"""Manager-only live staff monitoring endpoints and authenticated session heartbeat."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import current_user, require_manager
from app.repositories.emergency import audit
from app.services.realtime import queue_event
from app.services.staff_monitoring import (
    get_staff_monitoring_detail,
    get_staff_monitoring_summary,
    get_staff_session_history,
    list_staff_monitoring,
    list_staff_monitoring_events,
    record_session_heartbeat,
)

manager_monitoring_router = APIRouter(tags=["manager-staff-monitoring"])


class HeartbeatPayload(BaseModel):
    active: bool = False


@manager_monitoring_router.post("/api/v1/auth/heartbeat")
def session_heartbeat(
    request: Request,
    payload: HeartbeatPayload,
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    session_id = getattr(request.state, "auth_session_id", None)
    if not session_id:
        return {"status": "ignored"}
    session, event_type = record_session_heartbeat(db, session_id=session_id, active=payload.active)
    if session is None:
        return {"status": "inactive"}
    if event_type:
        queue_event(db, event_type, "staff_monitoring", user.id)
    return {
        "status": "ok",
        "last_heartbeat_at": session.last_heartbeat_at.isoformat() if session.last_heartbeat_at else None,
        "last_activity_at": session.last_activity_at.isoformat() if session.last_activity_at else None,
    }


@manager_monitoring_router.get("/api/v1/manager/staff-monitoring/summary")
def staff_monitoring_summary(
    _actor=Depends(require_manager()),
    db: Session = Depends(get_db),
):
    return get_staff_monitoring_summary(db)


@manager_monitoring_router.get("/api/v1/manager/staff-monitoring/events")
def staff_monitoring_events(
    limit: int = Query(default=30, ge=1, le=100),
    _actor=Depends(require_manager()),
    db: Session = Depends(get_db),
):
    return {"items": list_staff_monitoring_events(db, limit=limit)}


@manager_monitoring_router.get("/api/v1/manager/staff-monitoring")
def staff_monitoring_list(
    q: str | None = Query(default=None, max_length=120),
    status_filter: str = Query(default="all", alias="status", max_length=30),
    role: str | None = Query(default=None, max_length=30),
    department: str | None = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    record_audit: bool = Query(default=True),
    actor=Depends(require_manager()),
    db: Session = Depends(get_db),
):
    result = list_staff_monitoring(
        db,
        q=q,
        status_filter=status_filter,
        role=role,
        department=department,
        page=page,
        page_size=page_size,
    )
    if record_audit:
        audit(
            db,
            actor,
            "VIEW_STAFF_MONITORING",
            actor.id,
            {
                "role": actor.role,
                "status_filter": status_filter,
                "role_filter": role or "all",
                "page": page,
            },
        )
    return result


@manager_monitoring_router.get("/api/v1/manager/staff-monitoring/{staff_id}")
def staff_monitoring_detail(
    staff_id: str,
    actor=Depends(require_manager()),
    db: Session = Depends(get_db),
):
    detail = get_staff_monitoring_detail(db, staff_id)
    audit(
        db,
        actor,
        "VIEW_STAFF_MONITORING_DETAIL",
        staff_id,
        {"role": actor.role, "target_staff_id": staff_id},
    )
    return detail


@manager_monitoring_router.get("/api/v1/manager/staff-monitoring/{staff_id}/sessions")
def staff_monitoring_sessions(
    staff_id: str,
    limit: int = Query(default=50, ge=1, le=100),
    actor=Depends(require_manager()),
    db: Session = Depends(get_db),
):
    history = get_staff_session_history(db, staff_id, limit=limit)
    audit(
        db,
        actor,
        "VIEW_STAFF_SESSION_HISTORY",
        staff_id,
        {"role": actor.role, "target_staff_id": staff_id, "limit": limit},
    )
    return history
