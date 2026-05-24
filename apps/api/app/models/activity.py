import datetime
import enum
import uuid
from typing import TYPE_CHECKING, Any

from sqlalchemy import JSON, DateTime, Enum, Float, ForeignKey, Integer, String, Text, Date, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.member import Member, Trainer
    from app.models.subscription import MemberSubscription


# ── Attendance ────────────────────────────────────────────────────────────────
class AttendanceMethod(str, enum.Enum):
    QR = "qr"
    MANUAL = "manual"
    BIOMETRIC = "biometric"


class Attendance(Base):
    __tablename__ = "attendance"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    member_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    gym_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    check_in_time: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, index=True
    )
    check_out_time: Mapped[datetime.datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    method: Mapped[AttendanceMethod] = mapped_column(
        Enum(AttendanceMethod, name="attendance_method"),
        nullable=False,
        default=AttendanceMethod.QR,
    )
    qr_token_used: Mapped[str | None] = mapped_column(String(64), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    member: Mapped["Member"] = relationship(
        "Member", back_populates="attendance_records", lazy="noload"
    )

    def __repr__(self) -> str:
        return f"<Attendance member={self.member_id} in={self.check_in_time}>"


# ── Payment ───────────────────────────────────────────────────────────────────
class PaymentStatus(str, enum.Enum):
    PENDING = "pending"
    COMPLETED = "completed"
    FAILED = "failed"
    REFUNDED = "refunded"
    PARTIALLY_REFUNDED = "partially_refunded"


class PaymentGateway(str, enum.Enum):
    RAZORPAY = "razorpay"
    CASHFREE = "cashfree"
    MANUAL = "manual"


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    member_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    status: Mapped[PaymentStatus] = mapped_column(
        Enum(PaymentStatus, name="payment_status"),
        nullable=False,
        default=PaymentStatus.PENDING,
        index=True,
    )
    gateway: Mapped[PaymentGateway] = mapped_column(
        Enum(PaymentGateway, name="payment_gateway"), nullable=False
    )
    # Gateway-specific IDs
    gateway_order_id: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    gateway_payment_id: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    gateway_signature: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Webhook idempotency — prevents duplicate processing
    idempotency_key: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    webhook_received_at: Mapped[datetime.datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    webhook_payload: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    # Invoice
    invoice_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    member: Mapped["Member"] = relationship("Member", lazy="noload")
    subscription: Mapped["MemberSubscription | None"] = relationship(
        "MemberSubscription",
        back_populates="payment",
        lazy="noload",
        foreign_keys="MemberSubscription.payment_id",
    )

    def __repr__(self) -> str:
        return f"<Payment ₹{self.amount} {self.status} via {self.gateway}>"


# ── Training Session ──────────────────────────────────────────────────────────
class SessionStatus(str, enum.Enum):
    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    NO_SHOW = "no_show"


class TrainingSession(Base):
    __tablename__ = "training_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    trainer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("trainers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    member_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    scheduled_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, index=True
    )
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    status: Mapped[SessionStatus] = mapped_column(
        Enum(SessionStatus, name="session_status"),
        nullable=False,
        default=SessionStatus.SCHEDULED,
        index=True,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    feedback_rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    feedback_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    trainer: Mapped["Trainer"] = relationship("Trainer", back_populates="sessions", lazy="noload")
    member: Mapped["Member"] = relationship("Member", lazy="noload")

    def __repr__(self) -> str:
        return f"<TrainingSession {self.scheduled_at} {self.status}>"


# ── Notification ──────────────────────────────────────────────────────────────
class NotificationType(str, enum.Enum):
    PAYMENT_DUE = "payment_due"
    SUBSCRIPTION_EXPIRY = "subscription_expiry"
    SUBSCRIPTION_ACTIVATED = "subscription_activated"
    ATTENDANCE_CONFIRMATION = "attendance_confirmation"
    WORKOUT_REMINDER = "workout_reminder"
    SESSION_REMINDER = "session_reminder"
    WELCOME = "welcome"
    CUSTOM = "custom"


class NotificationChannel(str, enum.Enum):
    WHATSAPP = "whatsapp"
    PUSH = "push"
    SMS = "sms"
    EMAIL = "email"


class NotificationStatus(str, enum.Enum):
    PENDING = "pending"
    SENT = "sent"
    FAILED = "failed"
    DELIVERED = "delivered"


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    member_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    type: Mapped[NotificationType] = mapped_column(
        Enum(NotificationType, name="notification_type"), nullable=False, index=True
    )
    channel: Mapped[NotificationChannel] = mapped_column(
        Enum(NotificationChannel, name="notification_channel"), nullable=False
    )
    status: Mapped[NotificationStatus] = mapped_column(
        Enum(NotificationStatus, name="notification_status"),
        nullable=False,
        default=NotificationStatus.PENDING,
        index=True,
    )
    template_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    sent_at: Mapped[datetime.datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    retry_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    def __repr__(self) -> str:
        return f"<Notification {self.type} via {self.channel} [{self.status}]>"


# ── Class Schedule ───────────────────────────────────────────────────────────
class ClassSchedule(Base):
    __tablename__ = "class_schedules"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    trainer_name: Mapped[str] = mapped_column(String(255), nullable=False)
    date: Mapped[datetime.date] = mapped_column(Date, nullable=False, index=True)
    start_time: Mapped[str] = mapped_column(String(10), nullable=False)  # Format: "HH:MM"
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=45)
    max_capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()"), nullable=False
    )

    bookings: Mapped[list["Booking"]] = relationship(
        "Booking",
        back_populates="class_schedule",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return f"<ClassSchedule {self.name} on {self.date} at {self.start_time}>"


# ── Booking ──────────────────────────────────────────────────────────────────
class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    class_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("class_schedules.id", ondelete="CASCADE"), nullable=False, index=True
    )
    member_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()"), nullable=False
    )

    class_schedule: Mapped["ClassSchedule"] = relationship("ClassSchedule", back_populates="bookings", lazy="noload")
    member: Mapped["Member"] = relationship("Member", lazy="noload")

    def __repr__(self) -> str:
        return f"<Booking class={self.class_id} member={self.member_id}>"
