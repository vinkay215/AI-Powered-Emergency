"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronRight,
  Clock,
  Lock,
  ShieldCheck,
  Stethoscope,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { EsiLevel } from "@/types";

import { audioVisualAlertManager } from "@/lib/alert-manager";

export interface EsiAlertBannerProps {
  /** Cấp độ ESI (1 đến 5) */
  esiLevel?: EsiLevel;
  predicted_esi?: EsiLevel;
  predictedEsi?: EsiLevel;
  /** Tên bệnh nhân */
  patientName?: string;
  patient_name?: string;
  /** Mã bệnh nhân hoặc mã lượt khám (Visit Code / Stay ID) */
  patientCode?: string;
  patient_code?: string;
  /** Tuổi bệnh nhân */
  age?: number;
  /** Giới tính */
  gender?: "M" | "F" | "Other" | string;
  /** Giường bệnh hiện tại (nếu có) */
  bedNumber?: string;
  /** Lý do cảnh báo khẩn cấp hoặc phân loại tiếp nhận */
  alertReason?: string;
  alert_reason?: string;
  /** Thời gian phát hiện */
  detectedAt?: string;
  /** Callback khi bấm Xác nhận cảnh báo / Xác nhận xử lý (Acknowledge) */
  onAcknowledge?: () => void;
  onConfirm?: () => void;
  /** Callback khi bấm Xem hồ sơ chi tiết */
  onViewDetails?: () => void;
  /** Tự động phát âm thanh cảnh báo mô phỏng (chỉ ESI 1 & 2) */
  autoSiren?: boolean;
  className?: string;

  /** Cho phép hiển thị thẻ tiếp nhận phân luồng cho cả ESI 3, 4, 5 (mặc định false) */
  showAllLevels?: boolean;
  allowNonCritical?: boolean;
  /** Vai trò người dùng (nurse, doctor) để phân quyền thao tác trong thẻ */
  userRole?: string;
  isDoctor?: boolean;
  /** Trạng thái đã xác nhận trước đó */
  isConfirmed?: boolean;
}

interface EsiBannerTheme {
  badgeText: string;
  badgeBg: string;
  badgeTextColor: string;
  cardBorder: string;
  cardBg: string;
  cardTextColor: string;
  iconBg: string;
  iconColor: string;
  strobeGradient: string;
  targetTimeText: string;
  resourceText: string;
}

