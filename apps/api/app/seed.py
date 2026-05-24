"""
PulseFit Database Seeder

Populates the PostgreSQL/Supabase database with realistic, high-fidelity development
data. This provides a complete out-of-the-box experience for the Administrative
Web Dashboard and Member Mobile Application.

Seed Entities Created:
  - 1 System Admin (Gym Owner)
  - 1 Premium Gym Profile ("PulseFit Premium")
  - 2 Professional Trainers (with availability, specialties, and bios)
  - 3 Members (including 'Mohammed Imran' with critical expiring subscriptions)
  - Subscription Plans (INR & USD structures)
  - Historical Check-In/Check-Out Logs (distributed for Peak Hours Spline Chart)
  - Razorpay & Cashfree Mock Payments (with broken down GST digital invoices)
  - Interactive Workout & Diet Programs (including Exercise lists like Squats)
  - Multilingual Notification Logs (English, Hindi, Marathi, Urdu push/WhatsApp logs)
"""

import asyncio
import datetime
import random
import sys
import uuid
from typing import TypedDict

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

# Add current workspace to path for script execution
sys.path.append(".")

from app.core.config import get_settings
from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.models import (
    Attendance,
    AttendanceMethod,
    Currency,
    DietPlan,
    Exercise,
    ExerciseType,
    Gender,
    Gym,
    Meal,
    MealType,
    Member,
    MemberSubscription,
    Notification,
    NotificationChannel,
    NotificationStatus,
    NotificationType,
    Payment,
    PaymentGateway,
    PaymentStatus,
    SessionStatus,
    SubscriptionPlan,
    SubscriptionStatus,
    Trainer,
    TrainerAssignment,
    TrainingSession,
    User,
    UserRole,
    WorkoutPlan,
)

settings = get_settings()


class MemberConfig(TypedDict):
    member: Member
    attendance_rate: float
    active_until: int


async def clear_database(db: AsyncSession) -> None:
    """Safely cleans out existing tables in the database before seeding."""
    print("🧹 Cleaning out existing records from tables...")
    # Clean up in dependency order (children first)
    tables_to_clear = [
        Notification,
        Meal,
        DietPlan,
        Exercise,
        WorkoutPlan,
        TrainingSession,
        Attendance,
        MemberSubscription,
        Payment,
        SubscriptionPlan,
        TrainerAssignment,
        Trainer,
        Member,
        Gym,
        User,
    ]

    for table in tables_to_clear:
        await db.execute(delete(table))

    await db.commit()
    print("✨ Database successfully cleared.")


