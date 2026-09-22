"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Socket } from "socket.io-client";
import {
  acquireSocket,
  getConnectionStatus,
  getSocket,
  releaseSocket,
  subscribeConnectionStatus,
  subscribeSocket,
  type ConnectionStatus,
} from "@/lib/realtime/socket-client";

/**
 * Kết nối WebSocket dùng chung (một socket.io duy nhất cho toàn app,
 * xem `@/lib/realtime/socket-client`). Backend chưa có WS endpoint nên
 * socket tự retry với backoff; trạng thái phản ánh kết nối thật.
 *
 * Toàn bộ trạng thái (socket instance + connection status) đọc qua
 * `useSyncExternalStore` từ store module, tránh setState đồng bộ trong
 * effect (gây cascading render) theo khuyến cáo của React.
 */

/** Snapshot socket instance dùng chung (null khi chưa được tạo). */
export function useSocket(): Socket | null {
  return useSyncExternalStore(subscribeSocket, getSocket, getSocket);
}

/** Trạng thái kết nối realtime, dùng cho indicator trên Header. */
export function useConnectionStatus(): ConnectionStatus {
  return useSyncExternalStore(
    subscribeConnectionStatus,
    getConnectionStatus,
    getConnectionStatus
  );
}

/**
 * Đăng ký một consumer cho socket dùng chung (ref-counting): acquire khi
 * mount, release khi unmount. Chỉ tạo side-effect lên external store nên
 * không setState trong effect.
 */
export function useSocketConnection(): void {
  useEffect(() => {
    acquireSocket();
    return () => {
      releaseSocket();
    };
  }, []);
}

/**
 * Hook tương thích ngược: giữ kết nối sống và trả về socket + isConnected.
 */
export function useWebSocket(): { socket: Socket | null; isConnected: boolean } {
  useSocketConnection();
  const socket = useSocket();
  const status = useConnectionStatus();
  return { socket, isConnected: status === "connected" };
}

/**
 * Đăng ký lắng nghe một sự kiện realtime. Handler luôn được gọi với bản
 * mới nhất (qua ref cập nhật trong effect) nên không cần đưa vào
 * dependency array.
 */
export function useRealtimeEvent<T = unknown>(
  event: string,
  handler: (payload: T) => void
) {
  const socket = useSocket();
  const handlerRef = useRef(handler);

  // Cập nhật ref trong effect (không phải trong render) để luôn gọi handler
  // mới nhất mà không phải subscribe lại mỗi lần render.
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!socket) return;
    const listener = (payload: T) => handlerRef.current(payload);
    socket.on(event, listener);
    return () => {
      socket.off(event, listener);
    };
  }, [socket, event]);
}
