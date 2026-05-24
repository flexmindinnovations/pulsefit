from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError  # type: ignore[import-untyped]
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.user import User, UserRole

_bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    Extracts and validates the JWT from the Authorization header.
    Returns the authenticated User ORM object.

    Raises 401 if the token is missing, expired, or invalid.
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = decode_access_token(credentials.credentials)
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id: str = payload.get("sub", "")
    result = await db.execute(select(User).where(User.id == user_id, User.is_active))
    user = result.scalar_one_or_none()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive",
        )

    return user


class RoleChecker:
    """
    Dependency factory for role-based access control.

    Usage:
        @router.get("/admin-only")
        async def admin_route(
            user: User = Depends(RoleChecker([UserRole.ADMIN]))
        ):
            ...

        @router.get("/trainers-and-admins")
        async def shared_route(
            user: User = Depends(RoleChecker([UserRole.ADMIN, UserRole.TRAINER]))
        ):
            ...
    """

    def __init__(self, allowed_roles: list[UserRole]) -> None:
        self.allowed_roles = allowed_roles

    def __call__(self, current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required roles: {[r.value for r in self.allowed_roles]}",
            )
        return current_user


# ── Pre-built role dependencies ────────────────────────────────────────────────
require_admin = RoleChecker([UserRole.ADMIN, UserRole.SUPER_ADMIN])
require_trainer = RoleChecker([UserRole.TRAINER])
require_admin_or_trainer = RoleChecker([UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.TRAINER])
require_staff = RoleChecker([UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.TRAINER, UserRole.RECEPTIONIST])
require_any_role = RoleChecker([UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.TRAINER, UserRole.RECEPTIONIST, UserRole.MEMBER])
