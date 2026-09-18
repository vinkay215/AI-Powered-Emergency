import { cn } from "@/lib/utils";
import { NavItem } from "./NavItem";
import type { UserRole } from "@/types";
import { navigationConfig } from "@/lib/navigation";

export interface SidebarProps {
  role: UserRole;
  className?: string;
}

/**
 * Reusable sidebar with role‑based navigation links.
 * Uses glassmorphism styling and collapses on small screens.
 */
export function Sidebar({ role, className }: SidebarProps) {
  const navItems = navigationConfig[role] || [];

  return (
    <aside className={cn("hidden shrink-0 md:block w-64 border-r border-[var(--line)] bg-[color-mix(in_oklab,var(--surface)_96%,transparent)] backdrop-blur-md", className)}>
      <nav className="flex flex-col gap-1 p-4">
        {navItems.map((item, index) => (
          <NavItem
            key={index}
            href={item.href}
            label={item.label}
            icon={item.icon}
          />
        ))}
      </nav>
    </aside>
  );
}
