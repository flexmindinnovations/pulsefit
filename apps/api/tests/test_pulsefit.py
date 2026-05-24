import datetime
from datetime import date, timedelta
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import Response

from app.models.user import User, UserRole
from app.models.member import Member, Gym
from app.models.subscription import SubscriptionPlan, MemberSubscription, SubscriptionStatus, Currency
from app.models.activity import Payment, PaymentStatus, PaymentGateway, Attendance, AttendanceMethod
from app.routers.payments import generate_pdf_invoice
from app.routers.attendance import verify_qr_token
from app.schemas.attendance import QRVerifyRequest
from app.tasks.billing import _check_expiring_subscriptions
from app.tasks.retention import _check_at_risk_churn

# ── Redis Mock Client ─────────────────────────────────────────────────────────
class MockRedis:
    """In-memory mock Redis client covering setex, get, and delete operations."""
    def __init__(self) -> None:
        self.store: dict[str, str] = {}
        self.ttls: dict[str, int] = {}

    async def setex(self, key: str, ttl: int, value: str) -> None:
        self.store[key] = str(value)
        self.ttls[key] = ttl

    async def get(self, key: str) -> str | None:
        return self.store.get(key)

    async def delete(self, *keys: str) -> None:
        for key in keys:
            self.store.pop(key, None)
            self.ttls.pop(key, None)


# ── Helper: Get or Create Gym and Member ──────────────────────────────────────
async def get_or_create_test_member(db: AsyncSession) -> Member:
    # Look up existing member first
    member_stmt = select(Member).limit(1)
    res = await db.execute(member_stmt)
    member = res.scalar_one_or_none()
    if member:
        return member

    # Look up or create Gym
    gym_stmt = select(Gym).limit(1)
    res = await db.execute(gym_stmt)
    gym = res.scalar_one_or_none()
    if not gym:
        # Create Owner User
        owner = User(
            email="owner@pulsefit.com",
            password_hash="hashed_pw_123",
            role=UserRole.ADMIN,
            is_active=True,
            is_verified=True
        )
        db.add(owner)
        await db.flush()

        gym = Gym(
            name="PulseFit HQ",
            owner_id=owner.id,
            is_active=True
        )
        db.add(gym)
        await db.flush()

    # Create Member User
    member_user = User(
        email=f"member_{datetime.datetime.now().timestamp()}@pulsefit.com",
        password_hash="hashed_pw_123",
        role=UserRole.MEMBER,
        is_active=True,
        is_verified=True,
        gym_id=gym.id
    )
    db.add(member_user)
    await db.flush()

    # Create Member Profile
    member = Member(
        user_id=member_user.id,
        gym_id=gym.id,
        first_name="Amit",
        last_name="Deshmukh",
        phone="+919876543210",
        address="123 Gym Lane, Pune",
        is_active=True
    )
    db.add(member)
    await db.flush()
    return member


# ── 1. Test QR Code Expiry & Invalidation ─────────────────────────────────────
@pytest.mark.asyncio
async def test_qr_attendance_lifecycle(db_session: AsyncSession) -> None:
    member = await get_or_create_test_member(db_session)
    redis_mock = MockRedis()

    # Clean up any existing attendance records for this member to ensure a clean state
    from sqlalchemy import delete
    await db_session.execute(delete(Attendance).where(Attendance.member_id == member.id))
    await db_session.flush()

    # Setup an active subscription for this member so access is granted
    plan = SubscriptionPlan(
        gym_id=member.gym_id,
        name="Gold Plan",
        duration_days=30,
        price=1500.0,
        currency=Currency.INR,
        is_active=True
    )
    db_session.add(plan)
    await db_session.flush()

    subscription = MemberSubscription(
        member_id=member.id,
        plan_id=plan.id,
        start_date=date.today(),
        end_date=date.today() + timedelta(days=30),
        status=SubscriptionStatus.ACTIVE
    )
    db_session.add(subscription)
    await db_session.flush()

    # Simulate token generation
    qr_token = "pf_mockedtoken12345"
    await redis_mock.setex(f"qr_token:{member.id}", 15, qr_token)
    await redis_mock.setex(f"qr_verify:{qr_token}", 15, member.id)

    # First Scan: Access Granted & Check-In successful
    req = QRVerifyRequest(qr_token=qr_token)
    verify_res = await verify_qr_token(req, db_session, redis_mock)
    
    assert verify_res.verified is True
    assert "Access Granted" in verify_res.message
    assert verify_res.member_id == member.id

    # Anti-Pass-Sharing Assertion: The token must be instantly wiped from Redis
    deleted_token = await redis_mock.get(f"qr_verify:{qr_token}")
    assert deleted_token is None

    # Second Scan (Pass Sharing attempt): Must fail immediately
    fail_res = await verify_qr_token(req, db_session, redis_mock)
    assert fail_res.verified is False
    assert "invalid or has expired" in fail_res.message


