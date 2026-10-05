"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { listBeds, type EmergencyBed } from "@/services/api";
import { BedDouble, CheckCircle2, AlertCircle, RefreshCw, BarChart2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

const BED_STATUS_MAP: Record<string, { label: string; color: string; border: string }> = {
  available: { label: "Khả dụng", color: "bg-emerald-500/10 text-emerald-600", border: "border-emerald-500/20" },
  occupied: { label: "Đang sử dụng", color: "bg-blue-500/10 text-blue-600", border: "border-blue-500/20" },
  cleaning: { label: "Đang vệ sinh / khử khuẩn", color: "bg-amber-500/10 text-amber-600", border: "border-amber-500/20" },
  maintenance: { label: "Bảo trì", color: "bg-red-500/10 text-red-600", border: "border-red-500/20" },
  reserved: { label: "Đặt trước", color: "bg-purple-500/10 text-purple-600", border: "border-purple-500/20" },
};

export default function ManagerBedsPage() {
  const [beds, setBeds] = useState<EmergencyBed[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBeds = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listBeds();
      setBeds(data);
    } catch {
      toast.error("Không thể tải danh sách giường");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBeds();
    const interval = setInterval(() => void fetchBeds(), 30_000);
    return () => clearInterval(interval);
  }, [fetchBeds]);

  const totalBeds = beds.length;
  const availableBeds = beds.filter((b) => b.status === "available").length;
  const occupiedBeds = beds.filter((b) => b.status === "occupied").length;
  const cleaningBeds = beds.filter((b) => b.status === "cleaning").length;
  const maintenanceBeds = beds.filter((b) => b.status === "maintenance").length;
  const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  return (
    <AppShell
      role="manager"
      title="Tổng quan điều phối giường cấp cứu"
      subtitle="Theo dõi công suất sử dụng và tình trạng vận hành giường thực tế"
      headerActions={
        <Button variant="outline" size="sm" onClick={() => void fetchBeds()} className="gap-1.5">
          <RefreshCw className="size-3.5" />
          Làm mới
        </Button>
      }
    >
      <div className="space-y-6">
        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Tổng số giường</CardTitle>
              <BedDouble className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalBeds}</div>
              <p className="text-xs text-muted-foreground mt-1">Quy mô khoa cấp cứu</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Khả dụng</CardTitle>
              <CheckCircle2 className="size-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">{availableBeds}</div>
              <p className="text-xs text-muted-foreground mt-1">Sẵn sàng tiếp nhận</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Đang điều trị</CardTitle>
              <BedDouble className="size-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{occupiedBeds}</div>
              <p className="text-xs text-muted-foreground mt-1">Bệnh nhân đang lưu trú</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Vệ sinh / Bảo trì</CardTitle>
              <AlertCircle className="size-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600">{cleaningBeds + maintenanceBeds}</div>
              <p className="text-xs text-muted-foreground mt-1">Tạm ngừng sử dụng</p>
            </CardContent>
          </Card>

          <Card className={occupancyRate >= 85 ? "border-destructive/50" : undefined}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Tỷ lệ sử dụng</CardTitle>
              <BarChart2 className={`size-4 ${occupancyRate >= 85 ? "text-destructive" : "text-muted-foreground"}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${occupancyRate >= 85 ? "text-destructive" : ""}`}>
                {occupancyRate}%
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {occupancyRate >= 85 ? "Cảnh báo quá tải giường" : "Công suất ổn định"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Visual Bed Grid */}
        <Card>
          <CardHeader>
            <CardTitle>Sơ đồ hiện trạng giường (Live ED Layout)</CardTitle>
            <CardDescription>Cập nhật tự động trạng thái phòng và khu vực điều trị</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {Array.from({ length: 12 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-lg" />
                ))}
              </div>
            ) : beds.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">Chưa có dữ liệu giường</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {beds.map((bed) => {
                  const statusInfo = BED_STATUS_MAP[bed.status] || {
                    label: bed.status,
                    color: "bg-muted text-muted-foreground",
                    border: "border-border",
                  };

                  return (
                    <div
                      key={bed.bed_id}
                      className="p-3.5 rounded-lg border bg-card flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-sm">{bed.bed_number}</span>
                        <BedDouble className="size-4 text-muted-foreground" />
                      </div>
                      <div className="text-xs text-muted-foreground truncate mb-2">
                        {bed.area || "Khu vực chung"}
                      </div>
                      <Badge variant="outline" className={`text-[10px] w-fit px-1.5 py-0 ${statusInfo.color} ${statusInfo.border}`}>
                        {statusInfo.label}
                      </Badge>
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
