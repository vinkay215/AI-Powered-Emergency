"""Store medical history captured during ED intake."""

from alembic import op
import sqlalchemy as sa


revision = "009_visit_medical_history"
down_revision = "008_sprint4_realtime"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("emergency_visits", sa.Column("medical_history", sa.Text(), nullable=True))


def downgrade():
    op.drop_column("emergency_visits", "medical_history")
