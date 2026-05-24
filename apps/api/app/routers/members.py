import datetime
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_staff
from app.models.member import Member, Trainer, TrainerAssignment
from app.models.fitness import WorkoutPlan, DietPlan
from app.models.subscription import MemberSubscription, SubscriptionPlan, SubscriptionStatus
from app.models.user import User, UserRole
from app.schemas.members import (
    MemberHomeResponse,
    MemberProfileResponse,
    SubscriptionBasicResponse,
    TrainerBasicResponse,
    MemberCreateRequest,
    MemberUpdateRequest,
    MemberResponse,
)
from app.schemas.fitness import WorkoutPlanResponse, DietPlanResponse

router = APIRouter(prefix="/members", tags=["Members"])


async def get_redis(request: Request) -> Any:
    return request.app.state.redis


@router.get(
    "/me",
    response_model=MemberHomeResponse,
    summary="Get unified home screen details for active member profile",
)
async def get_member_home(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Any = Depends(get_redis),
) -> MemberHomeResponse:
    # Verify user role
    if current_user.role != UserRole.MEMBER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is not registered as a gym member profile",
        )

    # 1. Fetch Member Profile
    member_stmt = select(Member).where(Member.user_id == current_user.id)
    member_res = await db.execute(member_stmt)
    member = member_res.scalar_one_or_none()

    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member profile details not found",
        )

    # 2. Fetch Active Subscription
    # Let's order by end_date desc to get the latest active
    sub_stmt = (
        select(MemberSubscription)
        .where(
            MemberSubscription.member_id == member.id,
            MemberSubscription.status == SubscriptionStatus.ACTIVE,
        )
        .order_by(MemberSubscription.end_date.desc())
        .limit(1)
    )

    sub_res = await db.execute(sub_stmt)
    active_sub_orm = sub_res.scalar_one_or_none()

    active_subscription = None
    days_left = None

    if active_sub_orm:
        # Load the plan name
        plan_stmt = select(SubscriptionPlan).where(SubscriptionPlan.id == active_sub_orm.plan_id)
        plan_res = await db.execute(plan_stmt)
        plan_orm = plan_res.scalar_one_or_none()
        plan_name = plan_orm.name if plan_orm else "Standard Plan"

        active_subscription = SubscriptionBasicResponse(
            id=active_sub_orm.id,
            plan_id=active_sub_orm.plan_id,
            plan_name=plan_name,
            start_date=active_sub_orm.start_date,
            end_date=active_sub_orm.end_date,
            status=active_sub_orm.status,
            auto_renew=active_sub_orm.auto_renew,
        )

        # Calculate days left
        today = datetime.date.today()
        if active_sub_orm.end_date >= today:
            days_left = (active_sub_orm.end_date - today).days
        else:
            days_left = 0

    # 3. Fetch Assigned Trainer
    trainer_assign_stmt = (
        select(TrainerAssignment)
        .where(
            TrainerAssignment.member_id == member.id,
            TrainerAssignment.is_active,
        )
        .limit(1)
    )
    assign_res = await db.execute(trainer_assign_stmt)
    assignment = assign_res.scalar_one_or_none()

    assigned_trainer = None
    if assignment:
        trainer_stmt = select(Trainer).where(Trainer.id == assignment.trainer_id)
        trainer_res = await db.execute(trainer_stmt)
        trainer = trainer_res.scalar_one_or_none()
        if trainer:
            assigned_trainer = TrainerBasicResponse(
                id=trainer.id,
                first_name=trainer.first_name,
                last_name=trainer.last_name,
                specialties=trainer.specialties,
                bio=trainer.bio,
                certifications=trainer.certifications,
            )

    # 4. Generate/Retrieve rotating QR token
    qr_key = f"qr_token:{member.id}"
    qr_token = await redis.get(qr_key)

    if not qr_token:
        # Generate new rotating QR hash
        qr_token = f"pf_{uuid.uuid4().hex[:16]}"
        # Store in Redis with a strict 15-second TTL
        await redis.setex(qr_key, 15, qr_token)
        # Store token-to-member mapping for validation
        await redis.setex(f"qr_verify:{qr_token}", 15, member.id)

    return MemberHomeResponse(
        member=MemberProfileResponse.model_validate(member),
        active_subscription=active_subscription,
        days_left=days_left,
        assigned_trainer=assigned_trainer,
        qr_token=qr_token,
    )


