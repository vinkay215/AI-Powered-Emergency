"use client";

import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { WaitTimeBadge } from "@/components/wait-time-badge";
import { BedMap } from "@/components/bed-map";
import { PatientCarePanel } from "@/components/patient-care-panel";
import { AppShell } from "@/components/layouts/app-shell";
import { useBeds } from "@/lib/bed-store";

export default function ManagerPage() {
  const { beds, activePatients, currentEsi } = useBeds();
  const waiting = activePatients.filter(
    (p) => p.status === "awaiting_review" || p.status === "intake"
  );
  const availableBeds = beds.filter((b) => b.status === "available").length;
  const occupiedBeds = beds.filter((b) => b.status === "occupied").length;
  const avgWait = Math.round(
    waiting.reduce((sum, p) => sum + p.waitMinutes, 0) /
      Math.max(waiting.length, 1)
  );

  const esiCounts = [1, 2, 3, 4, 5].map((level) => ({
    level: level as 1 | 2 | 3 | 4 | 5,
    count: activePatients.filter((p) => currentEsi(p) === level).length,
  }));
  const maxEsi = Math.max(...esiCounts.map((e) => e.count), 1);

  return (
    <AppShell
      role="manager"
      title="Tổng quan Khoa Cấp cứu"
      subtitle="Quản lý khoa · Hàng đợi, giường ED và thống kê ca trực"
    >
      <div className="mb-4 grid grid-cols-2 gap-2 sm:mb-6 sm:gap-3 lg:grid-cols-4">
        <Stat label="Chờ review" value={String(waiting.length)} />
        <Stat label="Chờ TB" value={`${avgWait} phút`} />
        <Stat label="Giường ED trống" value={String(availableBeds)} />
        <Stat label="Giường đang dùng" value={String(occupiedBeds)} />
      </div>

      <div className="mb-4 sm:mb-6">
        <PatientCarePanel title="Quản lý khoa · Giường ED & disposition" />
      </div>

      <div className="mb-4 sm:mb-6">
        <BedMap />
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1fr_0.85fr]">
        <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-5">
          <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
            BN đang trong ED
          </h2>
          <ul className="mt-4 divide-y divide-[var(--line)]">
            {activePatients
              .slice()
              .sort((a, b) => currentEsi(a) - currentEsi(b))
              .map((p) => (
                <li
                  key={p.visitId}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink)]">
                      {p.name}
                    </p>
                    <p className="truncate text-xs text-[var(--muted-ink)]">
                      {p.visitId} · {p.chiefComplaint}
                    </p>
                    <div className="mt-1">
                      <WaitTimeBadge
                        esi={currentEsi(p)}
                        waitMinutes={p.waitMinutes}
                      />
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <EsiBadge level={currentEsi(p)} compact />
                    <BedBadge bedId={p.bedId} compact />
                  </div>
                </li>
              ))}
          </ul>
        </section>

        <div className="flex flex-col gap-4 sm:gap-6">
          <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-5">
            <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
              Hàng đợi cấp cứu
            </h2>
            <ul className="mt-4 divide-y divide-[var(--line)]">
              {waiting
                .sort((a, b) => currentEsi(a) - currentEsi(b))
                .map((p) => (
                  <li
                    key={p.visitId}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--ink)]">
                        {p.name}
                      </p>
                      <p className="truncate text-xs text-[var(--muted-ink)]">
                        {p.visitId} · {p.chiefComplaint}
                      </p>
                      <div className="mt-1">
                        <WaitTimeBadge
                          esi={currentEsi(p)}
                          waitMinutes={p.waitMinutes}
                        />
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <EsiBadge level={currentEsi(p)} compact />
                      <BedBadge bedId={p.bedId} compact />
                    </div>
                  </li>
                ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-5">
            <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
              Phân bố ESI (ca hiện tại)
            </h2>
            <ul className="mt-4 space-y-3">
              {esiCounts.map((item) => (
                <li
                  key={item.level}
                  className="grid grid-cols-[3.75rem_1fr_1.5rem] items-center gap-2 sm:grid-cols-[4.5rem_1fr_2rem]"
                >
                  <EsiBadge level={item.level} compact />
                  <div className="h-2.5 overflow-hidden rounded bg-[var(--line)]/50">
                    <div
                      className="h-full rounded bg-[var(--teal)]"
                      style={{ width: `${(item.count / maxEsi) * 100}%` }}
                    />
                  </div>
                  <span className="text-right text-sm tabular-nums text-[var(--ink)]">
                    {item.count}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--line)] bg-white/90 px-3 py-2.5 sm:rounded-2xl sm:px-4 sm:py-3">
      <p className="text-[10px] uppercase tracking-wide text-[var(--muted-ink)] sm:text-xs">
        {label}
      </p>
      <p className="mt-1 font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--ink)] sm:text-2xl">
        {value}
      </p>
    </div>
  );
}
