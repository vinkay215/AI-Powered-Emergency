"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";

export interface NavItemProps {
  href: string;
  label: string;
  icon?: React.ReactNode;
  onNavigate?: () => void;
}

/**
 * Navigation item used inside the Sidebar.
 * Highlights active route with a subtle teal indicator bar.
 */
export function NavItem({ href, label, icon, onNavigate }: NavItemProps) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(href + "/");

  return (
    <Link
      href={href}
      title={label || undefined}
      onClick={onNavigate}
      className={cn(
        "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
        "hover:bg-[color-mix(in_oklab,var(--teal)_8%,transparent)]",
        isActive
          ? "bg-[color-mix(in_oklab,var(--teal)_12%,transparent)] text-[var(--teal)]"
          : "text-[var(--muted-ink)]",
        !label && "justify-center px-0"
      )}
    >
      {isActive && (
        <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-[var(--teal)]" />
      )}
      {icon && <span className="shrink-0">{icon}</span>}
      {label && <span className="truncate">{label}</span>}
    </Link>
  );
}
