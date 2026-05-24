from __future__ import annotations

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.user import UserRole


# ── Request schemas ────────────────────────────────────────────────────────────
class UserCreateRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=100)
    phone: str | None = Field(default=None, pattern=r"^\+?[1-9]\d{9,14}$")
    role: UserRole = UserRole.MEMBER
    gym_id: str | None = None
    first_name: str | None = None
    last_name: str | None = None


class UserUpdateRequest(BaseModel):
    role: UserRole | None = None
    is_active: bool | None = None
    phone: str | None = Field(default=None, pattern=r"^\+?[1-9]\d{9,14}$")
    gym_id: str | None = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=100)


# ── Response schemas ───────────────────────────────────────────────────────────
class UserResponse(BaseModel):
    id: str
    email: str
    phone: str | None = None
    role: UserRole
    gym_id: str | None = None
    is_active: bool
    is_verified: bool

    model_config = ConfigDict(from_attributes=True)


class UserListResponse(BaseModel):
    items: list[UserResponse]
    total: int
    page: int
    page_size: int


class ResetPasswordResponse(BaseModel):
    temp_password: str
    message: str
