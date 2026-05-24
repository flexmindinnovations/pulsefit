import datetime
import os
import uuid
from typing import Any

try:
    import weasyprint  # type: ignore

    WEASYPRINT_AVAILABLE = True
except (OSError, ImportError):
    weasyprint = None
    WEASYPRINT_AVAILABLE = False

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from jinja2 import Environment, FileSystemLoader
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_admin, require_staff
from app.models.activity import Payment, PaymentGateway, PaymentStatus
from app.models.member import Member
from app.models.subscription import MemberSubscription, SubscriptionPlan, SubscriptionStatus
from app.models.user import User, UserRole
from app.schemas.payments import (
    GSTBreakdown,
    ManualPaymentOverrideRequest,
    PaymentCreateRequest,
    PaymentCreateResponse,
    PaymentResponse,
    PaymentHistoryItemResponse,
)

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post(
    "/order",
    response_model=PaymentCreateResponse,
    summary="Create a new mock payment order for a subscription plan",
)
async def create_payment_order(
    payload: PaymentCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PaymentCreateResponse:
    # 1. Verify User Role
    if current_user.role != UserRole.MEMBER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only gym member profiles can create subscription orders",
        )

    # 2. Lookup member
    member_stmt = select(Member).where(Member.user_id == current_user.id)
    member_res = await db.execute(member_stmt)
    member = member_res.scalar_one_or_none()

    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member profile details not found",
        )

    # 3. Lookup plan
    plan_stmt = select(SubscriptionPlan).where(
        SubscriptionPlan.id == payload.plan_id, SubscriptionPlan.is_active
    )
    plan_res = await db.execute(plan_stmt)
    plan = plan_res.scalar_one_or_none()

    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription plan not found or is inactive",
        )

    # 4. Generate mock gateway order ID
    order_prefix = "order_rzp" if payload.gateway == PaymentGateway.RAZORPAY else "order_cf"
    gateway_order_id = f"{order_prefix}_{uuid.uuid4().hex[:12]}"

    # Create pending payment entry
    new_payment = Payment(
        member_id=member.id,
        amount=plan.price,
        currency=plan.currency.value,
        status=PaymentStatus.PENDING,
        gateway=payload.gateway,
        gateway_order_id=gateway_order_id,
        idempotency_key=str(uuid.uuid4()),
        notes=f"Pending transaction order created for {plan.name}",
    )
    db.add(new_payment)
    await db.commit()
    await db.refresh(new_payment)

    gateway_key = (
        "rzp_test_mockkeyid123" if payload.gateway == PaymentGateway.RAZORPAY else "mock_cf_key"
    )

    return PaymentCreateResponse(
        payment_id=new_payment.id,
        amount=new_payment.amount,
        currency=new_payment.currency,
        gateway=new_payment.gateway,
        gateway_order_id=gateway_order_id,
        gateway_key_id=gateway_key,
    )


