"""Tests for Manager-only Live Staff Monitoring: RBAC, online/offline/reconnecting, active/idle, duty unknown, multi-device, expiry, lock, and audit."""

from __future__ import annotations

from datetime import timedelta
from sqlalchemy import select
from sqlalchemy.orm import Session

import app.main as main_module
from app.core.database import utcnow
from app.models.entities import AuthSession, User
from app.services.staff_monitoring import (
    IDLE_TIMEOUT_SECONDS,
    RECONNECTING_GRACE_SECONDS,
    classify_session,
)


def _find_staff(items: list[dict], role: str) -> dict:
    for item in items:
        if item["role"] == role:
            return item
    raise AssertionError(f"Role {role} not found in items")


def test_manager_monitoring_list_summary_login_logout_and_duty_unknown(client, headers):
    # 1, 2, 5, 6, 13
    manager_headers = headers("manager")
    nurse_headers = headers("nurse")

    summary_res = client.get("/api/v1/manager/staff-monitoring/summary", headers=manager_headers)
    assert summary_res.status_code == 200, summary_res.text
    summary = summary_res.json()
    assert summary["total_staff"] >= 2
    assert summary["online_count"] >= 2
    assert summary["duty_schedule_integrated"] is False
    assert summary["on_duty_count"] == 0

    list_res = client.get("/api/v1/manager/staff-monitoring?status=all&page=1&page_size=50", headers=manager_headers)
    assert list_res.status_code == 200, list_res.text
    items = list_res.json()["items"]
    nurse_row = _find_staff(items, "nurse")
    assert nurse_row["online_status"] == "online"
    assert nurse_row["activity_status"] == "active"
    assert nurse_row["duty_status"] == "unknown"

    # Audit log created for VIEW_STAFF_MONITORING
    audit_res = client.get("/api/v1/audit-events?action=VIEW_STAFF_MONITORING", headers=manager_headers)
    assert audit_res.status_code == 200
    assert len(audit_res.json()) >= 1

    # 6. Nurse logs out -> offline immediately
    logout_res = client.post("/api/v1/auth/logout", headers=nurse_headers)
    assert logout_res.status_code == 200

    list_after = client.get("/api/v1/manager/staff-monitoring?status=all&page=1&page_size=50", headers=manager_headers)
    assert list_after.status_code == 200
    nurse_after = _find_staff(list_after.json()["items"], "nurse")
    assert nurse_after["online_status"] == "offline"
    assert nurse_after["activity_status"] == "unknown"
    assert nurse_after["duty_status"] == "unknown"


