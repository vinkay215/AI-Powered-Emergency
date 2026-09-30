/**
 * Contract sự kiện realtime giữa backend và frontend.
 *
 * Tên sự kiện phải khớp với backend khi WS endpoint được triển khai.
 * Payload để optional toàn bộ vì backend chưa phát sự kiện nào — frontend
 * phải chịu được payload thiếu trường thay vì crash.
 */
export const REALTIME_EVENTS = {
  alertNew: "alert:new",
  predictionReady: "ai:prediction_ready",
  queueUpdated: "queue:updated",
  bedUpdated: "bed:updated",
} as const;

export type RealtimeEventName =
  (typeof REALTIME_EVENTS)[keyof typeof REALTIME_EVENTS];

export type AlertSeverity = "critical" | "high" | "warning" | "info";

export type AlertEventPayload = {
  visitId?: string;
  patientId?: string;
  esi?: number;
  title?: string;
  message?: string;
  severity?: AlertSeverity;
};

export type PredictionReadyPayload = {
  stayId?: string;
  visitId?: string;
  esi?: number;
  confidence?: number;
};

export type ClassifiedAlert = {
  /** Id ổn định để sonner dedupe khi backend phát lặp cùng một ca. */
  id: string;
  severity: "critical" | "warning";
  title: string;
  description?: string;
};

/** ESI 1–2 là ca nguy kịch theo đặc tả — luôn cần cảnh báo nổi bật. */
export function isCriticalEsi(esi: unknown): boolean {
  return typeof esi === "number" && Number.isFinite(esi) && esi <= 2;
}

/**
 * Phân loại payload `alert:new` thành toast hiển thị. Trả về `null` khi
 * payload rỗng để bỏ qua sự kiện không có nội dung.
 */
export function classifyAlert(
  payload: AlertEventPayload | undefined | null
): ClassifiedAlert | null {
  if (!payload) return null;

  const { visitId, patientId, esi, title, message, severity } = payload;
  const hasContent =
    Boolean(title) || Boolean(message) || typeof esi === "number" || Boolean(severity);
  if (!hasContent) return null;

  const id = `alert-${visitId ?? patientId ?? title ?? "unknown"}`;

  if (severity === "critical" || isCriticalEsi(esi)) {
    return {
      id,
      severity: "critical",
      title:
        title ??
        `CẢNH BÁO NGUY KỊCH · Ca bệnh ESI ${esi ?? "?"} vào hàng đợi`,
      description: message ?? "Bác sĩ cần đánh giá ngay",
    };
  }

  return {
    id,
    severity: "warning",
    title:
      title ??
      (typeof esi === "number"
        ? `Cảnh báo ca bệnh ESI ${esi}`
        : "Cảnh báo mới từ hệ thống"),
    description: message,
  };
}

/** Mô tả ngắn cho toast `ai:prediction_ready`. */
export function describePrediction(
  payload: PredictionReadyPayload | undefined | null
): string | undefined {
  if (!payload) return undefined;
  const target = payload.stayId ?? payload.visitId;
  const parts = [
    target ? `Ca ${target}` : null,
    typeof payload.esi === "number" ? `ESI ${payload.esi}` : null,
    typeof payload.confidence === "number"
      ? `độ tin cậy ${(payload.confidence * 100).toFixed(0)}%`
      : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : undefined;
}
