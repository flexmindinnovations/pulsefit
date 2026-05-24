import enum
import uuid
from typing import Any

from sqlalchemy import JSON, Boolean, Enum, ForeignKey, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class TriggerType(str, enum.Enum):
    EXPIRY_DAYS = "expiry_days"
    ATTENDANCE_GAP = "attendance_gap"
    BIRTHDAY = "birthday"
    MANUAL = "manual"


class CommChannel(str, enum.Enum):
    WHATSAPP = "whatsapp"
    EMAIL = "email"
    PUSH = "push"
    SMS = "sms"


class CommStatus(str, enum.Enum):
    SENT = "sent"
    FAILED = "failed"
    PENDING = "pending"


# ── Communication Rule ────────────────────────────────────────────────────────
class CommunicationRule(Base):
    """Automation rules that trigger messages based on events."""

    __tablename__ = "communication_rules"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    gym_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    trigger_type: Mapped[TriggerType] = mapped_column(
        Enum(TriggerType, name="trigger_type"), nullable=False
    )
    trigger_value: Mapped[int] = mapped_column(Integer, nullable=False, default=7)
    channel: Mapped[CommChannel] = mapped_column(
        Enum(CommChannel, name="comm_channel"), nullable=False
    )
    template_key: Mapped[str] = mapped_column(String(100), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    logs: Mapped[list["CommunicationLog"]] = relationship(
        "CommunicationLog", back_populates="rule", lazy="noload"
    )

    def __repr__(self) -> str:
        return f"<CommunicationRule {self.name} [{self.trigger_type}]>"


# ── Message Template ──────────────────────────────────────────────────────────
class MessageTemplate(Base):
    """Jinja2-style message templates per language."""

    __tablename__ = "message_templates"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    gym_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    key: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    language: Mapped[str] = mapped_column(String(5), nullable=False, default="en")
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body_template: Mapped[str] = mapped_column(Text, nullable=False)

    def __repr__(self) -> str:
        return f"<MessageTemplate key={self.key} lang={self.language}>"


# ── Communication Log ──────────────────────────────────────────────────────────
class CommunicationLog(Base):
    """Audit log of every message sent or attempted."""

    __tablename__ = "communication_logs"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    gym_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    member_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    rule_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("communication_rules.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    channel: Mapped[CommChannel] = mapped_column(
        Enum(CommChannel, name="comm_channel"),
        nullable=False,
    )
    status: Mapped[CommStatus] = mapped_column(
        Enum(CommStatus, name="comm_status"),
        nullable=False,
        default=CommStatus.PENDING,
        index=True,
    )
    payload_snapshot: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    failure_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    rule: Mapped["CommunicationRule | None"] = relationship(
        "CommunicationRule", back_populates="logs", lazy="noload"
    )
    member: Mapped["Member"] = relationship(  # type: ignore[name-defined]  # noqa: F821
        "Member", lazy="noload"
    )

    def __repr__(self) -> str:
        return f"<CommunicationLog member={self.member_id} channel={self.channel} [{self.status}]>"
