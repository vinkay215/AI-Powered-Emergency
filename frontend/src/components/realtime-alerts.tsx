"use client";

import { Toaster, toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  useRealtimeEvent,
  useSocketConnection,
} from "@/lib/hooks/useWebSocket";
import {
  REALTIME_EVENTS,
  classifyAlert,
  describePrediction,
  type AlertEventPayload,
  type PredictionReadyPayload,
} from "@/lib/realtime/events";
import { queryKeys } from "@/services/queries";

/**
 * Lớp cảnh báo realtime tập trung, mount một lần trong root layout.
 *
 * - `alert:new` → toast (ESI 1–2 hiển thị dạng error nổi bật, dedupe theo id)
 * - `ai:prediction_ready` → toast success cho điều dưỡng/bác sĩ
 * - `queue:updated` / `bed:updated` → invalidate cache TanStack Query
 *
 * Trước đây từng page tự gắn listener + toast riêng (không có `<Toaster/>`
 * nên toast không bao giờ hiển thị). Nay mọi role nhận cảnh báo giống nhau
 * từ một kết nối duy nhất.
 */
export function RealtimeAlerts() {
  const queryClient = useQueryClient();

  // Mount một lần ở root layout: giữ kết nối socket.io dùng chung sống
  // xuyên suốt app (ref-count = 1) để mọi `useRealtimeEvent` có socket.
  useSocketConnection();

  useRealtimeEvent<AlertEventPayload>(REALTIME_EVENTS.alertNew, (payload) => {
    const alert = classifyAlert(payload);
    if (!alert) return;

    if (alert.severity === "critical") {
      toast.error(alert.title, {
        id: alert.id,
        description: alert.description,
        duration: 10_000,
      });
    } else {
      toast.warning(alert.title, {
        id: alert.id,
        description: alert.description,
      });
    }
    void queryClient.invalidateQueries();
  });

  useRealtimeEvent<PredictionReadyPayload>(
    REALTIME_EVENTS.predictionReady,
    (payload) => {
      const target = payload?.stayId ?? payload?.visitId ?? "unknown";
      toast.success("Có kết quả phân loại AI", {
        id: `prediction-${target}`,
        description: describePrediction(payload),
      });
      void queryClient.invalidateQueries();
    }
  );

  useRealtimeEvent(REALTIME_EVENTS.queueUpdated, () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.queue });
  });

  useRealtimeEvent(REALTIME_EVENTS.bedUpdated, () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.beds });
  });

  return <Toaster position="top-right" richColors closeButton />;
}
