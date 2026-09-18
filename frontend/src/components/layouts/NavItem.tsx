"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export interface NavItemProps {
  href: string;
  label: string;
  icon?: React.ReactNode;
}

/**
 * Navigation item used inside the Sidebar.
 * Highlights active route or hash fragment.
 */
export function NavItem({ href, label, icon }: NavItemProps) {
  const pathname = usePathname();
  const [activeHash, setActiveHash] = useState("");

  useEffect(() => {
    const onHashChange = () => setActiveHash(window.location.hash);
    onHashChange();
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [pathname]); // Depend on pathname so it updates on route change

  // Compare href with current path + hash
  // e.g., if href is "/nurse", it matches if pathname === "/nurse" and activeHash === ""
  // if href is "/nurse#queue", it matches if pathname === "/nurse" and activeHash === "#queue"
  const fullPath = activeHash ? `${pathname}${activeHash}` : pathname;
  const isActive = fullPath === href;

  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition",
        isActive
          ? "bg-[var(--teal)] text-white"
          : "text-[var(--muted-ink)] hover:bg-[color-mix(in_oklab,var(--surface)_90%,transparent)]"
      )}
    >
      {icon && <span className="size-4 flex-shrink-0">{icon}</span>}
      <span>{label}</span>
    </Link>
  );
}
