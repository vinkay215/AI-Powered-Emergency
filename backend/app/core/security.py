"""Password hashing and JWT helpers for authentication."""

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from jwt import ExpiredSignatureError, InvalidTokenError

from app.core.config import settings


_password_hasher = PasswordHasher()


class AuthenticationTokenError(Exception):
    """Raised when an access token is missing required claims or is invalid."""


class SecurityConfigurationError(Exception):
    """Raised when authentication security settings are not configured."""


def hash_password(password: str) -> str:
    """Hash a plaintext password before persistence."""
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plaintext password without logging or persisting it."""
    try:
        return _password_hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def _jwt_secret() -> str:
    secret = settings.secret_key.get_secret_value().strip()
    if not secret:
        raise SecurityConfigurationError("SECRET_KEY is required for JWT authentication")
    return secret


def create_access_token(
    *,
    user_id: UUID | str,
    username: str,
    role: str,
    display_name: str,
    expires_delta: timedelta | None = None,
) -> tuple[str, int]:
    """Create a signed JWT access token and return it with its lifetime in seconds."""
    lifetime = expires_delta or timedelta(minutes=settings.access_token_expire_minutes)
    now = datetime.now(timezone.utc)
    expires_at = now + lifetime
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "username": username,
        "role": role,
        "display_name": display_name,
        "iat": now,
        "exp": expires_at,
    }
    token = jwt.encode(payload, _jwt_secret(), algorithm=settings.jwt_algorithm)
    return token, max(1, int(lifetime.total_seconds()))


def decode_access_token(token: str) -> dict[str, Any]:
    """Verify signature/expiry and return validated JWT claims."""
    try:
        claims = jwt.decode(
            token,
            _jwt_secret(),
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "exp", "iat", "username", "role"]},
        )
    except (ExpiredSignatureError, InvalidTokenError) as exc:
        raise AuthenticationTokenError("Access token is invalid or expired") from exc

    if not claims.get("sub") or not claims.get("username") or not claims.get("role"):
        raise AuthenticationTokenError("Access token is missing required claims")
    return claims
