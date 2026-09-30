"use client";

import { AppShell } from "@/components/layouts/app-shell";
import { PageHeader } from "@/components/layouts/PageHeader";
import { EsiBadge } from "@/components/esi-badge";
import { useBeds } from "@/lib/bed-store";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { PlusCircle, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export default function NurseDashboard() {
  const { patients, currentEsi } = useBeds();

  const waitingPatients = patients.filter(
    (p) => p.status === "intake" || p.status === "awaiting_review"
  );
  const intakeCount = waitingPatients.filter((p) => p.status === "intake").length;
  const awaitingCount = waitingPatients.filter(
    (p) => p.status === "awaiting_review"
  ).length;

  return (
    <AppShell
      role="nurse"
      title="Bảng điều khiển"
      subtitle="Điều dưỡng · Ca đang chờ xử lý"
    >
      <PageHeader
        title="Ca chờ tiếp nhận / triage"
        subtitle={`${waitingPatients.length} ca đang mở`}
        actions={
          <>
            <Link
              href="/nurse/patients/new"
              className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}
            >
              <PlusCircle className="size-4" />
              Tiếp nhận mới
            </Link>
            <Link
              href="/nurse/patients/search"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
            >
              <Search className="size-4" />
              Tìm BN
            </Link>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-2">
        <Kpi label="Đang chờ" value={String(waitingPatients.length)} />
        <Kpi label="Đang tiếp nhận" value={String(intakeCount)} />
        <Kpi label="Chờ bác sĩ" value={String(awaitingCount)} />
      </div>

      <div className="his-table-wrap">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--line)] bg-[var(--mist)] text-[11px] uppercase tracking-wide text-[var(--muted-ink)]">
            <tr>
              <th className="px-3 py-2.5 font-semibold">Bệnh nhân</th>
              <th className="px-3 py-2.5 font-semibold">Lý do khám</th>
              <th className="px-3 py-2.5 text-center font-semibold">Trạng thái</th>
              <th className="px-3 py-2.5 text-center font-semibold">ESI</th>
              <th className="px-3 py-2.5 text-right font-semibold">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {waitingPatients.map((p) => {
              const esi = currentEsi(p);
              return (
                <tr key={p.id} className="hover:bg-[var(--mist)]/60">
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-[var(--ink)]">{p.name}</div>
                    <div className="font-mono text-[11px] text-[var(--muted-ink)]">
                      {p.visitId}
                    </div>
                  </td>
                  <td className="max-w-[200px] truncate px-3 py-2.5 text-[var(--ink)]">
                    {p.chiefComplaint || "—"}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span className="inline-block rounded-sm bg-[var(--blue-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--blue-deep)]">
                      {p.status === "intake" ? "Tiếp nhận" : "Chờ BS"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    {esi ? (
                      <EsiBadge level={esi} compact />
                    ) : (
                      <span className="text-[11px] text-[var(--muted-ink)]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Link
                      href={`/nurse/ed-stays/${p.id}/triage`}
                      className="text-xs font-medium text-[var(--blue)] hover:underline"
                    >
                      Triage
                    </Link>
                  </td>
                </tr>
              );
            })}
            {waitingPatients.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-3 py-10 text-center text-sm text-[var(--muted-ink)]"
                >
                  Không có ca chờ tiếp nhận.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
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
