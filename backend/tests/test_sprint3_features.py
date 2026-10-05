"""Sprint 3 comprehensive tests: Admin User Management, Bed Resource Management,
Audit Events, Dashboard Metrics, and RBAC security enforcement.
"""

from uuid import uuid4
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.api.dependencies import get_repository
from app.core.config import settings
from app.core.security import create_access_token
from app.main import app
from app.schemas.emergency import (
    AuthenticatedUser,
    EmergencyBedCreate,
    EmergencyBedRead,
    EmergencyBedUpdate,
    UserAdminCreate,
    UserAdminRead,
    UserAdminUpdate,
)


ADMIN_ID = uuid4()
DOCTOR_ID = uuid4()
NURSE_ID = uuid4()
MANAGER_ID = uuid4()

ADMIN_USER = {
    "user_id": ADMIN_ID,
    "username": "admin@hospital.local",
    "display_name": "Quản trị viên Hệ thống",
    "role": "administrator",
}

DOCTOR_USER = {
    "user_id": DOCTOR_ID,
    "username": "doctor@hospital.local",
    "display_name": "Bác sĩ Hùng",
    "role": "doctor",
}

NURSE_USER = {
    "user_id": NURSE_ID,
    "username": "nurse@hospital.local",
    "display_name": "Điều dưỡng Lan",
    "role": "nurse",
}

MANAGER_USER = {
    "user_id": MANAGER_ID,
    "username": "manager@hospital.local",
    "display_name": "Trưởng khoa Tuấn",
    "role": "ed_manager",
}


class FakeSprint3Repository:
    def __init__(self):
        self.users = [
            {
                "user_id": ADMIN_ID,
                "role_id": 1,
                "role_code": "administrator",
                "display_name": "Quản trị viên Hệ thống",
                "username": "admin@hospital.local",
                "status": "active",
                "last_login_at": None,
                "created_at": "2026-10-01T00:00:00Z",
                "updated_at": "2026-10-01T00:00:00Z",
            }
        ]
        self.beds = [
            {
                "bed_id": uuid4(),
                "bed_number": "BED-01",
                "area": "Resuscitation",
                "status": "available",
                "is_active": True,
                "created_at": "2026-10-01T00:00:00Z",
                "updated_at": "2026-10-01T00:00:00Z",
            }
        ]
        self.audit_events = [
            {
                "audit_event_id": 1,
                "occurred_at": "2026-10-01T00:00:00Z",
                "actor_id": ADMIN_ID,
                "action": "SYSTEM_START",
                "entity_type": "system",
                "entity_id": None,
                "visit_id": None,
                "before_state": None,
                "after_state": None,
            }
        ]

    def get_authenticated_user(self, user_id):
        for u in [ADMIN_USER, DOCTOR_USER, NURSE_USER, MANAGER_USER]:
            if u["user_id"] == user_id:
                return u.copy()
        return None

    def list_users(self, *, limit: int = 50, offset: int = 0):
        return self.users[offset : offset + limit]

    def create_user_by_admin(self, payload: UserAdminCreate, admin_id):
        new_user = {
            "user_id": uuid4(),
            "role_id": 2,
            "role_code": payload.role_code,
            "display_name": payload.display_name,
            "username": payload.username,
            "status": "active",
            "last_login_at": None,
            "created_at": "2026-10-03T00:00:00Z",
            "updated_at": "2026-10-03T00:00:00Z",
        }
        self.users.append(new_user)
        return new_user

    def update_user_by_admin(self, user_id, payload: UserAdminUpdate, admin_id):
        for u in self.users:
            if u["user_id"] == user_id:
                if payload.display_name:
                    u["display_name"] = payload.display_name
                if payload.status:
                    u["status"] = payload.status
                if payload.role_code:
                    u["role_code"] = payload.role_code
                return u
        raise ValueError("User not found")

    def create_bed(self, payload: EmergencyBedCreate, admin_id):
        new_bed = {
            "bed_id": uuid4(),
            "bed_number": payload.bed_number,
            "area": payload.area,
            "status": payload.status,
            "is_active": payload.is_active,
            "created_at": "2026-10-03T00:00:00Z",
            "updated_at": "2026-10-03T00:00:00Z",
        }
        self.beds.append(new_bed)
        return new_bed

    def update_bed(self, bed_id, payload: EmergencyBedUpdate, actor_id):
        for b in self.beds:
            if b["bed_id"] == bed_id:
                if payload.status:
                    b["status"] = payload.status
                if payload.area:
                    b["area"] = payload.area
                if payload.is_active is not None:
                    b["is_active"] = payload.is_active
                return b
        raise ValueError("Bed not found")

    def list_audit_events(self, *, limit=50, offset=0, **kwargs):
        return self.audit_events[offset : offset + limit]

    def get_dashboard_metrics(self):
        return {
            "total_active_patients": 5,
            "waiting_patients": 3,
            "in_treatment_patients": 2,
            "critical_cases": 1,
            "available_beds": 10,
            "occupied_beds": 2,
            "cleaning_beds": 1,
            "maintenance_beds": 0,
            "total_beds": 13,
            "bed_occupancy_rate": 0.1538,
            "average_waiting_seconds": 450,
            "esi_distribution": {1: 1, 2: 0, 3: 2, 4: 0, 5: 0},
        }


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setattr(settings, "secret_key", SecretStr("test-jwt-secret-sprint3"))
    monkeypatch.setattr(settings, "access_token_expire_minutes", 60)
    repo = FakeSprint3Repository()
    app.dependency_overrides[get_repository] = lambda: repo
    return TestClient(app)


