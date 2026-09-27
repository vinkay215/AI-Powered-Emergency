"use client";

import { cn } from "@/lib/utils";
import { useConnectionStatus } from "@/lib/hooks/useWebSocket";
import { useApiHealth } from "@/services/queries";

const STATUS_BASE =
  "inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--muted-ink)]";

/** Compact realtime status (dot + label). */
export function RealtimeStatusPill() {
  const status = useConnectionStatus();
  const connected = status === "connected";

  return (
    <span
      className={STATUS_BASE}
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
              : "bg-[var(--muted-ink)]/40"
        )}
      />
      <span>
        {connected ? "Realtime" : status === "connecting" ? "Đang kết nối" : "WS offline"}
      </span>
    </span>
  );
}

/** Compact backend API status (dot + label). */
export function BackendStatusPill() {
  const { data, isError, isFetching } = useApiHealth();
  const online = Boolean(data) && !isError;

  return (
    <span
      className={cn(
        STATUS_BASE,
        !online && "text-[var(--urgent)]"
      )}
      title={
        online
          ? "Backend API sẵn sàng"
          : "Backend API không khả dụng"
      }
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          online ? "bg-emerald-500" : "bg-red-400",
          isFetching && "animate-pulse"
        )}
      />
      <span>{online ? "API" : "API offline"}</span>
    </span>
  );
}
