"""
Settings Router — gym configuration management.

GET  /settings  — Return current gym settings
PUT  /settings  — Update gym fields + merge settings JSON
"""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.member import Gym
from app.models.user import User
from app.schemas.settings import GymSettingsResponse, GymSettingsUpdate

router = APIRouter(prefix="/settings", tags=["Settings"])

# Fields stored in the Gym.settings JSON column
_JSON_SETTINGS_FIELDS = {
    "gstin",
    "timezone",
    "currency",
    "qr_refresh_interval",
    "session_timeout_minutes",
    "membership_plans",
    "razorpay_key_id",
    "whatsapp_phone_number_id",
    "operating_hours",
}

# Direct columns on the Gym model
_GYM_COLUMN_FIELDS = {"name", "address", "phone", "email", "logo_url"}


async def _get_gym(gym_id: str, db: AsyncSession) -> Gym:
    stmt = select(Gym).where(Gym.id == gym_id)
    res = await db.execute(stmt)
    gym = res.scalar_one_or_none()
    if not gym:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Gym not found",
        )
    return gym


@router.get(
    "",
    response_model=GymSettingsResponse,
    summary="Get current gym settings",
)
async def get_settings(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> GymSettingsResponse:
    if not current_user.gym_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is not associated with a gym",
        )
    gym = await _get_gym(current_user.gym_id, db)
    return GymSettingsResponse.model_validate(gym)


@router.put(
    "",
    response_model=GymSettingsResponse,
    summary="Update gym settings (merges JSON settings)",
)
async def update_settings(
    payload: GymSettingsUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> GymSettingsResponse:
    if not current_user.gym_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is not associated with a gym",
        )

    gym = await _get_gym(current_user.gym_id, db)

    update_data = payload.model_dump(exclude_none=True)

    # Update direct Gym columns
    for field in _GYM_COLUMN_FIELDS:
        if field in update_data:
            setattr(gym, field, update_data[field])

    # Merge JSON settings (don't overwrite entire blob)
    settings_updates: dict[str, Any] = {}
    for field in _JSON_SETTINGS_FIELDS:
        if field in update_data:
            settings_updates[field] = update_data[field]

    if settings_updates:
        current_settings = dict(gym.settings or {})
        current_settings.update(settings_updates)
        gym.settings = current_settings

    db.add(gym)
    await db.commit()
    await db.refresh(gym)

    return GymSettingsResponse.model_validate(gym)
