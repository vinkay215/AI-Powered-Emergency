"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import type { AuthUser } from "@/lib/auth";
import { roleMeta } from "@/lib/mock-data";

export interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  user: AuthUser;
}

export function Header({ title, subtitle, actions, user }: HeaderProps) {
  const { logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const initial = user.name.trim().charAt(0).toUpperCase() || "U";

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[color-mix(in_oklab,var(--surface)_92%,transparent)] px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-md glass">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--teal)]">
            TriageFlow <span aria-hidden="true">·</span> {roleMeta[user.role].label}
          </p>
          <h1 className="truncate text-base font-semibold text-[var(--ink)] sm:text-xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-0.5 hidden truncate text-sm text-[var(--muted-ink)] lg:block">
              {subtitle}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden sm:block">{actions}</div>
          <div className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-full bg-[var(--mist)] text-sm font-semibold text-[var(--teal-deep)]">
              {initial}
            </span>
            <div className="hidden max-w-48 text-right md:block">
              <p className="truncate text-sm font-medium text-[var(--ink)]">{user.name}</p>
              <p className="truncate text-xs text-[var(--muted-ink)]">{user.email}</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
            aria-label="Đăng xuất"
          >
            <LogOut className="size-4" />
            <span className="hidden lg:inline">{loggingOut ? "Đang thoát" : "Đăng xuất"}</span>
          </Button>
        </div>
      </div>
      {actions ? <div className="mt-2 sm:hidden">{actions}</div> : null}
    </header>
  );
}
