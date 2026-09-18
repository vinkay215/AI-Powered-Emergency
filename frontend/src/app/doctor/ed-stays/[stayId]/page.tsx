"use client";

import { useState, use } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { Button, buttonVariants } from "@/components/ui/button";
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

  function confirmEsi() {
    if (!selected) return;
    const level = override ?? currentEsi(selected);
    const result = updateEsi(selected.id, level);
    if (!result.ok) {
      toast.error(result.error ?? "Không thể cập nhật ESI");
      return;
    }
    toast.success(`Đã xác nhận xếp hạng ESI ${level} cho ${selected.name}`);
    router.push("/doctor/dashboard"); // Navigate back to queue after confirm
  }

  return (
    <AppShell
      role="doctor"
      title={`Khám ca bệnh: ${selected.name}`}
      subtitle="Xem sinh hiệu, ESI AI và Xác nhận triage"
    >
      <div className="mb-4">
        <Link href="/doctor/dashboard" className={cn(buttonVariants({ variant: "ghost" }), "pl-0 hover:bg-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Quay lại hàng đợi
        </Link>
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <section className="animate-rise-delay rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] pb-4">
            <div className="min-w-0">
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)] sm:text-xl">
                {selected.name}
              </h2>
              <p className="text-sm text-[var(--muted-ink)]">
                {selected.visitId} · {selected.id} · {selected.age} tuổi ·{" "}
                {selected.sex} · đến {selected.arrivalAt}
              </p>
              <div className="mt-2">
                <BedBadge bedId={selected.bedId} />
              </div>
            </div>
            <EsiBadge level={displayEsi} />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Vital label="HR" value={`${selected.vitals.hr}`} unit="bpm" />
            <Vital label="SpO₂" value={`${selected.vitals.spo2}`} unit="%" />
            <Vital
              label="BP"
              value={`${selected.vitals.sbp}/${selected.vitals.dbp}`}
              unit="mmHg"
            />
          </div>

          <div className="mt-6 border-t border-[var(--line)] pt-4">
            <p className="mb-2 text-sm font-medium text-[var(--ink)]">
              Đổi xếp hạng ESI theo tình trạng (Override)
            </p>
            <div className="flex flex-wrap gap-2">
              {([1, 2, 3, 4, 5] as EsiLevel[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setOverride(level)}
                  className={cn(
                    "size-11 rounded-lg border text-sm font-semibold transition touch-manipulation sm:size-9",
                    displayEsi === level
                      ? "border-[var(--teal)] bg-[var(--teal)] text-white"
                      : "border-[var(--line)] bg-white text-[var(--ink)] hover:border-[var(--teal)]"
                  )}
                >
                  {level}
                </button>
              ))}
            </div>
            
            {override && override !== selected.aiEsi && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-[var(--ink)] mb-1">
                  Lý do ghi đè (Bắt buộc)
                </label>
                <textarea 
                  className="w-full rounded-md border border-[var(--line)] p-2 text-sm focus:outline-none focus:ring-1 focus:ring-[var(--teal)]"
                  placeholder="Nhập lý do thay đổi ESI AI..."
                  rows={2}
                />
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button
                size="lg"
                className="min-h-11 w-full touch-manipulation sm:w-auto"
                onClick={confirmEsi}
              >
                <Check className="mr-2 h-4 w-4" />
                Xác nhận ESI {displayEsi}
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="min-h-11 w-full touch-manipulation sm:w-auto"
                onClick={() => {
                  setOverride(null);
                  toast("Đã đặt lại ESI theo AI");
                }}
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                Đặt lại theo AI
              </Button>
            </div>
          </div>
        </section>

        {/* AI & SHAP Explainability Panel */}
        <section className="animate-rise-delay rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-6">
          <div className="rounded-xl bg-[var(--mist)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-[var(--ink)]">
                AI dự đoán ESI {selected.aiEsi}
              </h3>
              <span className="text-sm text-[var(--muted-ink)]">
                Độ tin cậy {(selected.aiConfidence * 100).toFixed(0)}%
              </span>
            </div>
            <p className="mt-2 text-sm text-[var(--muted-ink)]">
              <strong>Triệu chứng chính: </strong> {selected.chiefComplaint}
            </p>
          </div>

          <div className="mt-6">
            <h3 className="mb-3 font-semibold text-[var(--ink)]">
              XAI · Đóng góp đặc trưng (SHAP Values)
            </h3>
            <p className="text-xs text-[var(--muted-ink)] mb-4">
              Biểu đồ SHAP giải thích mức độ ảnh hưởng của từng thông số (Sinh hiệu, triệu chứng) đến dự đoán của AI. Màu đỏ (hướng tăng mức độ khẩn cấp), Màu xanh (giảm mức độ khẩn cấp).
            </p>
            <ul className="space-y-3">
              {selected.shap.map((item) => (
                <li
                  key={item.feature}
                  className="grid grid-cols-[1fr_2fr_auto] items-center gap-2 text-sm"
                >
                  <span className="truncate text-[var(--muted-ink)] font-medium">
                    {item.feature}
                  </span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-[var(--line)]/60">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        item.impact >= 0
                          ? "bg-[var(--urgent)]"
                          : "bg-[var(--teal)]"
                      )}
                      style={{
                        width: `${Math.min(Math.abs(item.impact) * 100, 100)}%`,
                      }}
                    />
                  </div>
                  <span className="w-14 text-right tabular-nums text-[var(--ink)] text-xs font-semibold">
                    {item.impact > 0 ? "+" : ""}
                    {item.impact.toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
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
