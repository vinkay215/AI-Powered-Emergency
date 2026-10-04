"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listBeds, createBed, updateBed, type EmergencyBed } from "@/services/api";
import { BedDouble, Plus, RefreshCw, Sparkles, Wrench } from "lucide-react";
import { toast } from "sonner";

const BED_STATUS_LABELS: Record<EmergencyBed["status"], string> = {
  available: "Trống",
  occupied: "Đang dùng",
  cleaning: "Đang dọn",
  maintenance: "Bảo trì",
  reserved: "Đặt trước",
  out_of_service: "Ngừng hoạt động",
};

const BED_STATUS_VARIANTS: Record<EmergencyBed["status"], "default" | "secondary" | "destructive" | "outline"> = {
  available: "default",
  occupied: "secondary",
  cleaning: "outline",
  maintenance: "destructive",
  reserved: "outline",
  out_of_service: "outline",
};

export default function AdminResourcesPage() {
  const [beds, setBeds] = useState<EmergencyBed[]>([]);
  const [loading, setLoading] = useState(true);

  // Create bed modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newBedForm, setNewBedForm] = useState({
    bed_number: "",
    area: "Cấp cứu tổng hợp",
    status: "available" as EmergencyBed["status"],
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchBeds = useCallback(async () => {
    try {
      const data = await listBeds();
      setBeds(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tải danh sách giường");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBeds();
  }, [fetchBeds]);

  const handleAddBed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBedForm.bed_number.trim()) {
      toast.error("Vui lòng nhập mã / số giường");
      return;
    }
    setSubmitting(true);
    try {
      await createBed(newBedForm);
      toast.success(`Đã thêm giường ${newBedForm.bed_number} thành công`);
      setShowAddModal(false);
      setNewBedForm({ bed_number: "", area: "Cấp cứu tổng hợp", status: "available" });
      await fetchBeds();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Lỗi khi thêm giường");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (bed: EmergencyBed, nextStatus: EmergencyBed["status"]) => {
    try {
      await updateBed(bed.bed_id, { status: nextStatus });
      toast.success(`Đã cập nhật trạng thái giường ${bed.bed_number} thành ${BED_STATUS_LABELS[nextStatus]}`);
      await fetchBeds();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể cập nhật trạng thái giường");
    }
  };

  const stats = {
    total: beds.length,
    available: beds.filter((b) => b.status === "available").length,
    occupied: beds.filter((b) => b.status === "occupied").length,
    cleaning: beds.filter((b) => b.status === "cleaning").length,
    maintenance: beds.filter((b) => b.status === "maintenance" || b.status === "out_of_service").length,
  };

  return (
    <AppShell role="admin" title="Quản lý tài nguyên Khoa Cấp cứu">
      <div className="space-y-6">
        {/* Header Actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Giường & Khu vực điều trị</h2>
            <p className="text-sm text-muted-foreground">
              Theo dõi và điều phối tài nguyên giường cấp cứu bệnh viện
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void fetchBeds()}
              disabled={loading}
            >
              <RefreshCw className={`size-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
              Làm mới
            </Button>
            <Button size="sm" onClick={() => setShowAddModal(true)}>
              <Plus className="size-4 mr-1.5" />
              Thêm giường mới
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-5">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Tổng số giường</CardDescription>
              <CardTitle className="text-2xl font-bold">{stats.total}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-emerald-600 dark:text-emerald-400">Giường trống</CardDescription>
              <CardTitle className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {stats.available}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-blue-600 dark:text-blue-400">Đang sử dụng</CardDescription>
              <CardTitle className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {stats.occupied}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-amber-600 dark:text-amber-400">Đang vệ sinh</CardDescription>
              <CardTitle className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                {stats.cleaning}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-rose-600 dark:text-rose-400">Bảo trì / Hỏng</CardDescription>
              <CardTitle className="text-2xl font-bold text-rose-600 dark:text-rose-400">
                {stats.maintenance}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Beds Table */}
        <Card>
          <CardHeader>
            <CardTitle>Danh sách giường bệnh ED</CardTitle>
            <CardDescription>
              Quản lý chi tiết tất cả giường trong Khoa Cấp cứu. Cập nhật nhanh trạng thái vệ sinh / bảo trì.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Số giường</TableHead>
                      <TableHead>Khu vực điều trị</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="hidden md:table-cell">Kích hoạt</TableHead>
                      <TableHead className="text-right">Cập nhật nhanh</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {beds.map((bed) => (
                      <TableRow key={bed.bed_id}>
                        <TableCell className="font-semibold">{bed.bed_number}</TableCell>
                        <TableCell className="text-muted-foreground">{bed.area ?? "Khu vực chung"}</TableCell>
                        <TableCell>
                          <Badge variant={BED_STATUS_VARIANTS[bed.status]} className="text-xs">
                            {BED_STATUS_LABELS[bed.status]}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <Badge variant={bed.is_active ? "outline" : "destructive"} className="text-xs">
                            {bed.is_active ? "Sẵn sàng" : "Ngừng dùng"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {bed.status !== "available" && (
                              <Button
                                variant="outline"
                                size="xs"
                                title="Đánh dấu sẵn sàng"
                                onClick={() => void handleStatusChange(bed, "available")}
                              >
                                Sẵn sàng
                              </Button>
                            )}
                            {bed.status !== "cleaning" && (
                              <Button
                                variant="ghost"
                                size="xs"
                                title="Đang dọn dẹp"
                                onClick={() => void handleStatusChange(bed, "cleaning")}
                              >
                                <Sparkles className="size-3.5 mr-1" />
                                Dọn
                              </Button>
                            )}
                            {bed.status !== "maintenance" && (
                              <Button
                                variant="ghost"
                                size="xs"
                                title="Bảo trì"
                                onClick={() => void handleStatusChange(bed, "maintenance")}
                              >
                                <Wrench className="size-3.5 mr-1" />
                                Bảo trì
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add Bed Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md shadow-xl border">
              <form onSubmit={handleAddBed}>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <BedDouble className="size-5 text-primary" />
                    Thêm giường cấp cứu mới
                  </CardTitle>
                  <CardDescription>
                    Đăng ký số giường và phân bổ vào khu vực điều trị tương ứng
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="bed_number">Mã / Số giường <span className="text-destructive">*</span></Label>
                    <Input
                      id="bed_number"
                      placeholder="VD: BED-11, ICU-02, CC-05"
                      value={newBedForm.bed_number}
                      onChange={(e) => setNewBedForm({ ...newBedForm, bed_number: e.target.value })}
                      required
                      autoFocus
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="area">Khu vực điều trị</Label>
                    <select
                      id="area"
                      className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      value={newBedForm.area}
                      onChange={(e) => setNewBedForm({ ...newBedForm, area: e.target.value })}
                    >
                      <option value="Hồi sức cấp cứu (Resuscitation)">Hồi sức cấp cứu (Resuscitation - ESI 1)</option>
                      <option value="Khu cấp cứu nặng (Emergent)">Khu cấp cứu nặng (Emergent - ESI 2)</option>
                      <option value="Khu cấp cứu tổng hợp (Urgent)">Khu cấp cứu tổng hợp (Urgent - ESI 3)</option>
                      <option value="Khu theo dõi ngắn (Short stay)">Khu theo dõi ngắn (Short stay - ESI 4, 5)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="status">Trạng thái ban đầu</Label>
                    <select
                      id="status"
                      className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      value={newBedForm.status}
                      onChange={(e) => setNewBedForm({ ...newBedForm, status: e.target.value as EmergencyBed["status"] })}
                    >
                      <option value="available">Trống (Sẵn sàng đón bệnh nhân)</option>
                      <option value="cleaning">Đang vệ sinh / dọn dẹp</option>
                      <option value="maintenance">Đang bảo dưỡng thiết bị</option>
                    </select>
                  </div>
                </CardContent>
                <div className="flex items-center justify-end gap-2 p-6 pt-0">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowAddModal(false)}
                    disabled={submitting}
                  >
                    Hủy
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Đang lưu..." : "Xác nhận thêm"}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
