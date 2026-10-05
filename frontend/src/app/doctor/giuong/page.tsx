"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomSelect } from "@/components/ui/select";
import { listBeds, listQueue, updateBed, type EmergencyBed, type QueueEntry } from "@/services/api";
import { BedDouble, CheckCircle2, AlertCircle, RefreshCw, UserPlus, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import type { EsiLevel } from "@/types";

const BED_STATUS_MAP: Record<string, { label: string; color: string; border: string }> = {
  available: { label: "Trống", color: "bg-emerald-500/10 text-emerald-600", border: "border-emerald-500/20" },
  occupied: { label: "Đang có bệnh nhân", color: "bg-blue-500/10 text-blue-600", border: "border-blue-500/20" },
  cleaning: { label: "Đang khử khuẩn", color: "bg-amber-500/10 text-amber-600", border: "border-amber-500/20" },
  maintenance: { label: "Bảo trì", color: "bg-red-500/10 text-red-600", border: "border-red-500/20" },
  reserved: { label: "Đặt trước", color: "bg-purple-500/10 text-purple-600", border: "border-purple-500/20" },
};

export default function DoctorBedsPage() {
  const [beds, setBeds] = useState<EmergencyBed[]>([]);
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBed, setSelectedBed] = useState<EmergencyBed | null>(null);
  const [selectedVisitId, setSelectedVisitId] = useState<string>("");
  const [assigning, setAssigning] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [bedsData, queueData] = await Promise.all([listBeds(), listQueue()]);
      setBeds(bedsData);
      setQueue(queueData.filter((q) => q.status !== "completed"));
    } catch {
      toast.error("Không thể tải thông tin giường và hàng đợi");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleAssignBed = async () => {
    if (!selectedBed || !selectedVisitId) {
      toast.error("Vui lòng chọn cả giường khả dụng và ca bệnh");
      return;
    }

    setAssigning(true);
    try {
      await updateBed(selectedBed.bed_id, {
        status: "occupied",
      });
      toast.success(`Đã gán giường ${selectedBed.bed_number} cho ca ${selectedVisitId}`);
      setSelectedBed(null);
      setSelectedVisitId("");
      void fetchData();
    } catch {
      toast.error("Không thể gán giường");
    } finally {
      setAssigning(false);
    }
  };

  const availableBeds = beds.filter((b) => b.status === "available");
  const occupiedBeds = beds.filter((b) => b.status === "occupied");

  return (
    <AppShell
      role="doctor"
      title="Gán giường cấp cứu lâm sàng"
      subtitle="Điều phối và chỉ định vị trí giường cho các ca bệnh đang điều trị"
      headerActions={
        <Button variant="outline" size="sm" onClick={() => void fetchData()} className="gap-1.5">
          <RefreshCw className="size-3.5" />
          Làm mới
        </Button>
      }
    >
      <div className="space-y-6">
        {/* KPI Summary */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Giường khả dụng</CardTitle>
              <CheckCircle2 className="size-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">{availableBeds.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Sẵn sàng nhận ca bệnh</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Đang sử dụng</CardTitle>
              <BedDouble className="size-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{occupiedBeds.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Đang theo dõi điều trị</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Ca chờ giường</CardTitle>
              <AlertCircle className="size-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600">{queue.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Trong hàng đợi ưu tiên</p>
            </CardContent>
          </Card>
        </div>

        {/* Action Panel: Select Bed & Case */}
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <UserPlus className="size-4 text-primary" />
              Thao tác chỉ định giường
            </CardTitle>
            <CardDescription>
              Chọn giường trống từ danh sách bên dưới và chọn ca bệnh cần xếp giường
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-3 items-end">
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                  1. Giường đã chọn
                </label>
                <div className="p-2.5 rounded-md border text-sm font-medium">
                  {selectedBed ? (
                    <span className="text-primary font-bold">{selectedBed.bed_number} ({selectedBed.area || "Khu vực chung"})</span>
                  ) : (
                    <span className="text-muted-foreground">Nhấp vào một giường bên dưới</span>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                  2. Ca bệnh cần gán
                </label>
                <CustomSelect
                  value={selectedVisitId}
                  onValueChange={(val) => setSelectedVisitId(val)}
                  placeholder="-- Chọn lượt khám (Visit ID) --"
                  options={[
                    { value: "", label: "-- Chọn lượt khám (Visit ID) --" },
                    ...queue.map((q) => ({
                      value: q.visit_id,
                      label: `${q.visit_code} (ESI ${q.effective_esi || "?"})`,
                    })),
                  ]}
                />
              </div>

              <div>
                <Button
                  onClick={() => void handleAssignBed()}
                  disabled={!selectedBed || !selectedVisitId || assigning}
                  className="w-full"
                >
                  {assigning ? "Đang xử lý..." : "Xác nhận gán giường"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Visual Bed Grid */}
        <Card>
          <CardHeader>
            <CardTitle>Sơ đồ giường khoa cấp cứu (ED Bed Grid)</CardTitle>
            <CardDescription>Nhấp chọn giường khả dụng để gán cho bệnh nhân</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {Array.from({ length: 12 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-lg" />
                ))}
              </div>
            ) : beds.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">Chưa có giường nào trong hệ thống</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {beds.map((bed) => {
                  const statusInfo = BED_STATUS_MAP[bed.status] || {
                    label: bed.status,
                    color: "bg-muted text-muted-foreground",
                    border: "border-border",
                  };
                  const isSelected = selectedBed?.bed_id === bed.bed_id;
                  const isAvailable = bed.status === "available";

                  return (
                    <button
                      key={bed.bed_id}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => setSelectedBed(bed)}
                      className={`p-3 rounded-lg border text-left transition-all ${
                        isSelected
                          ? "ring-2 ring-primary border-primary bg-primary/5"
                          : isAvailable
                          ? "hover:border-primary/50 cursor-pointer bg-card"
                          : "opacity-75 cursor-not-allowed bg-muted/30"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-sm">{bed.bed_number}</span>
                        <BedDouble className="size-4 text-muted-foreground" />
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate mb-2">
                        {bed.area || "Chung"}
                      </div>
                      <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${statusInfo.color} ${statusInfo.border}`}>
                        {statusInfo.label}
                      </Badge>
                    </button>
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
