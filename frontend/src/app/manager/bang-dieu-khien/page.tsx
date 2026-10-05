"use client";

import { useState, useCallback, useEffect } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { listQueue, listBeds, type QueueEntry, type EmergencyBed } from "@/services/api";
import {
  Activity,
  AlertTriangle,
  BedDouble,
  Clock,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { EsiLevel } from "@/types";

function formatWaitTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  return `${mins} phút`;
}

const BED_STATUS_CONFIG = {
  available: { label: "Trống", className: "bg-green-100 text-green-700 border-green-200" },
  occupied: { label: "Đang dùng", className: "bg-blue-100 text-blue-700 border-blue-200" },
  cleaning: { label: "Đang dọn", className: "bg-yellow-100 text-yellow-700 border-yellow-200" },
  maintenance: { label: "Bảo trì", className: "bg-red-100 text-red-700 border-red-200" },
  reserved: { label: "Đã đặt", className: "bg-purple-100 text-purple-700 border-purple-200" },
  out_of_service: { label: "Ngừng", className: "bg-gray-100 text-gray-600 border-gray-200" },
};

function BedGrid({ beds, loading }: { beds: EmergencyBed[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
        {Array.from({ length: 20 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full rounded-md" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
      {beds.map((bed) => {
        const config = BED_STATUS_CONFIG[bed.status] ?? BED_STATUS_CONFIG.available;
        return (
          <div
            key={bed.bed_id}
            className={cn(
              "flex flex-col items-center justify-center rounded-md border p-2 text-center transition-colors",
              config.className
            )}
            title={`Giường ${bed.bed_number} — ${config.label}${bed.area ? ` (${bed.area})` : ""}`}
          >
            <BedDouble className="h-4 w-4 mb-0.5" />
            <span className="text-[10px] font-semibold">{bed.bed_number}</span>
            <span className="text-[9px] leading-none opacity-70">{config.label}</span>
          </div>
        );
      })}
      {beds.length === 0 && (
        <div className="col-span-full py-8 text-center text-sm text-muted-foreground">
          Không có dữ liệu giường bệnh
        </div>
      )}
    </div>
  );
}

export default function ManagerDashboard() {
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [beds, setBeds] = useState<EmergencyBed[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [queueData, bedsData] = await Promise.all([listQueue(), listBeds()]);
      setQueue(queueData);
      setBeds(bedsData);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tải dữ liệu");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
    const interval = setInterval(() => void fetchData(), 30_000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const activeQueue = queue.filter((q) => q.status !== "completed");
  const waitingQueue = activeQueue.filter((q) =>
    ["waiting", "pending_triage"].includes(q.status)
  );
  const availableBeds = beds.filter((b) => b.status === "available").length;
  const occupiedBeds = beds.filter((b) => b.status === "occupied").length;
  const totalBeds = beds.filter((b) => b.is_active).length;
  const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const avgWait =
    waitingQueue.length > 0
      ? Math.round(
          waitingQueue.reduce((sum, q) => sum + q.waiting_seconds, 0) /
            waitingQueue.length
        )
      : 0;

  // ESI distribution from queue
  const esiDistribution = [1, 2, 3, 4, 5].map((level) => ({
    level: level as EsiLevel,
    count: activeQueue.filter((q) => q.effective_esi === level).length,
  }));
  const maxEsiCount = Math.max(...esiDistribution.map((e) => e.count), 1);

  return (
    <AppShell
      role="manager"
      title="Tổng quan KPI"
      headerActions={
        <Button variant="outline" size="sm" onClick={() => void fetchData()} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          <span className="hidden sm:inline">Làm mới</span>
        </Button>
      }
    >
      <div className="space-y-6">
        {/* KPI Stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "BN đang chờ",
              value: loading ? null : waitingQueue.length,
              icon: Users,
              description: "Chờ triage / khám",
            },
            {
              label: "Thời gian chờ TB",
              value: loading ? null : formatWaitTime(avgWait),
              icon: Clock,
              description: "Tất cả ca đang chờ",
            },
            {
              label: "Giường trống",
              value: loading ? null : availableBeds,
              icon: BedDouble,
              description: `${occupancyRate}% công suất`,
            },
            {
              label: "Tổng ca đang xử lý",
              value: loading ? null : activeQueue.length,
              icon: Activity,
              description: "Trong hàng đợi ED",
            },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <stat.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <Skeleton className="h-8 w-20" />
                ) : (
                  <div className="text-2xl font-bold">{stat.value}</div>
                )}
                <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          {/* Bed Map */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BedDouble className="h-5 w-5" />
                Lưới giường ED
              </CardTitle>
              <CardDescription>
                {availableBeds} trống · {occupiedBeds} đang dùng · {totalBeds} tổng cộng
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BedGrid beds={beds} loading={loading} />
              
              {/* Legend */}
              <div className="mt-4 flex flex-wrap gap-3">
                {Object.entries(BED_STATUS_CONFIG).map(([status, config]) => (
                  <div key={status} className="flex items-center gap-1.5">
                    <div className={cn("size-3 rounded-sm border", config.className)} />
                    <span className="text-xs text-muted-foreground">{config.label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* ESI Distribution */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Phân bố ESI
              </CardTitle>
              <CardDescription>
                Phân loại ca bệnh hiện tại theo mức độ ESI
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-8 w-full" />
                  ))}
                </div>
              ) : (
                esiDistribution.map((item) => (
                  <div key={item.level} className="flex items-center gap-3">
                    <EsiBadge level={item.level} compact />
                    <div className="flex-1">
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn("h-full rounded-full transition-all", {
                            "bg-red-500": item.level === 1,
                            "bg-orange-400": item.level === 2,
                            "bg-yellow-400": item.level === 3,
                            "bg-green-500": item.level === 4,
                            "bg-blue-400": item.level === 5,
                          })}
                          style={{ width: `${(item.count / maxEsiCount) * 100}%` }}
                        />
                      </div>
                    </div>
                    <span className="w-8 text-right text-sm font-semibold tabular-nums">
                      {item.count}
                    </span>
                  </div>
                ))
              )}

              <Separator />
              <div className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{activeQueue.length}</span> ca đang trong ED
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Waiting Queue summary */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Hàng đợi đang chờ ({waitingQueue.length})
            </CardTitle>
            <CardDescription>
              Các ca đang chờ bác sĩ khám, sắp xếp theo mức độ ưu tiên
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : waitingQueue.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Không có ca nào đang chờ
              </p>
            ) : (
              <div className="divide-y">
                {waitingQueue
                  .sort((a, b) => (a.effective_esi ?? 99) - (b.effective_esi ?? 99))
                  .slice(0, 10)
                  .map((entry) => {
                    const esi = entry.effective_esi as EsiLevel | null;
                    return (
                      <div
                        key={entry.queue_entry_id}
                        className="flex items-center gap-3 py-2.5"
                      >
                        {esi ? (
                          <EsiBadge level={esi} compact />
                        ) : (
                          <Badge variant="outline" className="text-xs">—</Badge>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{entry.visit_code}</p>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {formatWaitTime(entry.waiting_seconds)}
                        </span>
                        <Badge variant="outline" className="shrink-0 text-xs">
                          {entry.status}
                        </Badge>
                      </div>
                    );
                  })}
                {waitingQueue.length > 10 && (
                  <p className="pt-2 text-center text-xs text-muted-foreground">
                    và {waitingQueue.length - 10} ca khác…
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
