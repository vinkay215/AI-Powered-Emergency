from sqlalchemy import select
from sqlalchemy.orm import sessionmaker
from app.core.database import Base, build_engine
from app.models.entities import EmailCampaign, EmailDelivery, Role, User
from app.services.email_management import sanitize_email_html
from app.services.email_management import send_one_queued_email


def test_admin_can_queue_campaign_with_individual_recipients(client, headers):
    admin = headers("admin")
    people = client.get("/api/v1/users/directory?limit=2", headers=admin).json()["items"]
    response = client.post(
        "/api/v1/email-campaigns",
        headers=admin,
        json={
            "subject": "Bảo trì hệ thống",
            "html_body": "<p>Thông báo lịch bảo trì.</p>",
            "recipient_ids": [row["id"] for row in people],
        },
    )
    assert response.status_code == 202, response.text
    detail = client.get(f"/api/v1/email-campaigns/{response.json()['id']}", headers=admin)
    assert detail.status_code == 200
    assert len(detail.json()["recipients"]) == 2
    assert {row["status"] for row in detail.json()["recipients"]} == {"queued"}


def test_email_management_is_admin_only(client, headers):
    response = client.get("/api/v1/email-campaigns", headers=headers("manager"))
    assert response.status_code == 403


def test_campaign_rejects_passwords_and_empty_recipients(client, headers):
    admin = headers("admin")
    secret = client.post(
        "/api/v1/email-campaigns",
        headers=admin,
        json={"subject": "Thông tin", "html_body": "<p>Mật khẩu tạm thời: A!abc123</p>", "recipient_ids": []},
    )
    empty = client.post(
        "/api/v1/email-campaigns",
        headers=admin,
        json={"subject": "Thông báo", "html_body": "<p>Nội dung</p>", "recipient_ids": []},
    )
    assert secret.status_code == 422
    assert empty.status_code == 422


def test_email_html_sanitizer_removes_active_content():
    value = sanitize_email_html(
        '<p onclick="alert(1)">Safe <script>alert(2)</script><a href="javascript:alert(3)">link</a></p>'
    )
    assert "Safe" in value
    assert "script" not in value
    assert "onclick" not in value
    assert "javascript:" not in value


def test_queue_worker_sends_each_recipient_and_persists_each_outcome(tmp_path):
    engine = build_engine(f"sqlite:///{(tmp_path / 'email-queue.db').as_posix()}")
    Base.metadata.create_all(engine)
    factory = sessionmaker(engine, expire_on_commit=False)
    with factory.begin() as db:
        db.add(Role(code="admin", name="Admin"))
        actor = User(id="admin-id", email="admin@example.test", full_name="Admin", role="admin", password_hash="hash")
        first = User(id="user-1", email="one@example.test", full_name="One", role="admin", password_hash="hash")
        second = User(id="user-2", email="two@example.test", full_name="Two", role="admin", password_hash="hash")
        db.add_all([actor, first, second])
        db.flush()
        campaign = EmailCampaign(subject="Notice", html_body="<p>Hello</p>", created_by=actor.id)
        db.add(campaign)
        db.flush()
        db.add_all(
            [
                EmailDelivery(campaign_id=campaign.id, recipient_id=first.id, recipient_email=first.email),
                EmailDelivery(campaign_id=campaign.id, recipient_id=second.id, recipient_email=second.email),
            ]
        )
        campaign_id = campaign.id

    sent = []

    def sender(recipient, subject, body):
        sent.append((recipient, subject, body.html))
        if recipient == "two@example.test":
            raise RuntimeError("mailbox unavailable")

    assert send_one_queued_email(factory, sender)
    assert send_one_queued_email(factory, sender)
    assert not send_one_queued_email(factory, sender)
    assert len(sent) == 2 and all(row[1:] == ("Notice", "<p>Hello</p>") for row in sent)
    with factory() as db:
        states = {
            row.recipient_email: row.status
            for row in db.scalars(select(EmailDelivery).where(EmailDelivery.campaign_id == campaign_id))
        }
        assert states == {"one@example.test": "sent", "two@example.test": "failed"}
    engine.dispose()
