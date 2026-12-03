"""Immutable initial rebuilt ED schema."""

from alembic import op
import sqlalchemy as sa

revision = "001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "patients",
        sa.Column("patient_code", sa.String(length=30), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("age", sa.Integer(), nullable=False),
        sa.Column("gender", sa.String(length=10), nullable=False),
        sa.Column("date_of_birth", sa.Date(), nullable=True),
        sa.Column("phone", sa.String(length=30), nullable=True),
        sa.Column("address", sa.String(length=500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
        sa.CheckConstraint("age >= 0 AND age <= 130"),
        sa.UniqueConstraint("patient_code"),
    )
    op.create_index("ix_patients_full_name", "patients", ["full_name"], unique=False)
    op.create_table(
        "roles",
        sa.Column("code", sa.String(length=20), nullable=False, primary_key=True),
        sa.Column("name", sa.String(length=80), nullable=False),
    )
    op.create_table(
        "emergency_contacts",
        sa.Column("patient_id", sa.String(length=36), sa.ForeignKey("patients.id"), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("phone", sa.String(length=30), nullable=False),
        sa.Column("relationship_type", sa.String(length=60), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
    )
    op.create_index("ix_emergency_contacts_patient_id", "emergency_contacts", ["patient_id"], unique=False)
    op.create_table(
        "users",
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("role", sa.String(length=20), sa.ForeignKey("roles.code"), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("token_version", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
        sa.UniqueConstraint("email"),
    )
    op.create_index("ix_users_role", "users", ["role"], unique=False)
    op.create_table(
        "audit_logs",
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("action", sa.String(length=60), nullable=False),
        sa.Column("entity_id", sa.String(length=36), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
    )
    op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"], unique=False)
    op.create_table(
        "emergency_visits",
        sa.Column("visit_code", sa.String(length=40), nullable=False),
        sa.Column("patient_id", sa.String(length=36), sa.ForeignKey("patients.id"), nullable=False),
        sa.Column("registered_by", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("chief_complaint", sa.Text(), nullable=False),
        sa.Column("transport_mode", sa.String(length=20), nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False),
        sa.Column("disposition", sa.String(length=30), nullable=True),
        sa.Column("arrival_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("departed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
        sa.CheckConstraint("status <> 'completed' OR (disposition IS NOT NULL AND departed_at IS NOT NULL)"),
        sa.CheckConstraint("status IN ('intake','awaiting_review','in_treatment','completed')"),
        sa.UniqueConstraint("visit_code"),
    )
    op.create_index("ix_emergency_visits_arrival_at", "emergency_visits", ["arrival_at"], unique=False)
    op.create_index("ix_emergency_visits_patient_id", "emergency_visits", ["patient_id"], unique=False)
    op.create_index("ix_emergency_visits_status", "emergency_visits", ["status"], unique=False)
    op.create_table(
        "beds",
        sa.Column("bed_code", sa.String(length=20), nullable=False),
        sa.Column("zone", sa.String(length=30), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("current_visit_id", sa.String(length=36), sa.ForeignKey("emergency_visits.id"), nullable=True),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
        sa.UniqueConstraint("bed_code"),
        sa.CheckConstraint("status IN ('available','occupied','cleaning','reserved')"),
        sa.UniqueConstraint("current_visit_id"),
    )
    op.create_table(
        "notifications",
        sa.Column("visit_id", sa.String(length=36), sa.ForeignKey("emergency_visits.id"), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_read", sa.Boolean(), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
    )
    op.create_table(
        "queue_entries",
        sa.Column("visit_id", sa.String(length=36), sa.ForeignKey("emergency_visits.id"), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("enqueued_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
        sa.UniqueConstraint("visit_id"),
    )
    op.create_index("ix_queue_entries_status", "queue_entries", ["status"], unique=False)
    op.create_table(
        "triage_assessments",
        sa.Column("visit_id", sa.String(length=36), sa.ForeignKey("emergency_visits.id"), nullable=False),
        sa.Column("assessed_by", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("chief_complaint", sa.Text(), nullable=False),
        sa.Column("medical_history", sa.Text(), nullable=True),
        sa.Column("consciousness_level", sa.String(length=30), nullable=False),
        sa.Column("symptoms", sa.JSON(), nullable=False),
        sa.Column("ready_for_inference", sa.Boolean(), nullable=False),
        sa.Column("assessed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
    )
    op.create_index("ix_triage_assessments_visit_id", "triage_assessments", ["visit_id"], unique=False)
    op.create_table(
        "bed_assignments",
        sa.Column("visit_id", sa.String(length=36), sa.ForeignKey("emergency_visits.id"), nullable=False),
        sa.Column("bed_id", sa.String(length=36), sa.ForeignKey("beds.id"), nullable=False),
        sa.Column("assigned_by", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("assigned_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("released_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
    )
    op.create_index("ix_bed_assignments_bed_id", "bed_assignments", ["bed_id"], unique=False)
    op.create_index("ix_bed_assignments_visit_id", "bed_assignments", ["visit_id"], unique=False)
    op.create_index(
        "uq_active_bed",
        "bed_assignments",
        ["bed_id"],
        unique=True,
        sqlite_where=sa.text("released_at IS NULL"),
        postgresql_where=sa.text("released_at IS NULL"),
    )
    op.create_index(
        "uq_active_visit",
        "bed_assignments",
        ["visit_id"],
        unique=True,
        sqlite_where=sa.text("released_at IS NULL"),
        postgresql_where=sa.text("released_at IS NULL"),
    )
    op.create_table(
        "triage_predictions",
        sa.Column("assessment_id", sa.String(length=36), sa.ForeignKey("triage_assessments.id"), nullable=False),
        sa.Column("visit_id", sa.String(length=36), sa.ForeignKey("emergency_visits.id"), nullable=False),
        sa.Column("predicted_esi", sa.Integer(), nullable=False),
        sa.Column("confidence_score", sa.Float(), nullable=False),
        sa.Column("model_version", sa.String(length=120), nullable=False),
        sa.Column("artifact_sha256", sa.String(length=64), nullable=False),
        sa.Column("class_probabilities", sa.JSON(), nullable=False),
        sa.Column("xai_explanation", sa.JSON(), nullable=False),
        sa.Column("input_snapshot", sa.JSON(), nullable=False),
        sa.Column("latency_ms", sa.Integer(), nullable=False),
        sa.Column("predicted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
        sa.UniqueConstraint("assessment_id"),
        sa.CheckConstraint("confidence_score BETWEEN 0 AND 1"),
        sa.CheckConstraint("predicted_esi BETWEEN 1 AND 5"),
    )
    op.create_index("ix_triage_predictions_visit_id", "triage_predictions", ["visit_id"], unique=False)
    op.create_table(
        "vital_signs",
        sa.Column("assessment_id", sa.String(length=36), sa.ForeignKey("triage_assessments.id"), nullable=False),
        sa.Column("recorded_by", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("heart_rate", sa.Integer(), nullable=True),
        sa.Column("respiratory_rate", sa.Integer(), nullable=True),
        sa.Column("systolic_bp", sa.Integer(), nullable=True),
        sa.Column("diastolic_bp", sa.Integer(), nullable=True),
        sa.Column("spo2", sa.Float(), nullable=True),
        sa.Column("temperature", sa.Float(), nullable=True),
        sa.Column("pain_score", sa.Integer(), nullable=True),
        sa.Column("validation_status", sa.String(length=20), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
    )
    op.create_index("ix_vital_signs_assessment_id", "vital_signs", ["assessment_id"], unique=False)
    op.create_table(
        "triage_decisions",
        sa.Column("visit_id", sa.String(length=36), sa.ForeignKey("emergency_visits.id"), nullable=False),
        sa.Column("prediction_id", sa.String(length=36), sa.ForeignKey("triage_predictions.id"), nullable=True),
        sa.Column("decided_by", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("final_esi", sa.Integer(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("decision_type", sa.String(length=20), nullable=False),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False, primary_key=True),
        sa.CheckConstraint("final_esi BETWEEN 1 AND 5"),
    )
    op.create_index("ix_triage_decisions_visit_id", "triage_decisions", ["visit_id"], unique=False)


def downgrade():
    raise RuntimeError("Destructive downgrade disabled; restore a database backup")
