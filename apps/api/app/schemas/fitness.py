from pydantic import BaseModel
from app.models.fitness import ExerciseType, MealType

class WorkoutExerciseResponse(BaseModel):
    id: str
    name: str
    exercise_type: ExerciseType
    sets: int | None
    reps: int | None
    weight_kg: float | None
    rest_seconds: int | None
    notes: str | None
    video_url: str | None

    class Config:
        from_attributes = True

class WorkoutPlanResponse(BaseModel):
    id: str
    name: str
    description: str | None
    exercises: list[WorkoutExerciseResponse]

    class Config:
        from_attributes = True

class DietMealResponse(BaseModel):
    id: str
    name: str
    meal_type: MealType
    description: str | None
    calories: int | None
    protein_g: float | None
    carbs_g: float | None
    fat_g: float | None

    class Config:
        from_attributes = True

class DietPlanResponse(BaseModel):
    id: str
    daily_calorie_target: int | None
    protein_grams: float | None
    carbs_grams: float | None
    fat_grams: float | None
    meals: list[DietMealResponse]

    class Config:
        from_attributes = True
