"""Security utilities: Argon2id password hashing and PIN hashing."""
import hashlib
import hmac

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from app.config import get_settings

settings = get_settings()
_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _hasher.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against an Argon2id hash."""
    try:
        return _hasher.verify(hashed_password, password)
    except (VerifyMismatchError, Exception):
        return False


def hash_tracking_pin(pin: str) -> str:
    """Hash a 6-digit victim tracking PIN using HMAC-SHA256 with server pepper."""
    key = settings.PEPPER_SECRET.encode("utf-8")
    return hmac.new(key, pin.encode("utf-8"), hashlib.sha256).hexdigest()


def verify_tracking_pin(pin: str, hashed_pin: str) -> bool:
    """Constant-time comparison for tracking PIN verification."""
    candidate_hash = hash_tracking_pin(pin)
    return hmac.compare_digest(candidate_hash, hashed_pin)
