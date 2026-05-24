import enum
import uuid
from typing import Any

from sqlalchemy import JSON, Boolean, Date, Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


# ── Gym ───────────────────────────────────────────────────────────────────────
class Gym(Base):
    __tablename__ = "gyms"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    owner_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    settings: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    members: Mapped[list["Member"]] = relationship("Member", back_populates="gym", lazy="noload")
    trainers: Mapped[list["Trainer"]] = relationship("Trainer", back_populates="gym", lazy="noload")

    def __repr__(self) -> str:
        return f"<Gym {self.name}>"


# ── Member ────────────────────────────────────────────────────────────────────
class Gender(str, enum.Enum):
    MALE = "male"
    FEMALE = "female"
    OTHER = "other"
    PREFER_NOT_TO_SAY = "prefer_not_to_say"


class Member(Base):
    __tablename__ = "members"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    gym_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    date_of_birth: Mapped[str | None] = mapped_column(Date, nullable=True)
    gender: Mapped[Gender | None] = mapped_column(Enum(Gender, name="gender"), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    emergency_contact_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    emergency_contact_phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    profile_photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    health_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    preferred_language: Mapped[str | None] = mapped_column(String(10), nullable=True, default="en")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # ── Relationships ─────────────────────────────────────────────────────────
    user: Mapped["User"] = relationship("User", back_populates="member_profile", lazy="noload")  # type: ignore[name-defined]
    gym: Mapped["Gym"] = relationship("Gym", back_populates="members", lazy="noload")
    subscriptions: Mapped[list["MemberSubscription"]] = relationship(  # type: ignore[name-defined]
        "MemberSubscription", back_populates="member", lazy="noload"
    )
    attendance_records: Mapped[list["Attendance"]] = relationship(  # type: ignore[name-defined]
        "Attendance", back_populates="member", lazy="noload"
    )
    trainer_assignments: Mapped[list["TrainerAssignment"]] = relationship(
        "TrainerAssignment", back_populates="member", lazy="noload"
    )
    workout_plans: Mapped[list["WorkoutPlan"]] = relationship(  # type: ignore[name-defined]
        "WorkoutPlan", back_populates="member", lazy="noload"
    )
    diet_plans: Mapped[list["DietPlan"]] = relationship(  # type: ignore[name-defined]
        "DietPlan", back_populates="member", lazy="noload"
    )

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"

    def __repr__(self) -> str:
        return f"<Member {self.full_name}>"


# ── Trainer ───────────────────────────────────────────────────────────────────
class Trainer(Base):
    __tablename__ = "trainers"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    gym_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("gyms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    specialties: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    certifications: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    available_slots: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="trainer_profile", lazy="noload")  # type: ignore[name-defined]
    gym: Mapped["Gym"] = relationship("Gym", back_populates="trainers", lazy="noload")
    assignments: Mapped[list["TrainerAssignment"]] = relationship(
        "TrainerAssignment", back_populates="trainer", lazy="noload"
    )
    sessions: Mapped[list["TrainingSession"]] = relationship(  # type: ignore[name-defined]
        "TrainingSession", back_populates="trainer", lazy="noload"
    )

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"

    def __repr__(self) -> str:
        return f"<Trainer {self.full_name}>"


# ── Trainer Assignment ────────────────────────────────────────────────────────
class TrainerAssignment(Base):
    __tablename__ = "trainer_assignments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    trainer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("trainers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    member_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    start_date: Mapped[str] = mapped_column(Date, nullable=False)
    end_date: Mapped[str | None] = mapped_column(Date, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    trainer: Mapped["Trainer"] = relationship("Trainer", back_populates="assignments")
    member: Mapped["Member"] = relationship("Member", back_populates="trainer_assignments")

    def __repr__(self) -> str:
        return f"<TrainerAssignment trainer={self.trainer_id} member={self.member_id}>"
