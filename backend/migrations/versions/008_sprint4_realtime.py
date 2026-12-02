"""Sprint 4 realtime alert lifecycle and audit correlation."""

from alembic import op
import sqlalchemy as sa


revision = "008_sprint4_realtime"
down_revision = "007_account_security"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("beds", sa.Column("resource_type", sa.String(20), nullable=False, server_default="bed"))
    op.add_column("notifications", sa.Column("event_key", sa.String(120)))
    op.add_column("notifications", sa.Column("esi", sa.Integer()))
    op.add_column("notifications", sa.Column("reason", sa.Text()))
    op.add_column("notifications", sa.Column("status", sa.String(20), nullable=False, server_default="active"))
    op.add_column("notifications", sa.Column("updated_at", sa.DateTime(timezone=True)))
    op.add_column("notifications", sa.Column("read_at", sa.DateTime(timezone=True)))
    op.add_column("notifications", sa.Column("resolved_at", sa.DateTime(timezone=True)))
    op.execute("UPDATE notifications SET event_key = 'legacy:' || id, updated_at = created_at")
    with op.batch_alter_table("notifications") as batch:
        batch.alter_column("event_key", existing_type=sa.String(120), nullable=False)
        batch.alter_column("updated_at", existing_type=sa.DateTime(timezone=True), nullable=False)
        batch.create_unique_constraint("uq_notifications_event_key", ["event_key"])
    op.create_index("ix_notifications_status", "notifications", ["status"])
    op.add_column("audit_logs", sa.Column("correlation_id", sa.String(36)))
    op.create_index("ix_audit_logs_correlation_id", "audit_logs", ["correlation_id"])


def downgrade():
    op.drop_index("ix_audit_logs_correlation_id", table_name="audit_logs")
    op.drop_column("audit_logs", "correlation_id")
    op.drop_index("ix_notifications_status", table_name="notifications")
    with op.batch_alter_table("notifications") as batch:
        batch.drop_constraint("uq_notifications_event_key", type_="unique")
    for column in ("resolved_at", "read_at", "updated_at", "status", "reason", "esi", "event_key"):
        op.drop_column("notifications", column)
    op.drop_column("beds", "resource_type")
