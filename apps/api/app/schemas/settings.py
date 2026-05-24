from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class GymSettingsUpdate(BaseModel):
    name: str | None = None
    address: str | None = None
    phone: str | None = None
    email: str | None = None
    logo_url: str | None = None
    # Settings JSON fields
    gstin: str | None = None
    timezone: str | None = None
    currency: str | None = None
    qr_refresh_interval: int | None = None
    session_timeout_minutes: int | None = None
    membership_plans: list[dict] | None = None
    razorpay_key_id: str | None = None
    whatsapp_phone_number_id: str | None = None
    operating_hours: dict | None = None


class GymSettingsResponse(BaseModel):
    id: str
    name: str
    address: str | None = None
    phone: str | None = None
    email: str | None = None
    logo_url: str | None = None
    settings: dict  # raw JSON blob — frontend parses it

    model_config = ConfigDict(from_attributes=True)
