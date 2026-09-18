-- Fields and indexes required by the Patient Encounter API.

ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS chronic_comorbidities TEXT;

ALTER TABLE emergency_visits
  ADD COLUMN IF NOT EXISTS is_ready_for_inference BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE symptoms
  ADD COLUMN IF NOT EXISTS recorded_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_vital_signs_visit_recorded
  ON vital_signs (visit_id, recorded_at);

CREATE INDEX IF NOT EXISTS idx_symptoms_visit_id
  ON symptoms (visit_id, recorded_at);

CREATE INDEX IF NOT EXISTS idx_audit_entity
  ON audit_logs (entity_type, entity_id, created_at);
