"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listQueue, listBeds, type QueueEntry, type EmergencyBed } from "@/services/api";
import {
  AlertTriangle,
  BedDouble,
  Stethoscope,
  RefreshCw,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { EsiLevel } from "@/types";

function formatWaitTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h${m > 0 ? ` ${m}m` : ""}`;
}

export default function DoctorDashboard() {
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

  // Priority queue sorted by ESI then wait time
  const priorityQueue = queue
    .filter((q) => q.status !== "completed")
    .sort((a, b) => {
      const esiA = a.effective_esi ?? 99;
      const esiB = b.effective_esi ?? 99;
      if (esiA !== esiB) return esiA - esiB;
      return b.waiting_seconds - a.waiting_seconds;
    });

  const criticalCount = priorityQueue.filter(
    (q) => q.effective_esi !== null && q.effective_esi <= 2
  ).length;
  const availableBeds = beds.filter((b) => b.status === "available").length;
  const occupiedBeds = beds.filter((b) => b.status === "occupied").length;

  return (
    <AppShell
      role="doctor"
      title="Hàng đợi ưu tiên"
      headerActions={
        <Button variant="outline" size="sm" onClick={() => void fetchData()} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          <span className="hidden sm:inline">Làm mới</span>
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Đang chờ khám",
              value: priorityQueue.length,
              icon: Users,
              description: "Trong hàng đợi",
            },
            {
              label: "Ca nguy kịch",
              value: criticalCount,
              icon: AlertTriangle,
              description: "ESI 1 & 2",
              highlight: criticalCount > 0,
            },
            {
              label: "Giường trống",
              value: availableBeds,
              icon: BedDouble,
              description: "Có thể gán bệnh nhân",
            },
            {
              label: "Giường đang dùng",
              value: occupiedBeds,
              icon: Stethoscope,
              description: "Đang điều trị",
            },
          ].map((stat) => (
            <Card key={stat.label} className={cn(stat.highlight && "border-destructive/50 bg-destructive/5")}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <stat.icon
                  className={cn("h-4 w-4 text-muted-foreground", stat.highlight && "text-destructive")}
                />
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

        {/* Priority Queue Table */}
        <Card>
          <CardHeader>
            <CardTitle>Hàng đợi ưu tiên</CardTitle>
            <CardDescription>
              Sắp xếp theo ESI (1 = nguy kịch nhất) và thời gian chờ. Click để xem chi tiết và AI/XAI.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : priorityQueue.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Stethoscope className="h-10 w-10 text-muted-foreground/50" />
                <p className="mt-3 text-sm font-medium">Không có ca nào đang chờ khám</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Hàng đợi hiện tại trống — tự động cập nhật mỗi 30 giây
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[60px]">ESI</TableHead>
                      <TableHead>Thông tin ca</TableHead>
                      <TableHead className="hidden sm:table-cell">Chờ</TableHead>
                      <TableHead className="hidden md:table-cell">Trạng thái</TableHead>
                      <TableHead className="text-right">Hành động</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {priorityQueue.map((entry, index) => {
                      const esi = entry.effective_esi as EsiLevel | null;
                      const isCritical = esi !== null && esi <= 2;
                      const isLongWait = entry.waiting_seconds > 1800; // 30 minutes

                      return (
                        <TableRow
                          key={entry.queue_entry_id}
                          className={cn(isCritical && "bg-destructive/5 hover:bg-destructive/10")}
                        >
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground font-mono">
                                #{index + 1}
                              </span>
                              {esi ? (
                                <EsiBadge level={esi} compact />
                              ) : (
                                <Badge variant="outline" className="text-xs">—</Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm font-medium">{entry.visit_code}</div>
                            <div className="text-xs text-muted-foreground font-mono">
                              {entry.queue_entry_id.slice(0, 12)}…
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <span className={cn("text-sm font-medium", isLongWait && "text-orange-500")}>
                              {formatWaitTime(entry.waiting_seconds)}
                            </span>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <Badge variant="outline" className="text-xs capitalize">
                              {entry.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" asChild>
                              <Link href={`/doctor/luot-cap-cuu/${encodeURIComponent(entry.visit_code)}`}>
                                Khám & XAI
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
