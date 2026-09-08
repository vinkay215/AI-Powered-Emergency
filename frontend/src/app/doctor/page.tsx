"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { BedMap } from "@/components/bed-map";
import { PatientCarePanel } from "@/components/patient-care-panel";
import { useBeds } from "@/lib/bed-store";
import type { EsiLevel } from "@/types";
import { cn } from "@/lib/utils";
import { Check, RotateCcw } from "lucide-react";

export default function DoctorPage() {
  const { activePatients, patients, updateEsi, currentEsi } = useBeds();
  const queue = activePatients
    .slice()
    .sort(
      (a, b) =>
        currentEsi(a) - currentEsi(b) || b.waitMinutes - a.waitMinutes
    );

  const [selectedId, setSelectedId] = useState(queue[0]?.id);
  const selected = patients.find((p) => p.id === selectedId) ?? queue[0];
  const [override, setOverride] = useState<EsiLevel | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const displayEsi = override ?? (selected ? currentEsi(selected) : 1);

  function confirmEsi() {
    if (!selected) return;
    const level = override ?? currentEsi(selected);
    const result = updateEsi(selected.id, level);
    if (!result.ok) {
      setNote(result.error ?? "Không thể cập nhật ESI");
      return;
    }
    setOverride(null);
    setNote(`Đã xác nhận xếp hạng ESI ${level} cho ${selected.name}`);
  }

  return (
    <AppShell
      role="doctor"
      title="Hàng đợi & xác nhận ESI"
      subtitle="Khoa Cấp cứu · AI hỗ trợ quyết định — bác sĩ xác nhận"
    >
      <div className="mb-4 sm:mb-6">
        <BedMap />
      </div>

      <div className="mb-4 sm:mb-6">
        <PatientCarePanel
          title="Bác sĩ · Giường ED & kết thúc lần cấp cứu"
          showMap={false}
        />
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-3 sm:p-5">
          <header className="mb-3 flex items-end justify-between gap-2 sm:mb-4">
            <div className="min-w-0">
              <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
                Hàng đợi cấp cứu
              </h2>
              <p className="text-xs text-[var(--muted-ink)] sm:text-sm">
                Sắp xếp theo ESI hiện tại + thời gian chờ
              </p>
            </div>
            <span className="shrink-0 text-sm font-medium text-[var(--teal)]">
              {queue.length} BN
            </span>
          </header>

          <ul className="space-y-2">
            {queue.map((p, index) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(p.id);
                    setOverride(null);
                    setNote(null);
                  }}
                  className={cn(
                    "min-h-14 w-full rounded-xl border px-3 py-3 text-left transition touch-manipulation",
                    selected?.id === p.id
                      ? "border-[var(--teal)] bg-[var(--mist)]"
                      : "border-[var(--line)] bg-white hover:border-[var(--teal)]/50 active:bg-[var(--mist)]"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-[var(--muted-ink)]">
                        #{index + 1} · {p.visitId} · chờ {p.waitMinutes} phút
                      </p>
                      <p className="font-medium text-[var(--ink)]">{p.name}</p>
                      <p className="mt-0.5 line-clamp-1 text-sm text-[var(--muted-ink)]">
                        {p.chiefComplaint}
                      </p>
                      <div className="mt-2">
                        <BedBadge bedId={p.bedId} compact />
                      </div>
                    </div>
                    <EsiBadge level={currentEsi(p)} compact />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {selected ? (
          <section className="animate-rise-delay rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] pb-4">
              <div className="min-w-0">
                <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)] sm:text-xl">
                  {selected.name}
                </h2>
                <p className="text-sm text-[var(--muted-ink)]">
                  {selected.visitId} · {selected.id} · {selected.age} tuổi ·{" "}
                  {selected.sex} · đến {selected.arrivalAt}
                </p>
                <div className="mt-2">
                  <BedBadge bedId={selected.bedId} />
                </div>
              </div>
              <EsiBadge level={displayEsi} />
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <Vital label="HR" value={`${selected.vitals.hr}`} unit="bpm" />
              <Vital label="SpO₂" value={`${selected.vitals.spo2}`} unit="%" />
              <Vital
                label="BP"
                value={`${selected.vitals.sbp}/${selected.vitals.dbp}`}
                unit="mmHg"
              />
            </div>

            <div className="mt-6 rounded-xl bg-[var(--mist)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-[var(--ink)]">
                  AI gợi ý ESI {selected.aiEsi}
                </h3>
                <span className="text-sm text-[var(--muted-ink)]">
                  Confidence {(selected.aiConfidence * 100).toFixed(0)}%
                </span>
              </div>
              <p className="mt-2 text-sm text-[var(--muted-ink)]">
                {selected.chiefComplaint}
              </p>
            </div>

            <div className="mt-6">
              <h3 className="mb-3 font-semibold text-[var(--ink)]">
                XAI · Đóng góp đặc trưng (SHAP)
              </h3>
              <ul className="space-y-2.5">
                {selected.shap.map((item) => (
                  <li
                    key={item.feature}
                    className="grid grid-cols-[1fr_2fr_auto] items-center gap-2 text-sm"
                  >
                    <span className="truncate text-[var(--muted-ink)]">
                      {item.feature}
                    </span>
                    <div className="h-2 overflow-hidden rounded bg-[var(--line)]/60">
                      <div
                        className={cn(
                          "h-full rounded",
                          item.impact >= 0
                            ? "bg-[var(--urgent)]"
                            : "bg-[var(--teal)]"
                        )}
                        style={{
                          width: `${Math.min(Math.abs(item.impact) * 100, 100)}%`,
                        }}
                      />
                    </div>
                    <span className="w-12 text-right tabular-nums text-[var(--ink)]">
                      {item.impact > 0 ? "+" : ""}
                      {item.impact.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 border-t border-[var(--line)] pt-4">
              <p className="mb-2 text-sm font-medium text-[var(--ink)]">
                Đổi xếp hạng ESI theo tình trạng
              </p>
              <div className="flex flex-wrap gap-2">
                {([1, 2, 3, 4, 5] as EsiLevel[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setOverride(level)}
                    className={cn(
                      "size-11 rounded-lg border text-sm font-semibold transition touch-manipulation sm:size-9",
                      displayEsi === level
                        ? "border-[var(--teal)] bg-[var(--teal)] text-white"
                        : "border-[var(--line)] bg-white text-[var(--ink)] hover:border-[var(--teal)]"
                    )}
                  >
                    {level}
                  </button>
                ))}
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <Button
                  size="lg"
                  className="min-h-11 w-full touch-manipulation sm:w-auto"
                  onClick={confirmEsi}
                >
                  <Check data-icon="inline-start" />
                  Xác nhận ESI {displayEsi}
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="min-h-11 w-full touch-manipulation sm:w-auto"
                  onClick={() => {
                    setOverride(null);
                    updateEsi(selected.id, selected.aiEsi);
                    setNote(`Đã đặt lại ESI theo AI (${selected.aiEsi})`);
                  }}
                >
                  <RotateCcw data-icon="inline-start" />
                  Đặt lại theo AI
                </Button>
              </div>
              {note ? (
                <p className="mt-3 rounded-lg bg-[var(--mist)] px-3 py-2 text-sm text-[var(--ink)]">
                  {note}
                </p>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}

function Vital({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="rounded-xl border border-[var(--line)] px-3 py-2">
      <p className="text-xs uppercase tracking-wide text-[var(--muted-ink)]">
        {label}
      </p>
      <p className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]">
        {value}{" "}
        <span className="text-xs font-normal text-[var(--muted-ink)]">{unit}</span>
      </p>
    </div>
  );
}
