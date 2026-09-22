"use client";

import { cn } from "@/lib/utils";
import { useConnectionStatus } from "@/lib/hooks/useWebSocket";
import { useApiHealth } from "@/services/queries";

const PILL_BASE =
  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium";

/**
 * Trạng thái kết nối WebSocket realtime (dùng chung một socket, xem
 * `@/lib/realtime/socket-client`). Khi WS chưa có (backend chưa bật),
 * dữ liệu vẫn được cập nhật nhờ polling của TanStack Query.
 */
export function RealtimeStatusPill() {
  const status = useConnectionStatus();
  const connected = status === "connected";

  return (
    <span
      className={cn(
        PILL_BASE,
        connected
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-[var(--line)] bg-[var(--mist)] text-[var(--muted-ink)]"
      )}
      title={
        connected
          ? "Realtime đang kết nối"
          : "Realtime chưa kết nối — dữ liệu cập nhật bằng polling"
      }
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          connected
            ? "bg-emerald-500"
            : status === "connecting"
              ? "animate-pulse bg-amber-400"
              : "bg-[var(--muted-ink)]/50"
        )}
      />
      <span className="hidden sm:inline">
        {connected
          ? "Realtime"
          : status === "connecting"
            ? "Đang kết nối"
            : "WS offline"}
      </span>
    </span>
  );
}

/** Trạng thái backend REST API qua health check (TanStack Query polling). */
export function BackendStatusPill() {
  const { data, isError, isFetching } = useApiHealth();
  const online = Boolean(data) && !isError;

  return (
    <span
      className={cn(
        PILL_BASE,
        online
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-red-200 bg-red-50 text-[var(--urgent)]"
      )}
      title={
        online
          ? "Backend API sẵn sàng"
          : "Backend API không khả dụng — UI đang chạy dữ liệu prototype"
      }
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          online ? "bg-emerald-500" : "bg-red-400",
          isFetching && "animate-pulse"
        )}
      />
      <span className="hidden sm:inline">{online ? "API" : "API offline"}</span>
    </span>
  );
}
