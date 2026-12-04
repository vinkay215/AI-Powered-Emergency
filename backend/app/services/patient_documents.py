"""Encrypt patient document fields at rest and derive keyed duplicate-check values."""

import base64
import hashlib
import hmac
import json
import secrets
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import HTTPException
from app.core.config import settings

AAD = b"triageflow:patient-identity:v1"


def _key() -> bytes:
    value = settings.pii_encryption_key
    if len(value) < 32:
        raise HTTPException(503, "PII_ENCRYPTION_NOT_CONFIGURED")
    return hashlib.sha256(value.encode("utf-8")).digest()


def encrypt_identity_data(value: dict) -> str:
    nonce = secrets.token_bytes(12)
    ciphertext = AESGCM(_key()).encrypt(nonce, json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode(), AAD)
    return base64.urlsafe_b64encode(nonce + ciphertext).decode("ascii")


def decrypt_identity_data(value: str) -> dict:
    try:
        raw = base64.urlsafe_b64decode(value.encode("ascii"))
        plain = AESGCM(_key()).decrypt(raw[:12], raw[12:], AAD)
        return json.loads(plain)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(500, "PATIENT_DOCUMENT_DATA_UNAVAILABLE") from None


def identity_hash(value: str | None, kind: str) -> str | None:
    if not value:
        return None
    key = hmac.new(_key(), b"triageflow:identity-index:v1", hashlib.sha256).digest()
    normalized = "".join(value.casefold().split())
    return hmac.new(key, f"{kind}:{normalized}".encode(), hashlib.sha256).hexdigest()
