"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { PageHeader } from "@/components/layouts/PageHeader";
import { STAFF_DIRECTORY } from "@/lib/auth";
import { roleMeta } from "@/lib/mock-data";
import { useBeds } from "@/lib/bed-store";
import type { UserRole } from "@/types";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import {
  ClipboardPlus,
  ExternalLink,
  LineChart,
  Settings,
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
  const { beds, activePatients, patients } = useBeds();
  const [roleFilter, setRoleFilter] = useState<UserRole | "all">("all");

  const staff = STAFF_DIRECTORY.filter((u) => u.role !== "admin");
  const filteredStaff =
    roleFilter === "all" ? staff : staff.filter((u) => u.role === roleFilter);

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
      title="Tổng quan Admin"
      subtitle="Hệ thống · Nhân sự và giám sát ED"
    >
      <PageHeader
        title="Giám sát hệ thống"
        subtitle="KPI ca trực và liên kết workspace"
        actions={
          <Link
            href="/admin/queue-config"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
          >
            <Settings className="size-3.5" />
            Cấu hình hàng đợi
          </Link>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-5">
        <Kpi label="Nhân sự ED" value={String(staff.length)} />
        <Kpi label="BN trong ED" value={String(activePatients.length)} />
        <Kpi label="Đã rời ED" value={String(completedToday.length)} />
        <Kpi label="Giường trống" value={String(available)} />
        <Kpi label="Chưa xếp giường" value={String(unassigned)} />
      </div>

      <section className="his-panel mb-4 p-4">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Workspace theo vai trò</h3>
        <p className="mt-0.5 text-xs text-[var(--muted-ink)]">
          Mở dashboard của từng role để giám sát luồng ED.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(["nurse", "doctor", "manager", "admin"] as UserRole[]).map((r) => {
            const Icon = ROLE_ICONS[r];
            const meta = roleMeta[r];
            return (
              <Link
                key={r}
                href={meta.href}
                className="flex min-h-11 items-center gap-2 rounded-md border border-[var(--line)] px-3 py-2 text-sm transition hover:border-[var(--blue)] hover:bg-[var(--blue-soft)]"
              >
                <Icon className="size-4 shrink-0 text-[var(--blue)]" />
                <span className="font-medium text-[var(--ink)]">{meta.label}</span>
                <ExternalLink className="ml-auto size-3.5 text-[var(--muted-ink)]" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="his-panel p-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              Nhân sự Khoa Cấp cứu
            </h3>
            <p className="text-xs text-[var(--muted-ink)]">
              {roleCounts.nurse} ĐD · {roleCounts.doctor} BS · {roleCounts.manager} QL
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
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
        </div>

        <div className="mt-3 his-table-wrap">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--line)] bg-[var(--mist)] text-[11px] uppercase tracking-wide text-[var(--muted-ink)]">
              <tr>
                <th className="px-3 py-2 font-semibold">Họ tên</th>
                <th className="px-3 py-2 font-semibold">Email</th>
                <th className="px-3 py-2 font-semibold">Vai trò</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {filteredStaff.map((u) => (
                <tr key={u.id} className="hover:bg-[var(--mist)]/60">
                  <td className="px-3 py-2 font-medium text-[var(--ink)]">
                    {u.name}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-[var(--muted-ink)]">
                    {u.email}
                  </td>
                  <td className="px-3 py-2">
                    <span className="rounded-sm bg-[var(--blue-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--blue-deep)]">
                      {roleMeta[u.role].label}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="his-panel px-3 py-2.5">
      <p className="text-[10px] uppercase tracking-wide text-[var(--muted-ink)]">
        {label}
      </p>
      <p className="mt-0.5 font-mono text-xl font-semibold text-[var(--ink)]">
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
        "h-7 rounded-md px-2.5 text-xs font-medium transition",
        active
          ? "bg-[var(--blue)] text-white"
          : "border border-[var(--line)] bg-white text-[var(--muted-ink)] hover:text-[var(--ink)]"
      )}
    >
      {label}
    </button>
  );
}
