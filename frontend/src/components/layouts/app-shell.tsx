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
    <SidebarProvider className="flex h-svh max-h-svh w-full min-w-0 overflow-hidden">
      <AppSidebar role={role} />
      <SidebarInset className="flex h-svh min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <AppHeader fixed title={title}>
          {headerActions}
        </AppHeader>
        <main className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
          <div className="mx-auto flex w-full min-w-0 max-w-360 flex-col gap-6 px-4 py-6 sm:px-6">
            {subtitle && (
              <p className="-mt-2 text-sm text-muted-foreground">{subtitle}</p>
            )}
            {children}
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