const ESI_BANNER_CONFIG: Record<EsiLevel, EsiBannerTheme> = {
  1: {
    badgeText: "CẢNH BÁO ESI 1 · HỒI SỨC",
    badgeBg: "bg-red-500",
    badgeTextColor: "text-white",
    cardBorder: "border-red-600",
    cardBg: "bg-red-950/90",
    cardTextColor: "text-red-50",
    iconBg: "bg-red-600",
    iconColor: "text-white",
    strobeGradient: "bg-gradient-to-r from-red-600 via-rose-400 to-red-600",
    targetTimeText: "Hồi sức cấp cứu tức thì",
    resourceText: "Đe dọa tính mạng ngay lập tức",
  },
  2: {
    badgeText: "CẢNH BÁO ESI 2 · CẤP CỨU KHẨN",
    badgeBg: "bg-amber-500",
    badgeTextColor: "text-black",
    cardBorder: "border-amber-600",
    cardBg: "bg-amber-950/90",
    cardTextColor: "text-amber-50",
    iconBg: "bg-amber-600",
    iconColor: "text-white",
    strobeGradient: "bg-gradient-to-r from-amber-500 via-orange-300 to-amber-500",
    targetTimeText: "Khám trong ≤ 10-15 phút",
    resourceText: "Nguy cơ đe dọa tính mạng cao",
  },
  3: {
    badgeText: "TIẾP NHẬN PHÂN LUỒNG ESI 3 · CẤP CỨU TRÌ HOÃN (URGENT)",
    badgeBg: "bg-amber-400",
    badgeTextColor: "text-amber-950",
    cardBorder: "border-amber-500/80",
    cardBg: "bg-gradient-to-r from-amber-950/95 via-slate-900/95 to-amber-950/80",
    cardTextColor: "text-amber-50",
    iconBg: "bg-amber-500",
    iconColor: "text-amber-950",
    strobeGradient: "bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500",
    targetTimeText: "Mục tiêu khám: ≤ 30 phút",
    resourceText: "Dự kiến cần ≥ 2 nguồn lực y tế (Xét nghiệm, CĐHA)",
  },
  4: {
    badgeText: "TIẾP NHẬN PHÂN LUỒNG ESI 4 · ÍT KHẨN CẤP (LESS URGENT)",
    badgeBg: "bg-teal-400",
    badgeTextColor: "text-teal-950",
    cardBorder: "border-teal-500/80",
    cardBg: "bg-gradient-to-r from-teal-950/95 via-slate-900/95 to-teal-950/80",
    cardTextColor: "text-teal-50",
    iconBg: "bg-teal-500",
    iconColor: "text-teal-950",
    strobeGradient: "bg-gradient-to-r from-teal-500 via-emerald-400 to-teal-500",
    targetTimeText: "Mục tiêu khám: ≤ 60 phút",
    resourceText: "Dự kiến cần 1 nguồn lực can thiệp đơn",
  },
  5: {
    badgeText: "TIẾP NHẬN PHÂN LUỒNG ESI 5 · KHÔNG KHẨN CẤP (NON-URGENT)",
    badgeBg: "bg-blue-400",
    badgeTextColor: "text-blue-950",
    cardBorder: "border-blue-500/80",
    cardBg: "bg-gradient-to-r from-blue-950/95 via-slate-900/95 to-slate-900/95",
    cardTextColor: "text-blue-50",
    iconBg: "bg-blue-500",
    iconColor: "text-blue-950",
    strobeGradient: "bg-gradient-to-r from-blue-500 via-sky-400 to-blue-500",
    targetTimeText: "Mục tiêu khám: ≤ 120 phút",
    resourceText: "Không cần can thiệp cấp cứu (Khám ngoại trú)",
  },
};

/**
 * Khối cảnh báo khẩn cấp & thẻ tiếp nhận phân luồng (ESI 1-5 Top Banner).
 * - ESI 1 & 2: Cảnh báo tối khẩn với còi hú và đèn nhấp nháy (Bác sĩ phê duyệt).
 * - ESI 3, 4, 5: Thẻ tiếp nhận phân luồng chuyên môn — Cho phép Y tá xác nhận xử lý trực tiếp ngay trong thẻ.
 */
