"use client";

import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import {
  BackendStatusPill,
  RealtimeStatusPill,
} from "@/components/status-indicators";
import { LogOut, Menu, X } from "lucide-react";

export interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  menuOpen?: boolean;
  onMenuToggle?: () => void;
}

/** Compact HIS top bar: menu, page title, status dots, user, logout. */
export function Header({
  title,
  subtitle,
  actions,
  menuOpen = false,
  onMenuToggle,
}: HeaderProps) {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-white pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-12 max-w-[100rem] items-center justify-between gap-3 px-3 sm:h-14 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            className="flex items-center justify-center rounded-md p-1.5 text-[var(--muted-ink)] transition-colors hover:bg-[var(--mist)] hover:text-[var(--ink)] md:hidden"
            onClick={onMenuToggle}
            aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-[var(--ink)] sm:text-base">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--muted-ink)] sm:text-xs">
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 sm:flex">
            <RealtimeStatusPill />
            <BackendStatusPill />
          </div>
          {actions}
          {user ? (
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-[var(--ink)]">{user.name ?? "—"}</p>
              <p className="max-w-[11rem] truncate font-mono text-[10px] text-[var(--muted-ink)]">
                {user.email}
              </p>
            </div>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void logout()}
            aria-label="Đăng xuất"
            className="h-8 gap-1.5 px-2.5"
          >
            <LogOut className="size-3.5" />
            <span className="hidden sm:inline">Đăng xuất</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