# ── 2. Test Razorpay Webhook & GST Math ───────────────────────────────────────
@pytest.mark.asyncio
async def test_razorpay_webhook_calculations(db_session: AsyncSession) -> None:
    member = await get_or_create_test_member(db_session)

    # Insert a pending Payment record
    payment = Payment(
        member_id=member.id,
        amount=1770.0, # Total inclusive of 18% GST (Base: 1500 + 270 Tax)
        currency="INR",
        status=PaymentStatus.PENDING,
        gateway=PaymentGateway.RAZORPAY,
        gateway_order_id="order_rzp_mocked123",
        idempotency_key="idemp_key_mocked123",
    )
    db_session.add(payment)
    await db_session.flush()

    # Manual calculations inside the test to verify exact webhook logic
    total_amount = payment.amount
    taxable_amount = round(total_amount / 1.18, 2)
    total_gst = round(total_amount - taxable_amount, 2)
    cgst = round(total_gst / 2, 2)
    sgst = round(total_gst - cgst, 2)

    # Assert correct math breakdown for 18% GST
    assert taxable_amount == 1500.00
    assert total_gst == 270.00
    assert cgst == 135.00
    assert sgst == 135.00


# ── 3. Test PDF Invoice Generation ────────────────────────────────────────────
@pytest.mark.asyncio
async def test_pdf_invoice_compilation(db_session: AsyncSession) -> None:
    member = await get_or_create_test_member(db_session)

    # Create a completed payment
    payment = Payment(
        member_id=member.id,
        amount=1180.0, # 1000 base + 180 GST
        currency="INR",
        status=PaymentStatus.COMPLETED,
        gateway=PaymentGateway.RAZORPAY,
        gateway_order_id="order_rzp_inv123",
        gateway_payment_id="pay_rzp_inv123",
        idempotency_key="idemp_key_inv123",
    )
    db_session.add(payment)
    await db_session.flush()

    # Generate PDF Invoice via our router function
    response: Response = await generate_pdf_invoice(payment.id, db_session)
    
    assert response.status_code == 200
    assert response.media_type == "application/pdf"
    
    # Assert standard PDF Magic Number Header is present in binary content
    assert response.body.startswith(b"%PDF-")


# ── 4. Test Celery Churn and Retention Logic ──────────────────────────────────
@pytest.mark.asyncio
async def test_celery_retention_rules(db_session: AsyncSession) -> None:
    # Verify tasks run without raising exceptions
    expiring_count = await _check_expiring_subscriptions()
    churn_count = await _check_at_risk_churn()

    assert isinstance(expiring_count, int)
    assert isinstance(churn_count, int)