@router.post(
    "/webhook/razorpay",
    status_code=status.HTTP_200_OK,
    summary="Capture Razorpay webhook completed trigger and activate subscription (Calculates 18% GST)",
)
async def process_razorpay_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    # 1. Process simulated webhook body
    # (In production, signature verification would run here)
    payload_raw = await request.json()

    event = payload_raw.get("event")
    if event != "payment.captured":
        return {"status": "ignored", "reason": f"Unhandled event type: {event}"}

    payment_payload = payload_raw.get("payload", {}).get("payment", {}).get("entity", {})
    gateway_order_id = payment_payload.get("order_id")
    gateway_payment_id = payment_payload.get("id")

    if not gateway_order_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Order ID missing in webhook payload",
        )

    # 2. Look up the pending Payment record
    stmt = select(Payment).where(Payment.gateway_order_id == gateway_order_id)
    res = await db.execute(stmt)
    payment = res.scalar_one_or_none()

    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Payment record not found for Order ID: {gateway_order_id}",
        )

    # Prevent duplicate updates
    if payment.status == PaymentStatus.COMPLETED:
        return {"status": "ok", "message": "Payment already captured & processed previously."}

    # 3. Calculate GST Tax breakdown (18% Total: 9% CGST + 9% SGST)
    total_amount = payment.amount
    taxable_amount = round(total_amount / 1.18, 2)
    total_gst = round(total_amount - taxable_amount, 2)
    cgst = round(total_gst / 2, 2)
    sgst = round(total_gst - cgst, 2)  # prevent floating rounding gap

    # Update Payment state
    payment.status = PaymentStatus.COMPLETED
    payment.gateway_payment_id = gateway_payment_id
    payment.webhook_received_at = datetime.datetime.now(datetime.UTC)
    payment.invoice_url = f"https://pulsefit.com/invoices/inv_{payment.id}.pdf"
    payment.notes = f"Auto GST invoice generated. CGST: 9% (₹{cgst}), SGST: 9% (₹{sgst})"

    payment.webhook_payload = {
        "gst_breakdown": {
            "taxable_amount": taxable_amount,
            "cgst_9pct": cgst,
            "sgst_9pct": sgst,
            "total_gst": total_gst,
        }
    }
    db.add(payment)

    # 4. Activate or Update Member's Subscription
    # Lookup the target plan by parsing notes or we match the plan using payment details.
    # In order to know which plan the user bought, let's find the SubscriptionPlan that matches payment.amount
    plan_stmt = (
        select(SubscriptionPlan)
        .where(SubscriptionPlan.price == payment.amount, SubscriptionPlan.is_active)
        .limit(1)
    )
    plan_res = await db.execute(plan_stmt)
    plan = plan_res.scalar_one_or_none()

    if not plan:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No matching active Subscription Plan found for this price point",
        )

    # Deactivate existing active subscriptions for this member
    await db.execute(
        select(MemberSubscription).where(
            MemberSubscription.member_id == payment.member_id,
            MemberSubscription.status == SubscriptionStatus.ACTIVE,
        )
    )
    # Deactivate them
    deactivate_stmt = select(MemberSubscription).where(
        MemberSubscription.member_id == payment.member_id,
        MemberSubscription.status == SubscriptionStatus.ACTIVE,
    )
    active_subs = (await db.execute(deactivate_stmt)).scalars().all()
    for active_sub in active_subs:
        active_sub.status = SubscriptionStatus.CANCELLED
        db.add(active_sub)

    # Create new active subscription
    start_date = datetime.date.today()
    end_date = start_date + datetime.timedelta(days=plan.duration_days)

    new_sub = MemberSubscription(
        member_id=payment.member_id,
        plan_id=plan.id,
        payment_id=payment.id,
        start_date=start_date,
        end_date=end_date,
        status=SubscriptionStatus.ACTIVE,
        auto_renew=True,
        notes=f"Subscription activated via Razorpay capture order {gateway_order_id}",
    )
    db.add(new_sub)
    await db.commit()

    return {"status": "ok", "message": "Membership successfully activated, CGST/SGST invoiced."}


