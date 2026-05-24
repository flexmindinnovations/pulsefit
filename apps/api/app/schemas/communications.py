from __future__ import annotations

import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.communications import CommChannel, CommStatus, TriggerType


# ── Rule schemas ───────────────────────────────────────────────────────────────
class CommunicationRuleCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    trigger_type: TriggerType
    trigger_value: int = Field(default=7, ge=1)
    channel: CommChannel
    template_key: str = Field(min_length=1, max_length=100)
    is_active: bool = True


class CommunicationRuleUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    trigger_type: TriggerType | None = None
    trigger_value: int | None = Field(default=None, ge=1)
    channel: CommChannel | None = None
    template_key: str | None = Field(default=None, min_length=1, max_length=100)
    is_active: bool | None = None


class CommunicationRuleResponse(BaseModel):
    id: str
    gym_id: str
    name: str
    trigger_type: TriggerType
    trigger_value: int
    channel: CommChannel
    template_key: str
    is_active: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class CommunicationRuleListResponse(BaseModel):
    items: list[CommunicationRuleResponse]
    total: int
    page: int
    page_size: int


# ── Template schemas ───────────────────────────────────────────────────────────
class MessageTemplateCreate(BaseModel):
    key: str = Field(min_length=1, max_length=100)
    language: str = Field(default="en", min_length=2, max_length=5)
    title: str = Field(min_length=1, max_length=255)
    body_template: str = Field(min_length=1)


class MessageTemplateUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    body_template: str | None = Field(default=None, min_length=1)
    language: str | None = Field(default=None, min_length=2, max_length=5)


class MessageTemplateResponse(BaseModel):
    id: str
    gym_id: str
    key: str
    language: str
    title: str
    body_template: str
    created_at: datetime.datetime
    updated_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class MessageTemplateListResponse(BaseModel):
    items: list[MessageTemplateResponse]
    total: int
    page: int
    page_size: int


# ── Log schemas ────────────────────────────────────────────────────────────────
class CommunicationLogResponse(BaseModel):
    id: str
    gym_id: str
    member_id: str
    rule_id: str | None = None
    channel: CommChannel
    status: CommStatus
    payload_snapshot: dict
    failure_reason: str | None = None
    created_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class CommunicationLogListResponse(BaseModel):
    items: list[CommunicationLogResponse]
    total: int
    page: int
    page_size: int


# ── Send schemas ───────────────────────────────────────────────────────────────
class ManualSendRequest(BaseModel):
    member_id: str
    channel: CommChannel
    template_key: str
    language: str = "en"


class ManualSendResponse(BaseModel):
    log_id: str
    status: CommStatus
    message: str
