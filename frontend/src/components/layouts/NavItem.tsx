"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";

export interface NavItemProps {
  href: string;
  label: string;
  icon?: React.ReactNode;
}

/**
 * Navigation item used inside the Sidebar.
 * Highlights active route.
 */
export function NavItem({ href, label, icon }: NavItemProps) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      className={cn(
        "flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition",
        isActive
          ? "bg-[var(--teal)] text-white"
          : "text-[var(--muted-ink)] hover:bg-[color-mix(in_oklab,var(--surface)_90%,transparent)]"
      )}
    >
      {icon && <span className="size-4">{icon}</span>}
      {label}
    </Link>
  );
}
