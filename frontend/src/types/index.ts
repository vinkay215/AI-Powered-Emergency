/** Shared TypeScript types for the ED (Emergency Department) triage frontend. */

export type EsiLevel = 1 | 2 | 3 | 4 | 5;

export type UserRole = "nurse" | "doctor" | "manager" | "admin";

export const ALL_ROLES: UserRole[] = ["admin", "nurse", "doctor", "manager"];

/** Trạng thái lần vào Khoa Cấp cứu (ED visit). */
export type EdVisitStatus =
  | "intake"
  | "awaiting_review"
  | "in_treatment"
  | "completed";

/** Kết quả rời ED — tương ứng disposition trong MIMIC-IV `edstays`. */
export type EdDisposition =
  | "discharged_home"
  | "admitted"
  | "transferred"
  | "left_ama"
  | "deceased";

export type EdBedZone = "Resus" | "Acute" | "Observation";

export const ED_ZONE_LABELS: Record<EdBedZone, string> = {
  Resus: "Hồi sức",
  Acute: "Cấp cứu",
  Observation: "Theo dõi",
};

export const ED_DISPOSITION_LABELS: Record<EdDisposition, string> = {
  discharged_home: "Xuất viện (về nhà)",
  admitted: "Nhập viện nội trú",
  transferred: "Chuyển viện",
  left_ama: "Tự ý bỏ về",
  deceased: "Tử vong",
};

export const ED_VISIT_STATUS_LABELS: Record<EdVisitStatus, string> = {
  intake: "Tiếp nhận",
  awaiting_review: "Chờ bác sĩ",
  in_treatment: "Đang điều trị",
  completed: "Đã rời ED",
};

export function isActiveEdVisit(status: EdVisitStatus): boolean {
  return status !== "completed";
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: string;
  chief_complaint?: string;
}

export interface Bed {
  id: string;
  code: string;
  zone: EdBedZone;
  status: "EMPTY" | "OCCUPIED" | "CLEANING";
  patient_id?: string | null;
}

export interface QueueItem {
  id: string; // ed_stay_id
  patient: Patient;
  esi_score: EsiLevel;
  esi_confidence: number;
  priority_score: number;
  waiting_time_minutes: number;
  status: EdVisitStatus;
  arrival_time: string;
}
