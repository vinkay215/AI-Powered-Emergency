"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { PatientCarePanel } from "@/components/patient-care-panel";
import { VitalSignsSection } from "@/components/intake/VitalSignsSection";
import { useBeds } from "@/lib/bed-store";
import { INITIAL_PATIENTS } from "@/lib/mock-data";
import { intakeSchema, type IntakeFormData } from "@/lib/validations/intake";
import { CheckCircle2, Plus } from "lucide-react";

export default function NursePage() {
  const { activePatients, currentEsi } = useBeds();
  const [submissionMessage, setSubmissionMessage] = useState<string | null>(null);
  const intakeForm = useForm<IntakeFormData>({
    resolver: zodResolver(intakeSchema),
    mode: "onChange",
    defaultValues: { vital_signs: {} },
  });

  const submitIntake = (data: IntakeFormData) => {
    setSubmissionMessage(
      `Đã xác thực đủ 7 chỉ số sinh hiệu (SpO₂ ${data.vital_signs.spo2}%). Sẵn sàng gửi AI Triage.`
    );
  };
  const recent = activePatients.slice(0, 6);
  const preview = activePatients[0] ?? INITIAL_PATIENTS[0];

  return (
    <AppShell
      role="nurse"
      title="Tiếp nhận bệnh nhân ED"
      subtitle="Ca sáng · Khoa Cấp cứu · Tiếp nhận & triage"
      actions={
        <Button size="lg" className="min-h-11 touch-manipulation">
          <Plus data-icon="inline-start" />
          Bệnh nhân mới
        </Button>
      }
    >
      <div className="grid gap-4 sm:gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4 sm:space-y-6">
          <form
            noValidate
            onSubmit={intakeForm.handleSubmit(submitIntake, () => setSubmissionMessage(null))}
            className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-6"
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
              <div className="sm:col-span-2">
                <Field
                  label="Lý do đến khám"
                  placeholder="Đau ngực, khó thở, sốt..."
                />
              </div>
            </div>

            <VitalSignsSection form={intakeForm} />

            {submissionMessage && (
              <p role="status" className="mt-4 flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {submissionMessage}
              </p>
            )}

            <div className="mt-5 flex flex-col gap-2 sm:mt-6 sm:flex-row sm:flex-wrap">
              <Button type="submit" size="lg" className="min-h-11 w-full touch-manipulation sm:w-auto">
                Gửi triage AI
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                className="min-h-11 w-full touch-manipulation sm:w-auto"
              >
                Lưu nháp
              </Button>
            </div>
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
