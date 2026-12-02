"""Add patient sequence table for atomic sequential ED patient code generation."""

from alembic import op
import sqlalchemy as sa

revision = "006_patient_sequence"
down_revision = "005_ai_model_selection"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "patient_sequence" not in inspector.get_table_names():
        op.create_table(
            "patient_sequence",
            sa.Column("name", sa.String(50), primary_key=True),
            sa.Column("current_value", sa.BigInteger(), nullable=False),
        )


def downgrade():
    op.drop_table("patient_sequence")
