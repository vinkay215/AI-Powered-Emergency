import { Header } from "@/components/layouts/Header";
import { Sidebar } from "@/components/layouts/Sidebar";
import { PageContainer } from "@/components/layouts/PageContainer";
import type { UserRole } from "@/types";
import type { ReactNode } from "react";

/**
 * Unified application shell for all authenticated pages.
 *
 * Provides:
 *  - Sticky glassmorphic **Header** (title, subtitle, actions, user info, logout)
 *  - Role-based **Sidebar** navigation (collapsible on desktop, hidden on mobile)
 *  - Centered **PageContainer** main content area
 *
 * Usage:
 * ```tsx
 * <AppShell role="nurse" title="Tiếp nhận & Phân loại">
 *   <YourPageContent />
 * </AppShell>
 * ```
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
  return (
    <div className="min-h-full min-h-dvh clinical-surface pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <Header title={title} subtitle={subtitle} actions={actions} />
      <div className="flex min-h-[calc(100vh-4rem)]">
        <Sidebar role={role} />
        <main className="flex-1 overflow-y-auto">
          <PageContainer>{children}</PageContainer>
        </main>
      </div>
    </div>
  );
}
