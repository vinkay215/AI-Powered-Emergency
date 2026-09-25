import { STAFF_DIRECTORY, type AuthUser } from "@/lib/auth";
import type { UserRole } from "@/types";

/**
 * Auth demo tạm thời (auth thật chưa được cài đặt — chưa có backend auth /
 * JWT key). Người dùng chọn vai trò ở màn hình /login, lựa chọn được lưu
 * localStorage và dùng lại khi vào app.
 *
 * Store module này được đọc bằng `useSyncExternalStore` (xem AuthProvider)
 * nên tuân thủ quy tắc hook của React 19: không setState trong effect.
 */

export const MOCK_ROLE_STORAGE_KEY = "triage_mock_role";

const VALID_ROLES: readonly UserRole[] = ["admin", "nurse", "doctor", "manager"];

function readStoredRole(): UserRole {
  if (typeof window === "undefined") return "admin";
  const raw = window.localStorage.getItem(MOCK_ROLE_STORAGE_KEY);
  return VALID_ROLES.includes(raw as UserRole) ? (raw as UserRole) : "admin";
}

export function mockUserForRole(role: UserRole): AuthUser {
  return STAFF_DIRECTORY.find((u) => u.role === role) ?? STAFF_DIRECTORY[0];
}

// --- External store (dùng với useSyncExternalStore) ---

type MockAuthState = { role: UserRole; user: AuthUser };

// Khởi tạo luôn là admin để server/client render khớp nhau (tránh hydration
// mismatch); vai trò đã lưu được áp sau hydrate qua `applyStoredMockRole`.
let state: MockAuthState = { role: "admin", user: mockUserForRole("admin") };
const listeners = new Set<() => void>();

function setState(next: MockAuthState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeMockAuth(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Snapshot user demo hiện tại (tham chiếu ổn định tới khi đổi vai trò). */
export function getMockAuthUser(): AuthUser {
  return state.user;
}

/** Chuyển vai trò demo: lưu localStorage và cập nhật store. */
export function switchMockRole(role: UserRole): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(MOCK_ROLE_STORAGE_KEY, role);
  }
  setState({ role, user: mockUserForRole(role) });
}

/** Xóa vai trò demo đã lưu và reset store (dùng khi đăng xuất / đổi phiên). */
export function clearMockAuth(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(MOCK_ROLE_STORAGE_KEY);
  }
  setState({ role: "admin", user: mockUserForRole("admin") });
}

/** Áp vai trò đã lưu từ localStorage (gọi một lần ở client sau hydrate). */
export function applyStoredMockRole(): void {
  const stored = readStoredRole();
  if (stored !== state.role) {
    setState({ role: stored, user: mockUserForRole(stored) });
  }
}
