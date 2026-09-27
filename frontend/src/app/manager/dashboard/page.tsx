"use client";

import { useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { PageHeader } from "@/components/layouts/PageHeader";
import { useBeds } from "@/lib/bed-store";
import { useRealtimeEvent } from "@/lib/hooks/useWebSocket";
import { REALTIME_EVENTS } from "@/lib/realtime/events";
import { BedDouble, Users, AlertTriangle, Clock } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export default function ManagerDashboard() {
  const { beds, activePatients, currentEsi } = useBeds();
  const [alertsCount, setAlertsCount] = useState(0);

  useRealtimeEvent(REALTIME_EVENTS.alertNew, () => {
    setAlertsCount((prev) => prev + 1);
  });

  const totalBeds = beds.length;
  const occupiedBeds = beds.filter((b) => b.status === "occupied").length;
  const bedOccupancyRate =
    totalBeds > 0 ? (occupiedBeds / totalBeds) * 100 : 0;

  const queuePatients = activePatients.filter(
    (p) => p.status === "awaiting_review" || p.status === "intake"
  );
  const avgWaitTime =
    queuePatients.length > 0
      ? queuePatients.reduce((acc, p) => acc + p.waitMinutes, 0) /
        queuePatients.length
      : 0;

  const criticalPatients = queuePatients.filter(
    (p) => currentEsi(p) === 1 || currentEsi(p) === 2
  ).length;

  return (
    <AppShell
      role="manager"
      title="Tổng quan KPI"
      subtitle="Quản lý khoa · Chỉ số vận hành ED"
    >
      <PageHeader
        title="Chỉ số ca trực"
        subtitle="Cập nhật theo dữ liệu giường và hàng đợi"
        actions={
          <Link
            href="/manager/beds/grid"
            className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}
          >
            <BedDouble className="size-4" />
            Lưới giường
          </Link>
        }
      />

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          icon={<Users className="size-4 text-[var(--blue)]" />}
          label="BN đang chờ"
          value={String(queuePatients.length)}
          hint={`${criticalPatients} ca ESI 1–2`}
        />
        <Kpi
          icon={<Clock className="size-4 text-[var(--blue)]" />}
          label="TG chờ TB"
          value={`${avgWaitTime.toFixed(0)} phút`}
          hint={avgWaitTime > 30 ? "Cần điều phối" : "Trong ngưỡng"}
        />
        <Kpi
          icon={<BedDouble className="size-4 text-[var(--blue)]" />}
          label="Lấp đầy giường"
          value={`${bedOccupancyRate.toFixed(0)}%`}
          hint={`${occupiedBeds}/${totalBeds} đang dùng`}
        />
        <Kpi
          icon={<AlertTriangle className="size-4 text-[var(--urgent)]" />}
          label="Cảnh báo (session)"
          value={String(alertsCount)}
          hint="ESI 1–2 & overcrowding"
        />
      </div>
    </AppShell>
  );
}

function Kpi({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="his-panel p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted-ink)]">
          {label}
        </p>
        {icon}
      </div>
      <p className="mt-2 font-mono text-2xl font-semibold text-[var(--ink)]">
        {value}
      </p>
      <p className="mt-1 text-xs text-[var(--muted-ink)]">{hint}</p>
    </div>
  );
}
