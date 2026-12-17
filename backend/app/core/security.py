"""Authentication and action authorization; tokens never grant client-supplied roles."""

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError, InvalidHashError
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPBearer
from app.core.config import settings
from app.core.database import get_db, utcnow, aware
from app.models.entities import User, AuthSession

hasher = PasswordHasher()
bearer = HTTPBearer(auto_error=False)
PERMISSIONS = {
    "staff": set(),
    "nurse": {
        "read",
        "intake",
        "triage",
        "predict",
        "bed.assign",
        "bed.manage",
        "visit.complete",
        "notifications.acknowledge",
        "patient.documents.read",
    },
    "doctor": {"read", "triage", "predict", "review", "notifications.acknowledge", "patient.documents.read"},
    "manager": {"read", "audit", "users.read", "notifications.acknowledge", "medical_record.export", "staff.monitor"},
    "admin": {
        "read",
        "audit",
        "users.read",
        "users.write",
        "email.manage",
        "patient.documents.read",
        "model.manage",
    },
}


def hash_password(password):
    return hasher.hash(password)


def verify_password(password, hashed):
    try:
        return hasher.verify(hashed, password)
    except (VerificationError, InvalidHashError):
        return False


def permissions_for(user):
    role = user if isinstance(user, str) else user.role
    permissions = PERMISSIONS.get(role, set()).copy()
    if not settings.ai_enabled:
        permissions.discard("predict")
    return permissions


def create_token(user, session):
    return jwt.encode(
        {
            "sub": user.id,
            "ver": user.token_version,
            "sid": session.id,
            "iat": utcnow(),
            "exp": session.expires_at,
        },
        settings.secret_key,
        algorithm="HS256",
    )


def resolve_token(raw_token: str | None, db):
    if not raw_token:
        raise HTTPException(401, "AUTHENTICATION_REQUIRED")
    try:
        token = jwt.decode(
            raw_token,
            settings.secret_key,
            algorithms=["HS256"],
            options={"require": ["sub", "exp", "ver", "sid"]},
        )
        user = db.get(User, token["sub"])
        session = db.get(AuthSession, token["sid"])
    except (jwt.PyJWTError, KeyError):
        raise HTTPException(401, "INVALID_SESSION") from None
    if user is not None and session is not None and session.user_id == user.id and user.account_status == "locked":
        raise HTTPException(401, "ACCOUNT_LOCKED")
    if (
        user is None
        or not user.is_active
        or token["ver"] != user.token_version
        or session is None
        or session.user_id != user.id
        or session.revoked_at is not None
        or aware(session.expires_at) <= utcnow()
    ):
        raise HTTPException(401, "INVALID_SESSION")
    return user, session


def current_user(request: Request, credentials=Depends(bearer), db=Depends(get_db, scope="function")):
    user, session = resolve_token(credentials.credentials if credentials else None, db)
    request.state.auth_session_id = session.id
    request.state.audit_user_id = user.id
    return user


def require(permission):
    def dependency(user=Depends(current_user)):
        if user.must_change_password:
            raise HTTPException(403, "PASSWORD_CHANGE_REQUIRED")
        if permission not in permissions_for(user):
            raise HTTPException(403, "PERMISSION_DENIED")
        return user

    return dependency


def require_manager():
    def dependency(user=Depends(current_user)):
        if user.must_change_password:
            raise HTTPException(403, "PASSWORD_CHANGE_REQUIRED")
        if user.role != "manager" or "medical_record.export" not in permissions_for(user):
            raise HTTPException(403, "PERMISSION_DENIED")
        return user

    return dependency


def public_user(user):
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "is_active": user.is_active,
        "gender": getattr(user, "gender", None),
        "professional_role": getattr(user, "professional_role", None),
        "avatar_present": bool(getattr(user, "avatar_data", None)),
        "must_change_password": user.must_change_password,
    }
