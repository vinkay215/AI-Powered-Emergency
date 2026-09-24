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
    const body = (await response.json().catch(() => null)) as {
      error?: { message?: string };
      detail?: string;
    } | null;
    const errorMsg = body?.error?.message || body?.detail || `API request failed (${response.status})`;
    throw new Error(errorMsg);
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
  effective_esi: number | null;
  priority_score: string | null;
  waiting_seconds: number;
  status: string;
  entered_at: string;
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
  payload: Record<string, unknown>
) {
  return apiRequest(`/api/v1/triage-assessments/${assessmentId}/ai-predictions`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function reviewAiPrediction(
  predictionId: string,
  payload: Record<string, unknown>
) {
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
