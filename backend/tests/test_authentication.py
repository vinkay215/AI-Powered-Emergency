from datetime import timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.api.dependencies import get_repository
from app.core.config import settings
from app.core.security import (
    AuthenticationTokenError,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.main import app


USER_ID = uuid4()
USER = {
    "user_id": USER_ID,
    "username": "nurse@hospital.local",
    "display_name": "Điều dưỡng Lan",
    "role": "nurse",
}


class FakeAuthRepository:
    def authenticate(self, identifier: str, password: str):
        if identifier.casefold() != USER["username"].casefold():
            return None
        if password != "nurse123":
            return None
        return USER.copy()

    def get_authenticated_user(self, user_id):
        return USER.copy() if user_id == USER_ID else None

    def list_patients(self, *, limit: int, offset: int, **kwargs):
        return []


@pytest.fixture()
def auth_client(monkeypatch):
    monkeypatch.setattr(settings, "secret_key", SecretStr("test-jwt-secret"))
    monkeypatch.setattr(settings, "access_token_expire_minutes", 60)
    repository = FakeAuthRepository()
    app.dependency_overrides[get_repository] = lambda: repository
    return TestClient(app)


def test_password_verification_accepts_correct_password_and_rejects_wrong_password():
    plaintext = "safe-password"
    password_hash = hash_password(plaintext)

    assert password_hash != plaintext
    assert verify_password(plaintext, password_hash) is True
    assert verify_password("wrong-password", password_hash) is False
    assert verify_password(plaintext, "not-a-valid-hash") is False


def test_login_accepts_email_and_returns_bearer_token(auth_client):
    response = auth_client.post(
        "/api/v1/auth/login",
        json={"email": "nurse@hospital.local", "password": "nurse123"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["expires_in"] > 0
    assert body["user"]["user_id"] == str(USER_ID)
    assert body["user"]["role"] == "nurse"

    claims = decode_access_token(body["access_token"])
    assert claims["sub"] == str(USER_ID)
    assert claims["username"] == USER["username"]
    assert claims["role"] == "nurse"


def test_login_accepts_username_field(auth_client):
    response = auth_client.post(
        "/api/v1/auth/login",
        json={"username": "NURSE@HOSPITAL.LOCAL", "password": "nurse123"},
    )

    assert response.status_code == 200


def test_login_rejects_wrong_password(auth_client):
    response = auth_client.post(
        "/api/v1/auth/login",
        json={"username": USER["username"], "password": "wrong"},
    )

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_login_rejects_request_without_username_or_email(auth_client):
    response = auth_client.post(
        "/api/v1/auth/login",
        json={"password": "nurse123"},
    )

    assert response.status_code == 422


def test_protected_api_rejects_missing_token(auth_client):
    response = auth_client.get("/api/v1/patients")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_protected_api_accepts_valid_token(auth_client):
    login_response = auth_client.post(
        "/api/v1/auth/login",
        json={"username": USER["username"], "password": "nurse123"},
    )
    token = login_response.json()["access_token"]

    response = auth_client.get(
        "/api/v1/patients",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json() == []


def test_auth_me_returns_authenticated_user(auth_client):
    token, _ = create_access_token(
        user_id=USER_ID,
        username=USER["username"],
        role=USER["role"],
        display_name=USER["display_name"],
    )

    response = auth_client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json()["user_id"] == str(USER_ID)
    assert response.json()["role"] == "nurse"


def test_tampered_token_is_rejected(auth_client):
    token, _ = create_access_token(
        user_id=USER_ID,
        username=USER["username"],
        role=USER["role"],
        display_name=USER["display_name"],
    )
    tampered = token.rsplit(".", 1)[0] + ".invalidsignature"

    response = auth_client.get(
        "/api/v1/patients",
        headers={"Authorization": f"Bearer {tampered}"},
    )

    assert response.status_code == 401


def test_expired_token_is_rejected(monkeypatch):
    monkeypatch.setattr(settings, "secret_key", SecretStr("test-jwt-secret"))
    token, _ = create_access_token(
        user_id=USER_ID,
        username=USER["username"],
        role=USER["role"],
        display_name=USER["display_name"],
        expires_delta=timedelta(seconds=-1),
    )

    with pytest.raises(AuthenticationTokenError):
        decode_access_token(token)
