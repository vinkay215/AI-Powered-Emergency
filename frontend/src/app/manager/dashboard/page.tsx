"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { useBeds } from "@/lib/bed-store";
import { useWebSocket } from "@/lib/hooks/useWebSocket";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, BedDouble, AlertTriangle, Clock } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export default function ManagerDashboard() {
  const { beds, activePatients, currentEsi } = useBeds();
  const { isConnected, socket } = useWebSocket();
  const [mounted, setMounted] = useState(false);
  const [alertsCount, setAlertsCount] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (socket) {
      socket.on('alert:new', () => {
        setAlertsCount(prev => prev + 1);
      });
      // In a real app we would listen to bed:updated and queue:updated 
      // to trigger re-fetches or update Zustand stores.
    }
    return () => {
      if (socket) socket.off('alert:new');
    };
  }, [socket]);

  if (!mounted) return null;

  const totalBeds = beds.length;
  const occupiedBeds = beds.filter(b => b.status === "occupied").length;
  const bedOccupancyRate = totalBeds > 0 ? (occupiedBeds / totalBeds) * 100 : 0;

  const queuePatients = activePatients.filter(p => p.status === "awaiting_review" || p.status === "intake");
  const avgWaitTime = queuePatients.length > 0 
    ? queuePatients.reduce((acc, p) => acc + p.waitMinutes, 0) / queuePatients.length 
    : 0;

  const criticalPatients = queuePatients.filter(p => currentEsi(p) === 1 || currentEsi(p) === 2).length;

  return (
    <AppShell
      role="manager"
      title="Tổng quan Khoa Cấp cứu (Realtime)"
      subtitle={`Trạng thái kết nối WS: ${isConnected ? '🟢 Đã kết nối' : '🔴 Mất kết nối'}`}
    >
      <div className="mb-6 flex gap-4">
        <Link href="/manager/beds/grid" className={cn(buttonVariants({ size: "lg" }), "bg-[var(--teal)] hover:bg-[var(--teal)]/90")}>
          <BedDouble className="mr-2 h-5 w-5" />
          Xem Sơ đồ Giường chi tiết
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        <Card className="border-[var(--line)] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-[var(--muted-ink)]">
              Bệnh nhân đang chờ
            </CardTitle>
            <Users className="h-4 w-4 text-[var(--teal)]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-display text-[var(--ink)]">{queuePatients.length}</div>
            <p className="text-xs text-[var(--muted-ink)] mt-1">
              Trong đó có <span className="text-red-500 font-semibold">{criticalPatients} ca ESI 1-2</span>
            </p>
          </CardContent>
        </Card>

        <Card className="border-[var(--line)] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-[var(--muted-ink)]">
              TG Chờ Trung Bình
            </CardTitle>
            <Clock className="h-4 w-4 text-[var(--teal)]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-display text-[var(--ink)]">{avgWaitTime.toFixed(0)} <span className="text-base font-normal">phút</span></div>
            <p className="text-xs text-[var(--muted-ink)] mt-1">
              {avgWaitTime > 30 ? "⚠️ Cần chú ý điều phối" : "Trong ngưỡng an toàn"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-[var(--line)] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-[var(--muted-ink)]">
              Tỷ lệ lấp đầy Giường
            </CardTitle>
            <BedDouble className="h-4 w-4 text-[var(--teal)]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-display text-[var(--ink)]">{bedOccupancyRate.toFixed(1)}%</div>
            <div className="w-full bg-[var(--line)] rounded-full h-1.5 mt-2">
              <div 
                className={`h-1.5 rounded-full ${bedOccupancyRate > 80 ? 'bg-red-500' : 'bg-[var(--teal)]'}`} 
                style={{ width: `${bedOccupancyRate}%` }}
              ></div>
            </div>
            <p className="text-xs text-[var(--muted-ink)] mt-1">
              {occupiedBeds} / {totalBeds} giường đang sử dụng
            </p>
          </CardContent>
        </Card>

        <Card className="border-[var(--line)] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-[var(--muted-ink)]">
              Cảnh báo WS (Session này)
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-display text-[var(--ink)]">{alertsCount}</div>
            <p className="text-xs text-[var(--muted-ink)] mt-1">
              Thông báo ESI 1-2 & Overcrowding
            </p>
          </CardContent>
        </Card>
      </div>

    </AppShell>
  );
}
