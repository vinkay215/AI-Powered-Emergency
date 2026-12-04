"""Temporary staff passwords and bounded email reset challenges."""

from alembic import op
import sqlalchemy as sa

revision = "007_account_security"
down_revision = "006_patient_sequence"
branch_labels = None
depends_on = None


def upgrade():
    # SQLite can add this column in-place. Rebuilding users breaks existing FK references.
    op.add_column("users", sa.Column("must_change_password", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.create_index("uq_users_email_lower", "users", [sa.text("lower(email)")], unique=True)
    op.create_table(
        "password_reset_challenges",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("otp_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("verified_token_hash", sa.String(64)),
        sa.Column("verified_until", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_password_reset_challenges_user_id", "password_reset_challenges", ["user_id"])
    op.create_table(
        "password_reset_throttles",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade():
    op.drop_table("password_reset_throttles")
    op.drop_index("ix_password_reset_challenges_user_id", table_name="password_reset_challenges")
    op.drop_table("password_reset_challenges")
    op.drop_index("uq_users_email_lower", table_name="users")
    op.drop_column("users", "must_change_password")
