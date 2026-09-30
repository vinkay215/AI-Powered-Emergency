"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Header } from "@/components/layouts/Header";
import { Sidebar } from "@/components/layouts/Sidebar";
import { PageContainer } from "@/components/layouts/PageContainer";
import type { UserRole } from "@/types";

/**
 * Unified application shell for authenticated pages.
 * Flat HIS chrome: white header/sidebar over gray workspace.
 */
export function AppShell({
  role,
  title,
  subtitle,
  children,
  actions,
}: {
  role: UserRole;
  title: string;
  subtitle?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const toggleMobile = useCallback(() => setMobileOpen((o) => !o), []);

  return (
    <div className="clinical-surface min-h-full min-h-dvh pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <Header
        title={title}
        subtitle={subtitle}
        actions={actions}
        menuOpen={mobileOpen}
        onMenuToggle={toggleMobile}
      />
      <div className="relative flex min-h-[calc(100vh-3.5rem)]">
        <Sidebar
          role={role}
          mobileOpen={mobileOpen}
          onMobileClose={closeMobile}
        />
        <main className="flex-1 overflow-y-auto">
          <PageContainer>{children}</PageContainer>
        </main>
      </div>
    </div>
  );
}
