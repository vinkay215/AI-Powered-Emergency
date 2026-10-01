"use client";

import { useState, use } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { WaitTimeBadge } from "@/components/wait-time-badge";
import { EsiAlertBanner } from "@/components/ai/EsiAlertBanner";
import { AiResultCard } from "@/components/ai/AiResultCard";
import { ShapChartCard, type ClinicalFeatureImpact } from "@/components/xai/ShapChartCard";
import { useBeds } from "@/lib/bed-store";
import { cn } from "@/lib/utils";
import { Check, RotateCcw, AlertCircle, ArrowLeft } from "lucide-react";
import { EsiLevel } from "@/types";
import { toast } from "sonner";
import Link from "next/link";

export default function DoctorStayDetail({ params }: { params: Promise<{ stayId: string }> }) {
  const router = useRouter();
  const { stayId } = use(params);
  const { patients, updateEsi, currentEsi } = useBeds();
  
  const selected = patients.find((p) => p.id === stayId);
  const [override, setOverride] = useState<EsiLevel | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  
  if (!selected) {
    return (
      <AppShell role="doctor" title="Lỗi" subtitle="">
        <div className="p-8 text-center text-red-500">
          <AlertCircle className="mx-auto h-12 w-12 mb-4" />
          <h2 className="text-xl font-bold">Không tìm thấy bệnh nhân</h2>
          <p className="mt-2 text-sm text-[var(--muted-ink)]">
            Mã ca {stayId} không tồn tại hoặc đã kết thúc.
          </p>
          <Button className="mt-4" onClick={() => router.push("/doctor/dashboard")}>
            Quay lại Hàng Đợi
          </Button>
        </div>
      </AppShell>
    );
  }

  const displayEsi = override ?? currentEsi(selected);

  function confirmEsi(customEsi?: EsiLevel) {
    if (!selected) return;
    const level = customEsi ?? override ?? currentEsi(selected);
    const result = updateEsi(selected.id, level);
    if (!result.ok) {
      toast.error(result.error ?? "Không thể cập nhật ESI");
      return;
    }
    toast.success(`Đã xác nhận xếp hạng ESI ${level} cho ${selected.name}`);
    router.push("/doctor/dashboard"); // Navigate back to queue after confirm
  }

  // Chuyển đổi dữ liệu shap sang ClinicalFeatureImpact chuẩn
  const shapFeatures: ClinicalFeatureImpact[] = selected.shap && selected.shap.length > 0
    ? selected.shap.map((s) => ({
        key: s.feature.toLowerCase().replace(/[^a-z0-9]/g, "_"),
        label: s.feature,
        patientValue: s.impact > 0 ? "Bất thường" : "Ổn định",
        impact: s.impact,
        percentage: Math.round(s.impact * 100),
        clinicalMeaning: s.impact > 0 ? "Yếu tố thúc đẩy tăng mức khẩn cấp" : "Yếu tố giúp giảm độ khẩn cấp",
        clinicalRisk: s.impact > 0.2 ? "critical" : s.impact > 0 ? "warning" : "normal",
      }))
    : [
        {
          key: "spo2",
          label: "SpO2 (Độ bão hòa Oxy)",
          patientValue: `${selected.vitals.spo2}%`,
          impact: selected.vitals.spo2 < 92 ? 0.35 : -0.1,
          percentage: selected.vitals.spo2 < 92 ? 35 : -10,
          referenceRange: "95 – 100%",
          clinicalMeaning: selected.vitals.spo2 < 92 ? "Oxy máu suy giảm cấp" : "Trao đổi khí đầy đủ",
          clinicalRisk: selected.vitals.spo2 < 92 ? "critical" : "normal",
        },
        {
          key: "hr",
          label: "Nhịp tim (Heart Rate)",
          patientValue: `${selected.vitals.hr} bpm`,
          impact: selected.vitals.hr > 110 ? 0.22 : -0.15,
          percentage: selected.vitals.hr > 110 ? 22 : -15,
          referenceRange: "60 – 100 bpm",
          clinicalMeaning: selected.vitals.hr > 110 ? "Nhịp nhanh phản ứng" : "Nhịp tim ổn định",
          clinicalRisk: selected.vitals.hr > 110 ? "warning" : "normal",
        },
        {
          key: "chief_complaint",
          label: "Triệu chứng chính",
          patientValue: selected.chiefComplaint,
          impact: 0.18,
          percentage: 18,
          referenceRange: "N/A",
          clinicalMeaning: "Mô tả lâm sàng khi tiếp nhận",
          clinicalRisk: selected.aiEsi <= 2 ? "critical" : "warning",
        },
      ];

  return (
    <AppShell
      role="doctor"
      title={`Khám ca bệnh: ${selected.name}`}
      subtitle="Xem sinh hiệu, ESI AI và Xác nhận triage"
    >
      <div className="mb-3 flex items-center justify-between">
        <Link href="/doctor/dashboard" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "pl-0 hover:bg-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Quay lại hàng đợi
        </Link>

        <Link
          href="/wireframes"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "text-xs gap-1")}
        >
          <span className="size-2 rounded-full bg-emerald-500" />
          Mở Wireframe AI & XAI
        </Link>
      </div>

      <div className="space-y-4">
        {/* Top ESI Alert Banner cho ESI 1 & 2 */}
        {selected.aiEsi <= 2 && (
          <EsiAlertBanner
            esiLevel={selected.aiEsi}
            patientName={selected.name}
            patientCode={selected.visitId}
            age={selected.age}
            gender={selected.sex}
            bedNumber={selected.bedId}
            alertReason={`${selected.chiefComplaint} · Sinh hiệu bất thường: SpO2=${selected.vitals.spo2}%, HR=${selected.vitals.hr} bpm`}
            detectedAt={selected.arrivalAt}
          />
        )}

        <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
          {/* Cột trái: Thông tin ca bệnh, Sinh hiệu, Quyết định Bác sĩ */}
          <div className="space-y-4 lg:col-span-6">
            <section className="his-panel p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] pb-4">
                <div className="min-w-0">
                  <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)] sm:text-xl">
                    {selected.name}
                  </h2>
                  <p className="text-sm text-[var(--muted-ink)]">
                    {selected.visitId} · {selected.id} · {selected.age} tuổi ·{" "}
                    {selected.sex} · đến {selected.arrivalAt}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <BedBadge bedId={selected.bedId} />
                    <WaitTimeBadge
                      esi={currentEsi(selected)}
                      waitMinutes={selected.waitMinutes}
                    />
                  </div>
                </div>
                <EsiBadge level={displayEsi} />
              </div>

              {/* Dấu hiệu sinh tồn */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--muted-ink)] mb-2">
                  Dấu hiệu sinh tồn (Vital Signs)
                </h3>
                <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
                  <Vital label="HR" value={`${selected.vitals.hr}`} unit="bpm" />
                  <Vital label="SpO₂" value={`${selected.vitals.spo2}`} unit="%" />
                  <Vital
                    label="BP"
                    value={`${selected.vitals.sbp}/${selected.vitals.dbp}`}
                    unit="mmHg"
                  />
                  <Vital label="Temp" value={`${selected.vitals.temp || 37}`} unit="°C" />
                </div>
              </div>

              {/* Triệu chứng */}
              <div className="rounded-lg bg-[var(--mist)] p-3 text-xs">
                <span className="font-semibold text-[var(--ink)]">Lý do vào viện (Chief Complaint):</span>
                <p className="mt-1 text-[var(--muted-ink)] leading-relaxed">{selected.chiefComplaint}</p>
              </div>

              {/* Thao tác xác nhận hoặc ghi đè ESI */}
              <div className="border-t border-[var(--line)] pt-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                  Quyết định Lâm sàng của Bác sĩ (Doctor Review)
                </p>
                <div className="flex flex-wrap gap-2">
                  {([1, 2, 3, 4, 5] as EsiLevel[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setOverride(level)}
                      className={cn(
                        "size-10 rounded-lg border text-sm font-semibold transition touch-manipulation",
                        displayEsi === level
                          ? "border-[var(--blue)] bg-[var(--blue)] text-white shadow-sm"
                          : "border-[var(--line)] bg-white text-[var(--ink)] hover:border-[var(--blue)]"
                      )}
                    >
                      {level}
                    </button>
                  ))}
                </div>
                
                {override && override !== selected.aiEsi && (
                  <div className="mt-3 space-y-1">
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      Lý do ghi đè ESI (Bắt buộc theo quy định):
                    </label>
                    <textarea 
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      className="w-full rounded-md border border-[var(--line)] p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[var(--blue)]"
                      placeholder="Nhập lý do bác sĩ thay đổi mức ESI so với AI..."
                      rows={2}
                    />
                  </div>
                )}

                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <Button
                    size="default"
                    className="w-full sm:w-auto font-bold"
                    onClick={() => confirmEsi()}
                  >
                    <Check className="mr-1.5 h-4 w-4" />
                    Xác nhận ESI {displayEsi}
                  </Button>
                  <Button
                    size="default"
                    variant="outline"
                    className="w-full sm:w-auto text-xs"
                    onClick={() => {
                      setOverride(null);
                      setOverrideReason("");
                      toast("Đã đặt lại ESI theo AI");
                    }}
                  >
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                    Đặt lại theo AI
                  </Button>
                </div>
              </div>
            </section>
          </div>

          {/* Cột phải: AI Result Card & SHAP Chart Card */}
          <div className="space-y-4 lg:col-span-6">
            {/* AI Result Card */}
            <AiResultCard
              predictedEsi={selected.aiEsi}
              confidence={selected.aiConfidence || 0.92}
              modelVersion="v1.2-lightgbm"
              latencyMs={35}
              timestamp={selected.arrivalAt}
              status={override ? "overridden" : "pending"}
              confirmedEsi={override ?? undefined}
              onConfirm={(esi) => confirmEsi(esi)}
              onOverride={(newEsi, reason) => {
                setOverride(newEsi);
                setOverrideReason(reason);
                confirmEsi(newEsi);
              }}
            />

            {/* SHAP Explainability Chart */}
            <ShapChartCard
              predictedEsi={selected.aiEsi}
              features={shapFeatures}
              defaultMode="bi-directional"
              allowToggleMode={true}
            />
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Vital({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="rounded-xl border border-[var(--line)] bg-white px-3 py-2 shadow-sm">
      <p className="text-xs uppercase tracking-wide text-[var(--muted-ink)]">
        {label}
      </p>
      <p className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]">
        {value}{" "}
        <span className="text-xs font-normal text-[var(--muted-ink)]">{unit}</span>
      </p>
    </div>
  );
}
