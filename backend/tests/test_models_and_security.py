from app.core.security import hash_password, verify_password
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
