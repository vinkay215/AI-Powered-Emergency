"""Persist the administrator's selected local research model."""

from alembic import op
import sqlalchemy as sa

revision = "005_ai_model_selection"
down_revision = "004_staff_profiles"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "ai_model_selection",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column("model_key", sa.String(30), nullable=False),
        sa.Column("changed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("changed_by", sa.String(36), sa.ForeignKey("users.id"), nullable=True),
    )


def downgrade():
    op.drop_table("ai_model_selection")
