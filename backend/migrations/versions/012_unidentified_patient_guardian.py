"""Mark unidentified intake records and encrypt guardian identity numbers.

Keep the revision identifier within Alembic's default version column limit.
"""

from alembic import op
import sqlalchemy as sa

revision = "012_patient_guardian_identity"
down_revision = "011_patient_identity_ocr"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "patients",
        sa.Column("identity_unknown", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "emergency_contacts",
        sa.Column("identity_data_enc", sa.Text(), nullable=True),
    )


def downgrade():
    op.drop_column("emergency_contacts", "identity_data_enc")
    op.drop_column("patients", "identity_unknown")
