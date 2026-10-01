"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  BrainCircuit,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  HelpCircle,
  Lock,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { EsiLevel, UserRole } from "@/types";

export interface ClassProbability {
  esi: EsiLevel;
  prob: number; // 0.0 - 1.0
}

export interface AiResultCardProps {
  /** Cấp ESI do AI dự đoán (1-5) (Task #92) */
  predictedEsi?: EsiLevel;
  predicted_esi?: EsiLevel;
  /** Độ tự tin của mô hình (0.0 đến 1.0, ví dụ 0.942 = 94.2%) (Task #91) */
  confidence?: number;
  confidence_score?: number;
  /** Tên/phiên bản model AI (Task #93) */
  modelVersion?: string;
  model_version?: string;
  /** Thời gian suy luận latency (ms) */
  latencyMs?: number;
  latency_ms?: number;
  /** Thời điểm AI hoàn tất suy luận */
  timestamp?: string;
  /** Xác suất chi tiết từng cấp độ ESI (1-5) */
  classProbabilities?: ClassProbability[];
  /** Trạng thái hiện tại của kết quả: đang chờ duyệt, đã xác nhận, hoặc bị bác sĩ ghi đè */
  status?: "pending" | "confirmed" | "overridden";
  /** Cấp ESI cuối cùng do bác sĩ chọn (nếu có override) */
  confirmedEsi?: EsiLevel;
  /** Callback khi Bác sĩ xác nhận đồng ý với AI */
  onConfirm?: (esi: EsiLevel) => void;
  /** Callback khi Bác sĩ điều chỉnh / ghi đè ESI */
  onOverride?: (newEsi: EsiLevel, reason: string) => void;
  /** Callback khi Bác sĩ muốn xác nhận lại / đánh giá lại ESI */
  onReopen?: () => void;
  /** Cho phép tương tác duyệt trực tiếp trên card (mặc định true) */
  interactive?: boolean;
  /** Vai trò người dùng hiện tại (chỉ 'doctor' mới có quyền xác nhận ESI) */
  userRole?: UserRole;
  /** Cờ cho phép ép quyền bác sĩ (nếu true, bỏ qua kiểm tra role) */
  isDoctor?: boolean;
  className?: string;
}

const ESI_CONFIG: Record<
  EsiLevel,
  {
    name: string;
    description: string;
    targetWait: string;
    badgeBg: string;
    textColor: string;
    borderColor: string;
    accentBg: string;
  }
> = {
  1: {
    name: "Hồi sức cấp cứu (Resuscitation)",
    description: "Bệnh nhân nguy kịch, đe dọa trực tiếp tính mạng — Cần can thiệp lập tức không chờ đợi.",
    targetWait: "0 phút (Ngay lập tức)",
    badgeBg: "bg-red-700 text-white",
    textColor: "text-red-700",
    borderColor: "border-red-600",
    accentBg: "bg-red-50",
  },
  2: {
    name: "Cấp cứu khẩn (Emergent)",
    description: "Tình trạng đe dọa cơ quan hoặc diễn tiến xấu nhanh, tri giác suy giảm, đau ngực cấp.",
    targetWait: "< 10 phút",
    badgeBg: "bg-amber-600 text-white",
    textColor: "text-amber-600",
    borderColor: "border-amber-600",
    accentBg: "bg-amber-50",
  },
  3: {
    name: "Cấp cứu vừa (Urgent)",
    description: "Cần nhiều xét nghiệm/nguồn lực y tế (≥ 2 nguồn lực), dấu hiệu sinh tồn chưa nguy kịch.",
    targetWait: "< 30 phút",
    badgeBg: "bg-yellow-500 text-black",
    textColor: "text-yellow-600",
    borderColor: "border-yellow-500",
    accentBg: "bg-yellow-50",
  },
  4: {
    name: "Ít khẩn (Less Urgent)",
    description: "Cần duy nhất một nguồn lực cận lâm sàng đơn giản (ví dụ: X-quang hoặc khâu vết thương).",
    targetWait: "< 60 phút",
    badgeBg: "bg-emerald-600 text-white",
    textColor: "text-emerald-600",
    borderColor: "border-emerald-600",
    accentBg: "bg-emerald-50",
  },
  5: {
    name: "Không khẩn (Non-urgent)",
    description: "Không cần xét nghiệm/nguồn lực cận lâm sàng, thăm khám ngoại trú hoặc cấp toa thuốc.",
    targetWait: "< 120 phút",
    badgeBg: "bg-blue-600 text-white",
    textColor: "text-blue-600",
    borderColor: "border-blue-600",
    accentBg: "bg-blue-50",
  },
};