def make_token(user):
    token, _ = create_access_token(
        user_id=user["user_id"],
        username=user["username"],
        role=user["role"],
        display_name=user["display_name"],
    )
    return token


def test_public_endpoint_security_unauthenticated_rejected(client):
    # Public health check must be 200
    res = client.get("/health")
    assert res.status_code == 200

    # Patients API must reject unauthenticated requests with 401
    res = client.get("/api/v1/patients")
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "UNAUTHORIZED"

    # Users API must reject unauthenticated requests with 401
    res = client.get("/api/v1/users")
    assert res.status_code == 401


def test_rbac_nurse_cannot_access_admin_users(client):
    nurse_token = make_token(NURSE_USER)
    res = client.get(
        "/api/v1/users",
        headers={"Authorization": f"Bearer {nurse_token}"},
    )
    assert res.status_code == 403
    assert "permission" in res.json()["error"]["message"].lower()


def test_rbac_doctor_cannot_create_users(client):
    doctor_token = make_token(DOCTOR_USER)
    res = client.post(
        "/api/v1/users",
        headers={"Authorization": f"Bearer {doctor_token}"},
        json={
            "role_code": "doctor",
            "display_name": "Dr Test",
            "username": "drtest@hospital.local",
            "password": "Password123!",
        },
    )
    assert res.status_code == 403


def test_rbac_admin_can_manage_users(client):
    admin_token = make_token(ADMIN_USER)
    headers = {"Authorization": f"Bearer {admin_token}"}

    # 1. List users
    res = client.get("/api/v1/users", headers=headers)
    assert res.status_code == 200
    assert len(res.json()) >= 1

    # 2. Create user
    res = client.post(
        "/api/v1/users",
        headers=headers,
        json={
            "role_code": "nurse",
            "display_name": "Y tá Mai",
            "username": "nurse.mai@hospital.local",
            "password": "StrongPassword123!",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["username"] == "nurse.mai@hospital.local"
    assert data["role_code"] == "nurse"
    user_id = data["user_id"]

    # 3. Update user
    res = client.patch(
        f"/api/v1/users/{user_id}",
        headers=headers,
        json={"status": "disabled", "display_name": "Y tá Mai (Nghỉ phép)"},
    )
    assert res.status_code == 200
    updated = res.json()
    assert updated["status"] == "disabled"
    assert updated["display_name"] == "Y tá Mai (Nghỉ phép)"


def test_rbac_bed_management(client):
    nurse_token = make_token(NURSE_USER)
    admin_token = make_token(ADMIN_USER)

    # Nurse cannot create bed
    res = client.post(
        "/api/v1/beds",
        headers={"Authorization": f"Bearer {nurse_token}"},
        json={"bed_number": "BED-99", "area": "Triage", "status": "available"},
    )
    assert res.status_code == 403

    # Admin can create bed
    res = client.post(
        "/api/v1/beds",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"bed_number": "BED-99", "area": "Triage", "status": "available"},
    )
    assert res.status_code == 201
    bed_id = res.json()["bed_id"]

    # Nurse cannot configure bed/resource status. Resource configuration is an
    # Administrator responsibility in the SRS.
    res = client.patch(
        f"/api/v1/beds/{bed_id}",
        headers={"Authorization": f"Bearer {nurse_token}"},
        json={"status": "cleaning"},
    )
    assert res.status_code == 403

    # Admin can update the configured resource.
    res = client.patch(
        f"/api/v1/beds/{bed_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"status": "cleaning"},
    )
    assert res.status_code == 200
    assert res.json()["status"] == "cleaning"


def test_audit_events_endpoint_accessible_only_to_admin(client):
    doctor_token = make_token(DOCTOR_USER)
    admin_token = make_token(ADMIN_USER)

    # Doctor cannot view audit events
    res = client.get(
        "/api/v1/audit-events",
        headers={"Authorization": f"Bearer {doctor_token}"},
    )
    assert res.status_code == 403

    # Admin can view audit events
    res = client.get(
        "/api/v1/audit-events",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res.status_code == 200
    events = res.json()
    assert len(events) >= 1
    assert events[0]["action"] == "SYSTEM_START"


def test_dashboard_metrics_accessible_to_manager_and_admin(client):
    manager_token = make_token(MANAGER_USER)
    res = client.get(
        "/api/v1/dashboard/metrics",
        headers={"Authorization": f"Bearer {manager_token}"},
    )
    assert res.status_code == 200
    data = res.json()
    assert "total_active_patients" in data
    assert "bed_occupancy_rate" in data
    assert "esi_distribution" in data
    assert data["waiting_patients"] == 3


def test_admin_can_read_server_side_rbac_catalog(client):
    admin_token = make_token(ADMIN_USER)
    headers = {"Authorization": f"Bearer {admin_token}"}

    roles = client.get("/api/v1/rbac/roles", headers=headers)
    assert roles.status_code == 200
    role_codes = {item["role_code"] for item in roles.json()}
    assert role_codes == {"administrator", "doctor", "ed_manager", "nurse"}

    permissions = client.get("/api/v1/rbac/permissions", headers=headers)
    assert permissions.status_code == 200
    permission_codes = {item["code"] for item in permissions.json()}
    assert "user.update" in permission_codes
    assert "ai.override" in permission_codes

    nurse_token = make_token(NURSE_USER)
    denied = client.get(
        "/api/v1/rbac/roles",
        headers={"Authorization": f"Bearer {nurse_token}"},
    )
    assert denied.status_code == 403
