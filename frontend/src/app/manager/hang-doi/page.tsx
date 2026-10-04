"use client";

import { useState, useCallback, useEffect } from "react";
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
import { listQueue, type QueueEntry } from "@/services/api";
import { Clock, AlertTriangle, Users, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { EsiLevel } from "@/types";

function formatWaitTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h${m > 0 ? ` ${m}m` : ""}`;
}

export default function ManagerQueuePage() {
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchQueue = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listQueue();
      setQueue(data);
    } catch {
      toast.error("Không thể tải danh sách hàng đợi");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchQueue();
    const interval = setInterval(() => void fetchQueue(), 15_000);
    return () => clearInterval(interval);
  }, [fetchQueue]);

  const criticalQueue = queue.filter((q) => q.effective_esi === 1 || q.effective_esi === 2);
  const overWaitQueue = queue.filter((q) => q.waiting_seconds > 1800); // > 30 mins
  const avgWait = queue.length > 0 ? Math.round(queue.reduce((acc, q) => acc + q.waiting_seconds, 0) / queue.length) : 0;

  return (
    <AppShell
      role="manager"
      title="Giám sát hàng đợi khoa cấp cứu"
      subtitle="Theo dõi thời gian chờ, nghẽn dòng bệnh nhân và mức độ ưu tiên lâm sàng"
      headerActions={
        <Button variant="outline" size="sm" onClick={() => void fetchQueue()} className="gap-1.5">
          <RefreshCw className="size-3.5" />
          Làm mới
        </Button>
      }
    >
      <div className="space-y-6">
        {/* KPI Summary */}
        <div className="grid gap-4 sm:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Tổng ca trong hàng đợi</CardTitle>
              <Users className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{queue.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Đang chờ khám / triage</p>
            </CardContent>
          </Card>

          <Card className={criticalQueue.length > 0 ? "border-destructive/50" : undefined}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Ca khẩn cấp (ESI 1 & 2)</CardTitle>
              <AlertTriangle className={`size-4 ${criticalQueue.length > 0 ? "text-destructive" : "text-muted-foreground"}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${criticalQueue.length > 0 ? "text-destructive" : ""}`}>
                {criticalQueue.length}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Ưu tiên xử lý hàng đầu</p>
            </CardContent>
          </Card>

          <Card className={overWaitQueue.length > 0 ? "border-amber-500/50" : undefined}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Chờ quá 30 phút</CardTitle>
              <Clock className="size-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600">{overWaitQueue.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Nguy cơ ùn ứ</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Thời gian chờ trung bình</CardTitle>
              <Clock className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatWaitTime(avgWait)}</div>
              <p className="text-xs text-muted-foreground mt-1">Chỉ số toàn khoa</p>
            </CardContent>
          </Card>
        </div>

        {/* DataTable */}
        <Card>
          <CardHeader>
            <CardTitle>Danh sách bệnh nhân trong hàng đợi</CardTitle>
            <CardDescription>Cập nhật tự động mỗi 15 giây</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[80px]">Mức ESI</TableHead>
                    <TableHead>Mã ca bệnh (Visit ID)</TableHead>
                    <TableHead>Thời gian tiếp nhận</TableHead>
                    <TableHead>Thời gian đã chờ</TableHead>
                    <TableHead>Điểm ưu tiên</TableHead>
                    <TableHead className="text-right">Trạng thái</TableHead>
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
                        <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                        <TableCell className="text-right"><Skeleton className="h-6 w-20 ml-auto" /></TableCell>
                      </TableRow>
                    ))
                  ) : queue.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-28 text-center text-muted-foreground">
                        Hàng đợi đang trống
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
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(entry.entered_at).toLocaleTimeString("vi-VN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </TableCell>
                        <TableCell>
                          <span className={`text-sm font-semibold ${entry.waiting_seconds > 1800 ? "text-destructive" : ""}`}>
                            {formatWaitTime(entry.waiting_seconds)}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs font-mono">
                          {entry.priority_score || "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant="outline">{entry.status}</Badge>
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
