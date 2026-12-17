"""Patient sequence and code management ensuring sequential non-random ED codes."""

import re
from sqlalchemy import select, text
from app.models.entities import Patient

PATIENT_CODE_PREFIX = "ED-"
PATIENT_CODE_RE = re.compile(r"^ED-(\d+)$")


def format_patient_code(val: int) -> str:
    """Format sequential integer as ED-XXXXX (minimum 5 digits, auto-expanding)."""
    return f"{PATIENT_CODE_PREFIX}{val:05d}"


def parse_patient_code_number(code_str: str | None) -> int | None:
    """Extract integer sequence from a patient code if matching the ED-XXXXX format."""
    if not code_str:
        return None
    match = PATIENT_CODE_RE.match(code_str.strip())
    if match:
        return int(match.group(1))
    return None


def ensure_patient_sequence_table(db):
    """Ensure patient_sequence table exists."""
    db.execute(
        text(
            "CREATE TABLE IF NOT EXISTS patient_sequence (name VARCHAR(50) PRIMARY KEY, current_value BIGINT NOT NULL)"
        )
    )


def next_patient_code(db) -> str:
    """Generate next sequential patient code starting from ED-00001.

    Rules:
    - Fixed prefix 'ED-'.
    - Sequential integer part, minimum 5 digits (00001, 00002, ..., 99999, 100000).
    - Expands automatically beyond 5 digits without reset.
    - Guaranteed unique and atomic across concurrent requests.
    - Never reuses deleted IDs.
    - Compatible with existing patient records.
    """
    ensure_patient_sequence_table(db)

    row = db.execute(text("SELECT current_value FROM patient_sequence WHERE name = 'patient_code'")).fetchone()

    if row is None:
        codes = db.scalars(select(Patient.patient_code).where(Patient.patient_code.is_not(None))).all()
        max_existing = 0
        for c in codes:
            num = parse_patient_code_number(c)
            if num is not None and num > max_existing:
                max_existing = num

        db.execute(
            text(
                "INSERT INTO patient_sequence (name, current_value) "
                "VALUES ('patient_code', :val) "
                "ON CONFLICT (name) DO NOTHING"
            ),
            {"val": max_existing},
        )

    db.execute(text("UPDATE patient_sequence SET current_value = current_value + 1 WHERE name = 'patient_code'"))
    val = db.execute(text("SELECT current_value FROM patient_sequence WHERE name = 'patient_code'")).scalar_one()

    code_str = format_patient_code(val)
    while db.scalar(select(Patient.id).where(Patient.patient_code == code_str)) is not None:
        db.execute(text("UPDATE patient_sequence SET current_value = current_value + 1 WHERE name = 'patient_code'"))
        val = db.execute(text("SELECT current_value FROM patient_sequence WHERE name = 'patient_code'")).scalar_one()
        code_str = format_patient_code(val)

    return code_str


def migrate_legacy_patient_codes(db):
    """Normalize legacy patient codes (e.g. P-..., ED-YYMMDD-...) into sequential ED-XXXXX format."""
    ensure_patient_sequence_table(db)
    legacy_patients = db.scalars(select(Patient).order_by(Patient.created_at.asc(), Patient.id.asc())).all()
    needs_update = [p for p in legacy_patients if parse_patient_code_number(p.patient_code) is None]
    for p in needs_update:
        p.patient_code = next_patient_code(db)
    if needs_update:
        db.flush()
