import datetime
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import extract, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_admin, require_staff
from app.models.activity import Attendance, AttendanceMethod
from app.models.member import Member
from app.models.subscription import MemberSubscription, SubscriptionStatus
from app.models.user import User, UserRole
from app.schemas.attendance import (
    PeakHourEntry,
    PeakHoursResponse,
    QRTokenResponse,
    QRVerifyRequest,
    QRVerifyResponse,
    AttendanceHistoryRecordResponse,
    AttendanceHistoryListResponse,
    ManualAttendanceCreateRequest,
    MemberBasicInfo,
)

router = APIRouter(prefix="/attendance", tags=["Attendance"])


async def get_redis(request: Request) -> Any:
    return request.app.state.redis


@router.get(
    "/qr/generate",
    response_model=QRTokenResponse,
    summary="Generate a rolling entry QR code token for active member",
)
async def generate_qr_token(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Any = Depends(get_redis),
) -> QRTokenResponse:
    if current_user.role != UserRole.MEMBER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only active member accounts can generate entry QR codes",
        )

    # Fetch member profile
    member_stmt = select(Member).where(Member.user_id == current_user.id)
    member_res = await db.execute(member_stmt)
    member = member_res.scalar_one_or_none()

    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member profile details not found",
        )

    qr_key = f"qr_token:{member.id}"

    # Generate new dynamic entry token
    qr_token = f"pf_{uuid.uuid4().hex[:16]}"

    # Store token in Redis with 15-second TTL
    await redis.setex(qr_key, 15, qr_token)
    await redis.setex(f"qr_verify:{qr_token}", 15, member.id)

    return QRTokenResponse(qr_token=qr_token, expires_in=15)


@router.post(
    "/qr/verify",
    response_model=QRVerifyResponse,
    summary="Validate QR token and toggle Check-In/Check-Out logic (Anti-Pass-Sharing)",
)
async def verify_qr_token(
    payload: QRVerifyRequest,
    db: AsyncSession = Depends(get_db),
    redis: Any = Depends(get_redis),
) -> QRVerifyResponse:
    qr_token = payload.qr_token
    verify_key = f"qr_verify:{qr_token}"

    # 1. Fetch token mapping from cache
    member_id = await redis.get(verify_key)
    if not member_id:
        return QRVerifyResponse(
            verified=False,
            message="QR Code is invalid or has expired. Please refresh the app home screen.",
        )

    # 2. Prevent pass sharing: Instantly delete verification keys from Redis
    await redis.delete(verify_key)
    await redis.delete(f"qr_token:{member_id}")

    # 3. Lookup Member in DB
    member_stmt = select(Member).where(Member.id == member_id)
    member_res = await db.execute(member_stmt)
    member = member_res.scalar_one_or_none()

    if not member or not member.is_active:
        return QRVerifyResponse(
            verified=False,
            message="Access denied: Member profile is deactivated.",
        )

    sub_stmt = (
        select(MemberSubscription)
        .where(
            MemberSubscription.member_id == member.id,
            MemberSubscription.status == SubscriptionStatus.ACTIVE,
            MemberSubscription.end_date >= datetime.date.today(),
        )
        .order_by(MemberSubscription.end_date.desc())
        .limit(1)
    )
    sub_res = await db.execute(sub_stmt)
    active_subscription = sub_res.scalar_one_or_none()

    if not active_subscription:
        return QRVerifyResponse(
            verified=False,
            message="Access denied: No active subscription plan. Please renew membership.",
        )

    # 5. Check-In / Check-Out Toggle Logic
    # Query if there is an active check-in record (check_out_time is None)
    active_log_stmt = (
        select(Attendance)
        .where(
            Attendance.member_id == member.id,
            Attendance.check_out_time.is_(None),
        )
        .order_by(Attendance.check_in_time.desc())
        .limit(1)
    )

    active_log_res = await db.execute(active_log_stmt)
    open_attendance = active_log_res.scalar_one_or_none()

    now_utc = datetime.datetime.now(datetime.UTC)

    if open_attendance:
        # Check-Out the member
        open_attendance.check_out_time = now_utc
        db.add(open_attendance)
        await db.commit()

        return QRVerifyResponse(
            verified=True,
            message=f"Check-Out successful! Goodbye, {member.full_name}.",
            member_id=member.id,
            member_name=member.full_name,
            check_out_time=now_utc,
        )
    else:
        # Check-In the member
        new_attendance = Attendance(
            member_id=member.id,
            gym_id=member.gym_id,
            check_in_time=now_utc,
            check_out_time=None,
            method=AttendanceMethod.QR,
            qr_token_used=qr_token,
        )
        db.add(new_attendance)
        await db.commit()
        await db.refresh(new_attendance)

        return QRVerifyResponse(
            verified=True,
            message=f"Access Granted! Welcome to PulseFit, {member.full_name}.",
            member_id=member.id,
            member_name=member.full_name,
            check_in_time=now_utc,
        )


