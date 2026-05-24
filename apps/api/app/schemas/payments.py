import datetime

from pydantic import BaseModel

from app.models.activity import PaymentGateway, PaymentStatus


class GSTBreakdown(BaseModel):
    taxable_amount: float
    cgst_9pct: float
    sgst_9pct: float
    total_gst: float


class PaymentCreateRequest(BaseModel):
    plan_id: str
    gateway: PaymentGateway = PaymentGateway.RAZORPAY


class PaymentCreateResponse(BaseModel):
    payment_id: str
    amount: float
    currency: str
    gateway: PaymentGateway
    gateway_order_id: str
    gateway_key_id: str | None = None


class PaymentResponse(BaseModel):
    id: str
    member_id: str
    amount: float
    currency: str
    status: PaymentStatus
    gateway: PaymentGateway
    gateway_order_id: str | None
    gateway_payment_id: str | None
    invoice_url: str | None
    gst_breakdown: GSTBreakdown | None = None
    notes: str | None
    created_at: datetime.datetime

    model_config = {"from_attributes": True}


class ManualPaymentOverrideRequest(BaseModel):
    member_id: str
    plan_id: str
    amount: float
    notes: str | None = None


class PaymentHistoryItemResponse(BaseModel):
    id: str
    amount: float
    currency: str
    status: PaymentStatus
    gateway: PaymentGateway
    method: str
    taxable_subtotal: float
    cgst_amount: float
    sgst_amount: float
    created_at: datetime.datetime

    model_config = {"from_attributes": True}
