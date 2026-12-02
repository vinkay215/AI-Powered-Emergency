import base64
from io import BytesIO
from PIL import Image
import pytest


def profile(**changes):
    return {
        "email": "new.staff@hospital.local",
        "full_name": "Nguyễn Thị An",
        "role": "staff",
        "date_of_birth": "1990-03-10",
        "gender": "F",
        "phone": "84901234567",
        "country": "Việt Nam",
        "address": "Hà Nội",
        "professional_role": "technician",
        "specialty": "Xét nghiệm",
        "department": "Xét nghiệm",
        "job_title": "Kỹ thuật viên",
        "employment_status": "working",
        "start_date": "2020-01-01",
        "account_status": "pending",
        **changes,
    }


def test_staff_round_trip_and_access_separation(client, headers, mailbox):
    admin = headers("admin")
    created = client.post("/api/v1/users", headers=admin, json=profile())
    assert created.status_code == 201, created.text
    person = created.json()
    assert (
        person["employee_code"].isdigit()
        and len(person["employee_code"]) == 10
        and person["employee_code"].startswith("1000")
    )
    assert person["professional_role"] == "technician" and person["role"] == "staff"
    assert not person["is_active"] and person["account_status"] == "pending"
    password = mailbox[-1][2].split("Mật khẩu tạm thời: ", 1)[1].splitlines()[0]
    assert (
        client.post("/api/v1/auth/login", json={"username": person["email"], "password": password}).status_code == 401
    )
    updated = client.patch(
        f"/api/v1/users/{person['id']}", headers=admin, json={"account_status": "active", "address": None}
    )
    assert updated.status_code == 200 and updated.json()["address"] is None
    login = client.post("/api/v1/auth/login", json={"username": person["email"], "password": password})
    assert login.status_code == 200
    staff_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert login.json()["user"]["must_change_password"]
    assert client.get("/api/v1/auth/me", headers=staff_headers).json()["permissions"] == []
    assert client.get("/api/v1/patients", headers=staff_headers).status_code == 403
    assert client.get("/api/v1/users/catalog", headers=headers("nurse")).status_code == 403
    assert (
        client.patch(f"/api/v1/users/{person['id']}", headers=headers("manager"), json={"role": "doctor"}).status_code
        == 403
    )
    result = client.get("/api/v1/users/directory?q=Nguyễn&profession=technician&limit=1", headers=admin).json()
    assert result["total"] == 1 and result["items"][0]["employee_code"] == person["employee_code"]
    detail = client.get(f"/api/v1/users/{person['id']}", headers=admin).json()
    assert detail["date_of_birth"] == "1990-03-10" and detail["department"] == "Xét nghiệm"
    audit = client.get("/api/v1/audit-events", headers=admin).text
    assert password not in audit
    assert client.post("/api/v1/users", headers=admin, json=profile()).status_code == 409


@pytest.mark.parametrize(
    "changes",
    [
        {"date_of_birth": "2999-01-01"},
        {"specialty": "Tim mạch"},
        {"professional_role": "invalid"},
        {"phone": "not a number"},
        {"account_status": "invalid"},
        {"avatar_data": "data:image/svg+xml;base64,AA=="},
        {"employee_code": "arbitrary"},
        {"role": "superadmin"},
    ],
)
def test_staff_rejects_invalid_profile(client, headers, changes):
    assert client.post("/api/v1/users", headers=headers("admin"), json=profile(**changes)).status_code == 422


def test_staff_avatar_status_and_self_protection(client, headers):
    admin = headers("admin")
    buffer = BytesIO()
    Image.new("RGB", (4, 4)).save(buffer, format="PNG")
    image = "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()
    person = client.post(
        "/api/v1/users", headers=admin, json=profile(avatar_data=image, account_status="active")
    ).json()
    avatar = client.get(f"/api/v1/users/{person['id']}/avatar", headers=admin)
    assert avatar.status_code == 200 and avatar.headers["content-type"] == "image/png"
    updated = client.patch(
        f"/api/v1/users/{person['id']}", headers=admin, json={"is_active": False, "avatar_data": None}
    )
    assert updated.json()["account_status"] == "locked" and not updated.json()["avatar_present"]
    me = client.get("/api/v1/auth/me", headers=admin).json()
    assert (
        client.patch(f"/api/v1/users/{me['id']}", headers=admin, json={"account_status": "pending"}).status_code == 409
    )
    assert client.get("/api/v1/users/directory?limit=101", headers=admin).status_code == 422
    assert client.get("/api/v1/users/directory?offset=999", headers=admin).json()["items"] == []
