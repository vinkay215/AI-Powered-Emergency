import { io, type Socket } from "socket.io-client";

export type ConnectionStatus = "connecting" | "connected" | "disconnected";

const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8000";

/**
 * Socket.io singleton dùng chung cho toàn ứng dụng.
 *
 * Trước đây mỗi page tự tạo một kết nối (3 page = 3 socket). Module này gộp
 * lại thành một socket duy nhất với ref-counting: component nào cần realtime
 * thì `acquireSocket()`, unmount thì `releaseSocket()`; socket chỉ ngắt khi
 * không còn consumer nào.
 *
 * Backend hiện chưa có WS endpoint — socket.io tự retry với backoff
 * (reconnectionDelayMax 15s) và UI hiển thị trạng thái "disconnected" thay
 * vì crash. Khi backend bật WS, layer này hoạt động mà không cần sửa UI.
 */
let socket: Socket | null = null;
let refCount = 0;
let status: ConnectionStatus = "disconnected";
const listeners = new Set<(next: ConnectionStatus) => void>();
const socketListeners = new Set<() => void>();

function setStatus(next: ConnectionStatus) {
  status = next;
  listeners.forEach((listener) => listener(next));
}

function notifySocketChange() {
  socketListeners.forEach((listener) => listener());
}

function ensureSocket(): Socket {
  if (socket) return socket;
  socket = io(WS_URL, {
    path: "/ws/socket.io",
    transports: ["websocket"],
    autoConnect: false,
    reconnection: true,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 15_000,
  });
  socket.on("connect", () => setStatus("connected"));
  socket.on("disconnect", () => setStatus("disconnected"));
  socket.on("connect_error", () => setStatus("disconnected"));
  notifySocketChange();
  return socket;
}

/** Đăng ký một consumer và trả về socket dùng chung (tự connect nếu cần). */
export function acquireSocket(): Socket {
  const instance = ensureSocket();
  refCount += 1;
  if (!instance.connected) {
    setStatus("connecting");
    instance.connect();
  }
  return instance;
}

/** Giải phóng một consumer; socket chỉ disconnect khi refCount về 0. */
export function releaseSocket() {
  refCount = Math.max(0, refCount - 1);
  if (refCount === 0 && socket) {
    socket.disconnect();
    setStatus("disconnected");
  }
}

export function subscribeConnectionStatus(
  listener: (next: ConnectionStatus) => void
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getConnectionStatus(): ConnectionStatus {
  return status;
}

/**
 * Snapshot socket instance cho `useSyncExternalStore`. Tham chiếu ổn định
 * (singleton) nên không gây re-render thừa.
 */
export function getSocket(): Socket | null {
  return socket;
}

/** Đăng ký lắng nghe khi socket instance được tạo/huỷ. */
export function subscribeSocket(listener: () => void): () => void {
  socketListeners.add(listener);
  return () => {
    socketListeners.delete(listener);
  };
}

/** Chỉ dùng cho test — reset toàn bộ trạng thái module. */
export function resetSocketForTests() {
  socket?.removeAllListeners();
  socket?.disconnect();
  socket = null;
  refCount = 0;
  listeners.clear();
  socketListeners.clear();
  status = "disconnected";
}
