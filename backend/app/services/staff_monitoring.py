"""Manager-only live staff monitoring service.

Computes Online Status, Activity Status, and Duty Status independently from real
AuthSession records, User account state, and heartbeat/interaction timestamps.
Never stores or exposes JWTs, passwords, or raw session tokens.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import aware, utcnow
from app.models.entities import AuditLog, AuthSession, User

HEARTBEAT_INTERVAL_SECONDS = 30
# Allow missing one 30s heartbeat without immediately marking offline.
ONLINE_HEARTBEAT_TIMEOUT_SECONDS = 75
RECONNECTING_GRACE_SECONDS = 35
IDLE_TIMEOUT_SECONDS = 300


def summarize_user_agent(user_agent: str | None) -> str | None:
    """Extract minimal browser/OS metadata without fingerprinting or storing raw UA."""
    if not user_agent:
        return None
    ua = user_agent.lower()
    if "edg/" in ua:
        browser = "Edge"
    elif "chrome/" in ua and "chromium" not in ua:
        browser = "Chrome"
    elif "firefox/" in ua:
        browser = "Firefox"
    elif "safari/" in ua and "chrome/" not in ua:
        browser = "Safari"
    else:
        browser = "Browser"

    if "windows" in ua:
        os_name = "Windows"
    elif "mac os" in ua or "macintosh" in ua:
        os_name = "macOS"
    elif "android" in ua:
        os_name = "Android"
    elif "iphone" in ua or "ipad" in ua:
        os_name = "iOS"
    elif "linux" in ua:
        os_name = "Linux"
    else:
        os_name = "Unknown OS"

    return f"{browser} / {os_name}"


def _session_is_valid(user: User, session: AuthSession, now: datetime) -> bool:
    if not user.is_active or user.account_status == "locked":
        return False
    if session.revoked_at is not None:
        return False
    return aware(session.expires_at) > now


def classify_session(
    user: User,
    session: AuthSession,
    now: datetime,
) -> dict[str, Any]:
    """Compute independent online and activity states for a single AuthSession."""
    created_at = aware(session.created_at)
    expires_at = aware(session.expires_at)
    revoked_at = aware(session.revoked_at) if session.revoked_at else None
    last_hb = aware(session.last_heartbeat_at) if session.last_heartbeat_at else created_at
    last_act = aware(session.last_activity_at) if session.last_activity_at else None
    disconnected_at = aware(session.disconnected_at) if session.disconnected_at else None

    valid = _session_is_valid(user, session, now)
    if not valid:
        online_status = "offline"
        activity_status = "unknown"
        if revoked_at is not None:
            session_state = "logged_out"
            end_ref = revoked_at
        elif not user.is_active or user.account_status == "locked":
            session_state = "revoked_account_locked"
            end_ref = min(now, expires_at)
        else:
            session_state = "expired"
            end_ref = expires_at
    else:
        hb_age = (now - last_hb).total_seconds()
        if disconnected_at is not None:
            dc_age = (now - disconnected_at).total_seconds()
            if dc_age <= RECONNECTING_GRACE_SECONDS:
                online_status = "reconnecting"
                session_state = "reconnecting"
            else:
                online_status = "offline"
                session_state = "timed_out"
        elif hb_age <= ONLINE_HEARTBEAT_TIMEOUT_SECONDS:
            online_status = "online"
            session_state = "active"
        else:
            online_status = "offline"
            session_state = "timed_out"

        if online_status in ("online", "reconnecting"):
            if last_act is None:
                activity_status = "unknown"
            elif (now - last_act).total_seconds() <= IDLE_TIMEOUT_SECONDS:
                activity_status = "active"
            else:
                activity_status = "idle"
        else:
            activity_status = "unknown"
        end_ref = now if online_status in ("online", "reconnecting") else (disconnected_at or last_hb)

    duration_seconds = max(0, int((end_ref - created_at).total_seconds()))

    return {
        "session_id": session.id,
        "login_at": created_at.isoformat(),
        "expires_at": expires_at.isoformat(),
        "logout_at": revoked_at.isoformat() if revoked_at else None,
        "last_heartbeat_at": last_hb.isoformat() if session.last_heartbeat_at else None,
        "last_activity_at": last_act.isoformat() if last_act else None,
        "disconnected_at": disconnected_at.isoformat() if disconnected_at else None,
        "device_label": session.device_label or "Unknown device",
        "session_status": session_state,
        "online_status": online_status,
        "activity_status": activity_status,
        "duration_seconds": duration_seconds,
    }


def resolve_duty_status(_user: User) -> tuple[str, dict[str, Any] | None]:
    """Duty status is strictly independent of online status.

    No duty schedule table is integrated in the current ED schema, so duty status
    must always be reported as 'unknown' rather than inferred from online state.
    """
    return "unknown", None


def _aggregate_staff_state(user: User, sessions: list[AuthSession], now: datetime) -> dict[str, Any]:
    classified = [classify_session(user, s, now) for s in sessions]
    online_sessions = [s for s in classified if s["online_status"] == "online"]
    reconnecting_sessions = [s for s in classified if s["online_status"] == "reconnecting"]
    live_sessions = online_sessions + reconnecting_sessions

    if online_sessions:
        online_status = "online"
    elif reconnecting_sessions:
        online_status = "reconnecting"
    else:
        online_status = "offline"

    if live_sessions:
        if any(s["activity_status"] == "active" for s in live_sessions):
            activity_status = "active"
        elif any(s["activity_status"] == "idle" for s in live_sessions):
            activity_status = "idle"
        else:
            activity_status = "unknown"
    else:
        activity_status = "unknown"

    duty_status, duty_info = resolve_duty_status(user)

    latest_session = classified[0] if classified else None
    primary_live = (
        sorted(live_sessions, key=lambda s: s["login_at"], reverse=True)[0] if live_sessions else latest_session
    )

    last_activity_candidates = [s["last_activity_at"] for s in classified if s["last_activity_at"]]
    latest_activity = max(last_activity_candidates) if last_activity_candidates else None

    return {
        "staff_id": user.id,
        "full_name": user.full_name,
        "employee_code": user.employee_code,
        "role": user.role,
        "department": user.department,
        "job_title": user.job_title,
        "account_status": user.account_status,
        "is_active": user.is_active,
        "avatar_present": bool(user.avatar_data),
        "online_status": online_status,
        "activity_status": activity_status,
        "duty_status": duty_status,
        "duty_info": duty_info,
        "active_session_count": len(live_sessions),
        "login_at": primary_live["login_at"] if primary_live else None,
        "last_activity_at": latest_activity,
        "session_duration_seconds": primary_live["duration_seconds"]
        if primary_live and online_status != "offline"
        else 0,
        "sessions": classified,
    }


def _load_all_staff_states(db: Session, now: datetime | None = None) -> list[dict[str, Any]]:
    ref_now = now or utcnow()
    users = db.scalars(select(User).order_by(User.full_name.asc())).all()
    if not users:
        return []
    user_ids = [u.id for u in users]
    all_sessions = db.scalars(
        select(AuthSession).where(AuthSession.user_id.in_(user_ids)).order_by(AuthSession.created_at.desc())
    ).all()
    by_user: dict[str, list[AuthSession]] = {uid: [] for uid in user_ids}
    for sess in all_sessions:
        by_user[sess.user_id].append(sess)
    return [_aggregate_staff_state(u, by_user[u.id], ref_now) for u in users]


def get_staff_monitoring_summary(db: Session, now: datetime | None = None) -> dict[str, Any]:
    states = _load_all_staff_states(db, now)
    active_accounts = [s for s in states if s["is_active"] and s["account_status"] != "locked"]
    return {
        "total_staff": len(active_accounts),
        "online_count": sum(1 for s in states if s["online_status"] == "online"),
        "reconnecting_count": sum(1 for s in states if s["online_status"] == "reconnecting"),
        "offline_count": sum(1 for s in states if s["online_status"] == "offline"),
        "active_count": sum(
            1 for s in states if s["online_status"] in ("online", "reconnecting") and s["activity_status"] == "active"
        ),
        "idle_count": sum(
            1 for s in states if s["online_status"] in ("online", "reconnecting") and s["activity_status"] == "idle"
        ),
        "on_duty_count": sum(1 for s in states if s["duty_status"] == "on_duty"),
        "off_duty_count": sum(1 for s in states if s["duty_status"] == "off_duty"),
        "duty_unknown_count": sum(1 for s in states if s["duty_status"] == "unknown"),
        "duty_schedule_integrated": False,
        "heartbeat_interval_seconds": HEARTBEAT_INTERVAL_SECONDS,
        "idle_timeout_seconds": IDLE_TIMEOUT_SECONDS,
    }


def list_staff_monitoring(
    db: Session,
    *,
    q: str | None = None,
    status_filter: str = "all",
    role: str | None = None,
    department: str | None = None,
    page: int = 1,
    page_size: int = 20,
    now: datetime | None = None,
) -> dict[str, Any]:
    states = _load_all_staff_states(db, now)
    departments = sorted({s["department"] for s in states if s["department"]})

    filtered = states
    if q and q.strip():
        needle = q.strip().lower()
        filtered = [
            s
            for s in filtered
            if needle in (s["full_name"] or "").lower() or needle in (s["employee_code"] or "").lower()
        ]
    if role and role != "all":
        filtered = [s for s in filtered if s["role"] == role]
    if department and department != "all":
        filtered = [s for s in filtered if s["department"] == department]

    if status_filter == "online":
        filtered = [s for s in filtered if s["online_status"] in ("online", "reconnecting")]
    elif status_filter == "offline":
        filtered = [s for s in filtered if s["online_status"] == "offline"]
    elif status_filter == "active":
        filtered = [
            s for s in filtered if s["online_status"] in ("online", "reconnecting") and s["activity_status"] == "active"
        ]
    elif status_filter == "idle":
        filtered = [
            s for s in filtered if s["online_status"] in ("online", "reconnecting") and s["activity_status"] == "idle"
        ]
    elif status_filter == "on_duty":
        filtered = [s for s in filtered if s["duty_status"] == "on_duty"]
    elif status_filter == "off_duty":
        filtered = [s for s in filtered if s["duty_status"] == "off_duty"]

    # Sort: online/reconnecting first, then active before idle, then name
    order_rank = {"online": 0, "reconnecting": 1, "offline": 2}
    act_rank = {"active": 0, "idle": 1, "unknown": 2}
    filtered.sort(
        key=lambda s: (
            order_rank.get(s["online_status"], 9),
            act_rank.get(s["activity_status"], 9),
            (s["full_name"] or "").lower(),
        )
    )

    total = len(filtered)
    total_pages = max(1, (total + page_size - 1) // page_size)
    safe_page = min(max(1, page), total_pages)
    start = (safe_page - 1) * page_size
    page_items = [{k: v for k, v in item.items() if k != "sessions"} for item in filtered[start : start + page_size]]

    return {
        "items": page_items,
        "total": total,
        "page": safe_page,
        "page_size": page_size,
        "total_pages": total_pages,
        "departments": departments,
    }


def get_staff_monitoring_detail(db: Session, staff_id: str, now: datetime | None = None) -> dict[str, Any]:
    user = db.get(User, staff_id)
    if user is None:
        raise HTTPException(404, "STAFF_NOT_FOUND")
    sessions = db.scalars(
        select(AuthSession).where(AuthSession.user_id == user.id).order_by(AuthSession.created_at.desc()).limit(50)
    ).all()
    state = _aggregate_staff_state(user, sessions, now or utcnow())
    active_sessions = [s for s in state["sessions"] if s["online_status"] in ("online", "reconnecting")]
    return {
        **{k: v for k, v in state.items() if k != "sessions"},
        "active_sessions": active_sessions,
        "recent_sessions": state["sessions"][:20],
    }


def get_staff_session_history(
    db: Session,
    staff_id: str,
    *,
    limit: int = 50,
    now: datetime | None = None,
) -> dict[str, Any]:
    user = db.get(User, staff_id)
    if user is None:
        raise HTTPException(404, "STAFF_NOT_FOUND")
    sessions = db.scalars(
        select(AuthSession).where(AuthSession.user_id == user.id).order_by(AuthSession.created_at.desc()).limit(limit)
    ).all()
    ref_now = now or utcnow()
    return {
        "staff_id": user.id,
        "full_name": user.full_name,
        "employee_code": user.employee_code,
        "sessions": [classify_session(user, s, ref_now) for s in sessions],
    }


def list_staff_monitoring_events(db: Session, *, limit: int = 30) -> list[dict[str, Any]]:
    rows = db.scalars(
        select(AuditLog)
        .where(AuditLog.action.in_(["LOGIN", "LOGOUT", "CHANGE_PASSWORD"]))
        .order_by(AuditLog.created_at.desc())
        .limit(limit)
    ).all()
    user_ids = {r.user_id for r in rows}
    users = {u.id: u for u in db.scalars(select(User).where(User.id.in_(user_ids))).all()} if user_ids else {}
    return [
        {
            "id": r.id,
            "event_type": "staff.online" if r.action == "LOGIN" else "staff.offline",
            "action": r.action,
            "staff_id": r.user_id,
            "staff_name": users[r.user_id].full_name if r.user_id in users else None,
            "staff_role": users[r.user_id].role if r.user_id in users else None,
            "occurred_at": aware(r.created_at).isoformat(),
        }
        for r in rows
    ]


def record_session_heartbeat(
    db: Session,
    *,
    session_id: str,
    active: bool,
    now: datetime | None = None,
) -> tuple[AuthSession | None, str | None]:
    """Update heartbeat and optional interaction timestamp; return (session, event_type)."""
    session = db.get(AuthSession, session_id)
    if session is None or session.revoked_at is not None:
        return None, None
    ref_now = now or utcnow()
    if aware(session.expires_at) <= ref_now:
        return None, None

    was_disconnected = session.disconnected_at is not None
    was_idle = (
        session.last_activity_at is not None
        and (ref_now - aware(session.last_activity_at)).total_seconds() > IDLE_TIMEOUT_SECONDS
    )

    session.last_heartbeat_at = ref_now
    session.disconnected_at = None
    event_type: str | None = "staff.online" if was_disconnected else None

    if active:
        session.last_activity_at = ref_now
        if was_idle and event_type is None:
            event_type = "staff.active"
    else:
        is_now_idle = (
            session.last_activity_at is not None
            and (ref_now - aware(session.last_activity_at)).total_seconds() > IDLE_TIMEOUT_SECONDS
        )
        if is_now_idle and not was_idle and event_type is None:
            event_type = "staff.idle"

    return session, event_type
