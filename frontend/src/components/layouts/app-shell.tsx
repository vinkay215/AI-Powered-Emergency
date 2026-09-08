"use client";

import Link from "next/link";
import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";
import { roleMeta } from "@/lib/mock-data";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";

const WORKSPACE_LINKS: UserRole[] = ["admin", "nurse", "doctor", "manager"];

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
  const meta = roleMeta[role];
  const { user, logout } = useAuth();
  const isAdmin = user?.role === "admin";

  return (
    <div className="min-h-full clinical-surface pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[color-mix(in_oklab,var(--surface)_92%,transparent)] pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-start justify-between gap-3 px-3 py-3 sm:items-center sm:gap-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--teal)] sm:text-[11px] sm:tracking-[0.16em]">
              TriageFlow · {meta.label}
            </p>
            <h1 className="mt-0.5 font-[family-name:var(--font-display)] text-base font-semibold leading-snug text-[var(--ink)] sm:truncate sm:text-xl">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-0.5 line-clamp-2 text-xs text-[var(--muted-ink)] sm:truncate sm:text-sm">
                {subtitle}
              </p>
            ) : null}
            {user ? (
              <p className="mt-1 truncate text-xs text-[var(--muted-ink)] sm:hidden">
                {user.name}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
            {actions ? <div className="hidden sm:block">{actions}</div> : null}
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-[var(--ink)]">
                {user?.name ?? "—"}
              </p>
              <p className="max-w-[12rem] truncate text-xs text-[var(--muted-ink)]">
                {user?.email}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-10 min-w-10 touch-manipulation sm:min-h-7"
              onClick={() => void logout()}
              aria-label="Đăng xuất"
            >
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </Button>
          </div>
        </div>

        {actions ? (
          <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-3 pb-3 sm:hidden">
            <div className="flex w-full min-w-0 gap-2 [&_button]:min-h-11 [&_button]:flex-1 [&_button]:touch-manipulation">
              {actions}
            </div>
          </div>
        ) : null}

        <nav className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-3 pb-3 sm:px-6">
          {isAdmin
            ? WORKSPACE_LINKS.map((r) => (
                <Link
                  key={r}
                  href={roleMeta[r].href}
                  className={cn(
                    "inline-flex min-h-9 shrink-0 items-center rounded-lg px-3 py-2 text-sm font-medium transition touch-manipulation",
                    r === role
                      ? "bg-[var(--teal)] text-white"
                      : "bg-white text-[var(--muted-ink)] ring-1 ring-[var(--line)] hover:text-[var(--ink)]"
                  )}
                >
                  {roleMeta[r].label}
                </Link>
              ))
            : (
              <Link
                href={meta.href}
                className="inline-flex min-h-9 items-center rounded-lg bg-[var(--teal)] px-3 py-2 text-sm font-medium text-white transition touch-manipulation"
              >
                {meta.label}
              </Link>
            )}
        </nav>
      </header>

      <div className="mx-auto max-w-7xl animate-rise px-3 py-4 sm:px-6 sm:py-6">
        {children}
      </div>
    </div>
  );
}
