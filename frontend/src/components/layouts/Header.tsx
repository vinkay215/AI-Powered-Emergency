import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { LogOut, Menu } from "lucide-react";
import { useUIStore } from "@/stores/useUIStore";

export interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

/**
 * Premium glassmorphic header used across the app.
 */
export function Header({ title, subtitle, actions }: HeaderProps) {
  const { user, logout } = useAuth();
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[color-mix(in_oklab,var(--surface)_92%,transparent)] backdrop-blur-md pt-[env(safe-area-inset-top)] pb-2 px-4 glass">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <div className="flex flex-col">
          <button
            type="button"
            className="mb-1 hidden w-fit md:inline-flex"
            onClick={toggleSidebar}
            aria-label="Thu gọn hoặc mở thanh điều hướng"
          >
            <Menu className="size-5" />
          </button>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--teal)]">
            TriageFlow
          </p>
          <h1 className="text-base font-semibold text-[var(--ink)] sm:text-xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[var(--muted-ink)] line-clamp-2 sm:text-sm">
              {subtitle}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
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
            aria-label="Đăng xuất"
          >
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Đăng xuất</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
