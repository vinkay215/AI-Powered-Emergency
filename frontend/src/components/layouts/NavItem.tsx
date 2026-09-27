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

/** Sidebar link — active = soft blue fill (HIS). */
export function NavItem({ href, label, icon, onNavigate }: NavItemProps) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(href + "/");

  return (
    <Link
      href={href}
      title={label || undefined}
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
        "hover:bg-[var(--blue-soft)] hover:text-[var(--blue-deep)]",
        isActive
          ? "bg-[var(--blue-soft)] text-[var(--blue-deep)]"
          : "text-[var(--muted-ink)]",
        !label && "justify-center px-0"
      )}
    >
      {icon ? <span className="shrink-0">{icon}</span> : null}
      {label ? <span className="truncate">{label}</span> : null}
    </Link>
  );
}
