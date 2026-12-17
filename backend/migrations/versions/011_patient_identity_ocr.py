"""Store encrypted, deduplicable patient document data and OCR usage limits."""

from alembic import op
import sqlalchemy as sa

revision = "011_patient_identity_ocr"
down_revision = "010_email_management"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("patients", sa.Column("identity_data_enc", sa.Text(), nullable=True))
    op.add_column("patients", sa.Column("national_id_hash", sa.String(64), nullable=True))
    op.add_column("patients", sa.Column("insurance_id_hash", sa.String(64), nullable=True))
    op.create_index(
        "uq_patient_national_id_hash",
        "patients",
        ["national_id_hash"],
        unique=True,
        sqlite_where=sa.text("national_id_hash IS NOT NULL"),
        postgresql_where=sa.text("national_id_hash IS NOT NULL"),
    )
    op.create_index(
        "uq_patient_insurance_id_hash",
        "patients",
        ["insurance_id_hash"],
        unique=True,
        sqlite_where=sa.text("insurance_id_hash IS NOT NULL"),
        postgresql_where=sa.text("insurance_id_hash IS NOT NULL"),
    )
    op.create_table(
        "ocr_request_events",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ocr_request_events_user_id", "ocr_request_events", ["user_id"])
    op.create_index("ix_ocr_request_events_created_at", "ocr_request_events", ["created_at"])


def downgrade():
    op.drop_table("ocr_request_events")
    op.drop_index("uq_patient_insurance_id_hash", table_name="patients")
    op.drop_index("uq_patient_national_id_hash", table_name="patients")
    op.drop_column("patients", "insurance_id_hash")
    op.drop_column("patients", "national_id_hash")
    op.drop_column("patients", "identity_data_enc")
