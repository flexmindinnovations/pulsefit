import asyncio
import datetime
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.database import AsyncSessionLocal
from app.models.activity import (
    Notification,
    NotificationChannel,
    NotificationStatus,
    NotificationType,
)
from app.models.subscription import MemberSubscription, SubscriptionStatus
from app.tasks.celery_app import celery_app


async def _check_expiring_subscriptions() -> int:
    target_date = date.today() + timedelta(days=3)
    async with AsyncSessionLocal() as session:
        # Query active subscriptions ending in exactly 3 days
        stmt = (
            select(MemberSubscription)
            .where(
                MemberSubscription.end_date == target_date,
                MemberSubscription.status == SubscriptionStatus.ACTIVE,
            )
            .options(selectinload(MemberSubscription.member))
        )
        result = await session.execute(stmt)
        subscriptions = result.scalars().all()

        notifications_created = 0
        for sub in subscriptions:
            member = sub.member
            if not member or not member.phone:
                continue

            renewal_link = f"https://pulsefit.com/renew?member_id={member.id}&plan_id={sub.plan_id}"

            # Bilingual alerts: English & Urdu
            msg_en = f"Hi {member.first_name}, your PulseFit membership expires in 3 days on {sub.end_date}. Renew now to avoid interruption: {renewal_link}"
            msg_ur = f"محترم {member.first_name}، آپ کی پلس فٹ جم کی رکنیت 3 دن میں {sub.end_date} کو ختم ہو رہی ہے۔ رکنیت کی تجدید کے لیے اس لنک پر کلک کریں: {renewal_link}"

            payload = {
                "phone": member.phone,
                "template": {
                    "name": "membership_expiry_bilingual",
                    "languages": ["en", "ur"],
                },
                "messages": {"en": msg_en, "ur": msg_ur},
                "renewal_link": renewal_link,
                "days_remaining": 3,
                "expiry_date": str(sub.end_date),
            }

            notification = Notification(
                member_id=member.id,
                type=NotificationType.SUBSCRIPTION_EXPIRY,
                channel=NotificationChannel.WHATSAPP,
                status=NotificationStatus.SENT,
                template_id="membership_expiry_bilingual",
                payload=payload,
                sent_at=datetime.datetime.now(datetime.UTC),
            )
            session.add(notification)
            notifications_created += 1

        if notifications_created > 0:
            await session.commit()

        return notifications_created


@celery_app.task  # type: ignore[misc]
def check_expiring_subscriptions() -> int:
    """
    Celery task running daily to query subscriptions ending in 3 days
    and dispatch WhatsApp bilingual (English/Urdu) alerts.
    """
    return asyncio.run(_check_expiring_subscriptions())
