"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listQueue, listBeds, type QueueEntry, type EmergencyBed } from "@/services/api";
import { PlusCircle, Users, BedDouble, Clock, AlertTriangle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { EsiLevel } from "@/types";

const STATUS_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  waiting: { label: "Chờ bác sĩ", variant: "secondary" },
  in_progress: { label: "Đang xử lý", variant: "default" },
  pending_triage: { label: "Chờ triage", variant: "outline" },
  completed: { label: "Hoàn thành", variant: "outline" },
};

function formatWaitTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins} phút`;
  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;
  return `${hours}h${remainingMins > 0 ? ` ${remainingMins}m` : ""}`;
}

function formatArrival(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

function StatsCards({
  queueCount,
  criticalCount,
  availableBeds,
  avgWaitSeconds,
  loading,
}: {
  queueCount: number;
  criticalCount: number;
  availableBeds: number;
  avgWaitSeconds: number;
  loading: boolean;
}) {
  const stats = [
    { label: "Ca đang chờ", value: queueCount, icon: Users, description: "Trong hàng đợi" },
    { label: "Ca nguy kịch", value: criticalCount, icon: AlertTriangle, description: "ESI 1 & 2", highlight: criticalCount > 0 },
    { label: "Giường trống", value: availableBeds, icon: BedDouble, description: "Có thể tiếp nhận" },
    { label: "Thời gian chờ TB", value: loading ? "—" : formatWaitTime(avgWaitSeconds), icon: Clock, description: "Toàn bộ ca" },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <Card key={stat.label} className={cn(stat.highlight && "border-destructive/50")}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {stat.label}
            </CardTitle>
            <stat.icon className={cn("h-4 w-4 text-muted-foreground", stat.highlight && "text-destructive")} />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className={cn("text-2xl font-bold", stat.highlight && "text-destructive")}>
                {stat.value}
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function NurseDashboard() {
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [beds, setBeds] = useState<EmergencyBed[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setError(null);
    try {
      const [queueData, bedsData] = await Promise.all([
        listQueue(),
        listBeds(),
      ]);
      setQueue(queueData);
      setBeds(bedsData);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Không thể tải dữ liệu";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
    // Polling every 30 seconds
    const interval = setInterval(() => void fetchData(), 30_000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const availableBeds = beds.filter((b) => b.status === "available").length;
  const criticalCount = queue.filter(
    (q) => q.effective_esi !== null && q.effective_esi <= 2
  ).length;
  const totalWait = queue.reduce((sum, q) => sum + q.waiting_seconds, 0);
  const avgWaitSeconds = queue.length > 0 ? Math.round(totalWait / queue.length) : 0;

  // Active queue (not completed)
  const activeQueue = queue
    .filter((q) => q.status !== "completed")
    .sort((a, b) => {
      // Sort by ESI (lower = more urgent) then by waiting time (higher = longer wait)
      const esiA = a.effective_esi ?? 99;
      const esiB = b.effective_esi ?? 99;
      if (esiA !== esiB) return esiA - esiB;
      return b.waiting_seconds - a.waiting_seconds;
    });

  return (
    <AppShell
      role="nurse"
      title="Bảng điều khiển"
      headerActions={
        <Button variant="outline" size="sm" onClick={() => void fetchData()} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          <span className="hidden sm:inline">Làm mới</span>
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Quick actions */}
        <div className="flex flex-wrap gap-3">
          <Button asChild size="sm">
          <Link href="/nurse/tiep-nhan">
              <PlusCircle className="h-4 w-4" />
              Tiếp nhận bệnh nhân mới
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/nurse/hang-doi">Xem hàng đợi đầy đủ</Link>
          </Button>
        </div>

        {/* Stats */}
        <StatsCards
          queueCount={activeQueue.length}
          criticalCount={criticalCount}
          availableBeds={availableBeds}
          avgWaitSeconds={avgWaitSeconds}
          loading={loading}
        />

        {/* Queue table */}
        <Card>
          <CardHeader>
            <CardTitle>Hàng đợi đang chờ</CardTitle>
            <CardDescription>
              Các ca đang chờ tiếp nhận hoặc xử lý, sắp xếp theo mức độ ưu tiên
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && !loading && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
                <Button variant="ghost" size="sm" className="ml-auto h-auto p-0 text-destructive" onClick={() => void fetchData()}>
                  Thử lại
                </Button>
              </div>
            )}

            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : activeQueue.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Users className="h-10 w-10 text-muted-foreground/50" />
                <p className="mt-3 text-sm text-muted-foreground">
                  Không có ca nào đang chờ xử lý
                </p>
                <Button variant="outline" size="sm" className="mt-4" asChild>
                      <Link href="/nurse/tiep-nhan">
                    <PlusCircle className="h-4 w-4" />
                    Tiếp nhận bệnh nhân mới
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="relative overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[60px]">ESI</TableHead>
                      <TableHead>Mã ca / Thông tin</TableHead>
                      <TableHead className="hidden md:table-cell">Giờ vào</TableHead>
                      <TableHead className="hidden sm:table-cell">Thời gian chờ</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Hành động</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeQueue.map((entry) => {
                      const esi = entry.effective_esi as EsiLevel | null;
                      const statusConfig = STATUS_LABELS[entry.status] ?? {
                        label: entry.status,
                        variant: "outline" as const,
                      };
                      return (
                        <TableRow key={entry.queue_entry_id}>
                          <TableCell>
                            {esi ? (
                              <EsiBadge level={esi} compact />
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-sm">{entry.visit_code}</div>
                            <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                              {entry.queue_entry_id.slice(0, 8)}…
                            </div>
                          </TableCell>
                          <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                            {formatArrival(entry.entered_at)}
                          </TableCell>
                          <TableCell className="hidden sm:table-cell text-sm">
                            {formatWaitTime(entry.waiting_seconds)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={statusConfig.variant} className="text-xs">
                              {statusConfig.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" asChild>
                              <Link href={`/nurse/luot-cap-cuu/${encodeURIComponent(entry.visit_code)}`}>
                                Chi tiết
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