async def seed_data() -> None:
    """Populates all required entities into the database using asyncpg driver."""
    print(f"🚀 Connecting to database: {settings.DATABASE_URL}")

    async with AsyncSessionLocal() as db:
        try:
            # 1. Clear database
            await clear_database(db)

            print("👤 Seeding system users and profiles...")

            # Helper for password hash
            default_password_hash = hash_password("PulseFit2026!")

            # ── 1. Create Gym Owner / Admin ───────────────────────────────────
            owner_user = User(
                id=str(uuid.uuid4()),
                email="owner@pulsefit.com",
                phone="+919876543210",
                password_hash=default_password_hash,
                role=UserRole.ADMIN,
                gym_id=None,  # will assign after gym is created
                is_active=True,
                is_verified=True,
            )
            db.add(owner_user)
            await db.flush()

            # ── 2. Create Gym Profile ─────────────────────────────────────────
            gym = Gym(
                id=str(uuid.uuid4()),
                name="PulseFit Premium",
                address="4th Floor, Nebula Tech Park, Hitech City, Hyderabad, Telangana - 500081",
                phone="+914044556677",
                email="contact@pulsefit.com",
                logo_url="https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=300",
                owner_id=owner_user.id,
                settings={
                    "currency": "INR",
                    "tax_rate_gst": 18,  # 9% CGST + 9% SGST
                    "allow_biometric": True,
                    "whatsapp_auto_reminders": True,
                },
                is_active=True,
            )
            db.add(gym)
            await db.flush()

            # Assign Owner's gym_id
            owner_user.gym_id = gym.id
            db.add(owner_user)

            # ── 3. Create Professional Trainers ─────────────────────────────────
            # Trainer 1: Strength & Conditioning coach
            trainer_1_user = User(
                id=str(uuid.uuid4()),
                email="karan.singh@pulsefit.com",
                phone="+919988776655",
                password_hash=default_password_hash,
                role=UserRole.TRAINER,
                gym_id=gym.id,
                is_active=True,
                is_verified=True,
            )
            db.add(trainer_1_user)
            await db.flush()

            trainer_1 = Trainer(
                id=str(uuid.uuid4()),
                user_id=trainer_1_user.id,
                gym_id=gym.id,
                first_name="Karan",
                last_name="Singh",
                specialties=["Strength Training", "Powerlifting", "Hypertrophy coach"],
                bio="Former competitive powerlifter with 8+ years coaching athletes to build muscle and peak strength.",
                certifications=["NSCA-CSCS", "ISSA Master Trainer"],
                available_slots={
                    "monday": ["07:00-11:00", "16:00-20:00"],
                    "wednesday": ["07:00-11:00", "16:00-20:00"],
                    "friday": ["07:00-11:00", "16:00-20:00"],
                },
                is_active=True,
            )
            db.add(trainer_1)

            # Trainer 2: Yoga & Diet specialist
            trainer_2_user = User(
                id=str(uuid.uuid4()),
                email="ananya.sharma@pulsefit.com",
                phone="+919988776644",
                password_hash=default_password_hash,
                role=UserRole.TRAINER,
                gym_id=gym.id,
                is_active=True,
                is_verified=True,
            )
            db.add(trainer_2_user)
            await db.flush()

            trainer_2 = Trainer(
                id=str(uuid.uuid4()),
                user_id=trainer_2_user.id,
                gym_id=gym.id,
                first_name="Ananya",
                last_name="Sharma",
                specialties=["Vinyasa Yoga", "Dietary Nutrition", "HIIT"],
                bio="Holistic wellness expert focused on functional flexibility, yoga alignment, and custom meal planning.",
                certifications=["RYT-500 Yoga Alliance", "Certified Sports Nutritionist"],
                available_slots={
                    "tuesday": ["08:00-12:00", "17:00-21:00"],
                    "thursday": ["08:00-12:00", "17:00-21:00"],
                    "saturday": ["09:00-13:00"],
                },
                is_active=True,
            )
            db.add(trainer_2)

            # ── 4. Create Gym Subscription Plans ──────────────────────────────
            plan_gold = SubscriptionPlan(
                id=str(uuid.uuid4()),
                gym_id=gym.id,
                name="Monthly Gold Plan",
                description="Unrestricted gym access, free locker, and weekly group fitness sessions.",
                duration_days=30,
                price=1999.00,
                currency=Currency.INR,
                features=["All Gym Equipments", "Locker Access", "1 Fitness Assessment"],
                max_sessions_per_week=None,
                is_active=True,
                sort_order=1,
            )
            plan_elite = SubscriptionPlan(
                id=str(uuid.uuid4()),
                gym_id=gym.id,
                name="Annual Elite Trainer Plan",
                description="Year-round access + dedicated 1-on-1 personal training (2 sessions/week) + custom diet chart.",
                duration_days=365,
                price=18999.00,
                currency=Currency.INR,
                features=[
                    "All Gym Equipments",
                    "1-on-1 Personal Trainer",
                    "Customized Diet Plans",
                    "Steam & Sauna Room",
                ],
                max_sessions_per_week=2,
                is_active=True,
                sort_order=2,
            )
            db.add(plan_gold)
            db.add(plan_elite)
            await db.flush()

            # ── 5. Create Members ─────────────────────────────────────────────
            # Member 1: 'Mohammed Imran' (Expiring Soon - 3 days left!)
            imran_user = User(
                id=str(uuid.uuid4()),
                email="imran@pulsefit.com",
                phone="+919000112233",
                password_hash=default_password_hash,
                role=UserRole.MEMBER,
                gym_id=gym.id,
                is_active=True,
                is_verified=True,
            )
            db.add(imran_user)
            await db.flush()

            imran_member = Member(
                id=str(uuid.uuid4()),
                user_id=imran_user.id,
                gym_id=gym.id,
                first_name="Mohammed",
                last_name="Imran",
                phone="+919000112233",
                date_of_birth=datetime.date(1996, 7, 24),
                gender=Gender.MALE,
                address="Flat 202, Fortune Residency, Madhapur, Hyderabad - 500081",
                emergency_contact_name="Yasmin Begum",
                emergency_contact_phone="+919000112244",
                profile_photo_url="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150",
                health_notes="Slight lower back tightness; avoid heavy conventional deadlifts.",
                is_active=True,
            )
            db.add(imran_member)

            # Member 2: 'Pooja Patel' (Active member)
            pooja_user = User(
                id=str(uuid.uuid4()),
                email="pooja@pulsefit.com",
                phone="+919111223344",
                password_hash=default_password_hash,
                role=UserRole.MEMBER,
                gym_id=gym.id,
                is_active=True,
                is_verified=True,
            )
            db.add(pooja_user)
            await db.flush()

            pooja_member = Member(
                id=str(uuid.uuid4()),
                user_id=pooja_user.id,
                gym_id=gym.id,
                first_name="Pooja",
                last_name="Patel",
                phone="+919111223344",
                date_of_birth=datetime.date(1998, 3, 14),
                gender=Gender.FEMALE,
                address="B-403, Skyline Heights, Gachibowli, Hyderabad - 500032",
                emergency_contact_name="Rajesh Patel",
                emergency_contact_phone="+919111223355",
                profile_photo_url="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150",
                health_notes="No major injuries. Lactose intolerant.",
                is_active=True,
            )
            db.add(pooja_member)

            # Member 3: 'Amit Deshmukh' (At-Risk Member, has missed last 6 days)
            amit_user = User(
                id=str(uuid.uuid4()),
                email="amit@pulsefit.com",
                phone="+919222334455",
                password_hash=default_password_hash,
                role=UserRole.MEMBER,
                gym_id=gym.id,
                is_active=True,
                is_verified=True,
            )
            db.add(amit_user)
            await db.flush()

            amit_member = Member(
                id=str(uuid.uuid4()),
                user_id=amit_user.id,
                gym_id=gym.id,
                first_name="Amit",
                last_name="Deshmukh",
                phone="+919222334455",
                date_of_birth=datetime.date(1991, 11, 2),
                gender=Gender.MALE,
                address="House 45, Lane 3, Jubilee Hills, Hyderabad - 500033",
                emergency_contact_name="Sunita Deshmukh",
                emergency_contact_phone="+919222334466",
                profile_photo_url="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150",
                health_notes="Recovering from minor right knee meniscus strain.",
                is_active=True,
            )
            db.add(amit_member)
            await db.flush()

            # ── 6. Create Assignments ─────────────────────────────────────────
            # Assign Karan to Imran (Elite plan personal trainer)
            imran_karan_assign = TrainerAssignment(
                id=str(uuid.uuid4()),
                trainer_id=trainer_1.id,
                member_id=imran_member.id,
                start_date=datetime.date.today() - datetime.timedelta(days=27),
                end_date=None,
                notes="Focusing on hypertrophy and strength metrics.",
                is_active=True,
            )
            db.add(imran_karan_assign)
            await db.flush()

            # ── 7. Create Payments & Member Subscriptions ──────────────────
            # Seeding Imran's Subscription: Monthly Gold - Expiry in exactly 3 Days!
            imran_start = datetime.date.today() - datetime.timedelta(days=27)
            imran_expiry = imran_start + datetime.timedelta(days=30)  # expires in 3 days!

            # Render a GST Invoice structure for Imran's payment
            imran_payment = Payment(
                id=str(uuid.uuid4()),
                member_id=imran_member.id,
                amount=1999.00,
                currency="INR",
                status=PaymentStatus.COMPLETED,
                gateway=PaymentGateway.RAZORPAY,
                gateway_order_id="order_imran_gold_101",
                gateway_payment_id="pay_imran_gold_101",
                gateway_signature="sig_imran_gold_101_xxxx",
                idempotency_key=str(uuid.uuid4()),
                webhook_received_at=datetime.datetime.now(datetime.UTC)
                - datetime.timedelta(days=27),
                webhook_payload={
                    "gateway": "razorpay",
                    "event": "payment.captured",
                    "amount_cents": 199900,
                    "gst_breakdown": {
                        "taxable_amount": 1694.07,
                        "cgst_9pct": 152.46,
                        "sgst_9pct": 152.46,
                        "total_gst": 304.93,
                    },
                },
                invoice_url="https://pulsefit.com/invoices/inv_imran_101.pdf",
                notes="Auto GST-invoice generated. CGST: 9%, SGST: 9%",
            )
            db.add(imran_payment)
            await db.flush()

            imran_subscription = MemberSubscription(
                id=str(uuid.uuid4()),
                member_id=imran_member.id,
                plan_id=plan_gold.id,
                payment_id=imran_payment.id,
                start_date=imran_start,
                end_date=imran_expiry,
                status=SubscriptionStatus.ACTIVE,
                auto_renew=True,
                notes="Critical subscription renewal upcoming in 3 days.",
            )
            db.add(imran_subscription)

            # Seeding Pooja's Subscription: Annual Elite - Fully active
            pooja_start = datetime.date.today() - datetime.timedelta(days=45)
            pooja_expiry = pooja_start + datetime.timedelta(days=365)

            pooja_payment = Payment(
                id=str(uuid.uuid4()),
                member_id=pooja_member.id,
                amount=18999.00,
                currency="INR",
                status=PaymentStatus.COMPLETED,
                gateway=PaymentGateway.CASHFREE,
                gateway_order_id="cf_order_pooja_102",
                gateway_payment_id="cf_pay_pooja_102",
                idempotency_key=str(uuid.uuid4()),
                webhook_received_at=datetime.datetime.now(datetime.UTC)
                - datetime.timedelta(days=45),
                webhook_payload={
                    "gateway": "cashfree",
                    "status": "SUCCESS",
                    "gst_breakdown": {
                        "taxable_amount": 16100.85,
                        "cgst_9pct": 1449.07,
                        "sgst_9pct": 1449.07,
                        "total_gst": 2898.15,
                    },
                },
                invoice_url="https://pulsefit.com/invoices/inv_pooja_102.pdf",
                notes="GST auto-invoiced successfully.",
            )
            db.add(pooja_payment)
            await db.flush()

            pooja_subscription = MemberSubscription(
                id=str(uuid.uuid4()),
                member_id=pooja_member.id,
                plan_id=plan_elite.id,
                payment_id=pooja_payment.id,
                start_date=pooja_start,
                end_date=pooja_expiry,
                status=SubscriptionStatus.ACTIVE,
                auto_renew=False,
                notes="Active annual elite package.",
            )
            db.add(pooja_subscription)

            # Seeding Amit's Subscription: Expired 6 days ago (explaining why he hasn't checked in!)
            amit_start = datetime.date.today() - datetime.timedelta(days=36)
            amit_expiry = amit_start + datetime.timedelta(days=30)  # expired 6 days ago!

            amit_payment = Payment(
                id=str(uuid.uuid4()),
                member_id=amit_member.id,
                amount=1999.00,
                currency="INR",
                status=PaymentStatus.COMPLETED,
                gateway=PaymentGateway.MANUAL,
                idempotency_key=str(uuid.uuid4()),
                invoice_url=None,
                notes="Paid cash on the counter.",
            )
            db.add(amit_payment)
            await db.flush()

            amit_subscription = MemberSubscription(
                id=str(uuid.uuid4()),
                member_id=amit_member.id,
                plan_id=plan_gold.id,
                payment_id=amit_payment.id,
                start_date=amit_start,
                end_date=amit_expiry,
                status=SubscriptionStatus.EXPIRED,
                auto_renew=False,
                notes="Subscription expired. Retention alert rules pending.",
            )
            db.add(amit_subscription)
            await db.flush()

            # ── 8. Create Attendance Logs (Distributed for Peak Spline Chart) ────
            print("📈 Seeding historical attendance check-in logs...")

            # To generate a beautiful line chart tracking peak traffic, we seed
            # check-ins distributed across the day.
            # Traffic Distribution Targets:
            # - Early Morning Peak (6:00 AM - 9:00 AM) -> ~35% of traffic
            # - Midday Lull (11:00 AM - 3:00 PM) -> ~15% of traffic
            # - Evening Rush Hour Peak (5:00 PM - 8:00 PM) -> ~50% of traffic

            check_in_hours = [
                6,
                6,
                7,
                7,
                7,
                8,
                8,  # Morning (7 check-ins)
                9,
                10,
                12,
                14,  # Midday Lull (4 check-ins)
                17,
                17,
                17,
                18,
                18,
                18,
                18,
                19,
                19,  # Evening Rush (10 check-ins)
            ]

            # Let's seed logs for the last 15 days
            base_date = datetime.date.today()
            total_attendance_seeded = 0

            # We seed for Imran and Pooja regularly. Amit only checked in until 6 days ago.
            members_list: list[MemberConfig] = [
                {"member": imran_member, "attendance_rate": 0.85, "active_until": 0},
                {"member": pooja_member, "attendance_rate": 0.90, "active_until": 0},
                {
                    "member": amit_member,
                    "attendance_rate": 0.70,
                    "active_until": 6,
                },  # stopped coming 6 days ago
            ]

            for day_offset in range(15):
                log_date = base_date - datetime.timedelta(days=day_offset)

                for member_cfg in members_list:
                    # Skip Amit if he had already stopped coming
                    if member_cfg["active_until"] > 0 and day_offset < member_cfg["active_until"]:
                        continue

                    # Determine check-in probability
                    if random.random() > member_cfg["attendance_rate"]:
                        continue

                    # Pick a randomized hour from our distribution spectrum
                    hour = random.choice(check_in_hours)
                    minute = random.randint(0, 59)

                    check_in_dt = datetime.datetime.combine(
                        log_date, datetime.time(hour, minute)
                    ).replace(tzinfo=datetime.UTC)

                    duration_hours = random.choice([1.0, 1.25, 1.5, 2.0])
                    check_out_dt = check_in_dt + datetime.timedelta(hours=duration_hours)

                    attendance_log = Attendance(
                        id=str(uuid.uuid4()),
                        member_id=member_cfg["member"].id,
                        gym_id=gym.id,
                        check_in_time=check_in_dt,
                        check_out_time=check_out_dt,
                        method=random.choice([AttendanceMethod.QR, AttendanceMethod.BIOMETRIC]),
                        qr_token_used=str(uuid.uuid4())[:16],
                        notes=None,
                    )
                    db.add(attendance_log)
                    total_attendance_seeded += 1

            await db.flush()

            # ── 9. Create Training Sessions ───────────────────────────────────
            # Seed 1 completed session for Imran with Karan
            completed_session = TrainingSession(
                id=str(uuid.uuid4()),
                trainer_id=trainer_1.id,
                member_id=imran_member.id,
                scheduled_at=datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=2),
                duration_minutes=60,
                status=SessionStatus.COMPLETED,
                notes="Excellent effort on deadlift technique.",
                feedback_rating=5,
                feedback_note="Trainer Karan adjusted my stances perfectly. Back pain felt much less.",
            )
            db.add(completed_session)

            # Seed 1 upcoming session for Imran
            upcoming_session = TrainingSession(
                id=str(uuid.uuid4()),
                trainer_id=trainer_1.id,
                member_id=imran_member.id,
                scheduled_at=datetime.datetime.now(datetime.UTC) + datetime.timedelta(days=1),
                duration_minutes=60,
                status=SessionStatus.SCHEDULED,
                notes="Focusing on leg hypertrophy metrics.",
                feedback_rating=None,
                feedback_note=None,
            )
            db.add(upcoming_session)
            await db.flush()

            # ── 10. Create Interactive Workouts ───────────────────────────────
            print("🏋️ Seeding interactive workout routines...")
            imran_workout_plan = WorkoutPlan(
                id=str(uuid.uuid4()),
                member_id=imran_member.id,
                trainer_id=trainer_1.id,
                name="Hypertrophy A — Strength Focus",
                description="Targeting massive leg hypertrophy and dynamic form checks.",
                goal="Build absolute muscle mass while protecting lower back.",
                weeks_duration=12,
                days_per_week=4,
                is_active=True,
            )
            db.add(imran_workout_plan)
            await db.flush()

            # Exercises under Imran's workout plan
            squats = Exercise(
                id=str(uuid.uuid4()),
                workout_plan_id=imran_workout_plan.id,
                name="Barbell Back Squats",
                exercise_type=ExerciseType.STRENGTH,
                sets=4,
                reps=10,
                weight_kg=85.0,
                rest_seconds=90,
                order_index=1,
                notes="Keep weight on heels, maintain dynamic spine alignment, check checklist off.",
                video_url="https://assets.mixkit.co/videos/preview/mixkit-man-doing-squats-with-barbell-in-the-gym-23423-large.mp4",
            )
            leg_press = Exercise(
                id=str(uuid.uuid4()),
                workout_plan_id=imran_workout_plan.id,
                name="Leg Press (45 Degrees)",
                exercise_type=ExerciseType.STRENGTH,
                sets=3,
                reps=12,
                weight_kg=140.0,
                rest_seconds=60,
                order_index=2,
                notes="Do not lock knees at the peak of the press.",
                video_url=None,
            )
            db.add(squats)
            db.add(leg_press)

            # ── 11. Create Diet Plans & Meals ────────────────────────────────
            print("🥗 Seeding nutrition charts and meal templates...")
            imran_diet_plan = DietPlan(
                id=str(uuid.uuid4()),
                member_id=imran_member.id,
                trainer_id=trainer_1.id,
                name="High Protein Lean Mass Plan",
                description="Seeded macronutrients designed to power heavy strength sessions.",
                calories_target=2800,
                protein_g=180.0,
                carbs_g=320.0,
                fat_g=80.0,
                water_ml=3500,
                is_active=True,
                dietary_restrictions="None",
            )
            db.add(imran_diet_plan)
            await db.flush()

            breakfast = Meal(
                id=str(uuid.uuid4()),
                diet_plan_id=imran_diet_plan.id,
                meal_type=MealType.BREAKFAST,
                name="Oatmeal & Eggs Power Mix",
                description="75g whole oats, 4 egg whites, 1 whole egg, 1 sliced banana.",
                calories=580,
                protein_g=38.0,
                carbs_g=75.0,
                fat_g=12.0,
                recipe_url=None,
            )
            post_workout = Meal(
                id=str(uuid.uuid4()),
                diet_plan_id=imran_diet_plan.id,
                meal_type=MealType.POST_WORKOUT,
                name="Whey Shakes & Rice Cakes",
                description="2 scoops Whey protein isolate, 4 rice cakes with peanut butter.",
                calories=420,
                protein_g=52.0,
                carbs_g=35.0,
                fat_g=8.0,
                recipe_url=None,
            )
            db.add(breakfast)
            db.add(post_workout)

            # ── 12. Create Multilingual Notification Logs ────────────────────
            print("💬 Seeding automation notification logs...")
            # We seed Push and WhatsApp logs to match the Communications panel

            # Imran Notification 1: Expiry warning in English (active)
            imran_notif_en = Notification(
                id=str(uuid.uuid4()),
                member_id=imran_member.id,
                type=NotificationType.SUBSCRIPTION_EXPIRY,
                channel=NotificationChannel.WHATSAPP,
                status=NotificationStatus.SENT,
                template_id="expiry_alert_en_101",
                payload={
                    "language": "en",
                    "message": f"Hi {imran_member.full_name}, your membership expires in 3 days! Pay now: https://pulsefit.com/pay/imran",
                },
                sent_at=datetime.datetime.now(datetime.UTC) - datetime.timedelta(hours=6),
                retry_count=0,
            )
            db.add(imran_notif_en)

            # Imran Notification 2: Expiry warning in Urdu (active)
            imran_notif_ur = Notification(
                id=str(uuid.uuid4()),
                member_id=imran_member.id,
                type=NotificationType.SUBSCRIPTION_EXPIRY,
                channel=NotificationChannel.WHATSAPP,
                status=NotificationStatus.SENT,
                template_id="expiry_alert_ur_101",
                payload={
                    "language": "ur",
                    "message": f"سلام {imran_member.full_name}، ممبرشپ ختم ہو رہی ہے۔ [Link]",
                },
                sent_at=datetime.datetime.now(datetime.UTC) - datetime.timedelta(hours=6),
                retry_count=0,
            )
            db.add(imran_notif_ur)

            # Pooja Notification: Attendance confirmation in Marathi
            pooja_notif = Notification(
                id=str(uuid.uuid4()),
                member_id=pooja_member.id,
                type=NotificationType.ATTENDANCE_CONFIRMATION,
                channel=NotificationChannel.PUSH,
                status=NotificationStatus.DELIVERED,
                template_id="checkin_alert_mr_102",
                payload={
                    "language": "mr",
                    "message": f"नमस्ते {pooja_member.full_name}, आजचे उपस्थिती नोंदवले गेले आहे.",
                },
                sent_at=datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=1),
                retry_count=0,
            )
            db.add(pooja_notif)

            # Amit Notification: Automated Attendance Drop Alert (Retention trigger!)
            amit_notif = Notification(
                id=str(uuid.uuid4()),
                member_id=amit_member.id,
                type=NotificationType.CUSTOM,
                channel=NotificationChannel.WHATSAPP,
                status=NotificationStatus.SENT,
                template_id="attendance_drop_hi_103",
                payload={
                    "language": "hi",
                    "message": f"नमस्ते {amit_member.full_name}, हमने देखा कि आप 5 दिनों से जिम नहीं आए हैं। क्या सब ठीक है? हम आपकी मदद के लिए तैयार हैं!",
                },
                sent_at=datetime.datetime.now(datetime.UTC) - datetime.timedelta(days=1),
                retry_count=0,
            )
            db.add(amit_notif)

            # Final Commit for the entire batch
            await db.commit()
            print("🎉 Seeding batch successfully written & committed to database!")

            # ── 13. Double check and validation log ────────────────────────
            print("\n📊 ── Database Verification Metrics ────────────────────────")
            print(f"  ✓ Gym profile: {gym.name}")
            print("  ✓ Gym Owner created: owner@pulsefit.com")

            # Query counts to verify
            user_count = (await db.execute(select(User))).scalars().all()
            member_count = (await db.execute(select(Member))).scalars().all()
            trainer_count = (await db.execute(select(Trainer))).scalars().all()
            payment_count = (await db.execute(select(Payment))).scalars().all()
            notif_count = (await db.execute(select(Notification))).scalars().all()

            print(f"  ✓ Total system users created: {len(user_count)}")
            print(f"  ✓ Total trainer profiles: {len(trainer_count)}")
            print(f"  ✓ Total member profiles: {len(member_count)}")
            print(
                f"  ✓ Total historical attendance logs: {total_attendance_seeded} (Distributed for Spline Chart)"
            )
            print(f"  ✓ Total Razorpay / Cashfree payments: {len(payment_count)}")
            print(f"  ✓ Total automated notification logs: {len(notif_count)}")
            print("============================================================")

        except Exception as err:
            await db.rollback()
            print(f"❌ Error encountered during seeding: {err}")
            raise err


if __name__ == "__main__":
    print("🔋 Initializing Async Database Seeder...")
    asyncio.run(seed_data())