def test_active_vs_idle_and_ws_disconnect_reconnect_timeout(client, headers):
    # 3, 4, 7, 8
    manager_headers = headers("manager")
    doctor_headers = headers("doctor")

    # Doctor starts online & active
    list_res = client.get("/api/v1/manager/staff-monitoring?status=active&page=1&page_size=50", headers=manager_headers)
    assert list_res.status_code == 200
    doctor_row = _find_staff(list_res.json()["items"], "doctor")
    assert doctor_row["activity_status"] == "active"
    doctor_id = doctor_row["staff_id"]

    # Age last_activity_at past IDLE_TIMEOUT_SECONDS while keeping heartbeat fresh -> idle
    with Session(main_module.engine) as db:
        sess = db.scalars(
            select(AuthSession).where(AuthSession.user_id == doctor_id, AuthSession.revoked_at.is_(None))
        ).first()
        assert sess is not None
        now = utcnow()
        sess.last_heartbeat_at = now
        sess.last_activity_at = now - timedelta(seconds=IDLE_TIMEOUT_SECONDS + 30)
        db.commit()

    idle_res = client.get("/api/v1/manager/staff-monitoring?status=idle&page=1&page_size=50", headers=manager_headers)
    assert idle_res.status_code == 200
    idle_doc = _find_staff(idle_res.json()["items"], "doctor")
    assert idle_doc["online_status"] == "online"
    assert idle_doc["activity_status"] == "idle"

    # 7. Simulate WebSocket disconnect -> within grace period is reconnecting, past grace is offline
    with Session(main_module.engine) as db:
        sess = db.scalars(
            select(AuthSession).where(AuthSession.user_id == doctor_id, AuthSession.revoked_at.is_(None))
        ).first()
        user = db.get(User, doctor_id)
        now = utcnow()
        sess.disconnected_at = now - timedelta(seconds=5)
        db.commit()
        state_grace = classify_session(user, sess, now)
        assert state_grace["online_status"] == "reconnecting"

        sess.disconnected_at = now - timedelta(seconds=RECONNECTING_GRACE_SECONDS + 10)
        db.commit()
        state_timed_out = classify_session(user, sess, now)
        assert state_timed_out["online_status"] == "offline"

    # 8. Reconnect via heartbeat with active=True -> back to online & active
    hb_res = client.post("/api/v1/auth/heartbeat", headers=doctor_headers, json={"active": True})
    assert hb_res.status_code == 200
    assert hb_res.json()["status"] == "ok"

    detail_res = client.get(f"/api/v1/manager/staff-monitoring/{doctor_id}", headers=manager_headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["online_status"] == "online"
    assert detail["activity_status"] == "active"


def test_multi_device_sessions_and_no_tokens_exposed(client, headers):
    # 9
    manager_headers = headers("manager")
    # Login nurse from 2 separate devices
    r1 = client.post(
        "/api/v1/auth/login",
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/130.0.0.0"},
        json={"username": "nurse@triageflow.local", "password": "Nurse123!demo"},
    )
    r2 = client.post(
        "/api/v1/auth/login",
        headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari/605.1"},
        json={"username": "nurse@triageflow.local", "password": "Nurse123!demo"},
    )
    assert r1.status_code == 200 and r2.status_code == 200
    nurse_id = r1.json()["user"]["id"]
    token1 = r1.json()["access_token"]

    detail_res = client.get(f"/api/v1/manager/staff-monitoring/{nurse_id}", headers=manager_headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["active_session_count"] == 2
    assert len(detail["active_sessions"]) == 2
    assert token1 not in detail_res.text
    assert "password_hash" not in detail_res.text

    sessions_res = client.get(f"/api/v1/manager/staff-monitoring/{nurse_id}/sessions", headers=manager_headers)
    assert sessions_res.status_code == 200
    assert len(sessions_res.json()["sessions"]) >= 2
    assert token1 not in sessions_res.text

    # Audit logs for detail and session history
    a_detail = client.get("/api/v1/audit-events?action=VIEW_STAFF_MONITORING_DETAIL", headers=manager_headers)
    a_sess = client.get("/api/v1/audit-events?action=VIEW_STAFF_SESSION_HISTORY", headers=manager_headers)
    assert a_detail.status_code == 200 and len(a_detail.json()) >= 1
    assert a_sess.status_code == 200 and len(a_sess.json()) >= 1


def test_expired_session_and_locked_account_not_online(client, headers):
    # 14 & 15
    manager_headers = headers("manager")
    headers("nurse")
    headers("doctor")

    with Session(main_module.engine) as db:
        nurse = db.scalar(select(User).where(User.email == "nurse@triageflow.local"))
        doctor = db.scalar(select(User).where(User.email == "doctor@triageflow.local"))
        assert nurse is not None and doctor is not None

        # 14. Expire nurse session
        for sess in db.scalars(select(AuthSession).where(AuthSession.user_id == nurse.id)).all():
            sess.expires_at = utcnow() - timedelta(minutes=5)

        # 15. Lock doctor account
        doctor.account_status = "locked"
        db.commit()

        nurse_id = nurse.id
        doctor_id = doctor.id

    nurse_detail = client.get(f"/api/v1/manager/staff-monitoring/{nurse_id}", headers=manager_headers)
    assert nurse_detail.status_code == 200
    assert nurse_detail.json()["online_status"] == "offline"
    assert nurse_detail.json()["active_session_count"] == 0

    doctor_detail = client.get(f"/api/v1/manager/staff-monitoring/{doctor_id}", headers=manager_headers)
    assert doctor_detail.status_code == 200
    assert doctor_detail.json()["online_status"] == "offline"
    assert doctor_detail.json()["active_session_count"] == 0


def test_rbac_blocks_nurse_doctor_admin_and_unauthenticated_monitoring(client, headers):
    # 10, 11, 12
    manager_headers = headers("manager")
    list_res = client.get("/api/v1/manager/staff-monitoring", headers=manager_headers)
    assert list_res.status_code == 200
    target_id = list_res.json()["items"][0]["staff_id"]

    endpoints = [
        "/api/v1/manager/staff-monitoring",
        "/api/v1/manager/staff-monitoring/summary",
        "/api/v1/manager/staff-monitoring/events",
        f"/api/v1/manager/staff-monitoring/{target_id}",
        f"/api/v1/manager/staff-monitoring/{target_id}/sessions",
    ]

    # 12. Unauthenticated -> 401
    for url in endpoints:
        assert client.get(url).status_code == 401

    # 10 & 11. Nurse, Doctor, Admin -> 403
    for role in ("nurse", "doctor", "admin"):
        role_headers = headers(role)
        for url in endpoints:
            assert client.get(url, headers=role_headers).status_code == 403
