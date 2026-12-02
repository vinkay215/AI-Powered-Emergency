"""Shared atomic login throttling without retaining login identifiers."""

from alembic import op
import sqlalchemy as sa

revision = "003_login_throttle"
down_revision = "002_auth_sessions"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "login_throttles",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("attempts >= 1", name="ck_login_attempts_positive"),
    )
    op.create_index("ix_login_throttles_started_at", "login_throttles", ["started_at"])


def downgrade():
    op.drop_table("login_throttles")
