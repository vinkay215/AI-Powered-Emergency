"""Add durable admin email campaigns and per-recipient delivery queue."""

from alembic import op
import sqlalchemy as sa

revision = "010_email_management"
down_revision = "009_visit_medical_history"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "email_campaigns",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("subject", sa.String(250), nullable=False),
        sa.Column("html_body", sa.Text(), nullable=False),
        sa.Column("created_by", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_email_campaigns_created_by", "email_campaigns", ["created_by"])
    op.create_index("ix_email_campaigns_created_at", "email_campaigns", ["created_at"])
    op.create_table(
        "email_deliveries",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "campaign_id", sa.String(36), sa.ForeignKey("email_campaigns.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("recipient_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("recipient_email", sa.String(255), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="queued"),
        sa.Column("error", sa.String(500), nullable=True),
        sa.Column("queued_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_email_deliveries_campaign_id", "email_deliveries", ["campaign_id"])
    op.create_index("ix_email_deliveries_recipient_id", "email_deliveries", ["recipient_id"])
    op.create_index("ix_email_deliveries_status", "email_deliveries", ["status"])


def downgrade():
    op.drop_table("email_deliveries")
    op.drop_table("email_campaigns")
