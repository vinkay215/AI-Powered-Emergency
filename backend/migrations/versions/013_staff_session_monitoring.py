"""Add live session heartbeat, activity, disconnect, and minimal device metadata to auth_sessions."""

from alembic import op
import sqlalchemy as sa

revision = "013_staff_session_monitoring"
down_revision = "012_unidentified_patient_guardian"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("auth_sessions", sa.Column("last_heartbeat_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("auth_sessions", sa.Column("last_activity_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("auth_sessions", sa.Column("disconnected_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("auth_sessions", sa.Column("device_label", sa.String(length=160), nullable=True))


def downgrade():
    op.drop_column("auth_sessions", "device_label")
    op.drop_column("auth_sessions", "disconnected_at")
    op.drop_column("auth_sessions", "last_activity_at")
    op.drop_column("auth_sessions", "last_heartbeat_at")
