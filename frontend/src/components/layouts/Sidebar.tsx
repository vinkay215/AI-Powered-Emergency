import { cn } from "@/lib/utils";
import { roleMeta } from "@/lib/mock-data";
import { NavItem } from "./NavItem";
import type { UserRole } from "@/types";

export interface SidebarProps {
  role: UserRole;
  className?: string;
}

/**
 * Reusable sidebar with role‑based navigation links.
 * Uses glassmorphism styling and collapses on small screens.
 */
export function Sidebar({ role, className }: SidebarProps) {
  const isAdmin = role === "admin";
  const links = isAdmin ? ["admin", "nurse", "doctor", "manager"] : [role];

  return (
    <aside className={cn("hidden shrink-0 md:block w-64 border-r border-[var(--line)] bg-[color-mix(in_oklab,var(--surface)_96%,transparent)] backdrop-blur-md", className)}>
      <nav className="flex flex-col gap-1 p-4">
        {links.map((r) => (
          <NavItem
            key={r}
            href={roleMeta[r as UserRole].href}
            label={roleMeta[r as UserRole].label}
          />
        ))}
      </nav>
    </aside>
  );
}
