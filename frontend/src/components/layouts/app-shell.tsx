"use client";

import { Header } from "@/components/layouts/Header";
import { Sidebar } from "@/components/layouts/Sidebar";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";
import type { ReactNode } from "react";
import { useUIStore } from "@/stores/useUIStore";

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
  const isSidebarOpen = useUIStore((state) => state.isSidebarOpen);
  return (
    <div className="min-h-full clinical-surface pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <Header title={title} subtitle={subtitle} actions={actions} />
      <div className="flex">
        <Sidebar role={role} className={isSidebarOpen ? undefined : "md:hidden"} />
        <main className="flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
"use client";
