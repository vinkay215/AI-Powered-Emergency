"use client";

import { useEffect, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { Header } from "@/components/layouts/Header";
import { PageContainer } from "@/components/layouts/PageContainer";
import { Sidebar } from "@/components/layouts/Sidebar";
import { Button } from "@/components/ui/button";
import { canAccessRoute, ROLE_HOME } from "@/lib/auth";

const WORKSPACE_META = [
  {
    prefix: "/admin",
    title: "Admin · Khoa Cấp cứu",
    subtitle: "Nhân sự ED · BN trong ca · giường cấp cứu · disposition",
  },
  {
    prefix: "/nurse",
    title: "Tiếp nhận bệnh nhân ED",
    subtitle: "Ca sáng · Khoa Cấp cứu · Tiếp nhận & triage",
  },
  {
    prefix: "/doctor",
    title: "Hàng đợi & xác nhận ESI",
    subtitle: "Khoa Cấp cứu · AI hỗ trợ quyết định — bác sĩ xác nhận",
  },
  {
    prefix: "/manager",
    title: "Giám sát điều phối ED",
    subtitle: "Queue · Giường cấp cứu · ESI · Thống kê ca trực trong khoa",
  },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const workspace = WORKSPACE_META.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const allowed = user && workspace ? canAccessRoute(user.role, pathname) : false;

  useEffect(() => {
    if (!workspace || loading) return;

    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (!allowed) {
      router.replace(ROLE_HOME[user.role]);
    }
  }, [allowed, loading, pathname, router, user, workspace]);

  if (!workspace) {
    return children;
  }

  if (loading || !user || !allowed) {
    return <AppShellLoading />;
  }

  return (
    <div className="flex min-h-full min-h-dvh flex-1 flex-col clinical-surface">
      <Header
        title={workspace.title}
        subtitle={workspace.subtitle}
        actions={workspace.prefix === "/nurse" ? <NurseHeaderAction /> : undefined}
        user={user}
      />
      <div className="flex flex-1 flex-col md:flex-row">
        <Sidebar role={user.role} />
        <main className="min-w-0 flex-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <PageContainer>{children}</PageContainer>
        </main>
      </div>
    </div>
  );
}

function NurseHeaderAction() {
  return (
    <Button size="lg" className="min-h-11 touch-manipulation">
      <Plus data-icon="inline-start" />
      Bệnh nhân mới
    </Button>
  );
}

function AppShellLoading() {
  return (
    <div
      className="flex min-h-full min-h-dvh flex-1 flex-col clinical-surface"
      aria-busy="true"
      aria-label="Đang tải không gian làm việc"
    >
      <div className="h-20 animate-pulse border-b border-[var(--line)] bg-white/70" />
      <div className="flex flex-1">
        <div className="hidden w-64 animate-pulse border-r border-[var(--line)] bg-white/50 md:block" />
        <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
          <div className="h-32 animate-pulse rounded-2xl border border-[var(--line)] bg-white/70" />
        </div>
      </div>
    </div>
  );
}