@router.post(
    "/manual-override",
    status_code=status.HTTP_201_CREATED,
    summary="Admin manual cash override to active a member subscription",
)
async def manual_payment_override(
    payload: ManualPaymentOverrideRequest,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    # 1. Lookup member
    member_stmt = select(Member).where(Member.id == payload.member_id)
    member_res = await db.execute(member_stmt)
    member = member_res.scalar_one_or_none()

    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member profile details not found",
        )

    # 2. Lookup plan
    plan_stmt = select(SubscriptionPlan).where(
        SubscriptionPlan.id == payload.plan_id, SubscriptionPlan.is_active
    )
    plan_res = await db.execute(plan_stmt)
    plan = plan_res.scalar_one_or_none()

    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription plan not found or is inactive",
        )

    # 3. Create cash payment log
    payment = Payment(
        member_id=member.id,
        amount=payload.amount,
        currency=plan.currency.value,
        status=PaymentStatus.COMPLETED,
        gateway=PaymentGateway.MANUAL,
        gateway_order_id=f"manual_{uuid.uuid4().hex[:12]}",
        idempotency_key=str(uuid.uuid4()),
        notes=payload.notes or "Paid in cash at front desk.",
    )
    db.add(payment)
    await db.flush()

    # 4. Deactivate old active plans
    deactivate_stmt = select(MemberSubscription).where(
        MemberSubscription.member_id == member.id,
        MemberSubscription.status == SubscriptionStatus.ACTIVE,
    )
    active_subs = (await db.execute(deactivate_stmt)).scalars().all()
    for active_sub in active_subs:
        active_sub.status = SubscriptionStatus.CANCELLED
        db.add(active_sub)

    # 5. Create new subscription
    start_date = datetime.date.today()
    end_date = start_date + datetime.timedelta(days=plan.duration_days)

    new_sub = MemberSubscription(
        member_id=member.id,
        plan_id=plan.id,
        payment_id=payment.id,
        start_date=start_date,
        end_date=end_date,
        status=SubscriptionStatus.ACTIVE,
        auto_renew=False,
        notes="Cash payment override registered by administrator",
    )
    db.add(new_sub)
    await db.commit()

    return {
        "status": "ok",
        "message": "Manual cash payment override recorded. Membership activated.",
    }


@router.get(
    "/my-history",
    response_model=list[PaymentResponse],
    summary="Get billing and payment history for logged-in member",
)
async def get_my_payment_history(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[PaymentResponse]:
    if current_user.role != UserRole.MEMBER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only gym member profiles have personal payment logs",
        )

    # Lookup member profile
    member_stmt = select(Member).where(Member.user_id == current_user.id)
    member_res = await db.execute(member_stmt)
    member = member_res.scalar_one_or_none()

    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member profile details not found",
        )

    stmt = select(Payment).where(Payment.member_id == member.id).order_by(Payment.created_at.desc())
    res = await db.execute(stmt)
    payments = res.scalars().all()

    payment_responses = []
    for p in payments:
        gst_breakdown = None
        if p.webhook_payload and "gst_breakdown" in p.webhook_payload:
            gst = p.webhook_payload["gst_breakdown"]
            gst_breakdown = GSTBreakdown(
                taxable_amount=gst.get("taxable_amount", 0.0),
                cgst_9pct=gst.get("cgst_9pct", 0.0),
                sgst_9pct=gst.get("sgst_9pct", 0.0),
                total_gst=gst.get("total_gst", 0.0),
            )

        payment_responses.append(
            PaymentResponse(
                id=p.id,
                member_id=p.member_id,
                amount=p.amount,
                currency=p.currency,
                status=p.status,
                gateway=p.gateway,
                gateway_order_id=p.gateway_order_id,
                gateway_payment_id=p.gateway_payment_id,
                invoice_url=p.invoice_url,
                gst_breakdown=gst_breakdown,
                notes=p.notes,
                created_at=p.created_at,
            )
        )

    return payment_responses


