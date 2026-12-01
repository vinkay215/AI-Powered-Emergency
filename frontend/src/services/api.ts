import { useAuthStore } from "@/stores/useAuthStore";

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

/**
 * Tạm giữ luồng intake prototype từ nhánh Developer.
 * Sẽ được thay bằng API triage thật khi endpoint intake hoàn tất.
 */
export async function submitPatientIntake(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any
): Promise<SubmitIntakeResponse> {
  const userId = useAuthStore.getState().user?.id;
  if (!userId) {
    throw new Error("Không tìm thấy thông tin người dùng. Vui lòng đăng nhập lại.");
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const getNum = (val: any) => (val !== "" && val !== undefined && val !== null) ? Number(val) : null;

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
