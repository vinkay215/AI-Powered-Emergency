"use client";

import { cn } from "@/lib/utils";
import { NavItem } from "./NavItem";
import type { UserRole } from "@/types";
import {
  Activity,
  BedDouble,
  ClipboardList,
  LayoutDashboard,
  Settings,
  Stethoscope,
  Users,
  BarChart3,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";

type NavLink = {
  href: string;
  label: string;
  icon: React.ReactNode;
};

const ROLE_NAV: Record<UserRole, NavLink[]> = {
  nurse: [
    { href: "/nurse/dashboard", label: "Bảng điều khiển", icon: <LayoutDashboard className="size-4" /> },
    { href: "/nurse/patients/new", label: "Tiếp nhận BN mới", icon: <Users className="size-4" /> },
    { href: "/nurse/patients/search", label: "Tìm bệnh nhân", icon: <ClipboardList className="size-4" /> },
    { href: "/nurse/beds", label: "Quản lý giường", icon: <BedDouble className="size-4" /> },
  ],
  doctor: [
    { href: "/doctor/dashboard", label: "Hàng đợi ưu tiên", icon: <LayoutDashboard className="size-4" /> },
    { href: "/doctor/dashboard", label: "Danh sách ca", icon: <Stethoscope className="size-4" /> },
  ],
  manager: [
    { href: "/manager/dashboard", label: "Tổng quan KPI", icon: <BarChart3 className="size-4" /> },
    { href: "/manager/beds/grid", label: "Lưới giường", icon: <BedDouble className="size-4" /> },
  ],
  admin: [
    { href: "/admin/queue-config", label: "Cấu hình hàng đợi", icon: <Settings className="size-4" /> },
  ],
};

export interface SidebarProps {
  role: UserRole;
}

/**
 * Reusable sidebar with role‑based navigation links.
 * Uses glassmorphism styling. Collapsible on desktop, hidden on mobile.
 */
export function Sidebar({ role }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const links = ROLE_NAV[role] ?? [];

  return (
    <aside
      className={cn(
        "hidden shrink-0 md:flex flex-col border-r border-[var(--line)]",
        "bg-[color-mix(in_oklab,var(--surface)_96%,transparent)] backdrop-blur-md",
        "min-h-[calc(100vh-4rem)] transition-[width] duration-300 ease-in-out",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Brand mini */}
      <div className={cn(
        "flex items-center gap-2 border-b border-[var(--line)] px-4 py-3",
        collapsed && "justify-center px-2"
      )}>
        <Activity className="size-5 text-[var(--teal)] shrink-0" />
        {!collapsed && (
          <span className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--teal)]">
            TriageFlow
          </span>
        )}
      </div>

      {/* Nav links */}
      <nav className="flex flex-col gap-1 p-3 flex-1">
        {links.map((link) => (
          <NavItem
            key={link.href + link.label}
            href={link.href}
            label={collapsed ? "" : link.label}
            icon={link.icon}
          />
        ))}
      </nav>

      {/* Collapse toggle */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex items-center justify-center border-t border-[var(--line)] py-3 text-[var(--muted-ink)] hover:text-[var(--ink)] transition-colors"
        aria-label={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
      >
        {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
      </button>
    </aside>
  );
}
