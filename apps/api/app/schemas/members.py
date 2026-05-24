import datetime

from pydantic import BaseModel

from app.models.member import Gender
from app.models.subscription import SubscriptionStatus


class TrainerBasicResponse(BaseModel):
    id: str
    first_name: str
    last_name: str
    specialties: list[str]
    bio: str | None
    certifications: list[str]

    model_config = {"from_attributes": True}


class SubscriptionBasicResponse(BaseModel):
    id: str
    plan_id: str
    plan_name: str
    start_date: datetime.date
    end_date: datetime.date
    status: SubscriptionStatus
    auto_renew: bool

    model_config = {"from_attributes": True}


class MemberProfileResponse(BaseModel):
    id: str
    first_name: str
    last_name: str
    phone: str | None
    date_of_birth: datetime.date | None
    gender: Gender | None
    address: str | None
    emergency_contact_name: str | None
    emergency_contact_phone: str | None
    profile_photo_url: str | None
    health_notes: str | None
    is_active: bool

    model_config = {"from_attributes": True}


class MemberHomeResponse(BaseModel):
    member: MemberProfileResponse
    active_subscription: SubscriptionBasicResponse | None = None
    days_left: int | None = None
    assigned_trainer: TrainerBasicResponse | None = None
    qr_token: str | None = None

    model_config = {"from_attributes": True}


class MemberCreateRequest(BaseModel):
    first_name: str
    last_name: str
    email: str | None = None
    phone: str
    preferred_language: str = "en"
    health_notes: str | None = None
    is_active: bool = True


class MemberUpdateRequest(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    email: str | None = None
    phone: str | None = None
    preferred_language: str | None = None
    health_notes: str | None = None
    is_active: bool | None = None


class MemberResponse(BaseModel):
    id: str
    user_id: str
    gym_id: str
    first_name: str
    last_name: str
    email: str | None = None
    phone: str
    preferred_language: str | None = "en"
    health_notes: str | None = None
    is_active: bool
    created_at: datetime.datetime | None = None
    updated_at: datetime.datetime | None = None

    model_config = {"from_attributes": True}
