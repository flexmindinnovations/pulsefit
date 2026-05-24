import datetime

from pydantic import BaseModel, Field

from app.models.activity import AttendanceMethod


class QRTokenResponse(BaseModel):
    qr_token: str
    expires_in: int
    refresh_interval: int = 15


class QRVerifyRequest(BaseModel):
    qr_token: str


class QRVerifyResponse(BaseModel):
    verified: bool
    message: str
    member_id: str | None = None
    member_name: str | None = None
    check_in_time: datetime.datetime | None = None
    check_out_time: datetime.datetime | None = None


class AttendanceRecordResponse(BaseModel):
    id: str
    member_id: str
    check_in_time: datetime.datetime
    check_out_time: datetime.datetime | None
    method: AttendanceMethod
    notes: str | None

    model_config = {"from_attributes": True}


class PeakHourEntry(BaseModel):
    hour: int = Field(..., description="Hour of day (0-23)")
    count: int = Field(..., description="Number of check-ins during this hour")
    percentage: float = Field(..., description="Percentage of total day check-ins")


class PeakHoursResponse(BaseModel):
    peak_hours: list[PeakHourEntry]


class MemberBasicInfo(BaseModel):
    id: str
    first_name: str
    last_name: str
    phone: str | None = None
    preferred_language: str | None = "en"

    model_config = {"from_attributes": True}


class AttendanceHistoryRecordResponse(BaseModel):
    id: str
    member_id: str
    check_in_time: datetime.datetime
    check_out_time: datetime.datetime | None
    method: AttendanceMethod
    notes: str | None = None
    member: MemberBasicInfo

    model_config = {"from_attributes": True}


class AttendanceHistoryListResponse(BaseModel):
    records: list[AttendanceHistoryRecordResponse]
    total: int


class ManualAttendanceCreateRequest(BaseModel):
    member_id: str
    method: str = "Manual"
    notes: str | None = None
