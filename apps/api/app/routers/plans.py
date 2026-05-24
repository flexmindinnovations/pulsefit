from __future__ import annotations

import uuid
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_admin
from app.models.subscription import SubscriptionPlan, Currency
from app.models.user import User

router = APIRouter(prefix="/plans", tags=["Plans"])

class SubscriptionPlanCreate(BaseModel):
    name: str
    description: str | None = None
    duration_days: int
    price: float
    currency: Currency = Currency.INR
    features: list[str] = []
    max_sessions_per_week: int | None = None
    is_active: bool = True
    sort_order: int = 0

class SubscriptionPlanUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    duration_days: int | None = None
    price: float | None = None
    currency: Currency | None = None
    features: list[str] | None = None
    max_sessions_per_week: int | None = None
    is_active: bool | None = None
    sort_order: int | None = None

class SubscriptionPlanResponse(BaseModel):
    id: str
    gym_id: str
    name: str
    description: str | None = None
    duration_days: int
    price: float
    currency: str
    features: list[str]
    max_sessions_per_week: int | None = None
    is_active: bool
    sort_order: int

    model_config = {"from_attributes": True}

@router.get(
    "",
    response_model=list[SubscriptionPlanResponse],
    summary="Get all subscription plans for current gym",
)
async def get_plans(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[SubscriptionPlanResponse]:
    if not current_user.gym_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is not associated with a gym",
        )
    stmt = select(SubscriptionPlan).where(
        SubscriptionPlan.gym_id == current_user.gym_id
    ).order_by(SubscriptionPlan.sort_order.asc())
    
    res = await db.execute(stmt)
    return list(res.scalars().all())

@router.post(
    "",
    response_model=SubscriptionPlanResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new subscription plan",
)
async def create_plan(
    payload: SubscriptionPlanCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> SubscriptionPlanResponse:
    if not current_user.gym_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is not associated with a gym",
        )
    new_plan = SubscriptionPlan(
        id=str(uuid.uuid4()),
        gym_id=current_user.gym_id,
        name=payload.name,
        description=payload.description,
        duration_days=payload.duration_days,
        price=payload.price,
        currency=payload.currency,
        features=payload.features,
        max_sessions_per_week=payload.max_sessions_per_week,
        is_active=payload.is_active,
        sort_order=payload.sort_order,
    )
    db.add(new_plan)
    await db.commit()
    await db.refresh(new_plan)
    return SubscriptionPlanResponse.model_validate(new_plan)

@router.put(
    "/{plan_id}",
    response_model=SubscriptionPlanResponse,
    summary="Update a subscription plan",
)
async def update_plan(
    plan_id: str,
    payload: SubscriptionPlanUpdate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> SubscriptionPlanResponse:
    if not current_user.gym_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is not associated with a gym",
        )
    stmt = select(SubscriptionPlan).where(
        SubscriptionPlan.id == plan_id,
        SubscriptionPlan.gym_id == current_user.gym_id
    )
    res = await db.execute(stmt)
    plan = res.scalar_one_or_none()
    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription plan not found",
        )
    
    update_data = payload.model_dump(exclude_unset=True)
    for k, v in update_data.items():
        setattr(plan, k, v)
        
    db.add(plan)
    await db.commit()
    await db.refresh(plan)
    return SubscriptionPlanResponse.model_validate(plan)

@router.delete(
    "/{plan_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete a subscription plan",
)
async def delete_plan(
    plan_id: str,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    if not current_user.gym_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is not associated with a gym",
        )
    stmt = select(SubscriptionPlan).where(
        SubscriptionPlan.id == plan_id,
        SubscriptionPlan.gym_id == current_user.gym_id
    )
    res = await db.execute(stmt)
    plan = res.scalar_one_or_none()
    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription plan not found",
        )
    
    await db.delete(plan)
    await db.commit()
    return {"status": "ok", "message": "Subscription plan deleted successfully"}
