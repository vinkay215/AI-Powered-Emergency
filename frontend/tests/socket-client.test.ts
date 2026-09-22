import { beforeEach, describe, expect, it, vi } from "vitest";

type Handler = (...args: unknown[]) => void;

// Mock socket.io-client: mỗi lần io() tạo một "socket" giả với connect/
// disconnect/on/off/removeAllListeners và cờ connected.
const connect = vi.fn();
const disconnect = vi.fn();
const removeAllListeners = vi.fn();
const handlers = new Map<string, Set<Handler>>();
let connectedFlag = false;

const fakeSocket = {
  connect,
  disconnect,
  removeAllListeners,
  get connected() {
    return connectedFlag;
  },
  on(event: string, handler: Handler) {
    if (!handlers.has(event)) handlers.set(event, new Set());
    handlers.get(event)!.add(handler);
    return fakeSocket;
  },
  off(event: string, handler: Handler) {
    handlers.get(event)?.delete(handler);
    return fakeSocket;
  },
};

vi.mock("socket.io-client", () => ({
  io: vi.fn(() => fakeSocket),
}));

import {
  acquireSocket,
  getConnectionStatus,
  releaseSocket,
  resetSocketForTests,
  subscribeConnectionStatus,
} from "@/lib/realtime/socket-client";

function emit(event: string, ...args: unknown[]) {
  handlers.get(event)?.forEach((handler) => handler(...args));
}

beforeEach(() => {
  resetSocketForTests();
  handlers.clear();
  connect.mockClear();
  disconnect.mockClear();
  removeAllListeners.mockClear();
  connectedFlag = false;
});

describe("socket-client singleton", () => {
  it("acquire lần đầu chuyển sang connecting và gọi connect", () => {
    acquireSocket();
    expect(connect).toHaveBeenCalledTimes(1);
    expect(getConnectionStatus()).toBe("connecting");
  });

  it("nhiều consumer dùng chung một socket (ref-counting)", () => {
    const first = acquireSocket();
    const second = acquireSocket();
    expect(first).toBe(second);
    // Đã connected=false nên cả hai lần đều gọi connect, nhưng chỉ 1 socket.
    expect(connect).toHaveBeenCalledTimes(2);

    // Release một lần chưa ngắt socket.
    releaseSocket();
    expect(disconnect).not.toHaveBeenCalled();
    // Release nốt thì ngắt.
    releaseSocket();
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(getConnectionStatus()).toBe("disconnected");
  });

  it("phát sự kiện connect cập nhật status và notify subscriber", () => {
    const listener = vi.fn();
    subscribeConnectionStatus(listener);
    acquireSocket();
    emit("connect");
    expect(getConnectionStatus()).toBe("connected");
    expect(listener).toHaveBeenCalledWith("connected");
  });

  it("unsubscribe ngừng nhận thông báo", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeConnectionStatus(listener);
    unsubscribe();
    acquireSocket();
    emit("connect");
    expect(listener).not.toHaveBeenCalled();
  });

  it("releaseSocket không âm refCount", () => {
    releaseSocket();
    releaseSocket();
    expect(getConnectionStatus()).toBe("disconnected");
  });
});
