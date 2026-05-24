import enum
import uuid

from sqlalchemy import Boolean, Enum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


# ── Exercise Types ─────────────────────────────────────────────────────────────
class ExerciseType(str, enum.Enum):
    STRENGTH = "strength"
    CARDIO = "cardio"
    FLEXIBILITY = "flexibility"
    HIIT = "hiit"
    YOGA = "yoga"
    SPORT = "sport"


class MealType(str, enum.Enum):
    BREAKFAST = "breakfast"
    LUNCH = "lunch"
    DINNER = "dinner"
    PRE_WORKOUT = "pre_workout"
    POST_WORKOUT = "post_workout"
    SNACK = "snack"


# ── Workout Plan ──────────────────────────────────────────────────────────────
class WorkoutPlan(Base):
    """
    A complete personalized workout plan assigned to a member.
    Contains multiple Exercise entries ordered by index.
    """

    __tablename__ = "workout_plans"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    member_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    trainer_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("trainers.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    goal: Mapped[str | None] = mapped_column(String(255), nullable=True)
    weeks_duration: Mapped[int | None] = mapped_column(Integer, nullable=True)
    days_per_week: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    member: Mapped["Member"] = relationship("Member", back_populates="workout_plans", lazy="noload")  # type: ignore[name-defined]
    trainer: Mapped["Trainer | None"] = relationship("Trainer", lazy="noload")  # type: ignore[name-defined]
    exercises: Mapped[list["Exercise"]] = relationship(
        "Exercise",
        back_populates="workout_plan",
        lazy="noload",
        order_by="Exercise.order_index",
        cascade="all, delete-orphan",
    )

    def __repr__(self) -> str:
        return f"<WorkoutPlan {self.name}>"


# ── Exercise ──────────────────────────────────────────────────────────────────
class Exercise(Base):
    __tablename__ = "exercises"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    workout_plan_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("workout_plans.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    exercise_type: Mapped[ExerciseType] = mapped_column(
        Enum(ExerciseType, name="exercise_type"), nullable=False, default=ExerciseType.STRENGTH
    )
    # Strength fields
    sets: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reps: Mapped[int | None] = mapped_column(Integer, nullable=True)
    weight_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Cardio fields
    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    distance_meters: Mapped[float | None] = mapped_column(Float, nullable=True)
    target_heart_rate: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Common
    rest_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True, default=60)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    video_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    workout_plan: Mapped["WorkoutPlan"] = relationship(
        "WorkoutPlan", back_populates="exercises", lazy="noload"
    )

    def __repr__(self) -> str:
        return f"<Exercise {self.name} [{self.exercise_type}]>"


# ── Diet Plan ─────────────────────────────────────────────────────────────────
class DietPlan(Base):
    __tablename__ = "diet_plans"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    member_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("members.id", ondelete="CASCADE"), nullable=False, index=True
    )
    trainer_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("trainers.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    calories_target: Mapped[int | None] = mapped_column(Integer, nullable=True)
    protein_g: Mapped[float | None] = mapped_column(Float, nullable=True)
    carbs_g: Mapped[float | None] = mapped_column(Float, nullable=True)
    fat_g: Mapped[float | None] = mapped_column(Float, nullable=True)
    water_ml: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    dietary_restrictions: Mapped[str | None] = mapped_column(String(500), nullable=True)

    member: Mapped["Member"] = relationship("Member", back_populates="diet_plans", lazy="noload")  # type: ignore[name-defined]
    trainer: Mapped["Trainer | None"] = relationship("Trainer", lazy="noload")  # type: ignore[name-defined]
    meals: Mapped[list["Meal"]] = relationship(
        "Meal",
        back_populates="diet_plan",
        lazy="noload",
        cascade="all, delete-orphan",
    )

    def __repr__(self) -> str:
        return f"<DietPlan {self.name} {self.calories_target}kcal>"


# ── Meal ──────────────────────────────────────────────────────────────────────
class Meal(Base):
    __tablename__ = "meals"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    diet_plan_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("diet_plans.id", ondelete="CASCADE"), nullable=False, index=True
    )
    meal_type: Mapped[MealType] = mapped_column(Enum(MealType, name="meal_type"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    calories: Mapped[int | None] = mapped_column(Integer, nullable=True)
    protein_g: Mapped[float | None] = mapped_column(Float, nullable=True)
    carbs_g: Mapped[float | None] = mapped_column(Float, nullable=True)
    fat_g: Mapped[float | None] = mapped_column(Float, nullable=True)
    recipe_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    diet_plan: Mapped["DietPlan"] = relationship("DietPlan", back_populates="meals", lazy="noload")

    def __repr__(self) -> str:
        return f"<Meal {self.name} [{self.meal_type}]>"
