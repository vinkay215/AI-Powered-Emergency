import type {
  EdBedZone,
  EdDisposition,
  EdVisitStatus,
  EsiLevel,
  UserRole,
} from "@/types";

export type PatientStatus = EdVisitStatus;
export type BedStatus = "available" | "occupied";

export interface PatientRecord {
  /** Mã bệnh nhân (lâu dài) — `patients.patient_code` */
  id: string;
  /** Mã lần vào ED — `emergency_visits.visit_code` */
  visitId: string;
  name: string;
  age: number;
  sex: "M" | "F";
  chiefComplaint: string;
  arrivalAt: string;
  waitMinutes: number;
  bedId?: string;
  vitals: {
    hr: number;
    rr: number;
    sbp: number;
    dbp: number;
    spo2: number;
    temp: number;
  };
  aiEsi: EsiLevel;
  aiConfidence: number;
  confirmedEsi?: EsiLevel;
  status: EdVisitStatus;
  /** Chỉ có khi `status === "completed"` — bệnh nhân đã rời Khoa Cấp cứu */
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

function makeBeds(): BedRecord[] {
  return Array.from({ length: 20 }, (_, i) => {
    const num = String(i + 1).padStart(2, "0");
    return { id: `G${num}`, zone: bedZone(i), status: "available" };
  });
}

export const INITIAL_BEDS: BedRecord[] = (() => {
  const list = makeBeds();
  const occupied: Array<{
    bed: string;
    patientId: string;
    name: string;
    esi: EsiLevel;
  }> = [
    { bed: "G01", patientId: "P-2401", name: "Nguyễn Văn A", esi: 1 },
    { bed: "G04", patientId: "P-2404", name: "Phạm Hữu D", esi: 2 },
    { bed: "G08", patientId: "P-2402", name: "Trần Thị B", esi: 3 },
    { bed: "G15", patientId: "P-2403", name: "Lê Minh C", esi: 4 },
  ];
  for (const item of occupied) {
    const bed = list.find((b) => b.id === item.bed);
    if (bed) {
      bed.status = "occupied";
      bed.patientId = item.patientId;
      bed.patientName = item.name;
      bed.esi = item.esi;
    }
  }
  return list;
})();

export const INITIAL_PATIENTS: PatientRecord[] = [
  {
    id: "P-2401",
    visitId: "ED-240828-001",
    name: "Nguyễn Văn A",
    age: 67,
    sex: "M",
    chiefComplaint: "Đau ngực trái, khó thở",
    arrivalAt: "08:12",
    waitMinutes: 6,
    bedId: "G01",
    vitals: { hr: 118, rr: 28, sbp: 88, dbp: 52, spo2: 89, temp: 37.1 },
    aiEsi: 1,
    aiConfidence: 0.94,
    status: "in_treatment",
    shap: [
      { feature: "Huyết áp tâm thu", impact: 0.32 },
      { feature: "SpO₂", impact: 0.28 },
      { feature: "Nhịp tim", impact: 0.18 },
      { feature: "Triệu chứng đau ngực", impact: 0.14 },
      { feature: "Tuổi", impact: 0.08 },
    ],
  },
  {
    id: "P-2402",
    visitId: "ED-240828-002",
    name: "Trần Thị B",
    age: 34,
    sex: "F",
    chiefComplaint: "Sốt cao, đau đầu",
    arrivalAt: "08:25",
    waitMinutes: 18,
    bedId: "G08",
    vitals: { hr: 102, rr: 20, sbp: 118, dbp: 74, spo2: 97, temp: 39.4 },
    aiEsi: 3,
    aiConfidence: 0.81,
    status: "in_treatment",
    shap: [
      { feature: "Nhiệt độ", impact: 0.35 },
      { feature: "Nhịp tim", impact: 0.22 },
      { feature: "Triệu chứng", impact: 0.2 },
      { feature: "SpO₂", impact: -0.08 },
      { feature: "Huyết áp", impact: -0.05 },
    ],
  },
  {
    id: "P-2403",
    visitId: "ED-240828-003",
    name: "Lê Minh C",
    age: 22,
    sex: "M",
    chiefComplaint: "Gãy cổ tay sau té xe",
    arrivalAt: "08:31",
    waitMinutes: 24,
    bedId: "G15",
    vitals: { hr: 88, rr: 16, sbp: 128, dbp: 80, spo2: 99, temp: 36.8 },
    aiEsi: 4,
    aiConfidence: 0.88,
    confirmedEsi: 4,
    status: "in_treatment",
    shap: [
      { feature: "Cơ chế chấn thương", impact: 0.3 },
      { feature: "Sinh hiệu ổn", impact: -0.25 },
      { feature: "Tuổi", impact: -0.1 },
    ],
  },
  {
    id: "P-2404",
    visitId: "ED-240828-004",
    name: "Phạm Hữu D",
    age: 55,
    sex: "M",
    chiefComplaint: "Khó thở tăng dần",
    arrivalAt: "08:40",
    waitMinutes: 12,
    bedId: "G04",
    vitals: { hr: 110, rr: 26, sbp: 142, dbp: 90, spo2: 91, temp: 37.6 },
    aiEsi: 2,
    aiConfidence: 0.9,
    status: "in_treatment",
    shap: [
      { feature: "SpO₂", impact: 0.34 },
      { feature: "Nhịp thở", impact: 0.26 },
      { feature: "Nhịp tim", impact: 0.16 },
      { feature: "Tiền sử", impact: 0.12 },
    ],
  },
  {
    id: "P-2405",
    visitId: "ED-240828-005",
    name: "Hoàng Mai E",
    age: 41,
    sex: "F",
    chiefComplaint: "Đau bụng hạ vị",
    arrivalAt: "08:48",
    waitMinutes: 9,
    vitals: { hr: 92, rr: 18, sbp: 122, dbp: 78, spo2: 98, temp: 37.2 },
    aiEsi: 3,
    aiConfidence: 0.76,
    status: "intake",
    shap: [
      { feature: "Triệu chứng", impact: 0.28 },
      { feature: "Sinh hiệu", impact: -0.15 },
    ],
  },
  {
    id: "P-2406",
    visitId: "ED-240828-006",
    name: "Võ Thanh F",
    age: 48,
    sex: "M",
    chiefComplaint: "Chóng mặt, buồn nôn",
    arrivalAt: "09:02",
    waitMinutes: 4,
    vitals: { hr: 96, rr: 18, sbp: 130, dbp: 82, spo2: 98, temp: 36.9 },
    aiEsi: 3,
    aiConfidence: 0.72,
    status: "awaiting_review",
    shap: [{ feature: "Triệu chứng", impact: 0.2 }],
  },
];

export const roleMeta: Record<
  UserRole,
  { label: string; description: string; href: string }
> = {
  admin: {
    label: "Admin",
    description:
      "Quản trị hệ thống Khoa Cấp cứu: nhân sự, giường ED và giám sát ca trực",
    href: "/admin",
  },
  nurse: {
    label: "Điều dưỡng",
    description: "Tiếp nhận BN tại ED, nhập sinh hiệu và gửi triage AI",
    href: "/nurse/dashboard",
  },
  doctor: {
    label: "Bác sĩ",
    description: "Xem hàng đợi ED, xác nhận/override ESI và giải thích XAI",
    href: "/doctor/dashboard",
  },
  manager: {
    label: "Quản lý khoa Cấp cứu",
    description: "Giám sát queue, giường ED và thống kê ca trực trong khoa",
    href: "/manager/dashboard",
  },
};

/** @deprecated use INITIAL_PATIENTS from bed store */
export const patients = INITIAL_PATIENTS;
/** @deprecated use INITIAL_BEDS from bed store */
export const beds = INITIAL_BEDS;

export type Patient = PatientRecord;
export type Bed = BedRecord;
