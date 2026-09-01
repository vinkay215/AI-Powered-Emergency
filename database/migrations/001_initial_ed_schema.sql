-- 001_initial_ed_schema.sql
-- AI-Powered Emergency Triage — Khoa Cấp cứu (ED only)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  code VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(50) NOT NULL,
  description TEXT
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id INT NOT NULL REFERENCES roles(id),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_role_id ON users(role_id);
CREATE INDEX idx_users_email ON users(email);

CREATE TABLE patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_code VARCHAR(20) UNIQUE NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  age SMALLINT NOT NULL,
  gender CHAR(1) NOT NULL CHECK (gender IN ('M', 'F')),
  phone VARCHAR(20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE emergency_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_code VARCHAR(20) UNIQUE NOT NULL,
  patient_id UUID NOT NULL REFERENCES patients(id),
  registered_by UUID REFERENCES users(id),
  chief_complaint TEXT NOT NULL,
  arrival_at TIMESTAMPTZ NOT NULL,
  departed_at TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL,
  disposition VARCHAR(30),
  transport_mode VARCHAR(30),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_visit_status CHECK (
    status IN ('intake', 'awaiting_review', 'in_treatment', 'completed')
  ),
  CONSTRAINT chk_disposition CHECK (
    disposition IS NULL OR disposition IN (
      'discharged_home', 'admitted', 'transferred', 'left_ama', 'deceased'
    )
  ),
  CONSTRAINT chk_completed_has_disposition CHECK (
    status <> 'completed' OR disposition IS NOT NULL
  )
);

CREATE INDEX idx_visits_patient_id ON emergency_visits(patient_id);
CREATE INDEX idx_visits_status ON emergency_visits(status);
CREATE INDEX idx_visits_arrival_at ON emergency_visits(arrival_at);

CREATE TABLE vital_signs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES emergency_visits(id) ON DELETE CASCADE,
  recorded_by UUID REFERENCES users(id),
  heart_rate SMALLINT,
  respiratory_rate SMALLINT,
  systolic_bp SMALLINT,
  diastolic_bp SMALLINT,
  spo2 SMALLINT,
  temperature DECIMAL(4,1),
  pain_score SMALLINT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE symptoms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES emergency_visits(id) ON DELETE CASCADE,
  symptom_text TEXT NOT NULL,
  severity VARCHAR(20)
);

CREATE TABLE triage_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES emergency_visits(id) ON DELETE CASCADE,
  predicted_esi SMALLINT NOT NULL CHECK (predicted_esi BETWEEN 1 AND 5),
  confidence_score DECIMAL(5,4),
  model_version VARCHAR(50),
  shap_features JSONB,
  predicted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_predictions_visit_id ON triage_predictions(visit_id);

CREATE TABLE triage_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES emergency_visits(id) ON DELETE CASCADE,
  prediction_id UUID REFERENCES triage_predictions(id),
  decided_by UUID REFERENCES users(id),
  ai_esi SMALLINT CHECK (ai_esi BETWEEN 1 AND 5),
  final_esi SMALLINT NOT NULL CHECK (final_esi BETWEEN 1 AND 5),
  decision_type VARCHAR(20),
  reason TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE queue_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID UNIQUE NOT NULL REFERENCES emergency_visits(id) ON DELETE CASCADE,
  priority_score DECIMAL(10,4) NOT NULL,
  queue_position INT,
  status VARCHAR(20),
  enqueued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_queue_priority ON queue_entries(status, priority_score ASC);

CREATE TABLE beds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bed_code VARCHAR(10) UNIQUE NOT NULL,
  zone VARCHAR(20) NOT NULL CHECK (zone IN ('Resus', 'Acute', 'Observation')),
  status VARCHAR(20) NOT NULL CHECK (
    status IN ('available', 'occupied', 'cleaning', 'reserved')
  )
);

CREATE TABLE bed_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES emergency_visits(id) ON DELETE CASCADE,
  bed_id UUID NOT NULL REFERENCES beds(id),
  assigned_by UUID REFERENCES users(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  released_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE UNIQUE INDEX uq_bed_active
  ON bed_assignments (bed_id)
  WHERE is_active = true AND released_at IS NULL;

CREATE UNIQUE INDEX uq_visit_active_bed
  ON bed_assignments (visit_id)
  WHERE is_active = true AND released_at IS NULL;

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  visit_id UUID REFERENCES emergency_visits(id) ON DELETE SET NULL,
  type VARCHAR(50),
  title VARCHAR(200),
  message TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50),
  entity_id UUID,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_created_at ON audit_logs(created_at);

CREATE VIEW v_ed_dashboard AS
SELECT
  ev.id AS visit_id,
  ev.visit_code,
  p.patient_code,
  p.full_name,
  ev.chief_complaint,
  ev.status,
  ev.arrival_at,
  ev.departed_at,
  ev.disposition,
  COALESCE(td.final_esi, tp.predicted_esi) AS current_esi,
  tp.predicted_esi AS ai_esi,
  tp.confidence_score,
  b.bed_code,
  b.zone AS bed_zone,
  q.queue_position,
  q.priority_score
FROM emergency_visits ev
JOIN patients p ON p.id = ev.patient_id
LEFT JOIN LATERAL (
  SELECT * FROM triage_predictions
  WHERE visit_id = ev.id
  ORDER BY predicted_at DESC LIMIT 1
) tp ON true
LEFT JOIN LATERAL (
  SELECT * FROM triage_decisions
  WHERE visit_id = ev.id
  ORDER BY decided_at DESC LIMIT 1
) td ON true
LEFT JOIN bed_assignments ba ON ba.visit_id = ev.id
  AND ba.is_active = true AND ba.released_at IS NULL
LEFT JOIN beds b ON b.id = ba.bed_id
LEFT JOIN queue_entries q ON q.visit_id = ev.id
  AND q.status = 'waiting'
WHERE ev.status <> 'completed';
