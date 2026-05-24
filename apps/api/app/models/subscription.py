import datetime
import enum
import uuid

from sqlalchemy import JSON, Boolean, Date, Enum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Currency(str, enum.Enum):
    INR = "INR"
    USD = "USD"


class SubscriptionStatus(str, enum.Enum):
    ACTIVE = "active"
    EXPIRED = "expired"
    CANCELLED = "cancelled"
    PAUSED = "paused"
    PENDING = "pending"


# ── Subscription Plan (template) ──────────────────────────────────────────────
class SubscriptionPlan(Base):
    """
    Reusable plan template created by gym admin.
    e.g. "Monthly Gold — ₹1,500 — 30 days"
    """

    __tablename__ = "subscription_plans"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    gym_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    duration_days: Mapped[int] = mapped_column(Integer, nullable=False)
    price: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[Currency] = mapped_column(
        Enum(Currency, name="currency"), nullable=False, default=Currency.INR
    )
    # Flexible feature list: ["pool_access", "personal_trainer", "diet_plan"]
    features: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    max_sessions_per_week: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    subscriptions: Mapped[list["MemberSubscription"]] = relationship(
        "MemberSubscription", back_populates="plan", lazy="noload"
    )

    def __repr__(self) -> str:
        return f"<SubscriptionPlan {self.name} ₹{self.price}>"


# ── Member Subscription (instance) ────────────────────────────────────────────
class MemberSubscription(Base):
    """
    A specific subscription instance for a member.
    Linked to a SubscriptionPlan and a Payment.
    """

    __tablename__ = "member_subscriptions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    member_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    plan_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("subscription_plans.id"), nullable=False
    )
    payment_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("payments.id"), nullable=True
    )
    start_date: Mapped[datetime.date] = mapped_column(Date, nullable=False)
    end_date: Mapped[datetime.date] = mapped_column(Date, nullable=False, index=True)
    status: Mapped[SubscriptionStatus] = mapped_column(
        Enum(SubscriptionStatus, name="subscription_status"),
        nullable=False,
        default=SubscriptionStatus.PENDING,
        index=True,
    )
    auto_renew: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    member: Mapped["Member"] = relationship("Member", back_populates="subscriptions", lazy="noload")  # type: ignore[name-defined]
    plan: Mapped["SubscriptionPlan"] = relationship(
        "SubscriptionPlan", back_populates="subscriptions", lazy="noload"
    )
    payment: Mapped["Payment | None"] = relationship(  # type: ignore[name-defined]
        "Payment", back_populates="subscription", lazy="noload", foreign_keys=[payment_id]
    )

    def __repr__(self) -> str:
        return f"<MemberSubscription member={self.member_id} status={self.status}>"
