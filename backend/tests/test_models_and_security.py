from app.core.security import hash_password, verify_password
from app.main import app
from app.models import Base


EXPECTED_TABLES = {
    "roles",
    "users",
    "accounts",
    "patients",
    "emergency_contacts",
    "ed_visits",
    "triage_assessments",
    "vital_signs",
    "model_versions",
    "ai_predictions",
    "clinical_reviews",
    "queue_policies",
    "queue_entries",
    "emergency_beds",
    "bed_assignments",
    "alerts",
    "notifications",
    "audit_events",
}


def test_models_map_exact_operational_tables():
    mapped_tables = {table.name for table in Base.metadata.tables.values()}
    assert mapped_tables == EXPECTED_TABLES
    assert all(table.schema == "ai_emergency_research" for table in Base.metadata.tables.values())


def test_password_is_argon2_hashed():
    plaintext = "strong-test-password"
    password_hash = hash_password(plaintext)

    assert password_hash != plaintext
    assert password_hash.startswith("$argon2")
    assert verify_password(plaintext, password_hash)
    assert not verify_password("wrong-password", password_hash)


def test_task_53_postgresql_persistence_contract():
    tables = {table.name: table for table in Base.metadata.tables.values()}

    patient_columns = set(tables["patients"].columns.keys())
    visit_columns = set(tables["ed_visits"].columns.keys())
    assessment_columns = set(tables["triage_assessments"].columns.keys())
    vital_columns = set(tables["vital_signs"].columns.keys())

    assert {
        "patient_id",
        "patient_code",
        "date_of_birth",
        "biological_sex",
        "phone",
        "address",
    } <= patient_columns

    assert {
        "visit_id",
        "visit_code",
        "patient_id",
        "arrived_at",
        "status",
    } <= visit_columns

    # Task #53 stores symptom and medical history data on the persisted
    # triage assessment associated with an ED encounter.
    assert {
        "assessment_id",
        "visit_id",
        "chief_complaint",
        "symptom_description",
        "medical_history",
    } <= assessment_columns

    assert {
        "assessment_id",
        "measured_at",
        "temperature_c",
        "heart_rate_bpm",
        "respiratory_rate_bpm",
        "spo2_percent",
        "systolic_bp_mmhg",
        "diastolic_bp_mmhg",
    } <= vital_columns


def test_task_53_persistence_resources_are_retrievable_via_api():
    paths = {route.path for route in app.routes if hasattr(route, "path")}

    assert "/api/v1/patients/{patient_id}" in paths
    assert "/api/v1/visits/{visit_id}" in paths
    assert "/api/v1/visits/{visit_id}/triage-assessments" in paths
    assert "/api/v1/triage-assessments/{assessment_id}" in paths
    assert "/api/v1/triage-assessments/{assessment_id}/vital-signs" in paths
