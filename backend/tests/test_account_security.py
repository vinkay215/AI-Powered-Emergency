import app.api.routes as routes

STAFF_FIELDS = {
    "date_of_birth": "1990-03-10",
    "country": "Việt Nam",
    "department": "Khoa Cấp cứu",
    "professional_role": "nurse",
    "specialty": "Điều dưỡng cấp cứu",
    "job_title": "Điều dưỡng",
    "start_date": "2020-01-01",
}


def create_staff(client, headers, mailbox, email="fresh@hospital.example"):
    response = client.post(
        "/api/v1/users",
        headers=headers("admin"),
        json={
            **STAFF_FIELDS,
            "email": email,
            "full_name": "Nguyễn Minh An",
            "role": "nurse",
            "account_status": "active",
        },
    )
    assert response.status_code == 201, response.text
    password = mailbox[-1][2].split("Mật khẩu tạm thời: ", 1)[1].splitlines()[0]
    return response.json(), password


def login(client, email, password):
    return client.post("/api/v1/auth/login", json={"username": email, "password": password})


def test_admin_locked_account_shows_specific_error_only_with_valid_password(client, headers, mailbox):
    person, password = create_staff(client, headers, mailbox)
    session = login(client, person["email"], password).json()["access_token"]
    locked = client.patch(
        f"/api/v1/users/{person['id']}",
        headers=headers("admin"),
        json={"account_status": "locked"},
    )
    assert locked.status_code == 200
    assert login(client, person["email"], password).status_code == 403
    assert login(client, person["email"], password).json()["detail"] == "ACCOUNT_LOCKED"
    assert login(client, person["email"], "WrongPassword123!").json()["detail"] == "INVALID_CREDENTIALS"
    assert login(client, "unknown@hospital.example", password).json()["detail"] == "INVALID_CREDENTIALS"
    previous_session = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {session}"})
    assert previous_session.status_code == 401 and previous_session.json()["detail"] == "ACCOUNT_LOCKED"
    unlocked = client.patch(
        f"/api/v1/users/{person['id']}",
        headers=headers("admin"),
        json={"account_status": "active"},
    )
    assert unlocked.status_code == 200
    assert login(client, person["email"], password).status_code == 200


def test_first_login_gate_change_and_repeat_login(client, headers, mailbox):
    person, temporary = create_staff(client, headers, mailbox)
    assert temporary not in str(person)
    response = login(client, person["email"], temporary)
    assert response.status_code == 200
    assert response.json()["user"]["must_change_password"]
    auth = {"Authorization": f"Bearer {response.json()['access_token']}"}
    blocked = client.get("/api/v1/patients", headers=auth)
    assert blocked.status_code == 403 and blocked.json()["detail"] == "PASSWORD_CHANGE_REQUIRED"
    assert (
        client.post(
            "/api/v1/auth/change-password",
            headers=auth,
            json={"current_password": temporary, "new_password": "weak", "confirm_password": "weak"},
        ).status_code
        == 422
    )
    changed = client.post(
        "/api/v1/auth/change-password",
        headers=auth,
        json={"current_password": temporary, "new_password": "StrongNew123!", "confirm_password": "StrongNew123!"},
    )
    assert changed.status_code == 200, changed.text
    assert client.get("/api/v1/auth/me", headers=auth).status_code == 401
    assert login(client, person["email"], temporary).status_code == 401
    relogin = login(client, person["email"], "StrongNew123!")
    assert relogin.status_code == 200 and not relogin.json()["user"]["must_change_password"]
    assert (
        client.get(
            "/api/v1/patients", headers={"Authorization": f"Bearer {relogin.json()['access_token']}"}
        ).status_code
        == 200
    )


def test_email_reset_and_admin_reset(client, headers, mailbox):
    person, temporary = create_staff(client, headers, mailbox)
    old = login(client, person["email"], temporary).json()["access_token"]
    anonymous = client.post("/api/v1/auth/password-reset/request", json={"email": "unknown@hospital.example"})
    known = client.post("/api/v1/auth/password-reset/request", json={"email": person["email"]})
    assert anonymous.status_code == known.status_code == 200
    assert anonymous.json() == known.json()
    otp = mailbox[-1][2].split("Mã xác thực đặt lại mật khẩu TriageFlow: ", 1)[1].splitlines()[0]
    assert (
        client.post(
            "/api/v1/auth/password-reset/verify",
            json={"email": person["email"], "otp": "999999" if otp != "999999" else "000000"},
        ).status_code
        == 400
    )
    verified = client.post("/api/v1/auth/password-reset/verify", json={"email": person["email"], "otp": otp})
    assert verified.status_code == 200, verified.text
    token = verified.json()["reset_token"]
    result = client.post(
        "/api/v1/auth/password-reset/complete",
        json={
            "email": person["email"],
            "reset_token": token,
            "new_password": "RestoredNew123!",
            "confirm_password": "RestoredNew123!",
        },
    )
    assert result.status_code == 200, result.text
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {old}"}).status_code == 401
    assert (
        client.post(
            "/api/v1/auth/password-reset/complete",
            json={
                "email": person["email"],
                "reset_token": token,
                "new_password": "RestoredNew123!",
                "confirm_password": "RestoredNew123!",
            },
        ).status_code
        == 400
    )
    assert login(client, person["email"], "RestoredNew123!").json()["user"]["must_change_password"] is False
    assert client.post(f"/api/v1/users/{person['id']}/reset-password", headers=headers("manager")).status_code == 403
    assert client.post(f"/api/v1/users/{person['id']}/reset-password", headers=headers("admin")).status_code == 200
    replacement = mailbox[-1][2].split("Mật khẩu tạm thời mới: ", 1)[1].splitlines()[0]
    assert login(client, person["email"], "RestoredNew123!").status_code == 401
    assert login(client, person["email"], replacement).json()["user"]["must_change_password"]
    logs = client.get("/api/v1/audit-events", headers=headers("admin")).text
    assert "ADMIN_RESET_PASSWORD" in logs and replacement not in logs


