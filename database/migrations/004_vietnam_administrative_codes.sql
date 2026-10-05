-- Add official administrative codes without removing legacy address text.
-- Dataset: https://github.com/thanglequoc/vietnamese-provinces-database
-- Version: v5.2.0, decree 388/NQ-UBTVQH16, generated 2026-09-20T13:13:17Z.

ALTER TABLE ai_emergency_research.patients
    ADD COLUMN IF NOT EXISTS province_code varchar(20),
    ADD COLUMN IF NOT EXISTS ward_code varchar(20);

CREATE INDEX IF NOT EXISTS ix_patients_province_code
    ON ai_emergency_research.patients (province_code)
    WHERE province_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_patients_ward_code
    ON ai_emergency_research.patients (ward_code)
    WHERE ward_code IS NOT NULL;

COMMENT ON COLUMN ai_emergency_research.patients.district IS
    'Legacy nullable district text; new two-tier Vietnam addresses leave this null.';
