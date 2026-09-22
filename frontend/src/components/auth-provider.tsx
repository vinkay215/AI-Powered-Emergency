"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { ROLE_HOME, type AuthUser } from "@/lib/auth";
import {
  applyStoredMockRole,
  getMockAuthUser,
  subscribeMockAuth,
  switchMockRole,
} from "@/lib/mock-auth";
import type { UserRole } from "@/types";

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  logout: () => Promise<void>;
  switchRole: (role: UserRole) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * AUTH TẠM BỎ (chưa cài backend auth / JWT key): provider chỉ cấp user demo
 * theo vai trò chọn ở màn hình /login (xem `@/lib/mock-auth`).
 *
 * Khi cài lại auth thật: khôi phục `src/proxy.ts`, `src/app/api/auth/*`,
 * `src/components/auth/ProtectedRoute.tsx` (git history) và thay phần mock
 * bên dưới bằng flow fetch `/api/auth/me` + `login(identifier, password)`.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const user = useSyncExternalStore(
    subscribeMockAuth,
    getMockAuthUser,
    getMockAuthUser
  );
  const router = useRouter();

  // Áp vai trò đã chọn từ localStorage sau hydrate. Cập nhật external store
  // (không phải React state) nên không vi phạm quy tắc hook React 19.
  useEffect(() => {
    applyStoredMockRole();
  }, []);

  const switchRole = useCallback(
    (role: UserRole) => {
      switchMockRole(role);
      router.replace(ROLE_HOME[role]);
      router.refresh();
    },
    [router]
  );

  const logout = useCallback(async () => {
    router.replace("/login");
    router.refresh();
  }, [router]);

  const value = useMemo(
    () => ({ user, loading: false, logout, switchRole }),
    [user, logout, switchRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
