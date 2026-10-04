"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { useAuthStore } from "@/stores/useAuthStore";
import type { UserRole } from "@/types";

export function ProtectedRoute({ children, allowedRoles }: { children: ReactNode; allowedRoles?: UserRole[] }) {
  const { user, loading } = useAuth();
  const setAuth = useAuthStore((state) => state.setAuth);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (user) setAuth(user);
    if (!loading && !user) router.replace(`/dang-nhap?next=${encodeURIComponent(pathname)}`);
    if (!loading && user && allowedRoles && !allowedRoles.includes(user.role)) router.replace("/khong-co-quyen");
  }, [allowedRoles, loading, pathname, router, setAuth, user]);

  if (loading || !user || (allowedRoles && !allowedRoles.includes(user.role))) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Đang kiểm tra quyền truy cập...</div>;
  }
  return <>{children}</>;
}
