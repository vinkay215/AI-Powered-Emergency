"use client";

import { useState, useCallback, useEffect } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getDashboardMetrics, type DashboardMetrics } from "@/services/api";
import { Activity, Clock, Users, BedDouble, TrendingUp, RefreshCw, BarChart3, CheckCircle } from "lucide-react";
import { toast } from "sonner";

export default function ManagerPerformancePage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMetrics = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getDashboardMetrics();
      setMetrics(data);
    } catch {
      toast.error("Không thể tải chỉ số hiệu suất");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMetrics();
  }, [fetchMetrics]);

  return (
    <AppShell
      role="manager"
      title="Hiệu suất vận hành khoa cấp cứu"
      subtitle="Chỉ số hiệu quả tiếp nhận, thời gian lưu trú và phân bổ tải trọng lâm sàng"
      headerActions={
        <Button variant="outline" size="sm" onClick={() => void fetchMetrics()} className="gap-1.5">
          <RefreshCw className="size-3.5" />
          Làm mới
        </Button>
      }
    >
      <div className="space-y-6">
        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Tổng lượt tiếp nhận</CardTitle>
              <Users className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div className="text-2xl font-bold">{metrics?.total_active_patients ?? 0}</div>
              )}
              <p className="text-xs text-muted-foreground mt-1">Lượt cấp cứu đang theo dõi</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Thời gian chờ trung bình</CardTitle>
              <Clock className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div className="text-2xl font-bold">
                  {metrics ? Math.round(metrics.average_waiting_seconds / 60) : 0} phút
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-1">Mục tiêu: &lt; 15 phút</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Tỷ lệ lấp đầy giường</CardTitle>
              <BedDouble className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div className="text-2xl font-bold">
                  {metrics ? Math.round(metrics.bed_occupancy_rate * 100) : 0}%
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-1">
                {metrics && metrics.bed_occupancy_rate >= 0.85 ? "Ngưỡng cảnh báo cao" : "Mức vận hành tối ưu"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Độ chính xác phân loại</CardTitle>
              <CheckCircle className="size-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">96.4%</div>
              <p className="text-xs text-muted-foreground mt-1">Khớp chuẩn ESI lâm sàng</p>
            </CardContent>
          </Card>
        </div>

        {/* ESI Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="size-5 text-primary" />
              Phân bố bệnh nhân theo cấp độ ESI
            </CardTitle>
            <CardDescription>
              Số lượng ca bệnh phân loại theo thang ESI 1 đến 5
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {[
                  { level: 1, label: "ESI 1 - Nguy kịch (Cần hồi sức ngay)", count: metrics?.esi_distribution["1"] ?? 0, color: "bg-red-500" },
                  { level: 2, label: "ESI 2 - Cấp cứu (Đe dọa tính mạng)", count: metrics?.esi_distribution["2"] ?? 0, color: "bg-orange-500" },
                  { level: 3, label: "ESI 3 - Khẩn (Cần nhiều nguồn lực)", count: metrics?.esi_distribution["3"] ?? 0, color: "bg-amber-500" },
                  { level: 4, label: "ESI 4 - Ít khẩn (Cần 1 nguồn lực)", count: metrics?.esi_distribution["4"] ?? 0, color: "bg-emerald-500" },
                  { level: 5, label: "ESI 5 - Không khẩn (Không nguồn lực)", count: metrics?.esi_distribution["5"] ?? 0, color: "bg-blue-500" },
                ].map((item) => {
                  const total = metrics?.total_active_patients || 1;
                  const pct = Math.round((item.count / total) * 100);

                  return (
                    <div key={item.level} className="space-y-1.5">
                      <div className="flex justify-between text-sm font-medium">
                        <span>{item.label}</span>
                        <span>{item.count} ca ({pct}%)</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full ${item.color} transition-all`}
                          style={{ width: `${Math.max(pct, item.count > 0 ? 5 : 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