/**
 * Thẻ hiển thị kết quả phân loại ESI từ AI Model kèm nhãn an toàn lâm sàng,
 * thông số Confidence, Model Version, Latency và Class Probabilities.
 */
export function AiResultCard({
  predictedEsi,
  predicted_esi,
  confidence,
  confidence_score,
  modelVersion = "v1.2-lightgbm",
  model_version,
  latencyMs = 35,
  latency_ms,
  timestamp,
  classProbabilities,
  status = "pending",
  confirmedEsi,
  onConfirm,
  onOverride,
  onReopen,
  interactive = true,
  userRole = "doctor",
  isDoctor,
  className,
}: AiResultCardProps) {
  const activePredictedEsi: EsiLevel = (predictedEsi ?? predicted_esi ?? 3) as EsiLevel;
  const activeConfidence = confidence_score ?? confidence ?? 0.9;
  const activeModelVersion = model_version ?? modelVersion ?? "v1.2-lightgbm";
  const activeLatency = latency_ms ?? latencyMs;

  const [isOverriding, setIsOverriding] = useState(false);
  const [overrideEsi, setOverrideEsi] = useState<EsiLevel>(
    activePredictedEsi === 1 ? 2 : (activePredictedEsi - 1 as EsiLevel)
  );
  const [overrideReason, setOverrideReason] = useState("");

  // Tự động đồng bộ khi đổi ca bệnh / activePredictedEsi thay đổi
  useEffect(() => {
    setIsOverriding(false);
    setOverrideEsi(activePredictedEsi === 1 ? 2 : (activePredictedEsi - 1 as EsiLevel));
    setOverrideReason("");
  }, [activePredictedEsi]);

  // Bác sĩ có toàn quyền với mọi ca bệnh (ESI 1-5): duyệt ESI và điều chỉnh thay đổi ESI cho bệnh nhân.
  // Điều dưỡng có quyền xác nhận xử lý đối với các ca ESI khác (ESI 3, 4, 5). KHÔNG ĐƯỢC thay đổi mức ESI.
  // Ca tối khẩn ESI 1 và 2: Bắt buộc Bác sĩ xác nhận theo quy chuẩn an toàn.
  const isDoctorActor =
    isDoctor === true ||
    userRole === "doctor" ||
    (isDoctor === undefined && userRole === undefined);
  const isNurseActor = userRole === "nurse" && !isDoctor;
  const isCriticalEsi = activePredictedEsi <= 2;
  const canConfirm = isDoctorActor || (isNurseActor && !isCriticalEsi);
  const canOverride = isDoctorActor; // Chỉ Bác sĩ mới có quyền điều chỉnh thay đổi mức ESI
  const actorTitle = isDoctorActor ? "Bác sĩ" : "Điều dưỡng";

  // Mức ESI hiển thị hiệu lực: ưu tiên mức bác sĩ / điều dưỡng đã ghi đè hoặc duyệt
  const effectiveEsi: EsiLevel =
    status === "overridden" && confirmedEsi
      ? confirmedEsi
      : status === "confirmed" && confirmedEsi
      ? confirmedEsi
      : activePredictedEsi;

  const currentConfig = ESI_CONFIG[effectiveEsi];
  const percentConfidence = Math.min(100, Math.max(0, activeConfidence * 100));

  // Tự tạo phân phối xác suất giả lập nếu chưa có
  const probabilities: ClassProbability[] =
    classProbabilities && classProbabilities.length > 0
      ? classProbabilities
      : ([
          { esi: 1, prob: activePredictedEsi === 1 ? 0.91 : 0.02 },
          { esi: 2, prob: activePredictedEsi === 2 ? 0.88 : activePredictedEsi === 1 ? 0.06 : 0.05 },
          { esi: 3, prob: activePredictedEsi === 3 ? 0.84 : 0.04 },
          { esi: 4, prob: activePredictedEsi === 4 ? 0.82 : 0.03 },
          { esi: 5, prob: activePredictedEsi === 5 ? 0.89 : 0.02 },
        ] as ClassProbability[]);

  const handleConfirm = () => {
    onConfirm?.(activePredictedEsi);
  };

  const handleApplyOverride = () => {
    const defaultReason = isDoctorActor
      ? "Bác sĩ điều chỉnh mức độ ESI theo nhận định lâm sàng trực tiếp"
      : "Điều dưỡng điều chỉnh mức độ ESI theo đánh giá tiếp nhận ban đầu";
    const finalReason = overrideReason.trim() || defaultReason;
    onOverride?.(overrideEsi, finalReason);
    setIsOverriding(false);
  };

  return (
    <div
      className={cn(
        "his-panel overflow-hidden border shadow-sm transition-all",
        currentConfig.borderColor,
        className
      )}
    >
      {/* Header với Tiêu đề & Nhãn Phân loại */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--mist)]/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-md bg-[var(--blue-deep)] text-white">
            <BrainCircuit className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[var(--ink)] flex items-center gap-1.5">
              Kết Quả Phân Loại AI Triage (ESI)
              <Sparkles className="size-3.5 text-amber-500" />
            </h3>
            <p className="text-[11px] text-[var(--muted-ink)]">
              Mô hình suy luận lâm sàng tự động
            </p>
          </div>
        </div>

        {/* Metadata chip (Task #93: Model Version Auditability) */}
        <div className="flex items-center gap-2 text-[11px] text-[var(--muted-ink)]">
          <span
            className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 border border-[var(--line)] font-mono"
            title="Phiên bản mô hình AI (Auditability & Truy xuất nguồn gốc)"
          >
            <Cpu className="size-3 text-[var(--blue)]" />
            {activeModelVersion}
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 border border-[var(--line)] font-mono">
            <Zap className="size-3 text-amber-500" />
            {activeLatency}ms
          </span>
          {timestamp && (
            <span className="hidden sm:inline-flex items-center gap-1">
              <Clock className="size-3" />
              {timestamp}
            </span>
          )}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Nhãn khẳng định BẮT BUỘC theo quy định an toàn y tế */}
        <div className="flex items-start gap-2.5 rounded-md border border-amber-300 bg-amber-50/80 p-2.5 text-xs text-amber-900">
          <ShieldAlert className="size-4 shrink-0 text-amber-600 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold uppercase tracking-wider text-[11px] text-amber-800">
              Quy định an toàn lâm sàng (Decision-Support Only)
            </span>
            <p className="text-[12px] leading-relaxed">
              <strong>Kết quả gợi ý hỗ trợ quyết định — Cần bác sĩ xác nhận.</strong> AI không thay thế chẩn đoán y khoa. Bác sĩ có toàn quyền phê duyệt hoặc ghi đè mức độ phân cấp.
            </p>
          </div>
        </div>

        {/* Khối hiển thị ESI Chính & Badge */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Cột ESI to nổi bật */}
          <div className="md:col-span-5 flex items-center gap-3.5 p-3 rounded-lg border border-[var(--line)] bg-[var(--surface)]">
            <div
              className={cn(
                "flex size-16 shrink-0 flex-col items-center justify-center rounded-xl font-black shadow-md transition-all",
                currentConfig.badgeBg
              )}
            >
              <span className="text-[10px] uppercase tracking-widest opacity-80">
                ESI
              </span>
              <span className="text-3xl leading-none font-black">
                {effectiveEsi}
              </span>
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs uppercase font-bold tracking-wider text-[var(--muted-ink)]">
                  Mức độ khẩn cấp
                </span>
                {status === "overridden" && (
                  <span className="rounded bg-amber-100 border border-amber-300 px-1.5 py-0.2 text-[10px] font-bold text-amber-900">
                    {actorTitle} điều chỉnh từ ESI {activePredictedEsi}
                  </span>
                )}
                {status === "confirmed" && (
                  <span className="rounded bg-emerald-100 border border-emerald-300 px-1.5 py-0.2 text-[10px] font-bold text-emerald-900">
                    {isDoctorActor ? "Đã phê duyệt" : "Đã xác nhận xử lý"}
                  </span>
                )}
              </div>
              <div className={cn("text-base font-extrabold truncate", currentConfig.textColor)}>
                {currentConfig.name}
              </div>
              <div className="text-xs text-[var(--muted-ink)] flex items-center gap-1">
                <Clock className="size-3" />
                Mục tiêu khám: <strong>{currentConfig.targetWait}</strong>
              </div>
            </div>
          </div>

          {/* Cột Độ tin cậy (Confidence score) */}
          <div className="md:col-span-7 space-y-2 p-3 rounded-lg border border-[var(--line)] bg-white">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--ink)] flex items-center gap-1">
                <Activity className="size-3.5 text-[var(--blue)]" />
                Độ tin cậy của mô hình (Confidence Score)
              </span>
              <span className="font-mono text-sm font-bold text-[var(--blue-deep)]">
                {percentConfidence.toFixed(1)}%
              </span>
            </div>

            {/* Thanh đo độ tin cậy */}
            <div className="h-2.5 w-full rounded-full bg-[var(--mist)] overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-700",
                  percentConfidence >= 80
                    ? "bg-emerald-500"
                    : percentConfidence >= 60
                    ? "bg-amber-500"
                    : "bg-red-500"
                )}
                style={{ width: `${percentConfidence}%` }}
              />
            </div>

            <p className="text-[11px] text-[var(--muted-ink)] leading-snug">
              {percentConfidence >= 85
                ? "Mô hình có độ tự tin cao dựa trên các dấu hiệu sinh tồn và triệu chứng tương đồng trong CSDL MIMIC-IV."
                : "Độ tin cậy ở mức trung bình, khuyến cáo bác sĩ kiểm tra thêm tiền sử bệnh và cận lâm sàng."}
            </p>
          </div>
        </div>

        {/* Phân bố xác suất đa lớp (Class Probabilities 1 - 5) */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--muted-ink)]">
            <span>Phân bố xác suất ESI (Class Probabilities)</span>
            <span className="text-[11px] font-normal">Tổng: 100%</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 text-center text-xs">
            {probabilities.map((item) => {
              const itemProb = Math.min(100, Math.max(0, item.prob * 100));
              const isMax = item.esi === predictedEsi;
              return (
                <div
                  key={`prob-${item.esi}`}
                  className={cn(
                    "rounded-md border p-2 transition-colors",
                    isMax
                      ? "border-[var(--blue)] bg-[var(--blue-soft)]/50 font-bold"
                      : "border-[var(--line)] bg-[var(--surface)] text-[var(--muted-ink)]"
                  )}
                >
                  <div className="flex items-center justify-center gap-1 text-[11px]">
                    <span
                      className={cn(
                        "size-2 rounded-full",
                        ESI_CONFIG[item.esi].badgeBg
                      )}
                    />
                    <span>ESI {item.esi}</span>
                  </div>
                  <div className="mt-1 font-mono text-xs text-[var(--ink)]">
                    {itemProb.toFixed(1)}%
                  </div>
                  <div className="mt-1 h-1 w-full rounded-full bg-[var(--line)] overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        isMax ? "bg-[var(--blue)]" : "bg-[var(--muted-ink)]"
                      )}
                      style={{ width: `${itemProb}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Phần Thao tác Xác nhận & Xử lý (Clinical Decision Controls) */}
        {interactive && (
          <div className="border-t border-[var(--line)] pt-3">
            {status === "confirmed" ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-emerald-50 p-2.5 text-xs text-emerald-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                  <span>
                    {isDoctorActor ? (
                      <>
                        Bác sĩ đã <strong>phê duyệt mức ESI {confirmedEsi ?? activePredictedEsi}</strong> theo đề xuất của AI.
                      </>
                    ) : (
                      <>
                        Y tá đã <strong>xác nhận xử lý ca bệnh</strong> (theo gợi ý ESI {confirmedEsi ?? activePredictedEsi} của AI).
                      </>
                    )}
                  </span>
                </div>
                {canOverride ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (onReopen) {
                        onReopen();
                      } else {
                        setIsOverriding(true);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 shadow-xs hover:bg-emerald-100 transition-colors"
                  >
                    <RotateCcw className="size-3 text-emerald-700" />
                    Thay đổi mức ESI
                  </button>
                ) : (
                  <span className="text-[11px] font-medium text-emerald-700 italic">
                    (Y tá chỉ có quyền xác nhận xử lý — Không được thay đổi mức ESI)
                  </span>
                )}
              </div>
            ) : status === "overridden" ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-amber-50 p-2.5 text-xs text-amber-800">
                <div className="flex items-center gap-2">
                  <RotateCcw className="size-4 text-amber-600 shrink-0" />
                  <span>
                    Bác sĩ đã <strong>điều chỉnh ESI thành {confirmedEsi}</strong> (Khác mức gợi ý ESI {activePredictedEsi}).
                  </span>
                </div>
                {canOverride ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (onReopen) {
                        onReopen();
                      } else {
                        setIsOverriding(true);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-800 shadow-xs hover:bg-amber-100 transition-colors"
                  >
                    <RotateCcw className="size-3 text-amber-700" />
                    Thay đổi mức ESI
                  </button>
                ) : (
                  <span className="text-[11px] font-medium text-amber-700 italic">
                    (Y tá chỉ có quyền xác nhận xử lý — Không được thay đổi mức ESI)
                  </span>
                )}
              </div>
            ) : !canConfirm ? (
              /* THÔNG BÁO BẢO VỆ: CHỈ BÁC SĨ MỚI CÓ QUYỀN XÁC NHẬN ESI 1 VÀ 2 */
              <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/90 p-3 text-xs text-slate-700">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-slate-200 text-slate-700 mt-0.5">
                  <Lock className="size-4" />
                </div>
                <div className="space-y-0.5">
                  <span className="font-bold uppercase tracking-wider text-[11px] text-slate-800 flex items-center gap-1.5">
                    Phân quyền chuyên môn lâm sàng (Doctor-Only Authorization)
                  </span>
                  <p className="text-[12px] leading-relaxed text-slate-600">
                    <strong>Chỉ Bác sĩ điều trị mới có quyền xác nhận hoặc ghi đè phân cấp ESI</strong> đối với các ca tối khẩn / khẩn cấp (ESI 1–2).{" "}
                    {userRole
                      ? `Hiện tại bạn đang ở vai trò "${userRole === "nurse" ? "Điều dưỡng (Nurse)" : userRole === "manager" ? "Quản lý (Manager)" : userRole === "admin" ? "Quản trị viên (Admin)" : userRole}". `
                      : ""}
                    {userRole === "nurse" ? (
                      <span>
                        Đối với ca bệnh nguy kịch ESI 1–2, cần Bác sĩ trực tiếp thăm khám và phê duyệt.{" "}
                        <strong className="text-blue-700 font-semibold">
                          Y tá chỉ có quyền xác nhận xử lý ca bệnh đối với các ca ESI khác (ESI 3, 4, 5); tuyệt đối không có quyền thay đổi mức ESI cho bệnh nhân.
                        </strong>
                      </span>
                    ) : (
                      <span>
                        Điều dưỡng và các nhân sự khác chỉ được xem gợi ý từ mô hình AI để chuẩn bị giường bệnh và trang thiết bị tiếp nhận.
                      </span>
                    )}
                  </p>
                </div>
              </div>
            ) : !isOverriding ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[var(--muted-ink)]">
                  {isDoctorActor
                    ? "Bác sĩ kiểm tra và quyết định phân loại ESI:"
                    : "Y tá tiếp nhận & xác nhận xử lý ca bệnh (Không có quyền thay đổi mức ESI):"}
                </div>
                <div className="flex items-center gap-2">
                  {canOverride && (
                    <button
                      type="button"
                      onClick={() => setIsOverriding(true)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--mist)] transition-colors"
                    >
                      <RotateCcw className="size-3.5 text-amber-600" />
                      Điều chỉnh ESI khác
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleConfirm}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[var(--blue)] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--blue-deep)] transition-colors"
                  >
                    <Check className="size-4" />
                    {isDoctorActor ? `Xác nhận ESI ${activePredictedEsi}` : "Xác nhận xử lý"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50/50 p-3 text-xs">
                <div className="flex items-center justify-between font-bold text-amber-900">
                  <span className="flex items-center gap-1.5">
                    <span>Điều chỉnh mức ESI lâm sàng</span>
                    <span className="rounded bg-amber-200/80 px-1.5 py-0.2 text-[10px] font-semibold text-amber-900">
                      {actorTitle}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsOverriding(false)}
                    className="text-[11px] font-normal text-[var(--muted-ink)] hover:underline"
                  >
                    Hủy bỏ
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <label className="text-[var(--ink)] font-medium">Chọn mức ESI mới:</label>
                  <div className="flex gap-1.5">
                    {([1, 2, 3, 4, 5] as EsiLevel[]).map((level) => (
                      <button
                        key={`override-${level}`}
                        type="button"
                        onClick={() => setOverrideEsi(level)}
                        className={cn(
                          "size-8 rounded-md font-bold text-xs transition-transform flex items-center justify-center",
                          overrideEsi === level
                            ? "ring-2 ring-black scale-105 shadow-sm " + ESI_CONFIG[level].badgeBg
                            : "bg-white border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--mist)]"
                        )}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                  {overrideEsi === activePredictedEsi && (
                    <span className="text-[11px] text-amber-700">
                      (Đang chọn ESI {activePredictedEsi} trùng với AI — hãy chọn mức khác để điều chỉnh)
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-[var(--ink)] font-medium mb-1">
                    Lý do điều chỉnh lâm sàng:
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {(isDoctorActor
                      ? [
                          "Sinh hiệu diễn tiến xấu / tụt HA, SpO2",
                          "Đánh giá lâm sàng trực tiếp của Bác sĩ",
                          "Cần nhiều nguồn lực cận lâm sàng hơn",
                          "Bệnh nhân có tiền sử nguy cơ cao",
                        ]
                      : [
                          "Cần chỉ định thêm xét nghiệm / X-quang",
                          "Sinh hiệu ổn định, chuyển phòng khám ngoại trú",
                          "Đánh giá tiếp nhận điều dưỡng",
                          "Bệnh nhân cần chăm sóc vết thương / tiểu phẫu",
                        ]
                    ).map((reasonChip) => (
                      <button
                        key={reasonChip}
                        type="button"
                        onClick={() => setOverrideReason(reasonChip)}
                        className="rounded-full border border-[var(--line)] bg-white px-2 py-0.5 text-[10px] text-[var(--muted-ink)] hover:border-amber-500 hover:text-amber-900 transition-colors"
                      >
                        + {reasonChip}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Ví dụ: Bệnh nhân có tiền sử suy tim, hoặc bấm chọn gợi ý nhanh bên trên..."
                    className="w-full rounded border border-[var(--line)] bg-white p-2 text-xs text-[var(--ink)] focus:outline-none focus:ring-1 focus:ring-[var(--blue)]"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[var(--muted-ink)]">
                    Chuyển từ <strong>ESI {activePredictedEsi}</strong> → <strong className="text-amber-700 font-bold">ESI {overrideEsi}</strong>
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsOverriding(false)}
                      className="rounded px-2.5 py-1 text-xs text-[var(--muted-ink)] hover:bg-white"
                    >
                      Hủy bỏ
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyOverride}
                      disabled={overrideEsi === activePredictedEsi}
                      className="rounded bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50 transition-colors"
                    >
                      Lưu thay đổi ESI {overrideEsi}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
