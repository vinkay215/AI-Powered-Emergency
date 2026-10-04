"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { listQueue, listBeds, type QueueEntry, type EmergencyBed } from "@/services/api";
import { AlertTriangle, Clock, BedDouble, ShieldAlert, RefreshCw, ChevronRight } from "lucide-react";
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

export default function ManagerAlertsPage() {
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
      toast.error("Không thể tải thông tin cảnh báo");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // Critical alerts: ESI 1 or 2 waiting > 10 mins (600s)
  const criticalAlerts = queue.filter(
    (q) => (q.effective_esi === 1 || q.effective_esi === 2) && q.waiting_seconds > 600
  );

  // Long wait alerts: ESI 3+ waiting > 45 mins (2700s)
  const longWaitAlerts = queue.filter(
    (q) => (q.effective_esi ?? 99) >= 3 && q.waiting_seconds > 2700
  );

  // Bed capacity alert
  const totalBeds = beds.length;
  const occupiedBeds = beds.filter((b) => b.status === "occupied").length;
  const capacityPct = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;
  const isBedAlert = capacityPct >= 85;

  return (
    <AppShell
      role="manager"
      title="Trung tâm cảnh báo lâm sàng & vận hành"
      subtitle="Phát hiện sớm nguy cơ y khoa, ùn tắc hàng đợi và quá tải tài nguyên khoa"
      headerActions={
        <Button variant="outline" size="sm" onClick={() => void fetchData()} className="gap-1.5">
          <RefreshCw className="size-3.5" />
          Làm mới
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Summary Banner */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className={criticalAlerts.length > 0 ? "border-destructive bg-destructive/5" : undefined}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-destructive">
                Nguy kịch chờ quá ngưỡng
              </CardTitle>
              <AlertTriangle className="size-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{criticalAlerts.length}</div>
              <p className="text-xs text-muted-foreground mt-1">ESI 1/2 chờ &gt; 10 phút</p>
            </CardContent>
          </Card>

          <Card className={longWaitAlerts.length > 0 ? "border-amber-500 bg-amber-500/5" : undefined}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-amber-600">
                Ca chờ quá 45 phút
              </CardTitle>
              <Clock className="size-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600">{longWaitAlerts.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Nguy cơ suy giảm sinh hiệu</p>
            </CardContent>
          </Card>

          <Card className={isBedAlert ? "border-destructive bg-destructive/5" : undefined}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Cảnh báo công suất giường
              </CardTitle>
              <BedDouble className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${isBedAlert ? "text-destructive" : ""}`}>
                {capacityPct}%
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {isBedAlert ? "Quá tải (>= 85%)" : "Đang trong tầm kiểm soát"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Alerts List */}
        <div className="space-y-4">
          <h3 className="font-semibold text-base">Chi tiết cảnh báo thời gian thực</h3>

          {criticalAlerts.length === 0 && longWaitAlerts.length === 0 && !isBedAlert && (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <ShieldAlert className="size-10 mx-auto mb-3 text-emerald-500" />
                <p className="font-medium text-foreground">Không có cảnh báo khẩn cấp nào</p>
                <p className="text-xs mt-1">Toàn bộ hàng đợi và công suất giường đang nằm trong chỉ số an toàn</p>
              </CardContent>
            </Card>
          )}

          {criticalAlerts.map((ca) => (
            <Alert key={ca.queue_entry_id} variant="destructive">
              <AlertTriangle className="size-4" />
              <AlertTitle className="font-semibold flex items-center gap-2">
                <span>CẢNH BÁO NGUY KỊCH: Ca {ca.visit_code}</span>
                <EsiBadge level={(ca.effective_esi as EsiLevel) || null} compact />
              </AlertTitle>
              <AlertDescription className="mt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>
                  Bệnh nhân mức <strong>ESI {ca.effective_esi}</strong> đã chờ{" "}
                  <strong>{formatWaitTime(ca.waiting_seconds)}</strong> mà chưa được bác sĩ khám.
                  Yêu cầu điều phối bác sĩ khám ngay!
                </span>
                <Button asChild size="sm" variant="outline" className="shrink-0 bg-background">
              <Link href="/manager/hang-doi">
                    Xem hàng đợi
                    <ChevronRight className="size-3.5 ml-1" />
                  </Link>
                </Button>
              </AlertDescription>
            </Alert>
          ))}

          {longWaitAlerts.map((lwa) => (
            <Alert key={lwa.queue_entry_id} className="border-amber-500/50 bg-amber-500/10">
              <Clock className="size-4 text-amber-600" />
              <AlertTitle className="font-semibold text-amber-700 flex items-center gap-2">
                <span>CẢNH BÁO CHỜ LÂU: Ca {lwa.visit_code}</span>
                <EsiBadge level={(lwa.effective_esi as EsiLevel) || null} compact />
              </AlertTitle>
              <AlertDescription className="mt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-amber-800">
                <span>
                  Thời gian chờ đã chạm mốc <strong>{formatWaitTime(lwa.waiting_seconds)}</strong>. Cần điều dưỡng tái đánh giá sinh hiệu (Re-triage).
                </span>
                <Button asChild size="sm" variant="outline" className="shrink-0 bg-background text-foreground">
                    <Link href="/manager/hang-doi">
                    Xem hàng đợi
                  </Link>
                </Button>
              </AlertDescription>
            </Alert>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
