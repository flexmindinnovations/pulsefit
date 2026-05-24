"""
Trainers Router — trainer CRUD + assignment management.

GET  /trainers                           — List trainers + assigned member count
POST /trainers                           — Create trainer + linked User account
GET  /trainers/{id}                      — Trainer detail + assigned members list
PUT  /trainers/{id}                      — Update trainer info
DELETE /trainers/{id}                    — Deactivate trainer
POST /trainers/{id}/assign/{member_id}   — Assign member to trainer
DELETE /trainers/{id}/assign/{member_id} — Unassign member from trainer
GET  /trainers/{id}/sessions             — Paginated training sessions for trainer
"""
from __future__ import annotations

import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import hash_password
from app.dependencies.auth import get_current_user, require_admin, require_admin_or_trainer
from app.models.activity import TrainingSession
from app.models.member import Member, Trainer, TrainerAssignment
from app.models.user import User, UserRole
from app.schemas.trainers import (
    AssignmentCreateRequest,
    AssignmentResponse,
    MemberBasicResponse,
    TrainerCreateRequest,
    TrainerDetailResponse,
    TrainerListResponse,
    TrainerResponse,
    TrainerUpdateRequest,
    TrainingSessionListResponse,
    TrainingSessionResponse,
)

router = APIRouter(prefix="/trainers", tags=["Trainers"])


async def _get_trainer_or_404(trainer_id: str, gym_id: str, db: AsyncSession) -> Trainer:
    stmt = select(Trainer).where(Trainer.id == trainer_id, Trainer.gym_id == gym_id)
    res = await db.execute(stmt)
    trainer = res.scalar_one_or_none()
    if not trainer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trainer not found")
    return trainer


