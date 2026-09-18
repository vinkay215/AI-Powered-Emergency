"use client";

import { PatientIntakeForm } from "@/components/nurse/patient-intake-form";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { PatientCarePanel } from "@/components/patient-care-panel";
import { useBeds } from "@/lib/bed-store";
import { INITIAL_PATIENTS } from "@/lib/mock-data";
import { Plus } from "lucide-react";

export default function NursePage() {
  const { activePatients, currentEsi } = useBeds();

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
          <div className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-6">
            <header className="mb-4 border-b border-[var(--line)] pb-3 sm:mb-5 sm:pb-4">
              <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
                Form tiếp nhận
              </h2>
              <p className="mt-1 text-sm text-[var(--muted-ink)]">
                Nhập thông tin ban đầu và sinh hiệu để gửi mô hình triage.
              </p>
            </header>

            <PatientIntakeForm />
          </div>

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

