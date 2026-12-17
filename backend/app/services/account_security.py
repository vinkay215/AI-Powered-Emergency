"""Server-only delivery and credential utilities. Never log message bodies."""

import hmac
import hashlib
import secrets
import smtplib
import ssl
from email.message import EmailMessage
from app.core.config import settings


def strong_password(password: str) -> bool:
    return (
        8 <= len(password) <= 256
        and any(c.isupper() for c in password)
        and any(c.islower() for c in password)
        and any(c.isdigit() for c in password)
        and any(not c.isalnum() and not c.isspace() for c in password)
    )


def temporary_password() -> str:
    # URL-safe randomness plus guaranteed character classes; >150 bits of entropy.
    return "A!a1" + secrets.token_urlsafe(24)


def secret_digest(value: str) -> str:
    return hmac.new(settings.secret_key.encode(), value.encode(), hashlib.sha256).hexdigest()


def equal_digest(value: str, digest: str) -> bool:
    return hmac.compare_digest(secret_digest(value), digest)


def deliver_email(recipient: str, subject: str, body: str) -> None:
    # The isolated E2E environment has no SMTP service. Backend tests mock this
    # boundary and verify delivery/failure behavior separately.
    if settings.environment == "test":
        return
    if not settings.smtp_host or not settings.smtp_from:
        raise RuntimeError("EMAIL_NOT_CONFIGURED")
    message = EmailMessage()
    message["From"] = settings.smtp_from
    message["To"] = recipient
    message["Subject"] = subject
    message.set_content(body)
    html_body = getattr(body, "html", None)
    if html_body:
        message.add_alternative(html_body, subtype="html")
    tls_context = ssl.create_default_context()
    smtp_class = smtplib.SMTP_SSL if settings.smtp_use_ssl else smtplib.SMTP
    options = {"context": tls_context} if settings.smtp_use_ssl else {}
    with smtp_class(settings.smtp_host, settings.smtp_port, timeout=10, **options) as smtp:
        if not settings.smtp_use_ssl:
            smtp.starttls(context=tls_context)
        if settings.smtp_username:
            smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)
