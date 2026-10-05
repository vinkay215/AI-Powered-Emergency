import { useAuthStore } from "@/stores/useAuthStore";

const API_URL = "/api/backend";

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = useAuthStore.getState().user?.token;
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
  full_name: string | null;
  date_of_birth: string | null;
  biological_sex: "female" | "male" | "other" | "unknown" | null;
  phone: string | null;
  address: string | null;
  province_code?: string | null;
  province?: string | null;
  district?: string | null;
  ward_code?: string | null;
  ward?: string | null;
  street?: string | null;
  is_deidentified: boolean;
  is_unknown_identity?: boolean;
  estimated_age?: number | null;
  created_at: string;
};

export type PatientDuplicateCandidate = Patient & {
  identity_document_type: string | null;
  identity_document_number: string | null;
  match_reasons: string[];
};

export type EdVisit = {
  visit_id: string;
  visit_code: string;
  patient_id: string;
  arrived_at: string;
  departed_at: string | null;
  arrival_method: string | null;
  chief_complaint: string | null;
  department_code: string;
  status: string;
  disposition: string | null;
  created_by: string | null;
};

export type EmergencyReceptionPayload = {
  patient: {
    existing_patient_id?: string;
    full_name?: string;
    date_of_birth?: string;
    biological_sex?: string;
    identity_document_type?: string;
    identity_document_number?: string;
    phone?: string;
    ethnicity?: string;
    nationality?: string;
    occupation?: string;
    address?: string;
    province_code?: string;
    province?: string;
    district?: string;
    ward_code?: string;
    ward?: string;
    street?: string;
    is_unknown_identity: boolean;
    estimated_age?: number;
    payment_type?: string;
    health_insurance_number?: string;
    insurance_provider?: string;
    insurance_valid_from?: string;
    insurance_valid_to?: string;
  };
  encounter: {
    arrived_at: string;
    arrival_method: string;
    transfer_from_facility?: string;
    transfer_from_department?: string;
    chief_complaint: string;
  };
  emergency_contact?: {
    full_name: string;
    relationship?: string;
    phone: string;
    is_primary: boolean;
  };
};

export type EmergencyReception = {
  patient: Patient;
  encounter: EdVisit;
  reused_existing_patient: boolean;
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
  symptom_description?: string | null;
  medical_history?: string | null;
};

export type QueueEntry = {
  queue_entry_id: string;
  visit_id: string;
  visit_code: string;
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
  status: "available" | "reserved" | "occupied" | "cleaning" | "out_of_service" | "maintenance";
  is_active: boolean;
};

export function getHealth(): Promise<{ status: string }> {
  return apiRequest("/health");
}

export function getDatabaseHealth(): Promise<DatabaseHealth> {
  return apiRequest("/health/database", { cache: "no-store" });
}

export function listPatients(search?: string): Promise<Patient[]> {
  const url = search ? `/api/v1/patients?search=${encodeURIComponent(search)}` : "/api/v1/patients";
  return apiRequest(url);
}

export function getPatient(patientId: string): Promise<Patient> {
  return apiRequest(`/api/v1/patients/${patientId}`);
}

export function createPatient(payload: Record<string, unknown>): Promise<Patient> {
  return apiRequest("/api/v1/patients", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function checkPatientDuplicates(params: {
  identity_document_number?: string;
  full_name?: string;
  date_of_birth?: string;
  phone?: string;
}): Promise<PatientDuplicateCandidate[]> {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value?.trim()) query.set(key, value.trim());
  });
  if (!query.size) return Promise.resolve([]);
  return apiRequest(`/api/v1/patients/duplicate-check?${query.toString()}`, { cache: "no-store" });
}

