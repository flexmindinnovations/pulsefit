from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from typing import Any

import redis.asyncio as aioredis  # type: ignore[import-untyped]
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import ORJSONResponse

from app.core.config import get_settings
from app.core.database import engine
from app.routers import attendance, auth, members, payments, classes, analytics, users, trainers, communications, plans
from app.routers import settings as settings_router

app_settings = get_settings()

# ── Redis connection (shared app state) ───────────────────────────────────────
redis_client: aioredis.Redis | None = None


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """
    Startup / shutdown lifecycle.
    - Connects to Redis on startup
    - Closes Redis + DB engine on shutdown
    """
    global redis_client
    redis_client = await aioredis.from_url(
        app_settings.REDIS_URL,
        encoding="utf-8",
        decode_responses=True,
    )
    app.state.redis = redis_client

    yield  # app runs here

    await redis_client.aclose()
    await engine.dispose()


# ── App factory ───────────────────────────────────────────────────────────────
def create_app() -> FastAPI:
    app = FastAPI(
        title="PulseFit API",
        description=(
            "Business management platform for fitness centers. "
            "Handles members, subscriptions, QR attendance, payments, "
            "trainer scheduling, and personalized fitness plans."
        ),
        version="0.1.0",
        docs_url="/docs" if app_settings.APP_DEBUG else None,
        redoc_url="/redoc" if app_settings.APP_DEBUG else None,
        openapi_url="/openapi.json",
        default_response_class=ORJSONResponse,  # faster JSON serialization
        lifespan=lifespan,
    )

    # ── Middleware ─────────────────────────────────────────────────────────────
    app.add_middleware(GZipMiddleware, minimum_size=1000)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ── Routers ────────────────────────────────────────────────────────────────
    api_prefix = "/api/v1"
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(members.router, prefix=api_prefix)
    app.include_router(attendance.router, prefix=api_prefix)
    app.include_router(payments.router, prefix=api_prefix)
    app.include_router(classes.router, prefix=api_prefix)
    app.include_router(analytics.router, prefix=api_prefix)
    app.include_router(settings_router.router, prefix=api_prefix)
    app.include_router(users.router, prefix=api_prefix)
    app.include_router(trainers.router, prefix=api_prefix)
    app.include_router(communications.router, prefix=api_prefix)
    app.include_router(plans.router, prefix=api_prefix)
    # Phase 3+ routers (uncomment as we build them):
    # app.include_router(subscriptions.router, prefix=api_prefix)
    # app.include_router(workouts.router, prefix=api_prefix)
    # app.include_router(diet.router, prefix=api_prefix)

    # ── Health check ───────────────────────────────────────────────────────────
    @app.get("/health", tags=["System"], include_in_schema=False)
    async def health(request: Request) -> dict[str, Any]:
        redis_ok = False
        try:
            await request.app.state.redis.ping()
            redis_ok = True
        except Exception:
            pass
        return {
            "status": "ok",
            "env": app_settings.APP_ENV,
            "redis": redis_ok,
        }

    return app


app = create_app()
