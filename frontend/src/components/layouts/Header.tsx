"use client";

import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import {
  BackendStatusPill,
  RealtimeStatusPill,
} from "@/components/status-indicators";
import { LogOut, Menu, X } from "lucide-react";
import { useState } from "react";

export interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

/**
 * Premium glassmorphic header used across the app.
 * Includes a mobile hamburger toggle, user info and logout button.
 */
export function Header({ title, subtitle, actions }: HeaderProps) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[color-mix(in_oklab,var(--surface)_92%,transparent)] backdrop-blur-md pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-[100rem] items-center justify-between gap-4 px-4 sm:h-16">
        {/* Left: title group */}
        <div className="flex items-center gap-3 min-w-0">
          {/* Mobile menu toggle (placeholder — sidebar is hidden on mobile) */}
          <button
            type="button"
            className="md:hidden flex items-center justify-center rounded-md p-1.5 text-[var(--muted-ink)] hover:text-[var(--ink)] transition-colors"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>

          <div className="flex flex-col min-w-0">
            <h1 className="text-sm font-semibold text-[var(--ink)] sm:text-lg truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--muted-ink)] line-clamp-1 sm:text-sm">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Right: system status + actions + user + logout */}
        <div className="flex items-center gap-3 shrink-0">
          <RealtimeStatusPill />
          <BackendStatusPill />
          {actions}
          {user && (
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium text-[var(--ink)]">{user.name ?? "—"}</p>
              <p className="text-xs text-[var(--muted-ink)] truncate max-w-[12rem]">{user.email}</p>
            </div>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void logout()}
            aria-label="Đổi vai trò"
            className="gap-1.5"
          >
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Đổi vai trò</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
