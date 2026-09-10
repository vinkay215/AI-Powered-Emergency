import { ClipboardPlus, LayoutDashboard, LineChart, Shield, Stethoscope } from "lucide-react";
import { roleMeta } from "@/lib/mock-data";
import { NavItem } from "./NavItem";
import type { UserRole } from "@/types";

export interface SidebarProps {
  role: UserRole;
}

const ROLE_ICONS = {
  admin: Shield,
  nurse: ClipboardPlus,
  doctor: Stethoscope,
  manager: LineChart,
} satisfies Record<UserRole, typeof Shield>;

export function Sidebar({ role }: SidebarProps) {
  const links: UserRole[] =
    role === "admin" ? ["admin", "nurse", "doctor", "manager"] : [role];

  return (
    <aside className="shrink-0 border-b border-[var(--line)] bg-[color-mix(in_oklab,var(--surface)_96%,transparent)] backdrop-blur-md md:w-64 md:border-b-0 md:border-r">
      <div className="hidden items-center gap-2 px-5 pb-2 pt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted-ink)] md:flex">
        <LayoutDashboard className="size-4" />
        Điều hướng
      </div>
      <nav
        className="flex gap-1 overflow-x-auto p-2 md:flex-col md:overflow-visible md:p-4 md:pt-2"
        aria-label="Điều hướng theo vai trò"
      >
        {links.map((itemRole) => {
          const Icon = ROLE_ICONS[itemRole];
          return (
            <NavItem
              key={itemRole}
              href={roleMeta[itemRole].href}
              label={roleMeta[itemRole].label}
              icon={<Icon className="size-4" />}
            />
          );
        })}
      </nav>
    </aside>
  );
}
