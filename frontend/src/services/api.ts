const API_URL = "/api/backend";

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { detail?: string }
      | null;
    throw new Error(body?.detail ?? `API request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export type DatabaseHealth = {
  status: string;
  database: string;
  schema: "ai_emergency_research";
  postgres_version: string;
};

export type Patient = {
  patient_id: string;
  patient_code: string;
  date_of_birth: string | null;
  biological_sex: "female" | "male" | "other" | "unknown" | null;
  phone: string | null;
  address: string | null;
  is_deidentified: boolean;
  created_at: string;
};

export type EdVisit = {
  visit_id: string;
  visit_code: string;
  patient_id: string;
  arrived_at: string;
  departed_at: string | null;
  arrival_method: string | null;
  status: string;
  disposition: string | null;
  created_by: string | null;
};

export type TriageAssessment = {
  assessment_id: string;
  visit_id: string;
  assessment_number: number;
  assessed_at: string;
  chief_complaint: string;
  symptom_description: string | null;
  medical_history: string | null;
  initial_esi: number | null;
  ready_for_inference: boolean;
  recorded_by: string;
};

export type SymptomsMedicalHistoryPayload = {
  chief_complaint: string;
  symptom_description?: string;
  medical_history?: string;
};

export type QueueEntry = {
  queue_entry_id: string;
  visit_id: string;
  policy_id: string;
  effective_esi: number | null;
  priority_score: string | null;
  waiting_seconds: number;
  status: string;
  entered_at: string;
  closed_at: string | null;
  reassessment_due_at: string | null;
};

export type EmergencyBed = {
  bed_id: string;
  bed_number: string;
  area: string | null;
  status: "available" | "reserved" | "occupied" | "cleaning" | "out_of_service";
  is_active: boolean;
};

export function getHealth(): Promise<{ status: string }> {
  return apiRequest("/health");
}

export function getDatabaseHealth(): Promise<DatabaseHealth> {
  return apiRequest("/health/database", { cache: "no-store" });
}

export function listPatients(): Promise<Patient[]> {
  return apiRequest("/api/v1/patients");
}

export function createPatient(payload: Record<string, unknown>): Promise<Patient> {
  return apiRequest("/api/v1/patients", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createEdVisit(payload: Record<string, unknown>): Promise<EdVisit> {
  return apiRequest("/api/v1/visits", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createTriageAssessment(
  visitId: string,
  payload: SymptomsMedicalHistoryPayload & Record<string, unknown>
): Promise<TriageAssessment> {
  return apiRequest(`/api/v1/visits/${visitId}/triage-assessments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function saveAiPrediction(
  assessmentId: string,
  payload: AiPredictionCreate
): Promise<AiPrediction> {
  return apiRequest(`/api/v1/triage-assessments/${assessmentId}/ai-predictions`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function reviewAiPrediction(
  predictionId: string,
  payload: ClinicalReviewCreate
): Promise<ClinicalReview> {
  return apiRequest(`/api/v1/ai-predictions/${predictionId}/clinical-review`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listQueue(): Promise<QueueEntry[]> {
  return apiRequest("/api/v1/queue", { cache: "no-store" });
}

export function listBeds(): Promise<EmergencyBed[]> {
  return apiRequest("/api/v1/beds", { cache: "no-store" });
}

// ————————————————————————————————————————————————
// Payload/response types khớp backend `app/schemas/emergency.py`.
// Decimal (Pydantic) serialize thành string trong JSON.
// ————————————————————————————————————————————————

export type AiPredictionCreate = {
  model_version_id: string;
  predicted_esi: number;
  confidence: number;
  input_snapshot: Record<string, unknown>;
  class_probabilities?: Record<string, unknown> | null;
  xai_explanation?: Record<string, unknown> | null;
  latency_ms?: number | null;
  completed_at?: string | null;
};

export type AiPrediction = {
  prediction_id: string;
  assessment_id: string;
  model_version_id: string;
  status: string;
  requested_at: string;
  completed_at: string | null;
  predicted_esi: number | null;
  confidence: string | null;
  input_snapshot: Record<string, unknown>;
  class_probabilities: Record<string, unknown> | null;
  xai_explanation: Record<string, unknown> | null;
  latency_ms: number | null;
  error_code: string | null;
  error_message: string | null;
};

export type ClinicalReviewCreate = {
  doctor_id: string;
  decision: "confirmed" | "overridden";
  final_esi: number;
  /** Bắt buộc (≥ 5 ký tự) khi decision = "overridden". */
  override_reason?: string | null;
};

export type ClinicalReview = ClinicalReviewCreate & {
  review_id: string;
  prediction_id: string;
  reviewed_at: string;
};

export type QueueEntryCreate = {
  policy_id?: string | null;
  effective_esi: number;
  waiting_seconds?: number;
  priority_score?: number | string | null;
  reassessment_due_at?: string | null;
};

export type QueueStatus =
  | "waiting"
  | "called"
  | "paused"
  | "in_treatment"
  | "closed"
  | "exception";

export type QueueEntryUpdate = {
  status: QueueStatus;
  waiting_seconds?: number | null;
};

export type BedAssignmentCreate = {
  visit_id: string;
  assigned_by: string;
  status?: "reserved" | "occupied";
};

export type BedAssignmentTransition = {
  status: "occupied" | "released" | "cancelled";
  actor_id: string;
  release_note?: string | null;
};

export type BedAssignment = {
  assignment_id: string;
  bed_id: string;
  visit_id: string;
  status: string;
  assigned_at: string;
  patient_entered_at: string | null;
  patient_left_at: string | null;
  assigned_by: string;
  released_by: string | null;
  release_note: string | null;
};

export type AlertCreate = {
  visit_id: string;
  prediction_id?: string | null;
  alert_key: string;
  alert_type: string;
  severity: "critical" | "high" | "warning" | "info";
  esi_level?: number | null;
  reason: string;
};

export type Alert = AlertCreate & {
  alert_id: string;
  status: string;
  created_at: string;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
};

export function enqueueVisit(
  visitId: string,
  payload: QueueEntryCreate
): Promise<QueueEntry> {
  return apiRequest(`/api/v1/visits/${visitId}/queue`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateQueueEntry(
  queueEntryId: string,
  payload: QueueEntryUpdate
): Promise<QueueEntry> {
  return apiRequest(`/api/v1/queue/${queueEntryId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function assignBed(
  bedId: string,
  payload: BedAssignmentCreate
): Promise<BedAssignment> {
  return apiRequest(`/api/v1/beds/${bedId}/assignments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function transitionBedAssignment(
  assignmentId: string,
  payload: BedAssignmentTransition
): Promise<BedAssignment> {
  return apiRequest(`/api/v1/bed-assignments/${assignmentId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function createAlert(payload: AlertCreate): Promise<Alert> {
  return apiRequest("/api/v1/alerts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}


export type TriagePrediction = {
  esiLevel: number;
  confidence: number;
};

export type SubmitIntakeResponse = {
  success: boolean;
  message: string;
  prediction?: TriagePrediction;
};

/**
 * Tạm giữ luồng intake prototype từ nhánh Developer.
 * Sẽ được thay bằng API triage thật khi endpoint intake hoàn tất.
 */
export async function submitPatientIntake(
  data: unknown
): Promise<SubmitIntakeResponse> {
  await new Promise((resolve) => setTimeout(resolve, 1500));

  return {
    success: true,
    message: "Dữ liệu intake đã được gửi thành công",
    prediction: {
      esiLevel: Math.floor(Math.random() * 5) + 1,
      confidence: 0.75 + Math.random() * 0.2,
    },
  };
}
