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
CONTACT_AAD = b"triageflow:emergency-contact-identity:v1"


def _key() -> bytes:
    value = settings.pii_encryption_key
    if len(value) < 32:
        raise HTTPException(503, "PII_ENCRYPTION_NOT_CONFIGURED")
    return hashlib.sha256(value.encode("utf-8")).digest()


def _encrypt_data(value: dict, aad: bytes) -> str:
    nonce = secrets.token_bytes(12)
    ciphertext = AESGCM(_key()).encrypt(
        nonce, json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode(), aad
    )
    return base64.urlsafe_b64encode(nonce + ciphertext).decode("ascii")


def _decrypt_data(value: str, aad: bytes, error_code: str) -> dict:
    try:
        raw = base64.urlsafe_b64decode(value.encode("ascii"))
        plain = AESGCM(_key()).decrypt(raw[:12], raw[12:], aad)
        return json.loads(plain)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(500, error_code) from None


def encrypt_identity_data(value: dict) -> str:
    return _encrypt_data(value, AAD)


def decrypt_identity_data(value: str) -> dict:
    return _decrypt_data(value, AAD, "PATIENT_DOCUMENT_DATA_UNAVAILABLE")


def encrypt_contact_identity_data(value: dict) -> str:
    return _encrypt_data(value, CONTACT_AAD)


def decrypt_contact_identity_data(value: str) -> dict:
    return _decrypt_data(value, CONTACT_AAD, "CONTACT_IDENTITY_DATA_UNAVAILABLE")


def identity_hash(value: str | None, kind: str) -> str | None:
    if not value:
        return None
    key = hmac.new(_key(), b"triageflow:identity-index:v1", hashlib.sha256).digest()
    normalized = "".join(value.casefold().split())
    return hmac.new(key, f"{kind}:{normalized}".encode(), hashlib.sha256).hexdigest()
