"use client";

import { AppShell } from "@/components/layouts/app-shell";
import { PageHeader } from "@/components/layouts/PageHeader";
import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { WaitTimeBadge } from "@/components/wait-time-badge";
import { cn } from "@/lib/utils";
import { useBeds } from "@/lib/bed-store";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function DoctorDashboard() {
  const { activePatients, currentEsi } = useBeds();

  const queue = activePatients
    .slice()
    .sort(
      (a, b) =>
        currentEsi(a) - currentEsi(b) || b.waitMinutes - a.waitMinutes
    );

  return (
    <AppShell
      role="doctor"
      title="Hàng đợi ưu tiên"
      subtitle="Bác sĩ · ESI + thời gian chờ"
    >
      <PageHeader
        title="Hàng đợi ED"
        subtitle={`${queue.length} bệnh nhân đang mở`}
        actions={
          <Link
            href="/doctor/beds/grid"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Lưới giường
          </Link>
        }
      />

      <div className="his-table-wrap">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--line)] bg-[var(--mist)] text-[11px] uppercase tracking-wide text-[var(--muted-ink)]">
            <tr>
              <th className="px-3 py-2.5 font-semibold">Bệnh nhân</th>
              <th className="px-3 py-2.5 font-semibold">Lý do khám</th>
              <th className="px-3 py-2.5 font-semibold">TG chờ</th>
              <th className="px-3 py-2.5 text-center font-semibold">Giường</th>
              <th className="px-3 py-2.5 text-center font-semibold">ESI</th>
              <th className="px-3 py-2.5 text-right font-semibold">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {queue.map((p) => {
              const esi = currentEsi(p);
              const isCritical = esi === 1 || esi === 2;

              return (
                <tr
                  key={p.id}
                  className={cn(
                    "hover:bg-[var(--mist)]/60",
                    isCritical && "bg-red-50/40"
                  )}
                >
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-[var(--ink)]">{p.name}</div>
                    <div className="font-mono text-[11px] text-[var(--muted-ink)]">
                      {p.visitId} · {p.age}t · {p.sex}
                    </div>
                  </td>
                  <td className="max-w-[220px] truncate px-3 py-2.5">
                    {p.chiefComplaint}
                  </td>
                  <td className="px-3 py-2.5">
                    <WaitTimeBadge esi={esi} waitMinutes={p.waitMinutes} />
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <BedBadge bedId={p.bedId} compact />
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <EsiBadge level={esi} compact />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Link
                      href={`/doctor/ed-stays/${p.id}`}
                      className="inline-flex h-7 items-center rounded-md bg-[var(--blue)] px-2.5 text-xs font-medium text-white hover:bg-[var(--blue-deep)]"
                    >
                      Khám
                    </Link>
                  </td>
                </tr>
              );
            })}
            {queue.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-10 text-center text-sm text-[var(--muted-ink)]"
                >
                  Không có bệnh nhân trong hàng đợi.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
