"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SymptomsMedicalHistorySection,
  type SymptomsMedicalHistoryErrors,
  type SymptomsMedicalHistoryValues,
} from "@/components/intake/SymptomsMedicalHistorySection";
import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { PatientCarePanel } from "@/components/patient-care-panel";
import { AppShell } from "@/components/layouts/app-shell";
import { useBeds } from "@/lib/bed-store";
import { INITIAL_PATIENTS } from "@/lib/mock-data";
import type { SymptomsMedicalHistoryPayload } from "@/services/api";

const initialClinicalDetails: SymptomsMedicalHistoryValues = {
  chief_complaint: "",
  symptom_description: "",
  medical_history: "",
};

function buildSymptomsMedicalHistoryPayload(
  values: SymptomsMedicalHistoryValues
): SymptomsMedicalHistoryPayload {
  const optionalText = (value: string) => value.trim() || undefined;

  return {
    chief_complaint: values.chief_complaint.trim(),
    symptom_description: optionalText(values.symptom_description),
    medical_history: optionalText(values.medical_history),
  };
}

export default function NursePage() {
  const { activePatients, currentEsi } = useBeds();
  const recent = activePatients.slice(0, 6);
  const preview = activePatients[0] ?? INITIAL_PATIENTS[0];
  const [clinicalDetails, setClinicalDetails] = useState(initialClinicalDetails);
  const [clinicalErrors, setClinicalErrors] = useState<SymptomsMedicalHistoryErrors>({});
  const [preparedPayload, setPreparedPayload] = useState<SymptomsMedicalHistoryPayload | null>(null);

  const handleClinicalDetailChange = (
    field: keyof SymptomsMedicalHistoryValues,
    value: string
  ) => {
    setClinicalDetails((current) => ({ ...current, [field]: value }));
    setClinicalErrors((current) => ({ ...current, [field]: undefined }));
    setPreparedPayload(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = buildSymptomsMedicalHistoryPayload(clinicalDetails);

    if (!payload.chief_complaint) {
      setClinicalErrors({ chief_complaint: "Vui lòng nhập lý do chính đến khám" });
      setPreparedPayload(null);
      return;
    }

    setClinicalErrors({});
    setPreparedPayload(payload);
  };

  return (
    <AppShell
      role="nurse"
      title="Tiếp nhận & Triage AI"
      subtitle="Điều dưỡng · Khoa Cấp cứu"
    >
      <div className="grid gap-4 sm:gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4 sm:space-y-6">
          <form
            id="patient-intake"
            className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-6"
            noValidate
            onSubmit={handleSubmit}
          >
            <header className="mb-4 border-b border-[var(--line)] pb-3 sm:mb-5 sm:pb-4">
              <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
                Form tiếp nhận
              </h2>
              <p className="mt-1 text-sm text-[var(--muted-ink)]">
                Nhập thông tin ban đầu và sinh hiệu để gửi mô hình triage.
              </p>
            </header>

            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              <Field label="Họ và tên" placeholder="Nguyễn Văn A" />
              <Field label="Tuổi" placeholder="67" type="number" />
              <Field label="Giới tính" placeholder="Nam / Nữ" />
              <Field label="Thời gian đến" placeholder="08:52" />
            </div>

            <SymptomsMedicalHistorySection
              values={clinicalDetails}
              errors={clinicalErrors}
              onChange={handleClinicalDetailChange}
            />

            <h3 className="mt-5 mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--teal)] sm:mt-6">
              Sinh hiệu
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Field label="HR (bpm)" placeholder="118" />
              <Field label="RR (/phút)" placeholder="28" />
              <Field label="SpO₂ (%)" placeholder="89" />
              <Field label="SBP" placeholder="88" />
              <Field label="DBP" placeholder="52" />
              <Field label="Nhiệt độ (°C)" placeholder="37.1" />
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:mt-6 sm:flex-row sm:flex-wrap">
              <Button type="submit" size="lg" className="min-h-11 w-full touch-manipulation sm:w-auto">
                Gửi triage AI
              </Button>
              <Button
                size="lg"
                type="button"
                variant="outline"
                className="min-h-11 w-full touch-manipulation sm:w-auto"
              >
                Lưu nháp
              </Button>
            </div>
            {preparedPayload && (
              <p role="status" className="mt-3 text-sm text-[var(--teal-deep)]">
                Đã kiểm tra thông tin triệu chứng và tiền sử; dữ liệu sẵn sàng cho payload triage.
              </p>
            )}
          </form>

          <PatientCarePanel title="Điều dưỡng · Giường ED & xếp hạng ESI" />
        </div>

        <div className="flex flex-col gap-4 sm:gap-6">
          <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-5">
            <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
              Kết quả triage (mẫu)
            </h2>
            <p className="mt-1 text-sm text-[var(--muted-ink)]">
              {preview.visitId} · {preview.name}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <EsiBadge level={currentEsi(preview)} />
              <BedBadge bedId={preview.bedId} />
              <span className="text-sm text-[var(--muted-ink)]">
                Độ tin cậy {(preview.aiConfidence * 100).toFixed(0)}%
              </span>
            </div>
            <p className="mt-4 rounded-xl bg-[var(--mist)] px-3 py-2 text-sm text-[var(--ink)]">
              AI gợi ý ưu tiên cao. Điều dưỡng hoàn tất intake → bác sĩ xác nhận.
            </p>
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-5">
            <h2 className="mb-3 font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
              BN đang trong ED
            </h2>
            <ul className="divide-y divide-[var(--line)]">
              {recent.map((p) => (
                <li
                  key={p.id}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--ink)]">{p.name}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-[var(--muted-ink)]">
                      {p.visitId} · {p.arrivalAt} · {p.chiefComplaint}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <EsiBadge level={currentEsi(p)} compact />
                    <BedBadge bedId={p.bedId} compact />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </AppShell>
  );
}

function Field({
  label,
  placeholder,
  type = "text",
}: {
  label: string;
  placeholder: string;
  type?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[var(--ink)]">{label}</Label>
      <Input
        type={type}
        placeholder={placeholder}
        className="min-h-11 bg-white text-base sm:min-h-8 sm:text-sm"
      />
    </div>
  );
}