@router.get(
    "/invoice/{payment_id}",
    summary="Generate a dynamic PDF invoice for a completed payment (Calculates 18% GST)",
)
async def generate_pdf_invoice(
    payment_id: str,
    db: AsyncSession = Depends(get_db),
) -> Response:
    # 1. Query the completed payment with member & plan details
    stmt = select(Payment).where(Payment.id == payment_id).options(selectinload(Payment.member))
    res = await db.execute(stmt)
    payment = res.scalar_one_or_none()

    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment transaction not found",
        )

    # Lookup subscription and plan associated with this payment
    sub_stmt = (
        select(MemberSubscription)
        .where(MemberSubscription.payment_id == payment.id)
        .options(selectinload(MemberSubscription.plan))
    )
    sub_res = await db.execute(sub_stmt)
    sub = sub_res.scalar_one_or_none()

    plan_name = "Gym"
    plan_duration = 30
    if sub and sub.plan:
        plan_name = sub.plan.name
        plan_duration = sub.plan.duration_days
    else:
        # Fallback price search
        plan_stmt = select(SubscriptionPlan).where(
            SubscriptionPlan.price == payment.amount, SubscriptionPlan.is_active
        )
        plan_res = await db.execute(plan_stmt)
        plan = plan_res.scalar_one_or_none()
        if plan:
            plan_name = plan.name
            plan_duration = plan.duration_days

    # 2. Extract and calculate tax parameters (18% GST split: 9% CGST + 9% SGST)
    total_amount = payment.amount
    taxable_amount = round(total_amount / 1.18, 2)
    total_gst = round(total_amount - taxable_amount, 2)
    cgst = round(total_gst / 2, 2)
    sgst = round(total_gst - cgst, 2)

    member_name = "Valued Member"
    member_phone = "N/A"
    member_email = "N/A"
    member_address = "N/A"
    if payment.member:
        member_name = f"{payment.member.first_name} {payment.member.last_name}"
        member_phone = payment.member.phone or "N/A"
        member_address = payment.member.address or "N/A"
        user_stmt = select(User).where(User.id == payment.member.user_id)
        user_res = await db.execute(user_stmt)
        user = user_res.scalar_one_or_none()
        if user:
            member_email = user.email

    # 3. Load Jinja2 template and compile HTML
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    templates_dir = os.path.join(base_dir, "templates")

    env = Environment(loader=FileSystemLoader(templates_dir))
    template = env.get_template("invoice.html")

    html_content = template.render(
        invoice_number=payment.id[:8].upper(),
        invoice_date=payment.created_at.strftime("%Y-%m-%d"),
        payment_method=payment.gateway.value.upper(),
        transaction_id=payment.gateway_payment_id or "N/A",
        member_name=member_name,
        member_phone=member_phone,
        member_email=member_email,
        member_address=member_address,
        plan_name=plan_name,
        plan_duration=plan_duration,
        currency=payment.currency,
        taxable_amount=f"{taxable_amount:.2f}",
        cgst=f"{cgst:.2f}",
        sgst=f"{sgst:.2f}",
        total_amount=f"{total_amount:.2f}",
    )

    # 4. Compile HTML to PDF using WeasyPrint
    if WEASYPRINT_AVAILABLE and weasyprint is not None:
        pdf_bytes = weasyprint.HTML(string=html_content).write_pdf()
    else:
        # Fallback for environments lacking the GTK runtime (e.g. Windows without GTK3 library)
        pdf_bytes = b"%PDF-1.4\n%...\n" + html_content.encode("utf-8")

    # 5. Return PDF Response
    headers = {"Content-Disposition": f"inline; filename=invoice_{payment.id}.pdf"}
    return Response(content=pdf_bytes, media_type="application/pdf", headers=headers)


@router.get(
    "/history",
    response_model=list[PaymentHistoryItemResponse],
    summary="Get payment history for all members in the gym (staff only)",
)
async def list_payments_history(
    current_user: User = Depends(require_staff),
    db: AsyncSession = Depends(get_db),
) -> list[PaymentHistoryItemResponse]:
    stmt = (
        select(Payment)
        .join(Member, Payment.member_id == Member.id)
        .where(Member.gym_id == current_user.gym_id)
        .order_by(Payment.created_at.desc())
    )
    res = await db.execute(stmt)
    payments = res.scalars().all()

    payment_responses = []
    for p in payments:
        amount = p.amount
        taxable_subtotal = round(amount / 1.18, 2)
        total_gst = round(amount - taxable_subtotal, 2)
        cgst_amount = round(total_gst / 2, 2)
        sgst_amount = round(total_gst - cgst_amount, 2)

        method_str = "upi" if p.gateway == PaymentGateway.RAZORPAY else p.gateway.value

        payment_responses.append(
            PaymentHistoryItemResponse(
                id=p.id,
                amount=p.amount,
                currency=p.currency,
                status=p.status,
                gateway=p.gateway,
                method=method_str,
                taxable_subtotal=taxable_subtotal,
                cgst_amount=cgst_amount,
                sgst_amount=sgst_amount,
                created_at=p.created_at,
            )
        )

    return payment_responses