@router.get(
    "",
    response_model=TrainerListResponse,
    summary="List all trainers with assigned member counts",
)
async def list_trainers(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_admin_or_trainer),
    db: AsyncSession = Depends(get_db),
) -> TrainerListResponse:
    gym_id = current_user.gym_id
    if not gym_id:
        return TrainerListResponse(items=[], total=0, page=page, page_size=page_size)

    # Count total
    count_stmt = select(func.count(Trainer.id)).where(Trainer.gym_id == gym_id)
    total = (await db.execute(count_stmt)).scalar_one() or 0

    # Fetch paginated trainers
    stmt = (
        select(Trainer)
        .where(Trainer.gym_id == gym_id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    res = await db.execute(stmt)
    trainers = res.scalars().all()

    # Count active assignments per trainer
    trainer_ids = [t.id for t in trainers]
    if trainer_ids:
        count_assign_stmt = (
            select(
                TrainerAssignment.trainer_id,
                func.count(TrainerAssignment.id).label("cnt"),
            )
            .where(
                TrainerAssignment.trainer_id.in_(trainer_ids),
                TrainerAssignment.is_active,
            )
            .group_by(TrainerAssignment.trainer_id)
        )
        assign_res = await db.execute(count_assign_stmt)
        assign_counts: dict[str, int] = {row.trainer_id: row.cnt for row in assign_res.all()}
    else:
        assign_counts = {}

    items = [
        TrainerResponse(
            id=t.id,
            user_id=t.user_id,
            gym_id=t.gym_id,
            first_name=t.first_name,
            last_name=t.last_name,
            specialties=t.specialties,
            bio=t.bio,
            certifications=t.certifications,
            available_slots=t.available_slots,
            is_active=t.is_active,
            assigned_member_count=assign_counts.get(t.id, 0),
        )
        for t in trainers
    ]

    return TrainerListResponse(items=items, total=total, page=page, page_size=page_size)


@router.post(
    "",
    response_model=TrainerResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a trainer + linked User account",
)
async def create_trainer(
    payload: TrainerCreateRequest,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> TrainerResponse:
    gym_id = current_user.gym_id
    if not gym_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admin must be associated with a gym",
        )

    # Check email uniqueness
    existing = (
        await db.execute(select(User).where(User.email == payload.email))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists",
        )

    # Create user account
    user = User(
        email=payload.email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=UserRole.TRAINER,
        gym_id=gym_id,
        is_active=True,
    )
    db.add(user)
    await db.flush()  # get user.id

    # Create trainer profile
    trainer = Trainer(
        user_id=user.id,
        gym_id=gym_id,
        first_name=payload.first_name,
        last_name=payload.last_name,
        specialties=payload.specialties,
        bio=payload.bio,
        certifications=payload.certifications,
        available_slots=payload.available_slots,
    )
    db.add(trainer)
    await db.commit()
    await db.refresh(trainer)

    return TrainerResponse(
        id=trainer.id,
        user_id=trainer.user_id,
        gym_id=trainer.gym_id,
        first_name=trainer.first_name,
        last_name=trainer.last_name,
        specialties=trainer.specialties,
        bio=trainer.bio,
        certifications=trainer.certifications,
        available_slots=trainer.available_slots,
        is_active=trainer.is_active,
        assigned_member_count=0,
    )


@router.get(
    "/{trainer_id}",
    response_model=TrainerDetailResponse,
    summary="Get trainer detail with assigned members",
)
async def get_trainer(
    trainer_id: str,
    current_user: User = Depends(require_admin_or_trainer),
    db: AsyncSession = Depends(get_db),
) -> TrainerDetailResponse:
    gym_id = current_user.gym_id or ""
    trainer = await _get_trainer_or_404(trainer_id, gym_id, db)

    # Get active assignments with member info
    assign_stmt = select(TrainerAssignment).where(
        TrainerAssignment.trainer_id == trainer_id,
        TrainerAssignment.is_active,
    )
    assign_res = await db.execute(assign_stmt)
    assignments = assign_res.scalars().all()

    member_ids = [a.member_id for a in assignments]
    members: list[MemberBasicResponse] = []
    if member_ids:
        member_stmt = select(Member).where(Member.id.in_(member_ids))
        member_res = await db.execute(member_stmt)
        members = [
            MemberBasicResponse.model_validate(m) for m in member_res.scalars().all()
        ]

    return TrainerDetailResponse(
        id=trainer.id,
        user_id=trainer.user_id,
        gym_id=trainer.gym_id,
        first_name=trainer.first_name,
        last_name=trainer.last_name,
        specialties=trainer.specialties,
        bio=trainer.bio,
        certifications=trainer.certifications,
        available_slots=trainer.available_slots,
        is_active=trainer.is_active,
        assigned_member_count=len(members),
        assigned_members=members,
    )


@router.put(
    "/{trainer_id}",
    response_model=TrainerResponse,
    summary="Update trainer info",
)
async def update_trainer(
    trainer_id: str,
    payload: TrainerUpdateRequest,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> TrainerResponse:
    gym_id = current_user.gym_id or ""
    trainer = await _get_trainer_or_404(trainer_id, gym_id, db)

    update_data = payload.model_dump(exclude_none=True)
    for field, value in update_data.items():
        setattr(trainer, field, value)

    db.add(trainer)
    await db.commit()
    await db.refresh(trainer)

    # Count assignments
    cnt_stmt = select(func.count(TrainerAssignment.id)).where(
        TrainerAssignment.trainer_id == trainer_id,
        TrainerAssignment.is_active,
    )
    assigned_count = (await db.execute(cnt_stmt)).scalar_one() or 0

    return TrainerResponse(
        id=trainer.id,
        user_id=trainer.user_id,
        gym_id=trainer.gym_id,
        first_name=trainer.first_name,
        last_name=trainer.last_name,
        specialties=trainer.specialties,
        bio=trainer.bio,
        certifications=trainer.certifications,
        available_slots=trainer.available_slots,
        is_active=trainer.is_active,
        assigned_member_count=assigned_count,
    )


@router.delete(
    "/{trainer_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Deactivate a trainer (soft delete)",
)
async def deactivate_trainer(
    trainer_id: str,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> None:
    gym_id = current_user.gym_id or ""
    trainer = await _get_trainer_or_404(trainer_id, gym_id, db)
    trainer.is_active = False
    db.add(trainer)
    await db.commit()


@router.post(
    "/{trainer_id}/assign/{member_id}",
    response_model=AssignmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Assign a member to a trainer",
)
async def assign_member(
    trainer_id: str,
    member_id: str,
    payload: AssignmentCreateRequest,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> AssignmentResponse:
    gym_id = current_user.gym_id or ""

    # Validate trainer
    await _get_trainer_or_404(trainer_id, gym_id, db)

    # Validate member
    member_stmt = select(Member).where(Member.id == member_id, Member.gym_id == gym_id)
    member = (await db.execute(member_stmt)).scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    # Check for existing active assignment
    existing_stmt = select(TrainerAssignment).where(
        TrainerAssignment.trainer_id == trainer_id,
        TrainerAssignment.member_id == member_id,
        TrainerAssignment.is_active,
    )
    existing = (await db.execute(existing_stmt)).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Member is already assigned to this trainer",
        )

    assignment = TrainerAssignment(
        trainer_id=trainer_id,
        member_id=member_id,
        start_date=payload.start_date,
        end_date=payload.end_date,
        notes=payload.notes,
        is_active=True,
    )
    db.add(assignment)
    await db.commit()
    await db.refresh(assignment)
    return AssignmentResponse.model_validate(assignment)


@router.delete(
    "/{trainer_id}/assign/{member_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Unassign a member from a trainer",
)
async def unassign_member(
    trainer_id: str,
    member_id: str,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> None:
    stmt = select(TrainerAssignment).where(
        TrainerAssignment.trainer_id == trainer_id,
        TrainerAssignment.member_id == member_id,
        TrainerAssignment.is_active,
    )
    res = await db.execute(stmt)
    assignment = res.scalar_one_or_none()
    if not assignment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active assignment not found",
        )
    assignment.is_active = False
    db.add(assignment)
    await db.commit()


@router.get(
    "/{trainer_id}/sessions",
    response_model=TrainingSessionListResponse,
    summary="Paginated training sessions for a trainer",
)
async def get_trainer_sessions(
    trainer_id: str,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_admin_or_trainer),
    db: AsyncSession = Depends(get_db),
) -> TrainingSessionListResponse:
    gym_id = current_user.gym_id or ""
    await _get_trainer_or_404(trainer_id, gym_id, db)

    # Total count
    count_stmt = select(func.count(TrainingSession.id)).where(
        TrainingSession.trainer_id == trainer_id
    )
    total = (await db.execute(count_stmt)).scalar_one() or 0

    # Paginated sessions
    stmt = (
        select(TrainingSession)
        .where(TrainingSession.trainer_id == trainer_id)
        .order_by(TrainingSession.scheduled_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    res = await db.execute(stmt)
    sessions = res.scalars().all()

    return TrainingSessionListResponse(
        items=[TrainingSessionResponse.model_validate(s) for s in sessions],
        total=total,
        page=page,
        page_size=page_size,
    )
