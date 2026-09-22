"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { WaitTimeBadge } from "@/components/wait-time-badge";
import { BedMap } from "@/components/bed-map";
import { PatientCarePanel } from "@/components/patient-care-panel";
import { AppShell } from "@/components/layouts/app-shell";
import { STAFF_DIRECTORY } from "@/lib/auth";
import { roleMeta } from "@/lib/mock-data";
import { useBeds } from "@/lib/bed-store";
import type { UserRole } from "@/types";
import { cn } from "@/lib/utils";
import styles from "./page.module.css";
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

  const staff = STAFF_DIRECTORY.filter((u) => u.role !== "admin");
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
    for (const u of STAFF_DIRECTORY) counts[u.role]++;
    return counts;
  }, []);

  return (
    <AppShell
      role="admin"
      title="Quản trị hệ thống ED"
      subtitle="Admin · Nhân sự, giường và giám sát ca trực"
    >
      <div className={styles.statsGrid}>
        <Stat label="Nhân sự ED" value={String(staff.length)} />
        <Stat label="BN trong ED" value={String(activePatients.length)} />
        <Stat label="Đã rời ED" value={String(completedToday.length)} />
        <Stat label="Giường trống" value={String(available)} />
        <Stat label="Chưa xếp giường" value={String(unassigned)} />
      </div>

      <section className={styles.workspaceSection}>
        <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
          Workspace Khoa Cấp cứu
        </h2>
        <p className="mt-1 text-sm text-[var(--muted-ink)]">
          Admin giám sát toàn bộ luồng trong ED — không mở rộng ra nội trú hay
          khoa khác.
        </p>
        <div className={styles.roleLinksGrid}>
          {(["nurse", "doctor", "manager", "admin"] as UserRole[]).map((r) => {
            const Icon = ROLE_ICONS[r];
            const meta = roleMeta[r];
            return (
              <Link
                key={r}
                href={meta.href}
                className={styles.roleLink}
              >
                <Icon className={styles.roleIcon} />
                <span className={styles.roleLabel}>
                  {meta.label}
                </span>
                <ExternalLink className={styles.externalLinkIcon} />
              </Link>
            );
          })}
        </div>
      </section> 
      <div className={styles.mainGrid}>
        <section className={styles.staffSection}>
          <h2 className={styles.sectionTitle}>
            Nhân sự Khoa Cấp cứu
          </h2>
          <p className={styles.sectionDescription}>
            {roleCounts.nurse} điều dưỡng · {roleCounts.doctor} bác sĩ ·{" "}
            {roleCounts.manager} quản lý khoa
          </p>

          <div className={styles.filterChips}>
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

          <ul className={styles.staffList}>
            {filteredStaff.map((u) => (
              <li
                key={u.id}
                className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className={styles.staffInfo}>
                  <p className={styles.staffName}>{u.name}</p>
                  <p className={styles.staffEmail}>
                    {u.email}
                  </p>
                </div>
                <span className={styles.roleBadge}>
                  {roleMeta[u.role].label}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.patientsSection}>
          <h2 className={styles.sectionTitle}>
            BN đang trong ED (theo ESI)
          </h2>
          <ul className={styles.patientsList}>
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
                  <div className={styles.patientInfo}>
                    <p className={styles.patientMeta}>
                      #{index + 1} · {p.visitId}
                    </p>
                    <p className={styles.patientName}>{p.name}</p>
                    <p className={styles.patientComplaint}>
                      {p.chiefComplaint}
                    </p>
                    <div className="mt-1">
                      <WaitTimeBadge
                        esi={currentEsi(p)}
                        waitMinutes={p.waitMinutes}
                      />
                    </div>
                  </div>
                  <div className={styles.patientBadges}>
                    <EsiBadge level={currentEsi(p)} compact />
                    <BedBadge bedId={p.bedId} compact />
                  </div>
                </li>
              ))}
          </ul>
        </section>
      </div>

      <div className={styles.mapContainer}>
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
      className={cn(styles.filterChip, active ? styles.active : styles.inactive)}
    >
      {label}
    </button>
  );
}
