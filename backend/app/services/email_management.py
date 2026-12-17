"""HTML allowlist and durable one-recipient-at-a-time email queue processing."""

from html.parser import HTMLParser
from html import escape
from sqlalchemy import select, update
from app.core.database import SessionLocal, utcnow
from app.models.entities import EmailCampaign, EmailDelivery
from app.services.account_security import deliver_email
from app.services.email_templates import EmailBody

ALLOWED_TAGS = {
    "a",
    "b",
    "blockquote",
    "br",
    "caption",
    "div",
    "em",
    "h1",
    "h2",
    "h3",
    "hr",
    "i",
    "li",
    "ol",
    "p",
    "span",
    "strong",
    "table",
    "tbody",
    "td",
    "th",
    "thead",
    "tr",
    "u",
    "ul",
}
ALLOWED_ATTRS = {
    "align",
    "bgcolor",
    "border",
    "cellpadding",
    "cellspacing",
    "class",
    "colspan",
    "height",
    "href",
    "role",
    "rowspan",
    "style",
    "target",
    "valign",
    "width",
}


class _Sanitizer(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.parts = []
        self.blocked = 0

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "iframe", "object", "svg", "form"}:
            self.blocked += 1
            return
        if self.blocked or tag not in ALLOWED_TAGS:
            return
        safe = []
        for key, value in attrs:
            if key not in ALLOWED_ATTRS or value is None or key.startswith("on"):
                continue
            if key == "href" and not value.strip().lower().startswith(("https://", "mailto:")):
                continue
            if key == "style":
                declarations = []
                for item in value.split(";"):
                    name, sep, val = item.partition(":")
                    name, val = name.strip().lower(), val.strip()
                    if (
                        sep
                        and name
                        in {
                            "background-color",
                            "border",
                            "border-radius",
                            "color",
                            "font-family",
                            "font-size",
                            "font-weight",
                            "line-height",
                            "margin",
                            "padding",
                            "text-align",
                            "text-decoration",
                            "width",
                            "max-width",
                        }
                        and not any(x in val.lower() for x in ("url(", "expression", "javascript:"))
                    ):
                        declarations.append(f"{name}:{val}")
                value = ";".join(declarations)
                if not value:
                    continue
            safe.append(f' {key}="{escape(value, quote=True)}"')
        self.parts.append(f"<{tag}{''.join(safe)}>")

    def handle_endtag(self, tag):
        if tag in {"script", "style", "iframe", "object", "svg", "form"}:
            self.blocked = max(0, self.blocked - 1)
        elif not self.blocked and tag in ALLOWED_TAGS and tag not in {"br", "hr"}:
            self.parts.append(f"</{tag}>")

    def handle_data(self, data):
        if not self.blocked:
            self.parts.append(escape(data))

    def handle_entityref(self, name):
        if not self.blocked:
            self.parts.append(f"&{name};")

    def handle_charref(self, name):
        if not self.blocked:
            self.parts.append(f"&#{name};")


def sanitize_email_html(value: str) -> str:
    parser = _Sanitizer()
    parser.feed(value)
    parser.close()
    return "".join(parser.parts)


def send_one_queued_email(session_factory=None, sender=None) -> bool:
    """Atomically claim one queued delivery, send individually, and persist outcome."""
    session_factory = session_factory or SessionLocal
    sender = sender or deliver_email
    with session_factory.begin() as db:
        delivery = db.scalar(
            select(EmailDelivery)
            .where(EmailDelivery.status == "queued")
            .order_by(EmailDelivery.queued_at)
            .with_for_update(skip_locked=True)
            .limit(1)
        )
        if delivery is None:
            return False
        claimed = db.execute(
            update(EmailDelivery)
            .where(EmailDelivery.id == delivery.id, EmailDelivery.status == "queued")
            .values(status="sending")
        )
        if claimed.rowcount != 1:
            return False
        delivery_id, campaign_id = delivery.id, delivery.campaign_id
        recipient, subject = delivery.recipient_email, db.get(EmailCampaign, campaign_id).subject
        body = db.get(EmailCampaign, campaign_id).html_body
    try:
        sender(
            recipient,
            subject,
            EmailBody("Thông báo từ TriageFlow Khoa Cấp cứu. Xem phiên bản HTML để đọc nội dung đầy đủ.", body),
        )
        status, error, sent_at = "sent", None, utcnow()
    except Exception as exc:
        status, error, sent_at = "failed", (str(exc) or type(exc).__name__)[:500], None
    with session_factory.begin() as db:
        db.execute(
            update(EmailDelivery)
            .where(EmailDelivery.id == delivery_id, EmailDelivery.status == "sending")
            .values(status=status, error=error, sent_at=sent_at)
        )
    return True