export function createEmergencyReception(payload: EmergencyReceptionPayload): Promise<EmergencyReception> {
  return apiRequest("/api/v1/emergency-receptions", {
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

export function getEdVisit(visitId: string): Promise<EdVisit> {
  return apiRequest(`/api/v1/visits/${visitId}`);
}

export function getEdVisitByCode(visitCode: string): Promise<EdVisit> {
  return apiRequest(`/api/v1/visits/by-code/${encodeURIComponent(visitCode)}`);
}

export function getEdVisitByReference(reference: string): Promise<EdVisit> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reference);
  return isUuid ? getEdVisit(reference) : getEdVisitByCode(reference);
}

export function getTriageAssessments(visitId: string): Promise<TriageAssessment[]> {
  return apiRequest(`/api/v1/visits/${visitId}/triage-assessments`);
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


// ---------------------------------------------------------------------------
// ESI Prediction types — mirrors backend EsiPredictionResponse + XAI schemas
// ---------------------------------------------------------------------------

export type ShapFeatureContribution = {
  feature_name: string;
  /** Actual value of the feature. Backend sends Decimal as string (e.g. "94.0"). */
  feature_value: number | string;
  /** SHAP contribution. Backend may send Decimal as string (e.g. "-0.22"). */
  shap_value: number | string;
};

export type XaiExplanation = {
  /** SHAP values per feature. Backend may send Decimal as string. */
  shap_values: Record<string, number | string>;
  top_contributing_factors: ShapFeatureContribution[];
  /** Base prediction value (mean). Backend may send Decimal as string. */
  base_value: number | string;
};

export type EsiClassProbabilities = {
  esi_1: number | string;
  esi_2: number | string;
  esi_3: number | string;
  esi_4: number | string;
  esi_5: number | string;
};

export type EsiPredictionResponse = {
  prediction_id: string;
  assessment_id: string;
  model_version_id: string;
  model_version: string;
  predicted_esi: number;
  /** Backend may send Decimal as string. */
  confidence: number | string;
  class_probabilities: EsiClassProbabilities;
  xai_explanation: XaiExplanation;
  input_snapshot: Record<string, unknown>;
  latency_ms: number;
  predicted_at: string;
};

/**
 * Gọi endpoint ESI prediction (POST /esi-prediction).
 * Trả về kết quả dự đoán kèm SHAP explanation.
 */
export function requestEsiPrediction(
  assessmentId: string
): Promise<EsiPredictionResponse> {
  return apiRequest(
    `/api/v1/triage-assessments/${assessmentId}/esi-prediction`,
    { method: "POST" }
  );
}

export type TriagePrediction = {
  esiLevel: number;
  /** Confidence (0-1). May be a Decimal string from backend — consumers should coerce. */
  confidence: number;
  classProbabilities?: EsiClassProbabilities;
  xaiExplanation?: XaiExplanation;
  modelVersion?: string;
  predictionId?: string;
  latencyMs?: number;
};

export type SubmitIntakeResponse = {
  success: boolean;
  message: string;
  prediction?: TriagePrediction;
};

export type PatientIntakePayload = {
  name: string;
  age?: number | string;
  gender?: string;
  arrivalTime?: string;
  chiefComplaint: string;
  medicalHistory?: string;
  mentalStatus?: string;
  temperature?: number | string;
  heartRate?: number | string;
  respiratoryRate?: number | string;
  spo2?: number | string;
  systolicBp?: number | string;
  diastolicBp?: number | string;
  painScore?: number | string;
};

/**
 * Tạm giữ luồng intake prototype từ nhánh Developer.
 * Sẽ được thay bằng API triage thật khi endpoint intake hoàn tất.
 */
export async function submitPatientIntake(
  data: PatientIntakePayload
): Promise<SubmitIntakeResponse> {
  const userId = useAuthStore.getState().user?.id;
  if (!userId) {
    throw new Error("Không tìm thấy thông tin người dùng. Vui lòng đăng nhập lại.");
  }

  const getNum = (val: number | string | undefined) =>
    val !== "" && val !== undefined && val !== null ? Number(val) : null;

  // 1. Create Patient
  const safeName = (data.name || "UNNAMED").toUpperCase().replace(/\s+/g, '-');
  const patientCode = `${safeName}-${Date.now().toString().slice(-4)}`;
  const biological_sex = data.gender === "Nam" ? "male" : data.gender === "Nữ" ? "female" : "other";
  
  let date_of_birth = null;
  if (data.age) {
    const year = new Date().getFullYear() - Number(data.age);
    date_of_birth = `${year}-01-01`;
  }
  
  const patient = await createPatient({
    patient_code: patientCode,
    date_of_birth,
    biological_sex,
    is_deidentified: false,
    emergency_contacts: [],
  });

  // 2. Create Visit
  const visitCode = `VS-${Date.now().toString().slice(-6)}`;
  const today = new Date().toISOString().split("T")[0];
  const arrived_at = new Date(`${today}T${data.arrivalTime || "00:00"}:00`).toISOString();
  
  const visit = await createEdVisit({
    visit_code: visitCode,
    patient_id: patient.patient_id,
    arrived_at,
    arrival_method: "walk_in",
  });

  // 3. Create Assessment
  let consciousness_level = "alert";
  if (data.mentalStatus === "Lơ mơ") consciousness_level = "voice";
  else if (data.mentalStatus === "Hôn mê") consciousness_level = "unresponsive";
  else if (data.mentalStatus === "Kích thích") consciousness_level = "unknown";

  const vital_signs = [];
  const temp = getNum(data.temperature);
  const hr = getNum(data.heartRate);
  const rr = getNum(data.respiratoryRate);
  const spo2 = getNum(data.spo2);
  const sysBp = getNum(data.systolicBp);
  const diaBp = getNum(data.diastolicBp);

  if (temp !== null || hr !== null || rr !== null || spo2 !== null || sysBp !== null || diaBp !== null) {
    vital_signs.push({
      measured_at: new Date().toISOString(),
      temperature_c: temp,
      heart_rate_bpm: hr,
      respiratory_rate_bpm: rr,
      spo2_percent: spo2,
      systolic_bp_mmhg: sysBp,
      diastolic_bp_mmhg: diaBp,
      source: "manual",
      recorded_by: userId
    });
  }

  const assessment = await createTriageAssessment(visit.visit_id, {
    assessed_at: new Date().toISOString(),
    chief_complaint: data.chiefComplaint,
    medical_history: data.medicalHistory || null,
    pain_score: getNum(data.painScore),
    consciousness_level,
    recorded_by: userId,
    vital_signs,
    ready_for_inference: false
  });

  // 4. Gọi ESI Prediction nếu assessment ready_for_inference
  let prediction: TriagePrediction | undefined;
  if (assessment.ready_for_inference) {
    try {
      const esiResult = await requestEsiPrediction(assessment.assessment_id);
      const rawConf = esiResult.confidence;
      prediction = {
        esiLevel: esiResult.predicted_esi,
        confidence: typeof rawConf === "string" ? parseFloat(rawConf) : rawConf,
        classProbabilities: esiResult.class_probabilities,
        xaiExplanation: esiResult.xai_explanation,
        modelVersion: esiResult.model_version,
        predictionId: esiResult.prediction_id,
        latencyMs: esiResult.latency_ms,
      };
    } catch (err) {
      // ESI prediction failed — vẫn trả success cho intake, chỉ thiếu prediction
      console.warn("ESI prediction failed:", err);
    }
  }

  return {
    success: true,
    message: prediction
      ? "Dữ liệu patient encounter đã được lưu và AI đã dự đoán ESI thành công"
      : assessment.ready_for_inference
        ? "Dữ liệu đã lưu nhưng AI prediction gặp lỗi. Vui lòng thử lại sau."
        : "Dữ liệu đã lưu thành công. Vui lòng nhập đầy đủ 6 chỉ số sinh hiệu để AI dự đoán ESI.",
    prediction,
  };
}

// ---------------------------------------------------------------------------
// Sprint 3: Admin, Resources, Audit, Dashboard & Doctor Decision APIs
// ---------------------------------------------------------------------------

export type UserAdmin = {
  user_id: string;
  role_id: number;
  role_code: "administrator" | "doctor" | "ed_manager" | "nurse";
  display_name: string;
  username: string;
  status: "active" | "disabled";
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AuditEvent = {
  audit_event_id: number;
  occurred_at: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  visit_id: string | null;
  before_state: Record<string, unknown> | null;
  after_state: Record<string, unknown> | null;
};

export type DashboardMetrics = {
  total_active_patients: number;
  waiting_patients: number;
  in_treatment_patients: number;
  critical_cases: number;
  available_beds: number;
  occupied_beds: number;
  cleaning_beds: number;
  maintenance_beds: number;
  total_beds: number;
  bed_occupancy_rate: number;
  average_waiting_seconds: number;
  esi_distribution: Record<number, number>;
};

export function listUsers(): Promise<UserAdmin[]> {
  return apiRequest("/api/v1/users", { cache: "no-store" });
}

export function createUser(payload: {
  role_code: "administrator" | "doctor" | "ed_manager" | "nurse";
  display_name: string;
  username: string;
  password: string;
}): Promise<UserAdmin> {
  return apiRequest("/api/v1/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateUser(
  userId: string,
  payload: {
    display_name?: string;
    role_code?: "administrator" | "doctor" | "ed_manager" | "nurse";
    status?: "active" | "disabled";
    password?: string;
  }
): Promise<UserAdmin> {
  return apiRequest(`/api/v1/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function createBed(payload: {
  bed_number: string;
  area?: string;
  status?: string;
}): Promise<EmergencyBed> {
  return apiRequest("/api/v1/beds", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateBed(
  bedId: string,
  payload: {
    bed_number?: string;
    area?: string;
    status?: string;
    is_active?: boolean;
  }
): Promise<EmergencyBed> {
  return apiRequest(`/api/v1/beds/${bedId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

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

export type ClinicalReviewCreate = {
  doctor_id: string;
  decision: "confirmed" | "overridden";
  final_esi: number;
  override_reason?: string | null;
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

export function listAuditEvents(params?: {
  actor_id?: string;
  action?: string;
  limit?: number;
}): Promise<AuditEvent[]> {
  const query = new URLSearchParams();
  if (params?.actor_id) query.set("actor_id", params.actor_id);
  if (params?.action) query.set("action", params.action);
  if (params?.limit) query.set("limit", String(params.limit));
  const qs = query.toString();
  return apiRequest(`/api/v1/audit-events${qs ? `?${qs}` : ""}`, {
    cache: "no-store",
  });
}

export function getDashboardMetrics(): Promise<DashboardMetrics> {
  return apiRequest("/api/v1/dashboard/metrics", { cache: "no-store" });
}

export function confirmOrOverrideEsi(
  predictionId: string,
  payload: {
    doctor_id: string;
    decision: "confirmed" | "overridden";
    final_esi: number;
    override_reason?: string;
  }
) {
  return reviewAiPrediction(predictionId, payload);
}


export type RbacRole = {
  role_code: "administrator" | "doctor" | "ed_manager" | "nurse";
  role_name: string;
  permissions: string[];
};

export type RbacPermission = {
  code: string;
  description: string;
};

export function listRbacRoles(): Promise<RbacRole[]> {
  return apiRequest("/api/v1/rbac/roles", { cache: "no-store" });
}

export function listRbacPermissions(): Promise<RbacPermission[]> {
  return apiRequest("/api/v1/rbac/permissions", { cache: "no-store" });
}