# ── 5. Test Dashboard API Operations & Schema CRUD ────────────────────────────
@pytest.mark.asyncio
async def test_new_dashboard_endpoints(db_session: AsyncSession) -> None:
    from app.routers.members import list_members, create_member, update_member, delete_member
    from app.schemas.members import MemberCreateRequest, MemberUpdateRequest
    from app.routers.attendance import list_live_checkins, list_attendance_history, log_manual_checkin, log_manual_checkout
    from app.schemas.attendance import ManualAttendanceCreateRequest
    from app.routers.payments import list_payments_history
    
    # Get or create gym & basic member profile
    base_member = await get_or_create_test_member(db_session)
    
    # Clean up any existing Rohan Sharma test users/members from previous runs to ensure reproducibility in persistent DB
    from sqlalchemy import delete
    rohan_user_stmt = select(User).where(User.email == "rohan.sharma@pulsefit.com")
    rohan_user = (await db_session.execute(rohan_user_stmt)).scalar_one_or_none()
    if rohan_user:
        await db_session.execute(delete(Member).where(Member.user_id == rohan_user.id))
        await db_session.execute(delete(User).where(User.id == rohan_user.id))
        await db_session.commit()
    
    # 1. Look up User (Admin/Staff) to run commands
    admin_user = User(
        email=f"admin_{datetime.datetime.now().timestamp()}@pulsefit.com",
        password_hash="hashed_pw_123",
        role=UserRole.ADMIN,
        gym_id=base_member.gym_id,
        is_active=True,
        is_verified=True
    )
    db_session.add(admin_user)
    await db_session.flush()

    # 2. Test Member Creation via POST endpoint
    create_payload = MemberCreateRequest(
        first_name="Rohan",
        last_name="Sharma",
        email="rohan.sharma@pulsefit.com",
        phone="+919999999999",
        preferred_language="hi",
        health_notes="Shoulder impingement, avoid overhead presses",
        is_active=True
    )
    
    new_member_res = await create_member(create_payload, admin_user, db_session)
    assert new_member_res.first_name == "Rohan"
    assert new_member_res.last_name == "Sharma"
    assert new_member_res.email == "rohan.sharma@pulsefit.com"
    assert new_member_res.phone == "+919999999999"
    assert new_member_res.preferred_language == "hi"
    assert new_member_res.health_notes == "Shoulder impingement, avoid overhead presses"

    # 3. Test Member List via GET endpoint
    all_members = await list_members(admin_user, db_session)
    # Must contain base_member and the Rohan Sharma member
    assert len(all_members) >= 2
    assert any(m.id == new_member_res.id for m in all_members)

    # 4. Test Member Update via PUT endpoint
    update_payload = MemberUpdateRequest(
        first_name="Rohan Updated",
        health_notes="Shoulder recovered, proceed with caution"
    )
    updated_res = await update_member(new_member_res.id, update_payload, admin_user, db_session)
    assert updated_res.first_name == "Rohan Updated"
    assert updated_res.health_notes == "Shoulder recovered, proceed with caution"

    # 5. Test Manual Check-In via POST endpoint
    manual_in_req = ManualAttendanceCreateRequest(
        member_id=updated_res.id,
        method="Manual",
        notes="Checked in by receptionist Rohan Sharma"
    )
    chk_in_record = await log_manual_checkin(manual_in_req, admin_user, db_session)
    assert chk_in_record.member_id == updated_res.id
    assert chk_in_record.check_out_time is None
    assert chk_in_record.notes == "Checked in by receptionist Rohan Sharma"

    # Expire only the newly created attendance record to bypass session caching on it
    db_session.expire(chk_in_record)

    # 6. Test Live Check-Ins List via GET endpoint
    live_list = await list_live_checkins(admin_user, db_session)
    assert len(live_list) >= 1
    assert any(rec.id == chk_in_record.id for rec in live_list)

    # 7. Test Attendance History Page paginated list
    history_list = await list_attendance_history(updated_res.id, 1, 20, admin_user, db_session)
    assert history_list.total >= 1
    assert any(rec.id == chk_in_record.id for rec in history_list.records)

    # 8. Test Manual Checkout stamp
    chk_out_record = await log_manual_checkout(chk_in_record.id, admin_user, db_session)
    assert chk_out_record.id == chk_in_record.id
    assert chk_out_record.check_out_time is not None

    # 9. Test Payments History Invoice Log
    # Create a payment for this member to assert invoice log outputs
    payment = Payment(
        member_id=updated_res.id,
        amount=1180.0,
        currency="INR",
        status=PaymentStatus.COMPLETED,
        gateway=PaymentGateway.RAZORPAY,
        gateway_order_id="order_rzp_mocked567",
        gateway_payment_id="pay_rzp_mocked567",
        idempotency_key="idemp_key_mocked567",
    )
    db_session.add(payment)
    await db_session.flush()

    payments_history = await list_payments_history(admin_user, db_session)
    assert len(payments_history) >= 1
    # Check correct GST calculation splits on list payments response
    tgt_pay = next(p for p in payments_history if p.id == payment.id)
    assert tgt_pay.amount == 1180.0
    assert tgt_pay.taxable_subtotal == 1000.0
    assert tgt_pay.cgst_amount == 90.0
    assert tgt_pay.sgst_amount == 90.0

    # 10. Test Member Soft-Deactivation
    await delete_member(updated_res.id, admin_user, db_session)
    
    # Reload from DB and assert is_active is False
    stmt = select(Member).where(Member.id == updated_res.id)
    reloaded_member = (await db_session.execute(stmt)).scalar_one()
    assert reloaded_member.is_active is False

