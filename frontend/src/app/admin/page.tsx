"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { BedMap } from "@/components/bed-map";
import { PatientCarePanel } from "@/components/patient-care-panel";
import { DEMO_USERS } from "@/lib/auth";
import { roleMeta } from "@/lib/mock-data";
import { useBeds } from "@/lib/bed-store";
import type { UserRole } from "@/types";
import { cn } from "@/lib/utils";
import {
  ClipboardPlus,
  ExternalLink,
  LineChart,
  Shield,
  Stethoscope,
} from "lucide-react";

const ROLE_ICONS: Record<UserRole, typeof Shield> = {
  admin: Shield,
  nurse: ClipboardPlus,
  doctor: Stethoscope,
  manager: LineChart,
};

export default function AdminPage() {
  const { beds, activePatients, patients, currentEsi } = useBeds();
  const [roleFilter, setRoleFilter] = useState<UserRole | "all">("all");

  const staff = DEMO_USERS.filter((u) => u.role !== "admin");
  const filteredStaff =
    roleFilter === "all"
      ? staff
      : staff.filter((u) => u.role === roleFilter);

  const completedToday = patients.filter((p) => p.status === "completed");
  const available = beds.filter((b) => b.status === "available").length;
  const unassigned = activePatients.filter((p) => !p.bedId).length;

  const roleCounts = useMemo(() => {
    const counts: Record<UserRole, number> = {
      admin: 0,
      nurse: 0,
      doctor: 0,
      manager: 0,
    };
    for (const u of DEMO_USERS) counts[u.role]++;
    return counts;
  }, []);

  return (
    <AppShell
      role="admin"
      title="Admin · Khoa Cấp cứu"
      subtitle="Nhân sự ED · BN trong ca · giường cấp cứu · disposition"
    >
      <div className="mb-4 grid grid-cols-2 gap-2 sm:mb-6 sm:gap-3 lg:grid-cols-5">
        <Stat label="Nhân sự ED" value={String(staff.length)} />
        <Stat label="BN trong ED" value={String(activePatients.length)} />
        <Stat label="Đã rời ED" value={String(completedToday.length)} />
        <Stat label="Giường trống" value={String(available)} />
        <Stat label="Chưa xếp giường" value={String(unassigned)} />
      </div>

      <section className="mb-4 rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:mb-6 sm:p-5">
        <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
          Workspace Khoa Cấp cứu
        </h2>
        <p className="mt-1 text-sm text-[var(--muted-ink)]">
          Admin giám sát toàn bộ luồng trong ED — không mở rộng ra nội trú hay
          khoa khác.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(["nurse", "doctor", "manager", "admin"] as UserRole[]).map((r) => {
            const Icon = ROLE_ICONS[r];
            const meta = roleMeta[r];
            return (
              <Link
                key={r}
                href={meta.href}
                className="flex min-h-14 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2 transition touch-manipulation hover:border-[var(--teal)] hover:bg-[var(--mist)]"
              >
                <Icon className="size-4 shrink-0 text-[var(--teal)]" />
                <span className="text-sm font-medium text-[var(--ink)]">
                  {meta.label}
                </span>
                <ExternalLink className="ml-auto size-3.5 text-[var(--muted-ink)]" />
              </Link>
            );
          })}
        </div>
      </section>

      <div className="mb-4 grid gap-4 sm:mb-6 sm:gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-5">
          <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
            Nhân sự Khoa Cấp cứu
          </h2>
          <p className="mt-1 text-sm text-[var(--muted-ink)]">
            {roleCounts.nurse} điều dưỡng · {roleCounts.doctor} bác sĩ ·{" "}
            {roleCounts.manager} quản lý khoa
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <FilterChip
              active={roleFilter === "all"}
              onClick={() => setRoleFilter("all")}
              label="Tất cả"
            />
            {(["nurse", "doctor", "manager"] as UserRole[]).map((r) => (
              <FilterChip
                key={r}
                active={roleFilter === r}
                onClick={() => setRoleFilter(r)}
                label={roleMeta[r].label}
              />
            ))}
          </div>

          <ul className="mt-4 max-h-64 divide-y divide-[var(--line)] overflow-y-auto">
            {filteredStaff.map((u) => (
              <li
                key={u.id}
                className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[var(--ink)]">{u.name}</p>
                  <p className="mt-0.5 break-all text-xs text-[var(--muted-ink)]">
                    {u.email}
                  </p>
                </div>
                <span className="shrink-0 rounded-md bg-[var(--mist)] px-2 py-1 text-xs font-semibold text-[var(--teal)]">
                  {roleMeta[u.role].label}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-5">
          <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
            BN đang trong ED (theo ESI)
          </h2>
          <ul className="mt-4 max-h-[22rem] divide-y divide-[var(--line)] overflow-y-auto">
            {activePatients
              .slice()
              .sort(
                (a, b) =>
                  currentEsi(a) - currentEsi(b) || b.waitMinutes - a.waitMinutes
              )
              .map((p, index) => (
                <li
                  key={p.visitId}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-[var(--muted-ink)]">
                      #{index + 1} · {p.visitId} · chờ {p.waitMinutes} phút
                    </p>
                    <p className="font-medium text-[var(--ink)]">{p.name}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-[var(--muted-ink)]">
                      {p.chiefComplaint}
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

      <div className="mb-4 sm:mb-6">
        <BedMap />
      </div>

      <PatientCarePanel title="Admin · Giường ED & kết thúc lần cấp cứu" />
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

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-9 rounded-lg px-3 py-1.5 text-sm font-medium transition touch-manipulation",
        active
          ? "bg-[var(--teal)] text-white"
          : "bg-white text-[var(--muted-ink)] ring-1 ring-[var(--line)] hover:text-[var(--ink)]"
      )}
    >
      {label}
    </button>
  );
}
