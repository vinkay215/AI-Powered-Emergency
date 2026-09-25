"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { AuthUser } from "@/lib/auth";
import { getPostLoginPath } from "@/lib/auth";
import { useAuthStore } from "@/stores/useAuthStore";

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login: (identifier: string, password: string, nextPath?: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: ReactNode;
  initialUser?: AuthUser | null;
}) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [loading, setLoading] = useState(initialUser === null);
  const router = useRouter();
  const setStoredAuth = useAuthStore((state) => state.setAuth);
  const clearStoredAuth = useAuthStore((state) => state.clearAuth);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        const data = (await res.json()) as { user: AuthUser | null };
        if (!cancelled) {
          setUser(data.user);
          if (data.user) setStoredAuth(data.user);
          else clearStoredAuth();
        }
      } catch {
        if (!cancelled) {
          setUser(null);
          clearStoredAuth();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clearStoredAuth, setStoredAuth]);

  const login = useCallback(
    async (identifier: string, password: string, nextPath?: string) => {
      let res: Response;
      try {
        res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier, password }),
        });
      } catch {
        return { ok: false, error: "Không thể kết nối máy chủ đăng nhập" };
      }
      const data = (await res.json()) as {
        user?: AuthUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        return { ok: false, error: data.error ?? "Đăng nhập thất bại" };
      }
      setUser(data.user);
      setStoredAuth(data.user);
      const target = getPostLoginPath(data.user.role, nextPath);
      router.replace(target);
      router.refresh();
      return { ok: true };
    },
    [router, setStoredAuth]
  );

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Still clear client state if the API call fails
    } finally {
      setUser(null);
      clearStoredAuth();
      router.replace("/login");
      router.refresh();
    }
  }, [clearStoredAuth, router]);

  const value = useMemo(
    () => ({ user, loading, login, logout }),
    [user, loading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
