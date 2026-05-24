from __future__ import annotations

import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ── Trainer schemas ────────────────────────────────────────────────────────────
class TrainerCreateRequest(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=100)
    phone: str | None = Field(default=None, pattern=r"^\+?[1-9]\d{9,14}$")
    specialties: list[str] = []
    bio: str | None = None
    certifications: list[str] = []
    available_slots: dict = {}


class TrainerUpdateRequest(BaseModel):
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    specialties: list[str] | None = None
    bio: str | None = None
    certifications: list[str] | None = None
    available_slots: dict | None = None
    is_active: bool | None = None


class AssignmentCreateRequest(BaseModel):
    start_date: datetime.date
    end_date: datetime.date | None = None
    notes: str | None = None


# ── Response schemas ───────────────────────────────────────────────────────────
class MemberBasicResponse(BaseModel):
    id: str
    first_name: str
    last_name: str
    phone: str | None = None
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class AssignmentResponse(BaseModel):
    id: str
    trainer_id: str
    member_id: str
    start_date: datetime.date
    end_date: datetime.date | None = None
    notes: str | None = None
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class TrainerResponse(BaseModel):
    id: str
    user_id: str
    gym_id: str
    first_name: str
    last_name: str
    specialties: list[str]
    bio: str | None = None
    certifications: list[str]
    available_slots: dict
    is_active: bool
    assigned_member_count: int = 0

    model_config = ConfigDict(from_attributes=True)


class TrainerDetailResponse(TrainerResponse):
    assigned_members: list[MemberBasicResponse] = []


class TrainerListResponse(BaseModel):
    items: list[TrainerResponse]
    total: int
    page: int
    page_size: int


class TrainingSessionResponse(BaseModel):
    id: str
    trainer_id: str
    member_id: str
    scheduled_at: datetime.datetime
    duration_minutes: int
    status: str
    notes: str | None = None
    feedback_rating: int | None = None
    feedback_note: str | None = None

    model_config = ConfigDict(from_attributes=True)


class TrainingSessionListResponse(BaseModel):
    items: list[TrainingSessionResponse]
    total: int
    page: int
    page_size: int
