import hashlib
import hmac
import time
from datetime import timedelta
from typing import Any

import pendulum
from jose import JWTError, jwt  # type: ignore[import-untyped]

from app.core.config import get_settings

settings = get_settings()

import bcrypt

# ── Password hashing ──────────────────────────────────────────────────────────

def hash_password(plain: str) -> str:
    pwd_bytes = plain.encode('utf-8')
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(pwd_bytes, salt)
    return hashed.decode('utf-8')


def verify_password(plain: str, hashed: str) -> bool:
    try:
        pwd_bytes = plain.encode('utf-8')
        hashed_bytes = hashed.encode('utf-8')
        return bcrypt.checkpw(pwd_bytes, hashed_bytes)
    except Exception:
        return False


# ── JWT tokens ────────────────────────────────────────────────────────────────
def _create_token(data: dict[str, Any], expires_delta: timedelta) -> str:
    payload = data.copy()
    expire = pendulum.now("UTC") + expires_delta
    payload.update({"exp": expire, "iat": pendulum.now("UTC")})
    return str(jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM))


def create_access_token(user_id: str, role: str, gym_id: str) -> str:
    """Short-lived token (default 30 min) carried in Authorization header."""
    return _create_token(
        {"sub": user_id, "role": role, "gym_id": gym_id, "type": "access"},
        expires_delta=timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES),
    )


def create_refresh_token(user_id: str) -> str:
    """Long-lived token (default 7 days) stored in httpOnly cookie."""
    return _create_token(
        {"sub": user_id, "type": "refresh"},
        expires_delta=timedelta(days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS),
    )


def decode_access_token(token: str) -> dict[str, Any]:
    """
    Returns decoded payload or raises JWTError.
    Callers should handle JWTError → 401 Unauthorized.
    """
    payload: dict[str, Any] = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
    )
    if payload.get("type") != "access":
        raise JWTError("Invalid token type")
    return payload


def decode_refresh_token(token: str) -> str:
    """Returns user_id from a valid refresh token."""
    try:
        payload: dict[str, Any] = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
        if payload.get("type") != "refresh":
            raise JWTError("Invalid token type")
        return str(payload["sub"])
    except JWTError:
        raise


# ── QR token engine (rolling 15-second HMAC-SHA256) ──────────────────────────
_QR_WINDOW = settings.REDIS_QR_TTL_SECONDS  # 15 s


def _current_window() -> int:
    """Returns the current 15-second window index."""
    return int(time.time()) // _QR_WINDOW


def generate_qr_token(member_id: str, gym_id: str) -> str:
    """
    Generates a QR token valid for the current 15-second window.
    Token format: HMAC-SHA256(secret, "{member_id}:{gym_id}:{window}")

    The mobile app polls this every 14 seconds and re-renders the QR code.
    """
    window = _current_window()
    message = f"{member_id}:{gym_id}:{window}"
    return hmac.new(
        settings.JWT_SECRET_KEY.encode(),
        message.encode(),
        hashlib.sha256,
    ).hexdigest()


def verify_qr_token(token: str, member_id: str, gym_id: str) -> bool:
    """
    Accepts the current window OR the previous window (grace period).
    This prevents rejection at the exact window boundary.
    """
    for window_offset in (0, -1):
        window = _current_window() + window_offset
        message = f"{member_id}:{gym_id}:{window}"
        expected = hmac.new(
            settings.JWT_SECRET_KEY.encode(),
            message.encode(),
            hashlib.sha256,
        ).hexdigest()
        if hmac.compare_digest(token, expected):
            return True
    return False