@router.get("/workout-plan", response_model=WorkoutPlanResponse)
async def get_workout_plan(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> WorkoutPlanResponse:
    if current_user.role != UserRole.MEMBER:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only members have workout plans")

    member_stmt = select(Member).where(Member.user_id == current_user.id)
    member_res = await db.execute(member_stmt)
    member = member_res.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member profile not found")

    plan_stmt = (
        select(WorkoutPlan)
        .options(selectinload(WorkoutPlan.exercises))
        .where(WorkoutPlan.member_id == member.id, WorkoutPlan.is_active)
        .limit(1)
    )
    plan_res = await db.execute(plan_stmt)
    plan = plan_res.scalar_one_or_none()
    
    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active workout plan assigned")
    return plan


@router.get("/diet-plan", response_model=DietPlanResponse)
async def get_diet_plan(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> DietPlanResponse:
    if current_user.role != UserRole.MEMBER:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only members have diet plans")

    member_stmt = select(Member).where(Member.user_id == current_user.id)
    member_res = await db.execute(member_stmt)
    member = member_res.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member profile not found")

    plan_stmt = (
        select(DietPlan)
        .options(selectinload(DietPlan.meals))
        .where(DietPlan.member_id == member.id, DietPlan.is_active)
        .limit(1)
    )
    plan_res = await db.execute(plan_stmt)
    plan = plan_res.scalar_one_or_none()
    
    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active diet plan assigned")

    return DietPlanResponse(
        id=plan.id,
        daily_calorie_target=plan.calories_target,
        protein_grams=plan.protein_g,
        carbs_grams=plan.carbs_g,
        fat_grams=plan.fat_g,
        meals=plan.meals
    )


# ── Staff CRUD operations ──────────────────────────────────────────────────────
@router.get("", response_model=list[MemberResponse], summary="List gym members (staff only)")
async def list_members(
    current_user: User = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
) -> list[MemberResponse]:
    stmt = (
        select(Member, User.email)
        .join(User, Member.user_id == User.id)
        .where(Member.gym_id == current_user.gym_id)
    )
    res = await db.execute(stmt)
    results = res.all()
    
    members_list = []
    for member_orm, email in results:
        members_list.append(
            MemberResponse(
                id=member_orm.id,
                user_id=member_orm.user_id,
                gym_id=member_orm.gym_id,
                first_name=member_orm.first_name,
                last_name=member_orm.last_name,
                email=email,
                phone=member_orm.phone or "",
                preferred_language=member_orm.preferred_language,
                health_notes=member_orm.health_notes,
                is_active=member_orm.is_active,
            )
        )
    return members_list


@router.get("/{member_id}", response_model=MemberResponse, summary="Get member details (staff only)")
async def get_member_detail(
    member_id: str,
    current_user: User = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
) -> MemberResponse:
    stmt = (
        select(Member, User.email)
        .join(User, Member.user_id == User.id)
        .where(Member.id == member_id, Member.gym_id == current_user.gym_id)
    )
    res = await db.execute(stmt)
    row = res.one_or_none()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")
    
    member_orm, email = row
    return MemberResponse(
        id=member_orm.id,
        user_id=member_orm.user_id,
        gym_id=member_orm.gym_id,
        first_name=member_orm.first_name,
        last_name=member_orm.last_name,
        email=email,
        phone=member_orm.phone or "",
        preferred_language=member_orm.preferred_language,
        health_notes=member_orm.health_notes,
        is_active=member_orm.is_active,
    )


@router.post("", response_model=MemberResponse, status_code=status.HTTP_201_CREATED, summary="Create a member (staff only)")
async def create_member(
    payload: MemberCreateRequest,
    current_user: User = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
) -> MemberResponse:
    email_addr = payload.email if payload.email else f"member_{payload.phone.replace('+', '').replace(' ', '')}@pulsefit.com"
    
    existing_stmt = select(User).where(User.email == email_addr)
    existing = (await db.execute(existing_stmt)).scalar_one_or_none()
    if existing:
        if not payload.email:
            email_addr = f"member_{uuid.uuid4().hex[:8]}_{payload.phone.replace('+', '').replace(' ', '')}@pulsefit.com"
        else:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A user with this email already exists",
            )

    from app.core.security import hash_password
    new_user = User(
        email=email_addr,
        phone=payload.phone,
        password_hash=hash_password("pulsefit123"),
        role=UserRole.MEMBER,
        gym_id=current_user.gym_id,
        is_active=payload.is_active,
        is_verified=True
    )
    db.add(new_user)
    await db.flush()

    new_member = Member(
        user_id=new_user.id,
        gym_id=current_user.gym_id,
        first_name=payload.first_name,
        last_name=payload.last_name,
        phone=payload.phone,
        preferred_language=payload.preferred_language,
        health_notes=payload.health_notes,
        is_active=payload.is_active,
    )
    db.add(new_member)
    await db.commit()
    await db.refresh(new_member)

    return MemberResponse(
        id=new_member.id,
        user_id=new_member.user_id,
        gym_id=new_member.gym_id,
        first_name=new_member.first_name,
        last_name=new_member.last_name,
        email=new_user.email,
        phone=new_member.phone or "",
        preferred_language=new_member.preferred_language,
        health_notes=new_member.health_notes,
        is_active=new_member.is_active,
    )


@router.put("/{member_id}", response_model=MemberResponse, summary="Update member profile (staff only)")
async def update_member(
    member_id: str,
    payload: MemberUpdateRequest,
    current_user: User = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
) -> MemberResponse:
    stmt = (
        select(Member)
        .where(Member.id == member_id, Member.gym_id == current_user.gym_id)
    )
    res = await db.execute(stmt)
    member_orm = res.scalar_one_or_none()
    if not member_orm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    user_stmt = select(User).where(User.id == member_orm.user_id)
    user_res = await db.execute(user_stmt)
    user_orm = user_res.scalar_one()

    update_data = payload.model_dump(exclude_none=True)
    
    if "first_name" in update_data:
        member_orm.first_name = update_data["first_name"]
    if "last_name" in update_data:
        member_orm.last_name = update_data["last_name"]
    if "phone" in update_data:
        member_orm.phone = update_data["phone"]
        user_orm.phone = update_data["phone"]
    if "preferred_language" in update_data:
        member_orm.preferred_language = update_data["preferred_language"]
    if "health_notes" in update_data:
        member_orm.health_notes = update_data["health_notes"]
    if "is_active" in update_data:
        member_orm.is_active = update_data["is_active"]
        user_orm.is_active = update_data["is_active"]

    if "email" in update_data and update_data["email"] != user_orm.email:
        email_check_stmt = select(User).where(User.email == update_data["email"])
        email_check = (await db.execute(email_check_stmt)).scalar_one_or_none()
        if email_check:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A user with this email already exists",
              )
        user_orm.email = update_data["email"]

    db.add(member_orm)
    db.add(user_orm)
    await db.commit()
    await db.refresh(member_orm)
    await db.refresh(user_orm)

    return MemberResponse(
        id=member_orm.id,
        user_id=member_orm.user_id,
        gym_id=member_orm.gym_id,
        first_name=member_orm.first_name,
        last_name=member_orm.last_name,
        email=user_orm.email,
        phone=member_orm.phone or "",
        preferred_language=member_orm.preferred_language,
        health_notes=member_orm.health_notes,
        is_active=member_orm.is_active,
    )


@router.delete("/{member_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Soft delete member (staff only)")
async def delete_member(
    member_id: str,
    current_user: User = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
) -> None:
    stmt = (
        select(Member)
        .where(Member.id == member_id, Member.gym_id == current_user.gym_id)
    )
    res = await db.execute(stmt)
    member_orm = res.scalar_one_or_none()
    if not member_orm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    user_stmt = select(User).where(User.id == member_orm.user_id)
    user_res = await db.execute(user_stmt)
    user_orm = user_res.scalar_one()

    member_orm.is_active = False
    user_orm.is_active = False

    db.add(member_orm)
    db.add(user_orm)
    await db.commit()