def test_delivery_failure_rolls_back_and_profile_validation(client, headers, mailbox, monkeypatch):
    monkeypatch.setattr(routes, "deliver_email", lambda *_: (_ for _ in ()).throw(RuntimeError("offline")))
    response = client.post(
        "/api/v1/users",
        headers=headers("admin"),
        json={**STAFF_FIELDS, "email": "offline@hospital.example", "full_name": "Nguyễn Minh An", "role": "nurse"},
    )
    assert response.status_code == 503
    assert (
        client.get("/api/v1/users/directory?q=offline@hospital.example", headers=headers("admin")).json()["total"] == 0
    )
    for changes in ({"full_name": "Test123"}, {"country": "Mars"}, {"department": "Fake"}, {"phone": "123abc456"}):
        body = {
            **STAFF_FIELDS,
            "email": "valid@hospital.example",
            "full_name": "Nguyễn Minh An",
            "role": "nurse",
            **changes,
        }
        assert client.post("/api/v1/users", headers=headers("admin"), json=body).status_code == 422


def test_email_uniqueness_is_case_insensitive_and_edit_keeps_password(client, headers, mailbox):
    person, temporary = create_staff(client, headers, mailbox, "  Fresh@Hospital.Example  ")
    assert person["email"] == "fresh@hospital.example"
    duplicate = client.post(
        "/api/v1/users",
        headers=headers("admin"),
        json={**STAFF_FIELDS, "email": "FRESH@hospital.example", "full_name": "Nguyễn Thị Hoa", "role": "nurse"},
    )
    assert duplicate.status_code == 409
    assert len(mailbox) == 1
    updated = client.patch(f"/api/v1/users/{person['id']}", headers=headers("admin"), json={"job_title": "Điều dưỡng"})
    assert updated.status_code == 200
    assert login(client, person["email"], temporary).status_code == 200


def test_otp_limit_resend_limit_and_failed_delivery_preserves_prior_code(client, headers, mailbox, monkeypatch):
    person, _ = create_staff(client, headers, mailbox)
    endpoint = "/api/v1/auth/password-reset/request"
    verify = "/api/v1/auth/password-reset/verify"
    assert client.post(endpoint, json={"email": person["email"]}).status_code == 200
    first_otp = mailbox[-1][2].split("Mã xác thực đặt lại mật khẩu TriageFlow: ", 1)[1].splitlines()[0]
    original_count = len(mailbox)
    monkeypatch.setattr(routes, "deliver_email", lambda *_: (_ for _ in ()).throw(RuntimeError("offline")))
    assert client.post(endpoint, json={"email": person["email"]}).status_code == 200
    assert len(mailbox) == original_count
    wrong = "999999" if first_otp != "999999" else "000000"
    for _ in range(5):
        assert client.post(verify, json={"email": person["email"], "otp": wrong}).status_code == 400
    assert client.post(verify, json={"email": person["email"], "otp": first_otp}).status_code == 400
    monkeypatch.setattr(
        routes, "deliver_email", lambda recipient, subject, body: mailbox.append((recipient, subject, body))
    )
    assert client.post(endpoint, json={"email": person["email"]}).status_code == 200
    assert len(mailbox) == original_count + 1
    assert client.post(endpoint, json={"email": person["email"]}).status_code == 200
    assert len(mailbox) == original_count + 1


def test_admin_reset_mail_failure_keeps_existing_credentials(client, headers, mailbox, monkeypatch):
    person, temporary = create_staff(client, headers, mailbox)
    monkeypatch.setattr(routes, "deliver_email", lambda *_: (_ for _ in ()).throw(RuntimeError("offline")))
    assert client.post(f"/api/v1/users/{person['id']}/reset-password", headers=headers("admin")).status_code == 503
    assert login(client, person["email"], temporary).status_code == 200


def test_staff_create_requires_same_fields_as_form(client, headers):
    response = client.post(
        "/api/v1/users",
        headers=headers("admin"),
        json={"email": "incomplete@hospital.example", "full_name": "Nguyễn Minh An", "role": "nurse"},
    )
    assert response.status_code == 422
