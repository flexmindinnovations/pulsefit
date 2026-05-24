from celery import Celery  # type: ignore

from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "pulsefit",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Kolkata",
    enable_utc=True,
    imports=["app.tasks.billing", "app.tasks.retention"],
)

celery_app.conf.beat_schedule = {
    "expiring-subscriptions-check": {
        "task": "app.tasks.billing.check_expiring_subscriptions",
        "schedule": 86400.0,  # Once daily
    },
    "at-risk-churn-check": {
        "task": "app.tasks.retention.check_at_risk_churn",
        "schedule": 86400.0,  # Once daily
    },
}
