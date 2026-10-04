import type { ReactNode } from "react";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./app-sidebar";
import { AppHeader } from "./app-header";
import type { UserRole } from "@/types";

/**
 * Unified application shell for all authenticated pages.
 * Uses shadcn-admin layout pattern:
 *   - AppSidebar (collapsible, role-based, icon tooltips)
 *   - SidebarInset with AppHeader (breadcrumb, fixed sticky)
 *   - Main content area
 */
export function AppShell({
  role,
  title,
  subtitle,
  children,
  headerActions,
}: {
  role: UserRole;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  headerActions?: ReactNode;
}) {
  return (
    <SidebarProvider className="flex h-full w-full min-w-0">
      <AppSidebar role={role} />
      <SidebarInset className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <AppHeader fixed title={title}>
          {headerActions}
        </AppHeader>
        <main className="mx-auto flex w-full min-w-0 max-w-360 flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
          {subtitle && (
            <p className="-mt-2 text-sm text-muted-foreground">{subtitle}</p>
          )}
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
