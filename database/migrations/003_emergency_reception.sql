-- Additive migration for the production patient reception workflow.
-- Safe to re-run; it preserves all existing records.

CREATE SEQUENCE IF NOT EXISTS ai_emergency_research.patient_code_seq;
CREATE SEQUENCE IF NOT EXISTS ai_emergency_research.ed_visit_code_seq;

ALTER TABLE ai_emergency_research.patients
    ADD COLUMN IF NOT EXISTS full_name varchar(150),
    ADD COLUMN IF NOT EXISTS identity_document_type varchar(30),
    ADD COLUMN IF NOT EXISTS identity_document_number varchar(80),
    ADD COLUMN IF NOT EXISTS ethnicity varchar(100),
    ADD COLUMN IF NOT EXISTS nationality varchar(100),
    ADD COLUMN IF NOT EXISTS occupation varchar(150),
    ADD COLUMN IF NOT EXISTS province varchar(120),
    ADD COLUMN IF NOT EXISTS district varchar(120),
    ADD COLUMN IF NOT EXISTS ward varchar(120),
    ADD COLUMN IF NOT EXISTS street varchar(255),
    ADD COLUMN IF NOT EXISTS is_unknown_identity boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS estimated_age smallint,
    ADD COLUMN IF NOT EXISTS payment_type varchar(30),
    ADD COLUMN IF NOT EXISTS health_insurance_number varchar(40),
    ADD COLUMN IF NOT EXISTS insurance_provider varchar(150),
    ADD COLUMN IF NOT EXISTS insurance_valid_from date,
    ADD COLUMN IF NOT EXISTS insurance_valid_to date,
    ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES ai_emergency_research.users(user_id),
    ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES ai_emergency_research.users(user_id),
    ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT clock_timestamp();

ALTER TABLE ai_emergency_research.ed_visits
    ADD COLUMN IF NOT EXISTS encounter_type varchar(30) NOT NULL DEFAULT 'EMERGENCY',
    ADD COLUMN IF NOT EXISTS transfer_from_facility varchar(200),
    ADD COLUMN IF NOT EXISTS transfer_from_department varchar(200),
    ADD COLUMN IF NOT EXISTS chief_complaint text,
    ADD COLUMN IF NOT EXISTS department_code varchar(50) NOT NULL DEFAULT 'EMERGENCY',
    ADD COLUMN IF NOT EXISTS received_by uuid REFERENCES ai_emergency_research.users(user_id),
    ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES ai_emergency_research.users(user_id);

CREATE UNIQUE INDEX IF NOT EXISTS ux_patients_identity_document_number
    ON ai_emergency_research.patients (upper(identity_document_number))
    WHERE identity_document_number IS NOT NULL AND btrim(identity_document_number) <> '';

CREATE INDEX IF NOT EXISTS ix_patients_name_dob
    ON ai_emergency_research.patients (lower(full_name), date_of_birth);

CREATE INDEX IF NOT EXISTS ix_patients_phone
    ON ai_emergency_research.patients (phone)
    WHERE phone IS NOT NULL;

ALTER TABLE ai_emergency_research.patients
    DROP CONSTRAINT IF EXISTS ck_patients_estimated_age;
ALTER TABLE ai_emergency_research.patients
    ADD CONSTRAINT ck_patients_estimated_age
    CHECK (estimated_age IS NULL OR estimated_age BETWEEN 0 AND 130);

ALTER TABLE ai_emergency_research.patients
    DROP CONSTRAINT IF EXISTS ck_patients_insurance_dates;
ALTER TABLE ai_emergency_research.patients
    ADD CONSTRAINT ck_patients_insurance_dates
    CHECK (
        insurance_valid_from IS NULL OR insurance_valid_to IS NULL
        OR insurance_valid_to >= insurance_valid_from
    );
