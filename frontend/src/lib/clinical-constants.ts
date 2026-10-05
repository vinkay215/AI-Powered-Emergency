import type { EdBedZone, EdDisposition, EdVisitStatus, EsiLevel, UserRole } from "@/types";

export type PatientStatus = EdVisitStatus;
export type BedStatus = "available" | "occupied";

export interface PatientRecord {
  id: string;
  visitId: string;
  name: string;
  age: number;
  sex: "M" | "F" | "O";
  chiefComplaint: string;
  arrivalAt: string;
  waitMinutes: number;
  bedId?: string;
  vitals: { hr: number; rr: number; sbp: number; dbp: number; spo2: number; temp: number };
  aiEsi: EsiLevel;
  aiConfidence: number;
  confirmedEsi?: EsiLevel;
  status: EdVisitStatus;
  disposition?: EdDisposition;
  departedAt?: string;
  shap: { feature: string; impact: number }[];
}

export interface BedRecord {
  id: string;
  zone: EdBedZone;
  status: BedStatus;
  patientId?: string;
  patientName?: string;
  esi?: EsiLevel;
}

function bedZone(index: number): EdBedZone {
  if (index < 4) return "Resus";
  if (index < 14) return "Acute";
  return "Observation";
}

/** Static ED bed topology. Occupancy is loaded from the API/store at runtime. */
export const INITIAL_BEDS: BedRecord[] = Array.from({ length: 20 }, (_, index) => ({
  id: `G${String(index + 1).padStart(2, "0")}`,
  zone: bedZone(index),
  status: "available",
}));

export const roleMeta: Record<UserRole, { label: string; description: string; href: string }> = {
  admin: {
    label: "Admin",
    description: "Quản trị hệ thống Khoa Cấp cứu: nhân sự, giường ED và giám sát ca trực",
    href: "/admin/bang-dieu-khien",
  },
  nurse: {
    label: "Điều dưỡng",
    description: "Tiếp nhận bệnh nhân, nhập sinh hiệu và gửi triage AI",
    href: "/nurse/bang-dieu-khien",
  },
  doctor: {
    label: "Bác sĩ",
    description: "Xem hàng đợi ED, xác nhận ESI và giải thích XAI",
    href: "/doctor/bang-dieu-khien",
  },
  manager: {
    label: "Quản lý khoa",
    description: "Giám sát queue, giường ED và hiệu suất Khoa Cấp cứu",
    href: "/manager/bang-dieu-khien",
  },
};
