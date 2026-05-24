import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User, UserRole
from app.models.member import Member
from app.models.activity import ClassSchedule, Booking
from app.schemas.classes import ClassScheduleCreate, ClassScheduleResponse, BookingResponse

router = APIRouter(prefix="/classes", tags=["Classes"])

@router.get("", response_model=list[ClassScheduleResponse])
async def get_class_schedules(
    date: datetime.date,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> list[ClassScheduleResponse]:
    stmt = select(ClassSchedule).where(ClassSchedule.date == date).order_by(ClassSchedule.start_time.asc())
    res = await db.execute(stmt)
    schedules = res.scalars().all()

    member_id = None
    if current_user.role == UserRole.MEMBER:
        member_stmt = select(Member).where(Member.user_id == current_user.id)
        member_res = await db.execute(member_stmt)
        member = member_res.scalar_one_or_none()
        if member:
            member_id = member.id

    response_list = []
    for sched in schedules:
        user_booked = False
        if member_id:
            user_booked = any(b.member_id == member_id for b in sched.bookings)
        
        booking_responses = [
            BookingResponse(id=b.id, class_id=b.class_id, member_id=b.member_id, created_at=b.created_at)
            for b in sched.bookings
        ]
        
        response_list.append(
            ClassScheduleResponse(
                id=sched.id,
                name=sched.name,
                trainer_name=sched.trainer_name,
                date=sched.date,
                start_time=sched.start_time,
                duration_minutes=sched.duration_minutes,
                max_capacity=sched.max_capacity,
                bookings=booking_responses,
                user_booked=user_booked
            )
        )
    return response_list

@router.post("", response_model=ClassScheduleResponse, status_code=status.HTTP_201_CREATED)
async def create_class_schedule(
    payload: ClassScheduleCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> ClassScheduleResponse:
    if current_user.role not in [UserRole.ADMIN, UserRole.TRAINER]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: Only admins and trainers can create classes"
        )
    
    new_sched = ClassSchedule(
        name=payload.name,
        trainer_name=payload.trainer_name,
        date=payload.date,
        start_time=payload.start_time,
        duration_minutes=payload.duration_minutes,
        max_capacity=payload.max_capacity
    )
    db.add(new_sched)
    await db.commit()
    await db.refresh(new_sched)
    
    return ClassScheduleResponse(
        id=new_sched.id,
        name=new_sched.name,
        trainer_name=new_sched.trainer_name,
        date=new_sched.date,
        start_time=new_sched.start_time,
        duration_minutes=new_sched.duration_minutes,
        max_capacity=new_sched.max_capacity,
        bookings=[],
        user_booked=False
    )

@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_class_schedule(
    id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> None:
    if current_user.role not in [UserRole.ADMIN, UserRole.TRAINER]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: Only admins and trainers can cancel classes"
        )
    
    stmt = select(ClassSchedule).where(ClassSchedule.id == id)
    res = await db.execute(stmt)
    sched = res.scalar_one_or_none()
    if not sched:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class schedule not found")
        
    await db.delete(sched)
    await db.commit()
    return None

@router.post("/{class_id}/book", response_model=BookingResponse)
async def book_class_slot(
    class_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> BookingResponse:
    if current_user.role != UserRole.MEMBER:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only members can book slots")

    member_stmt = select(Member).where(Member.user_id == current_user.id)
    member_res = await db.execute(member_stmt)
    member = member_res.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member profile not found")

    # PESSIMISTIC LOCK: Block other transactions reading this row until we commit
    stmt = select(ClassSchedule).where(ClassSchedule.id == class_id).with_for_update()
    res = await db.execute(stmt)
    sched = res.scalar_one_or_none()
    if not sched:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class schedule not found")

    already_booked = any(b.member_id == member.id for b in sched.bookings)
    if already_booked:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Already booked a slot in this session")

    # CAPACITY CHECK LOCK
    if len(sched.bookings) >= sched.max_capacity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Session capacity limit reached: Double-booking prevented"
        )

    booking = Booking(class_id=sched.id, member_id=member.id)
    db.add(booking)
    await db.commit()
    await db.refresh(booking)
    return BookingResponse(
        id=booking.id,
        class_id=booking.class_id,
        member_id=booking.member_id,
        created_at=booking.created_at
    )

@router.delete("/{class_id}/cancel", status_code=status.HTTP_204_NO_CONTENT)
async def cancel_class_slot(
    class_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> None:
    if current_user.role != UserRole.MEMBER:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only members can cancel bookings")

    member_stmt = select(Member).where(Member.user_id == current_user.id)
    member_res = await db.execute(member_stmt)
    member = member_res.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member profile not found")

    booking_stmt = select(Booking).where(Booking.class_id == class_id, Booking.member_id == member.id)
    booking_res = await db.execute(booking_stmt)
    booking = booking_res.scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")

    await db.delete(booking)
    await db.commit()
    return None
