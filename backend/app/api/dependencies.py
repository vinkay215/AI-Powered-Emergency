"""FastAPI dependencies shared by API routers."""

import hmac
from uuid import UUID

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.permissions import role_has_permissions
from app.core.security import (
    AuthenticationTokenError,
    SecurityConfigurationError,
    decode_access_token,
)
from app.repositories import EmergencyRepository
from app.schemas.emergency import AuthenticatedUser


_bearer_scheme = HTTPBearer(auto_error=False)


def get_repository(db: Session = Depends(get_db)) -> EmergencyRepository:
    return EmergencyRepository(db)


def _unauthorized(detail: str = "Authentication required") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    repository: EmergencyRepository = Depends(get_repository),
) -> AuthenticatedUser:
    if credentials is None or credentials.scheme.casefold() != "bearer":
        raise _unauthorized()

    try:
        claims = decode_access_token(credentials.credentials)
        user_id = UUID(str(claims["sub"]))
    except SecurityConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="JWT authentication is not configured",
        ) from exc
    except (AuthenticationTokenError, ValueError, KeyError) as exc:
        raise _unauthorized("Invalid or expired access token") from exc

    user = repository.get_authenticated_user(user_id)
    if user is None:
        raise _unauthorized("Account is inactive or no longer exists")

    if (
        user["username"] != claims.get("username")
        or user["role"] != claims.get("role")
    ):
        raise _unauthorized("Access token no longer matches the account")

    return AuthenticatedUser.model_validate(user)


def require_provisioning_key(
    x_provisioning_key: str | None = Header(default=None),
) -> None:
    expected = settings.secret_key.get_secret_value()
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Account provisioning is not configured",
        )
    if x_provisioning_key is None or not hmac.compare_digest(
        x_provisioning_key, expected
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid provisioning key",
        )


def require_roles(*roles: str):
    """Authorize an endpoint server-side by the authenticated role."""
    allowed = frozenset(roles)

    def dependency(
        current_user: AuthenticatedUser = Depends(get_current_user),
    ) -> AuthenticatedUser:
        if current_user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action",
            )
        return current_user

    return dependency


def require_permissions(*permissions: str):
    """Authorize an endpoint by centralized permission keys.

    Role membership remains encoded in the authenticated account, while the
    permission policy is defined once in app.core.permissions.  This avoids
    duplicated role checks and keeps API enforcement aligned with the RBAC
    matrix shown to administrators.
    """
    required = frozenset(permissions)

    def dependency(
        current_user: AuthenticatedUser = Depends(get_current_user),
    ) -> AuthenticatedUser:
        if not role_has_permissions(current_user.role, required):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have the required permission for this action",
            )
        return current_user

    return dependency
