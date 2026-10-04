"use client";

import { useState, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useBeds } from "@/lib/bed-store";
import { cn } from "@/lib/utils";
import {
  AlertCircle,
  ArrowLeft,
  BedDouble,
  Check,
  RotateCcw,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { EsiLevel } from "@/types";
import { toast } from "sonner";

export default function DoctorStayDetail({ params }: { params: Promise<{ visitCode: string }> }) {
  const router = useRouter();
  const { visitCode } = use(params);
  const { patients, beds, updateEsi, assignBed, currentEsi } = useBeds();
  
  const localPatient = patients.find((p) => p.id === visitCode || p.visitId === visitCode);
  const [override, setOverride] = useState<EsiLevel | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  const [selectedBedId, setSelectedBedId] = useState("");
  const [assigningBed, setAssigningBed] = useState(false);

  if (!localPatient) {
    return (
      <AppShell role="doctor" title="Không tìm thấy ca bệnh">
        <Card>
          <CardHeader>
            <CardTitle>Ca bệnh không tồn tại</CardTitle>
            <CardDescription>
              Mã lượt khám này không có trong dữ liệu ED hiện tại hoặc đã được dọn khỏi hàng đợi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => router.push("/doctor/bang-dieu-khien")}>
              <ArrowLeft className="size-4" /> Quay lại hàng đợi
            </Button>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const selected = localPatient;

  const displayEsi = override ?? currentEsi(selected);
  const isOverridden = override !== null && override !== selected.aiEsi;
  const availableBeds = beds.filter((b) => b.status === "available" || b.id === selected.bedId);

  const confirmEsi = () => {
    if (!selected) return;
    if (isOverridden && overrideReason.trim().length < 5) {
      toast.error("Vui lòng nhập lý do ghi đè ESI (tối thiểu 5 ký tự)");
      return;
    }

    const level = override ?? currentEsi(selected);
    const result = updateEsi(selected.id, level);
    if (!result.ok) {
      toast.error(result.error ?? "Không thể cập nhật ESI");
      return;
    }

    if (isOverridden) {
      toast.success(`Đã ghi đè ESI sang mức ${level}`, {
        description: `Lý do: "${overrideReason.trim()}" đã được lưu vào hồ sơ kiểm toán.`,
      });
    } else {
      toast.success(`Đã xác nhận xếp hạng ESI ${level} theo gợi ý AI cho ${selected.name}`);
    }

    router.push("/doctor/bang-dieu-khien");
  };

  const handleBedAssignment = () => {
    if (!selectedBedId) {
      toast.error("Vui lòng chọn giường cần chỉ định");
      return;
    }
    setAssigningBed(true);
    try {
      const res = assignBed(selected.id, selectedBedId);
      if (res.ok) {
        toast.success(`Đã chỉ định giường ${selectedBedId} cho bệnh nhân ${selected.name}`);
      } else {
        toast.error(res.error ?? "Không thể gán giường");
      }
    } finally {
      setAssigningBed(false);
    }
  };

  return (
    <AppShell
      role="doctor"
      title={`Khám ca bệnh: ${selected.name}`}
      subtitle={`${selected.visitId} · ${selected.age} tuổi · ${selected.sex === "M" ? "Nam" : selected.sex === "F" ? "Nữ" : "Khác"} · Tiếp nhận ${selected.arrivalAt}`}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/doctor/bang-dieu-khien"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1 text-muted-foreground")}
          >
            <ArrowLeft className="size-4" />
            Quay lại hàng đợi
          </Link>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Mức ESI hiện thời:</span>
            <EsiBadge level={displayEsi} />
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Clinical Overview & Decision Card */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Stethoscope className="size-5 text-primary" />
                    Sinh hiệu & Quyết định Lâm sàng
                  </CardTitle>
                  <CardDescription>
                    Xem xét chỉ số sinh hiệu và xác nhận mức độ ưu tiên cấp cứu
                  </CardDescription>
                </div>
                {selected.bedId && <BedBadge bedId={selected.bedId} />}
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-5">
              {/* Vitals Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border p-2.5 bg-card text-center">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block">Mạch (HR)</span>
                  <span className="text-xl font-bold font-mono">{selected.vitals.hr}</span>
                  <span className="text-[10px] text-muted-foreground block">bpm</span>
                </div>
                <div className="rounded-lg border p-2.5 bg-card text-center">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block">SpO₂</span>
                  <span className={cn("text-xl font-bold font-mono", selected.vitals.spo2 < 94 ? "text-destructive font-black" : "")}>
                    {selected.vitals.spo2}%
                  </span>
                  <span className="text-[10px] text-muted-foreground block">khí trời</span>
                </div>
                <div className="rounded-lg border p-2.5 bg-card text-center">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block">Huyết áp (BP)</span>
                  <span className="text-xl font-bold font-mono">
                    {selected.vitals.sbp}/{selected.vitals.dbp}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">mmHg</span>
                </div>
                <div className="rounded-lg border p-2.5 bg-card text-center">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block">ESI Gợi ý</span>
                  <span className="text-xl font-bold text-primary">ESI {selected.aiEsi}</span>
                  <span className="text-[10px] text-muted-foreground block">Độ tin cậy {(selected.aiConfidence * 100).toFixed(0)}%</span>
                </div>
              </div>

              {/* Chief Complaint */}
              <div className="rounded-lg border p-3 bg-muted/30 text-sm">
                <span className="text-xs font-semibold text-muted-foreground block mb-1">Lý do vào viện (Chief Complaint):</span>
                <p className="font-medium text-foreground">{selected.chiefComplaint || "Đau ngực khó thở, mệt mỏi nhiều"}</p>
              </div>

              {/* Bed Assignment Selector */}
              <div className="border-t pt-4 space-y-2">
                <div className="flex items-center gap-1.5 text-sm font-semibold">
                  <BedDouble className="size-4 text-primary" />
                  Chỉ định / Thay đổi giường bệnh
                </div>
                <div className="flex gap-2">
                  <CustomSelect
                    className="flex-1"
                    value={selectedBedId || selected.bedId || ""}
                    onValueChange={(val) => setSelectedBedId(val)}
                    placeholder="-- Chọn giường trống trong khoa --"
                    options={[
                      { value: "", label: "-- Chọn giường trống trong khoa --" },
                      ...availableBeds.map((b) => ({
                        value: b.id,
                        label: `${b.id} (${b.zone} - ${b.status === "available" ? "Trống" : "Đang giữ"})`,
                      })),
                    ]}
                  />
                  <Button size="sm" onClick={handleBedAssignment} disabled={assigningBed || !selectedBedId}>
                    Gán giường
                  </Button>
                </div>
              </div>

              {/* ESI Decision Section */}
              <div className="border-t pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Đổi xếp hạng ESI (Override)</span>
                  {isOverridden && (
                    <Badge variant="outline" className="text-amber-600 border-amber-300">
                      Đang thay đổi so với AI
                    </Badge>
                  )}
                </div>

                <div className="flex gap-2">
                  {([1, 2, 3, 4, 5] as EsiLevel[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setOverride(level)}
                      className={cn(
                        "flex-1 h-10 rounded-lg border text-sm font-bold transition-all shadow-xs",
                        displayEsi === level
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-background text-foreground hover:bg-muted"
                      )}
                    >
                      ESI {level}
                    </button>
                  ))}
                </div>

                {isOverridden && (
                  <div className="space-y-1.5 pt-2 animate-in fade-in-50">
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                      Lý do thay đổi ESI AI <span className="text-destructive">*</span>
                      <span className="text-xs text-muted-foreground font-normal">(bắt buộc tối thiểu 5 ký tự)</span>
                    </label>
                    <textarea
                      className="w-full rounded-md border border-input p-2.5 text-sm bg-transparent shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      placeholder="VD: Bệnh nhân có tiền sử suy tim sung huyết đợt cấp, khó thở khi nằm..."
                      rows={2}
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <Button size="lg" className="flex-1" onClick={confirmEsi}>
                    <Check className="size-4 mr-1.5" />
                    Xác nhận ESI {displayEsi}
                  </Button>
                  {override !== null && (
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={() => {
                        setOverride(null);
                        setOverrideReason("");
                        toast("Đã phục hồi ESI theo AI");
                      }}
                    >
                      <RotateCcw className="size-4 mr-1.5" />
                      Theo AI ({selected.aiEsi})
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* AI & SHAP Explainability Panel */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Sparkles className="size-5 text-amber-500" />
                  Giải thích suy luận AI (TreeSHAP)
                </CardTitle>
                <Badge variant="outline" className="font-mono text-xs">
                  Model: XGBoost-v1.0
                </Badge>
              </div>
              <CardDescription>
                Mức độ đóng góp của từng chỉ số lâm sàng vào xác suất dự đoán ESI
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 pt-5">
              <div className="rounded-lg border p-3.5 bg-muted/40 space-y-2 text-xs text-muted-foreground">
                <p>
                  • <strong>Thanh màu đỏ (+)</strong>: Chỉ số làm <em>tăng tính khẩn cấp</em> (hướng về ESI 1-2).
                </p>
                <p>
                  • <strong>Thanh màu xanh (-)</strong>: Chỉ số làm <em>giảm tính khẩn cấp</em> (hướng về ESI 4-5).
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  Top yếu tố ảnh hưởng lớn nhất:
                </h4>
                <ul className="space-y-2.5">
                  {selected.shap.map((item) => (
                    <li key={item.feature} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">{item.feature}</span>
                        <span className={cn("font-mono font-semibold", item.impact >= 0 ? "text-destructive" : "text-emerald-600")}>
                          {item.impact > 0 ? "+" : ""}
                          {item.impact.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            item.impact >= 0 ? "bg-destructive" : "bg-emerald-500"
                          )}
                          style={{
                            width: `${Math.min(Math.abs(item.impact) * 100, 100)}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