export function EsiAlertBanner({
  esiLevel,
  predicted_esi,
  predictedEsi,
  patientName,
  patient_name,
  patientCode,
  patient_code,
  age,
  gender,
  bedNumber,
  alertReason,
  alert_reason,
  detectedAt,
  onAcknowledge,
  onConfirm,
  onViewDetails,
  autoSiren = false,
  showAllLevels = false,
  allowNonCritical = false,
  userRole,
  isDoctor,
  isConfirmed = false,
  className,
}: EsiAlertBannerProps) {
  const activeEsi = (esiLevel ?? predicted_esi ?? predictedEsi ?? 2) as EsiLevel;
  const activePatientName = patientName ?? patient_name ?? "Bệnh nhân cấp cứu";
  const activePatientCode = patientCode ?? patient_code ?? "BN-EMERGENCY";
  const activeAlertReason = alertReason ?? alert_reason ?? "Dấu hiệu sinh tồn bất thường";

  const isEmergency = activeEsi === 1 || activeEsi === 2;
  const shouldRender = isEmergency || showAllLevels || allowNonCritical;

  const [acknowledged, setAcknowledged] = useState(isConfirmed);
  const [isMuted, setIsMuted] = useState(!autoSiren);

  // Đồng bộ trạng thái khi prop isConfirmed thay đổi
  useEffect(() => {
    if (isConfirmed) {
      setAcknowledged(true);
    }
  }, [isConfirmed]);

  const isDoctorActor =
    isDoctor === true ||
    userRole === "doctor" ||
    (isDoctor === undefined && userRole === undefined);
  const isNurseActor = userRole === "nurse" && !isDoctor;

  useEffect(() => {
    if (isEmergency && !acknowledged && !isMuted) {
      audioVisualAlertManager.startSiren(activeEsi);
    } else {
      audioVisualAlertManager.stopSiren();
    }

    return () => {
      audioVisualAlertManager.stopSiren();
    };
  }, [isEmergency, acknowledged, isMuted, activeEsi]);

  const handleAcknowledge = () => {
    setAcknowledged(true);
    setIsMuted(true);
    audioVisualAlertManager.acknowledge(activePatientCode);
    if (onAcknowledge) {
      onAcknowledge();
    } else if (onConfirm) {
      onConfirm();
    }
  };

  const toggleMute = () => {
    const nextState = !isMuted;
    setIsMuted(nextState);
    if (!nextState && !acknowledged && isEmergency) {
      audioVisualAlertManager.playTone(activeEsi);
    }
  };

  if (!shouldRender) return null;

  const config = ESI_BANNER_CONFIG[activeEsi] ?? ESI_BANNER_CONFIG[2];
  const isEsi1 = activeEsi === 1;
  const isConfirmedState = acknowledged || isConfirmed;

  return (
    <aside
      role="alert"
      aria-live="assertive"
      className={cn(
        "relative overflow-hidden rounded-lg border-2 shadow-lg transition-all duration-300",
        config.cardBorder,
        config.cardBg,
        config.cardTextColor,
        !isConfirmedState && isEmergency && (isEsi1 ? "animate-pulse" : ""),
        className
      )}
    >
      {/* Thanh nhấp nháy trên đầu banner (Strobe bar) */}
      {!isConfirmedState && (
        <div className={cn("h-1.5 w-full", config.strobeGradient)} />
      )}

      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Khối thông tin ESI & Bệnh nhân */}
        <div className="flex items-start gap-3.5">
          {/* Icon cảnh báo / phân luồng */}
          <div
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-lg shadow-inner",
              config.iconBg,
              config.iconColor,
              !isConfirmedState && isEmergency && "animate-bounce"
            )}
          >
            {activeEsi === 1 ? (
              <AlertOctagon className="size-6 stroke-[2.5]" />
            ) : activeEsi === 2 ? (
              <AlertTriangle className="size-6 stroke-[2.5]" />
            ) : activeEsi === 3 ? (
              <Activity className="size-6 stroke-[2.5]" />
            ) : activeEsi === 4 ? (
              <Stethoscope className="size-6 stroke-[2.5]" />
            ) : (
              <ShieldCheck className="size-6 stroke-[2.5]" />
            )}
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-black uppercase tracking-wider shadow-sm",
                  config.badgeBg,
                  config.badgeTextColor
                )}
              >
                {isEmergency ? (
                  <BellRing className="size-3.5" />
                ) : (
                  <Clock className="size-3.5" />
                )}
                {config.badgeText}
              </span>

              {isConfirmedState && (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-600/30 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                  <CheckCircle2 className="size-3" /> Đã xác nhận tiếp nhận
                </span>
              )}

              {detectedAt && (
                <span className="text-[11px] opacity-75">
                  Phát hiện lúc {detectedAt}
                </span>
              )}

              <span className="text-[11px] opacity-80 font-medium">
                · {config.targetTimeText}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-2">
              <h4 className="text-base font-bold tracking-tight text-white">
                {activePatientName}
              </h4>
              <span className="text-xs font-mono opacity-80">
                ({activePatientCode}
                {age !== undefined ? ` · ${age}T` : ""}
                {gender ? ` · ${gender}` : ""}
                {bedNumber ? ` · Giường: ${bedNumber}` : ""})
              </span>
            </div>

            <p className="text-xs font-medium text-slate-200 sm:text-sm">
              <strong className="font-semibold text-white">
                {isEmergency ? "Nguyên nhân kích hoạt: " : "Chỉ dấu phân loại: "}
              </strong>
              {activeAlertReason}
            </p>
          </div>
        </div>

        {/* Khối nút bấm thao tác (Action buttons) */}
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          {/* Nút bật/tắt chuông (chỉ xuất hiện với ESI 1 & 2) */}
          {isEmergency && (
            <button
              type="button"
              onClick={toggleMute}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                isMuted
                  ? "bg-white/10 text-white/70 hover:bg-white/20"
                  : "bg-red-500 text-white hover:bg-red-600"
              )}
              title={isMuted ? "Bật âm thanh cảnh báo" : "Tắt chuông cảnh báo (Mute siren)"}
            >
              {isMuted ? (
                <>
                  <VolumeX className="size-4" />
                  <span className="hidden sm:inline">Đã tắt chuông</span>
                </>
              ) : (
                <>
                  <Volume2 className="size-4 animate-pulse" />
                  <span className="hidden sm:inline">Tắt chuông</span>
                </>
              )}
            </button>
          )}

          {/* Nút xác nhận tiếp nhận / xác nhận xử lý */}
          {!isConfirmedState ? (
            isEmergency && !isDoctorActor ? (
              /* ESI 1-2: Khóa với Điều dưỡng, chỉ Bác sĩ mới được duyệt */
              <button
                type="button"
                disabled
                className="inline-flex items-center gap-1.5 rounded-md bg-white/20 px-3 py-1.5 text-xs font-semibold text-white/70 cursor-not-allowed border border-white/20 shadow-xs"
                title="Ca nguy kịch ESI 1-2 cần Bác sĩ trực tiếp phê duyệt"
              >
                <Lock className="size-3.5" />
                Bác sĩ duyệt ESI {activeEsi}
              </button>
            ) : isNurseActor ? (
              /* ESI 3, 4, 5: Cho phép Y tá xác nhận xử lý trực tiếp trong thẻ */
              <button
                type="button"
                onClick={handleAcknowledge}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-bold shadow-md transition-all active:scale-95",
                  activeEsi === 3
                    ? "bg-amber-400 text-amber-950 hover:bg-amber-300 ring-2 ring-amber-300/50"
                    : activeEsi === 4
                    ? "bg-teal-400 text-teal-950 hover:bg-teal-300 ring-2 ring-teal-300/50"
                    : "bg-blue-400 text-blue-950 hover:bg-blue-300 ring-2 ring-blue-300/50"
                )}
              >
                <CheckCircle2 className="size-4 text-emerald-800" />
                Y tá xác nhận xử lý
              </button>
            ) : (
              /* Bác sĩ: Duyệt & xử lý ca bệnh */
              <button
                type="button"
                onClick={handleAcknowledge}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-bold shadow transition-transform active:scale-95",
                  isEsi1
                    ? "bg-white text-red-950 hover:bg-red-100"
                    : isEmergency
                    ? "bg-white text-amber-950 hover:bg-amber-100"
                    : "bg-white text-slate-900 hover:bg-slate-100"
                )}
              >
                <CheckCircle2 className="size-4 text-emerald-600" />
                {isDoctorActor
                  ? isEmergency
                    ? "Bác sĩ duyệt & xác nhận xử lý"
                    : `Bác sĩ duyệt & xác nhận xử lý ESI ${activeEsi}`
                  : "Xác nhận xử lý (Acknowledge)"}
              </button>
            )
          ) : (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="size-3.5 text-emerald-400" />
              {isDoctorActor ? "Đã phê duyệt xử lý" : "Y tá đã xác nhận xử lý"}
            </span>
          )}

          {/* Nút mở hồ sơ */}
          {onViewDetails && (
            <button
              type="button"
              onClick={onViewDetails}
              className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/15"
            >
              Chi tiết
              <ChevronRight className="size-3.5" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