@router.get(
    "/peak-hours",
    response_model=PeakHoursResponse,
    summary="Get hourly peak check-in metrics for dashboard charts",
)
async def get_peak_hours(
    current_user: User = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
) -> PeakHoursResponse:
    # Query check-in hour frequencies from attendance
    # extract('hour', Attendance.check_in_time) extracts the hour component
    hour_column = extract("hour", Attendance.check_in_time)

    stmt = (
        select(hour_column.label("hour"), func.count(Attendance.id).label("count"))
        .group_by(hour_column)
        .order_by("hour")
    )

    res = await db.execute(stmt)
    rows = res.all()

    # Calculate total logs (row[1] is the count)
    total_logs = sum(row[1] for row in rows) or 1

    # Map the hour aggregates (focus on standard gym hours: 6:00 to 22:00)
    # row[0] is the hour, row[1] is the count
    hour_map = {row[0]: row[1] for row in rows}

    peak_entries = []
    for h in range(6, 23):  # 6 AM to 10 PM standard spectrum
        count = hour_map.get(h, 0)
        pct = round((count / total_logs) * 100, 2)
        peak_entries.append(PeakHourEntry(hour=h, count=count, percentage=pct))

    return PeakHoursResponse(peak_hours=peak_entries)


# ── Live & Historical Attendance logs (staff only) ───────────────────────────
@router.get("/live", response_model=list[AttendanceHistoryRecordResponse], summary="List live gym check-ins")
async def list_live_checkins(
    current_user: User = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
) -> list[AttendanceHistoryRecordResponse]:
    from sqlalchemy.orm import joinedload
    stmt = (
        select(Attendance)
        .join(Member, Attendance.member_id == Member.id)
        .options(joinedload(Attendance.member))
        .where(
            Attendance.gym_id == current_user.gym_id,
            Attendance.check_out_time.is_(None)
        )
        .order_by(Attendance.check_in_time.desc())
    )
    res = await db.execute(stmt)
    records = res.scalars().all()
    return records


@router.get("/history", response_model=AttendanceHistoryListResponse, summary="List paginated gym check-ins")
async def list_attendance_history(
    member_id: str | None = None,
    page: int = 1,
    page_size: int = 20,
    current_user: User = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
) -> AttendanceHistoryListResponse:
    from sqlalchemy.orm import joinedload
    stmt = (
        select(Attendance)
        .join(Member, Attendance.member_id == Member.id)
        .options(joinedload(Attendance.member))
        .where(Attendance.gym_id == current_user.gym_id)
    )
    if member_id:
        stmt = stmt.where(Attendance.member_id == member_id)
    
    count_stmt = select(func.count(Attendance.id)).join(Member, Attendance.member_id == Member.id).where(Attendance.gym_id == current_user.gym_id)
    if member_id:
        count_stmt = count_stmt.where(Attendance.member_id == member_id)
    count_res = await db.execute(count_stmt)
    total = count_res.scalar() or 0

    stmt = stmt.order_by(Attendance.check_in_time.desc()).offset((page - 1) * page_size).limit(page_size)
    res = await db.execute(stmt)
    records = res.scalars().all()

    return AttendanceHistoryListResponse(records=records, total=total)


@router.post("", response_model=AttendanceHistoryRecordResponse, status_code=status.HTTP_201_CREATED, summary="Log manual check-in (staff only)")
async def log_manual_checkin(
    payload: ManualAttendanceCreateRequest,
    current_user: User = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
) -> AttendanceHistoryRecordResponse:
    member_stmt = select(Member).where(Member.id == payload.member_id, Member.gym_id == current_user.gym_id)
    member_res = await db.execute(member_stmt)
    member = member_res.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member profile not found in this gym")

    new_attendance = Attendance(
        member_id=payload.member_id,
        gym_id=current_user.gym_id,
        check_in_time=datetime.datetime.now(datetime.UTC),
        check_out_time=None,
        method=AttendanceMethod.MANUAL,
        notes=payload.notes,
    )
    db.add(new_attendance)
    await db.commit()
    await db.refresh(new_attendance)

    from sqlalchemy.orm import joinedload
    stmt = select(Attendance).options(joinedload(Attendance.member)).where(Attendance.id == new_attendance.id)
    res = await db.execute(stmt)
    record = res.scalar_one()
    return record


@router.post("/{attendance_id}/checkout", response_model=AttendanceHistoryRecordResponse, summary="Mark check-out (staff only)")
async def log_manual_checkout(
    attendance_id: str,
    current_user: User = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
) -> AttendanceHistoryRecordResponse:
    stmt = select(Attendance).where(Attendance.id == attendance_id, Attendance.gym_id == current_user.gym_id)
    res = await db.execute(stmt)
    attendance = res.scalar_one_or_none()
    if not attendance:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attendance record not found")

    if attendance.check_out_time:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Member is already checked out")

    attendance.check_out_time = datetime.datetime.now(datetime.UTC)
    db.add(attendance)
    await db.commit()
    await db.refresh(attendance)

    from sqlalchemy.orm import joinedload
    reload_stmt = select(Attendance).options(joinedload(Attendance.member)).where(Attendance.id == attendance.id)
    res = await db.execute(reload_stmt)
    record = res.scalar_one()
    return record
