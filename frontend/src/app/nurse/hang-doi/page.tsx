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
import { Clock, AlertTriangle, Users, BedDouble, RefreshCw, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import type { EsiLevel } from "@/types";

function formatWaitTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins} phút`;
  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;
  return `${hours}h${remainingMins > 0 ? ` ${remainingMins}m` : ""}`;
}

export default function NurseQueuePage() {
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [beds, setBeds] = useState<EmergencyBed[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [queueData, bedsData] = await Promise.all([listQueue(), listBeds()]);
      setQueue(queueData);
      setBeds(bedsData);
    } catch {
      toast.error("Không thể tải danh sách hàng đợi");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
    const interval = setInterval(() => void fetchData(), 15_000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const criticalCases = queue.filter(
    (e) => e.effective_esi === 1 || e.effective_esi === 2
  );
  const availableBeds = beds.filter((b) => b.status === "available").length;
  const maxWaitSeconds = queue.length > 0 ? Math.max(...queue.map((q) => q.waiting_seconds)) : 0;

  return (
    <AppShell
      role="nurse"
      title="Hàng đợi bệnh nhân cấp cứu"
      subtitle="Theo dõi thời gian chờ và mức độ ưu tiên theo phân cấp ESI"
      headerActions={
        <Button variant="outline" size="sm" onClick={() => void fetchData()} className="gap-1.5">
          <RefreshCw className="size-3.5" />
          Làm mới
        </Button>
      }
    >
      <div className="space-y-6">
        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Tổng chờ xử lý
              </CardTitle>
              <Users className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{queue.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Đang trong luồng ED</p>
            </CardContent>
          </Card>
          <Card className={criticalCases.length > 0 ? "border-destructive/50" : undefined}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Nguy kịch (ESI 1 & 2)
              </CardTitle>
              <AlertTriangle className={`size-4 ${criticalCases.length > 0 ? "text-destructive" : "text-muted-foreground"}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${criticalCases.length > 0 ? "text-destructive" : ""}`}>
                {criticalCases.length}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Cần can thiệp ngay lập tức</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Chờ lâu nhất
              </CardTitle>
              <Clock className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatWaitTime(maxWaitSeconds)}</div>
              <p className="text-xs text-muted-foreground mt-1">Tính từ lúc tiếp nhận</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Giường khả dụng
              </CardTitle>
              <BedDouble className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">{availableBeds}</div>
              <p className="text-xs text-muted-foreground mt-1">Sẵn sàng nhận bệnh</p>
            </CardContent>
          </Card>
        </div>

        {/* Queue Table */}
        <Card>
          <CardHeader>
            <CardTitle>Danh sách hàng đợi tiếp nhận & triage</CardTitle>
            <CardDescription>
              Tự động sắp xếp theo mức độ ưu tiên lâm sàng và thời gian tiếp nhận
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[80px]">Mức ESI</TableHead>
                    <TableHead>Mã đợt khám (Visit ID)</TableHead>
                    <TableHead>Thời gian chờ</TableHead>
                    <TableHead>Thời điểm tiếp nhận</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Hành động</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 4 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell><Skeleton className="h-6 w-12" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                        <TableCell className="text-right"><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                      </TableRow>
                    ))
                  ) : queue.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-28 text-center text-muted-foreground">
                        Không có bệnh nhân nào trong hàng đợi
                      </TableCell>
                    </TableRow>
                  ) : (
                    queue.map((entry) => (
                      <TableRow key={entry.queue_entry_id}>
                        <TableCell>
                          <EsiBadge level={(entry.effective_esi as EsiLevel) || null} />
                        </TableCell>
                        <TableCell className="font-mono text-xs font-medium">
                          {entry.visit_code}
                        </TableCell>
                        <TableCell>
                          <span
                            className={`font-semibold text-sm ${
                              entry.waiting_seconds > 1800 ? "text-destructive" : ""
                            }`}
                          >
                            {formatWaitTime(entry.waiting_seconds)}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(entry.entered_at).toLocaleTimeString("vi-VN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{entry.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild size="sm" className="gap-1">
                            <Link href={`/nurse/phan-loai/${encodeURIComponent(entry.visit_code)}`}>
                              Triage
                              <ChevronRight className="size-3.5" />
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
