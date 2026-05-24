import datetime
from pydantic import BaseModel

class ClassScheduleCreate(BaseModel):
    name: str
    trainer_name: str
    date: datetime.date
    start_time: str
    duration_minutes: int
    max_capacity: int

class BookingResponse(BaseModel):
    id: str
    class_id: str
    member_id: str
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class ClassScheduleResponse(BaseModel):
    id: str
    name: str
    trainer_name: str
    date: datetime.date
    start_time: str
    duration_minutes: int
    max_capacity: int
    bookings: list[BookingResponse] = []
    user_booked: bool = False

    class Config:
        from_attributes = True
