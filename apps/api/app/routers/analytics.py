"""
Analytics Router — aggregated insights for PulseFit dashboard.

All endpoints:
  - Require JWT authentication
  - Accept optional ?from_date / ?to_date query params (YYYY-MM-DD)
  - Are scoped to current_user.gym_id
"""
from __future__ import annotations

import datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.activity import Attendance, Booking, ClassSchedule, Payment, PaymentStatus
from app.models.member import Member
from app.models.subscription import MemberSubscription, SubscriptionStatus
from app.models.user import User

router = APIRouter(prefix="/analytics", tags=["Analytics"])

# ── Helpers ───────────────────────────────────────────────────────────────────

def _default_date_range(days: int = 30) -> tuple[datetime.date, datetime.date]:
    today = datetime.date.today()
    return today - datetime.timedelta(days=days), today


def _parse_dates(
    from_date: str | None,
    to_date: str | None,
    default_days: int = 30,
) -> tuple[datetime.date, datetime.date]:
    today = datetime.date.today()
    try:
        fd = datetime.date.fromisoformat(from_date) if from_date else today - datetime.timedelta(days=default_days)
        td = datetime.date.fromisoformat(to_date) if to_date else today
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid date format. Expected YYYY-MM-DD.",
        )
    return fd, td


# ── Revenue ────────────────────────────────────────────────────────────────────
@router.get("/revenue", summary="Monthly revenue totals for last 12 months")
async def get_revenue_analytics(
    from_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    to_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    fd, td = _parse_dates(from_date, to_date, default_days=365)

    # All members in this gym
    gym_id = current_user.gym_id
    if not gym_id:
        return {"labels": [], "data": [], "meta": {"total_revenue": 0, "change_pct": 0}}

    # Get member IDs in this gym
    member_ids_stmt = select(Member.id).where(Member.gym_id == gym_id)
    member_ids_res = await db.execute(member_ids_stmt)
    member_ids = [row[0] for row in member_ids_res.all()]

    if not member_ids:
        return {"labels": [], "data": [], "meta": {"total_revenue": 0, "change_pct": 0}}

    # Monthly revenue via GROUP BY on created_at truncated to month
    # Using func.date_trunc for PostgreSQL
    month_col = func.to_char(Payment.created_at, "YYYY-MM")
    stmt = (
        select(
            month_col.label("month"),
            func.sum(Payment.amount).label("total"),
            func.count(Payment.id).label("count"),
        )
        .where(
            Payment.member_id.in_(member_ids),
            Payment.status == PaymentStatus.COMPLETED,
            func.date(Payment.created_at) >= fd,
            func.date(Payment.created_at) <= td,
        )
        .group_by(month_col)
        .order_by(month_col)
    )
    res = await db.execute(stmt)
    rows = res.all()

    labels = [r.month for r in rows]
    data = [float(r.total) for r in rows]
    total_revenue = sum(data)

    # Change pct: compare last two months if available
    change_pct = 0.0
    if len(data) >= 2:
        prev = data[-2]
        curr = data[-1]
        if prev > 0:
            change_pct = round(((curr - prev) / prev) * 100, 1)

    return {
        "labels": labels,
        "data": data,
        "meta": {"total_revenue": total_revenue, "change_pct": change_pct},
    }


# ── Attendance Heatmap ─────────────────────────────────────────────────────────
@router.get("/attendance", summary="Hourly attendance heatmap (7 days × 24 hours)")
async def get_attendance_analytics(
    from_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    to_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    fd, td = _parse_dates(from_date, to_date, default_days=30)
    gym_id = current_user.gym_id

    if not gym_id:
        return {"data": [], "meta": {"peak_hour": 0, "peak_day": 0}}

    # Extract day-of-week (0=Sunday in PG) and hour from check_in_time
    dow = func.extract("dow", Attendance.check_in_time).label("dow")
    hour = func.extract("hour", Attendance.check_in_time).label("hour")

    stmt = (
        select(
            dow,
            hour,
            func.count(Attendance.id).label("count"),
        )
        .where(
            Attendance.gym_id == gym_id,
            func.date(Attendance.check_in_time) >= fd,
            func.date(Attendance.check_in_time) <= td,
        )
        .group_by(dow, hour)
        .order_by(dow, hour)
    )
    res = await db.execute(stmt)
    rows = res.all()

    # Build heatmap grid
    heatmap: dict[tuple[int, int], int] = {}
    for r in rows:
        heatmap[(int(r.dow), int(r.hour))] = r.count

    data = [
        {"day": d, "hour": h, "count": heatmap.get((d, h), 0)}
        for d in range(7)
        for h in range(24)
    ]

    # Find peak
    peak_hour = 0
    peak_day = 0
    peak_count = 0
    for d, h in heatmap:
        if heatmap[(d, h)] > peak_count:
            peak_count = heatmap[(d, h)]
            peak_hour = h
            peak_day = d

    return {"data": data, "meta": {"peak_hour": peak_hour, "peak_day": peak_day}}


# ── Membership Summary ─────────────────────────────────────────────────────────
@router.get("/membership", summary="Membership status counts")
async def get_membership_analytics(
    from_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    to_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, int]:
    gym_id = current_user.gym_id
    if not gym_id:
        return {"active": 0, "expired": 0, "new_this_month": 0, "expiring_soon": 0, "paused": 0}

    today = datetime.date.today()
    first_of_month = today.replace(day=1)
    in_7_days = today + datetime.timedelta(days=7)

    # Member IDs in this gym
    member_ids_stmt = select(Member.id).where(Member.gym_id == gym_id, Member.is_active)
    member_ids_res = await db.execute(member_ids_stmt)
    member_ids = [row[0] for row in member_ids_res.all()]

    if not member_ids:
        return {"active": 0, "expired": 0, "new_this_month": 0, "expiring_soon": 0, "paused": 0}

    # Active
    active_stmt = select(func.count(MemberSubscription.id)).where(
        MemberSubscription.member_id.in_(member_ids),
        MemberSubscription.status == SubscriptionStatus.ACTIVE,
    )
    active = (await db.execute(active_stmt)).scalar_one() or 0

    # Expired
    expired_stmt = select(func.count(MemberSubscription.id)).where(
        MemberSubscription.member_id.in_(member_ids),
        MemberSubscription.status == SubscriptionStatus.EXPIRED,
    )
    expired = (await db.execute(expired_stmt)).scalar_one() or 0

    # Paused
    paused_stmt = select(func.count(MemberSubscription.id)).where(
        MemberSubscription.member_id.in_(member_ids),
        MemberSubscription.status == SubscriptionStatus.PAUSED,
    )
    paused = (await db.execute(paused_stmt)).scalar_one() or 0

    # New this month (members whose first subscription started this month)
    new_stmt = select(func.count(MemberSubscription.id)).where(
        MemberSubscription.member_id.in_(member_ids),
        MemberSubscription.start_date >= first_of_month,
    )
    new_this_month = (await db.execute(new_stmt)).scalar_one() or 0

    # Expiring in next 7 days (active subscriptions expiring soon)
    expiring_stmt = select(func.count(MemberSubscription.id)).where(
        MemberSubscription.member_id.in_(member_ids),
        MemberSubscription.status == SubscriptionStatus.ACTIVE,
        MemberSubscription.end_date >= today,
        MemberSubscription.end_date <= in_7_days,
    )
    expiring_soon = (await db.execute(expiring_stmt)).scalar_one() or 0

    return {
        "active": active,
        "expired": expired,
        "new_this_month": new_this_month,
        "expiring_soon": expiring_soon,
        "paused": paused,
    }


# ── At-Risk Members ────────────────────────────────────────────────────────────
@router.get("/at-risk", summary="Members with zero attendance in 7+ days but active subscription")
async def get_at_risk_members(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    gym_id = current_user.gym_id
    if not gym_id:
        return {"items": [], "total": 0, "page": page, "page_size": page_size}

    today = datetime.date.today()
    seven_days_ago = today - datetime.timedelta(days=7)

    # Get active members in this gym
    active_members_stmt = select(Member).where(Member.gym_id == gym_id, Member.is_active)
    active_members_res = await db.execute(active_members_stmt)
    active_members = active_members_res.scalars().all()

    if not active_members:
        return {"items": [], "total": 0, "page": page, "page_size": page_size}

    member_id_list = [m.id for m in active_members]

    # Find members with ACTIVE subscriptions
    active_subs_stmt = select(MemberSubscription.member_id, MemberSubscription.end_date).where(
        MemberSubscription.member_id.in_(member_id_list),
        MemberSubscription.status == SubscriptionStatus.ACTIVE,
    )
    active_subs_res = await db.execute(active_subs_stmt)
    active_sub_map: dict[str, datetime.date] = {
        row.member_id: row.end_date for row in active_subs_res.all()
    }

    active_sub_member_ids = list(active_sub_map.keys())
    if not active_sub_member_ids:
        return {"items": [], "total": 0, "page": page, "page_size": page_size}

    # Get the last attendance per member
    latest_attendance_stmt = (
        select(
            Attendance.member_id,
            func.max(Attendance.check_in_time).label("last_seen"),
        )
        .where(Attendance.member_id.in_(active_sub_member_ids))
        .group_by(Attendance.member_id)
    )
    latest_res = await db.execute(latest_attendance_stmt)
    last_seen_map: dict[str, datetime.datetime] = {
        row.member_id: row.last_seen for row in latest_res.all()
    }

    # Build at-risk list: members with no attendance in last 7 days
    at_risk = []
    for m in active_members:
        if m.id not in active_sub_map:
            continue  # no active subscription

        last_seen = last_seen_map.get(m.id)
        if last_seen is None:
            # Never attended
            days_absent = 999
            last_seen_date = None
        else:
            last_seen_date_obj = last_seen.date() if hasattr(last_seen, "date") else last_seen
            days_absent = (today - last_seen_date_obj).days
            last_seen_date = last_seen_date_obj.isoformat()

        if days_absent >= 7:
            at_risk.append(
                {
                    "id": m.id,
                    "full_name": f"{m.first_name} {m.last_name}",
                    "last_seen": last_seen_date,
                    "days_absent": days_absent,
                    "membership_end": active_sub_map[m.id].isoformat(),
                    "phone": m.phone,
                }
            )

    # Sort by days_absent descending
    at_risk.sort(key=lambda x: x["days_absent"], reverse=True)

    total = len(at_risk)
    start = (page - 1) * page_size
    end = start + page_size

    return {
        "items": at_risk[start:end],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


# ── Classes ────────────────────────────────────────────────────────────────────
@router.get("/classes", summary="Top 10 classes by booking count")
async def get_classes_analytics(
    from_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    to_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    fd, td = _parse_dates(from_date, to_date, default_days=30)
    gym_id = current_user.gym_id

    if not gym_id:
        return {"labels": [], "data": [], "meta": {"total_bookings": 0}}

    # Get class schedules for this gym
    class_ids_stmt = select(ClassSchedule.id, ClassSchedule.name).where(
        func.date(ClassSchedule.created_at) >= fd,
        func.date(ClassSchedule.created_at) <= td,
    )
    class_res = await db.execute(class_ids_stmt)
    class_rows = class_res.all()

    if not class_rows:
        return {"labels": [], "data": [], "meta": {"total_bookings": 0}}

    class_id_map = {r.id: r.name for r in class_rows}
    class_ids = list(class_id_map.keys())

    # Count bookings per class
    booking_stmt = (
        select(Booking.class_id, func.count(Booking.id).label("booking_count"))
        .where(
            Booking.class_id.in_(class_ids),
            func.date(Booking.created_at) >= fd,
            func.date(Booking.created_at) <= td,
        )
        .group_by(Booking.class_id)
        .order_by(func.count(Booking.id).desc())
        .limit(10)
    )
    booking_res = await db.execute(booking_stmt)
    booking_rows = booking_res.all()

    labels = [class_id_map.get(r.class_id, "Unknown") for r in booking_rows]
    data = [r.booking_count for r in booking_rows]
    total_bookings = sum(data)

    return {"labels": labels, "data": data, "meta": {"total_bookings": total_bookings}}


# ── Retention ──────────────────────────────────────────────────────────────────
@router.get("/retention", summary="Average membership duration and churn/retention rates")
async def get_retention_analytics(
    from_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    to_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    gym_id = current_user.gym_id
    if not gym_id:
        return {"avg_membership_days": 0, "churn_rate_pct": 0.0, "retention_rate_pct": 100.0}

    # Member IDs in this gym
    member_ids_stmt = select(Member.id).where(Member.gym_id == gym_id)
    member_ids_res = await db.execute(member_ids_stmt)
    member_ids = [row[0] for row in member_ids_res.all()]

    if not member_ids:
        return {"avg_membership_days": 0, "churn_rate_pct": 0.0, "retention_rate_pct": 100.0}

    # All subscriptions for this gym
    all_subs_stmt = select(MemberSubscription).where(
        MemberSubscription.member_id.in_(member_ids)
    )
    all_subs_res = await db.execute(all_subs_stmt)
    all_subs = all_subs_res.scalars().all()

    if not all_subs:
        return {"avg_membership_days": 0, "churn_rate_pct": 0.0, "retention_rate_pct": 100.0}

    total = len(all_subs)
    expired = sum(1 for s in all_subs if s.status == SubscriptionStatus.EXPIRED)

    # Average duration
    durations = []
    for s in all_subs:
        if s.start_date and s.end_date:
            delta = (s.end_date - s.start_date).days
            durations.append(delta)

    avg_days = round(sum(durations) / len(durations)) if durations else 0
    churn_rate = round((expired / total) * 100, 1) if total > 0 else 0.0
    retention_rate = round(100 - churn_rate, 1)

    return {
        "avg_membership_days": avg_days,
        "churn_rate_pct": churn_rate,
        "retention_rate_pct": retention_rate,
    }
