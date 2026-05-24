import asyncio
import datetime
from datetime import date

from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.models.activity import (
    Attendance,
    Notification,
    NotificationChannel,
    NotificationStatus,
    NotificationType,
)
from app.models.member import Member
from app.tasks.celery_app import celery_app


async def _check_at_risk_churn() -> int:
    today = date.today()
    async with AsyncSessionLocal() as session:
        # 1. Query all active members
        stmt = select(Member).where(Member.is_active)
        res = await session.execute(stmt)
        members = res.scalars().all()

        notifications_created = 0
        for member in members:
            # 2. Find latest check-in for this member
            att_stmt = (
                select(Attendance)
                .where(Attendance.member_id == member.id)
                .order_by(Attendance.check_in_time.desc())
                .limit(1)
            )
            att_res = await session.execute(att_stmt)
            latest_attendance = att_res.scalar_one_or_none()

            flagged = False
            last_seen_str = "Never"
            if latest_attendance:
                # check_in_time is timezone-aware datetime or pendulum datetime
                last_seen_date = latest_attendance.check_in_time.date()
                days_since_check_in = (today - last_seen_date).days
                if days_since_check_in >= 5:
                    flagged = True
                    last_seen_str = str(last_seen_date)
            else:
                # If they never checked in, check if their profile was created >= 5 days ago
                member_created_date = member.created_at.date()
                if (today - member_created_date).days >= 5:
                    flagged = True

            if flagged:
                # 3. Create multilingual FCM payload in Hindi and Marathi
                msg_hi = f"नमस्ते {member.first_name}! हम आपको जिम में मिस कर रहे हैं। आपके स्वास्थ्य लक्ष्यों को प्राप्त करने के लिए फिर से शुरू करें!"
                msg_mr = f"नमस्कार {member.first_name}! आम्ही तुम्हाला जिममध्ये मिस करत आहोत. तुमचे फिटनेसचे उद्दिष्ट गाठण्यासाठी पुन्हा सुरुवात करा!"

                payload = {
                    "token": f"mock_fcm_token_{member.id}",
                    "notification": {
                        "title": "We miss you at PulseFit!",
                        "title_hi": "हम आपको मिस कर रहे हैं!",
                        "title_mr": "आम्ही तुम्हाला मिस करत आहोत!",
                    },
                    "messages": {"hi": msg_hi, "mr": msg_mr},
                    "data": {
                        "type": "retention_alert",
                        "member_id": member.id,
                        "last_seen": last_seen_str,
                    },
                }

                notification = Notification(
                    member_id=member.id,
                    type=NotificationType.WORKOUT_REMINDER,
                    channel=NotificationChannel.PUSH,
                    status=NotificationStatus.SENT,
                    template_id="retention_multilingual_push",
                    payload=payload,
                    sent_at=datetime.datetime.now(datetime.UTC),
                )
                session.add(notification)
                notifications_created += 1

        if notifications_created > 0:
            await session.commit()

        return notifications_created


@celery_app.task  # type: ignore[misc]
def check_at_risk_churn() -> int:
    """
    Celery task running daily to flag members absent for >= 5 days
    and dispatch FCM push alerts in Hindi/Marathi.
    """
    return asyncio.run(_check_at_risk_churn())
