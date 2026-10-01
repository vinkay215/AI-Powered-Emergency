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
  UserPlus,
  Search,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { useState, type ReactNode } from "react";

type NavLink = {
  href: string;
  label: string;
  icon: ReactNode;
};

type NavSection = {
  title: string;
  items: NavLink[];
};

const AI_NAV_SECTION: NavSection = {
  title: "Trí tuệ nhân tạo",
  items: [
    {
      href: "/wireframes",
      label: "Wireframe AI & XAI",
      icon: <Sparkles className="size-4 text-amber-500" />,
    },
  ],
};

const ROLE_NAV: Record<UserRole, NavSection[]> = {
  nurse: [
    {
      title: "Tổng quan",
      items: [
        {
          href: "/nurse/dashboard",
          label: "Bảng điều khiển",
          icon: <LayoutDashboard className="size-4" />,
        },
      ],
    },
    {
      title: "Bệnh nhân",
      items: [
        {
          href: "/nurse/patients/new",
          label: "Tiếp nhận mới",
          icon: <UserPlus className="size-4" />,
        },
        {
          href: "/nurse/patients/search",
          label: "Tìm bệnh nhân",
          icon: <Search className="size-4" />,
        },
      ],
    },
    {
      title: "Giường",
      items: [
        {
          href: "/nurse/beds/grid",
          label: "Lưới giường",
          icon: <BedDouble className="size-4" />,
        },
      ],
    },
    AI_NAV_SECTION,
  ],
  doctor: [
    {
      title: "Lâm sàng",
      items: [
        {
          href: "/doctor/dashboard",
          label: "Hàng đợi ưu tiên",
          icon: <LayoutDashboard className="size-4" />,
        },
      ],
    },
    {
      title: "Giường",
      items: [
        {
          href: "/doctor/beds/grid",
          label: "Lưới giường",
          icon: <BedDouble className="size-4" />,
        },
      ],
    },
    AI_NAV_SECTION,
  ],
  manager: [
    {
      title: "Vận hành",
      items: [
        {
          href: "/manager/dashboard",
          label: "Tổng quan KPI",
          icon: <BarChart3 className="size-4" />,
        },
        {
          href: "/manager/beds/grid",
          label: "Lưới giường",
          icon: <BedDouble className="size-4" />,
        },
      ],
    },
    AI_NAV_SECTION,
  ],
  admin: [
    {
      title: "Hệ thống",
      items: [
        {
          href: "/admin",
          label: "Tổng quan",
          icon: <LayoutDashboard className="size-4" />,
        },
        {
          href: "/admin/queue-config",
          label: "Cấu hình hàng đợi",
          icon: <Settings className="size-4" />,
        },
      ],
    },
    AI_NAV_SECTION,
  ],
};

export interface SidebarProps {
  role: UserRole;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

function NavSections({
  sections,
  collapsed,
  onNavigate,
  keyPrefix = "",
}: {
  sections: NavSection[];
  collapsed?: boolean;
  onNavigate?: () => void;
  keyPrefix?: string;
}) {
  return (
    <nav className="flex flex-1 flex-col gap-4 overflow-y-auto p-2.5">
      {sections.map((section) => (
        <div key={`${keyPrefix}${section.title}`}>
          {!collapsed ? (
            <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-ink)]">
              {section.title}
            </p>
          ) : null}
          <div className="flex flex-col gap-0.5">
            {section.items.map((link) => (
              <NavItem
                key={`${keyPrefix}${link.href}-${link.label}`}
                href={link.href}
                label={collapsed ? "" : link.label}
                icon={link.icon}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

/** Role sidebar with grouped HIS navigation. */
export function Sidebar({
  role,
  mobileOpen = false,
  onMobileClose,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const sections = ROLE_NAV[role] ?? [];

  return (
    <>
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-[var(--line)] bg-white md:flex",
          "min-h-[calc(100vh-3.5rem)] transition-[width] duration-200 ease-out",
          collapsed ? "w-14" : "w-56"
        )}
      >
        <div
          className={cn(
            "flex items-center gap-2 border-b border-[var(--line)] px-3 py-2.5",
            collapsed && "justify-center px-2"
          )}
        >
          <Activity className="size-4 shrink-0 text-[var(--blue)]" />
          {!collapsed ? (
            <span className="text-xs font-semibold tracking-wide text-[var(--blue-deep)]">
              TriageFlow
            </span>
          ) : null}
        </div>

        <NavSections sections={sections} collapsed={collapsed} />

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-center justify-center border-t border-[var(--line)] py-2.5 text-[var(--muted-ink)] transition-colors hover:bg-[var(--mist)] hover:text-[var(--ink)]"
          aria-label={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="size-4" />
          ) : (
            <ChevronLeft className="size-4" />
          )}
        </button>
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          aria-label="Đóng menu"
          onClick={onMobileClose}
        />
      ) : null}

      <aside
        className={cn(
          "fixed bottom-0 left-0 top-12 z-50 flex w-56 flex-col border-r border-[var(--line)] bg-white sm:top-14",
          "transition-transform duration-200 ease-out md:hidden",
          mobileOpen ? "translate-x-0" : "pointer-events-none -translate-x-full"
        )}
        aria-hidden={!mobileOpen}
      >
        <div className="flex items-center gap-2 border-b border-[var(--line)] px-3 py-2.5">
          <Activity className="size-4 shrink-0 text-[var(--blue)]" />
          <span className="text-xs font-semibold tracking-wide text-[var(--blue-deep)]">
            TriageFlow
          </span>
        </div>

        <NavSections
          sections={sections}
          onNavigate={onMobileClose}
          keyPrefix="mobile-"
        />
      </aside>
    </>
  );
}
