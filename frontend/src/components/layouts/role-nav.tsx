"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { UserRole } from "@/types";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  BedDouble,
  ClipboardList,
  Stethoscope,
  BarChart3,
  Settings,
  Activity,
  Shield,
  ClipboardPlus,
  AlertTriangle,
  ListOrdered,
  Brain,
  ScrollText,
  Database,
  MonitorDot,
} from "lucide-react";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

export type NavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
};

export type NavGroup = {
  title: string;
  items: NavLink[];
};

const ROLE_NAV: Record<UserRole, NavGroup[]> = {
  nurse: [
    {
      title: "Làm việc",
      items: [
        { href: "/nurse/dashboard", label: "Bảng điều khiển", icon: LayoutDashboard },
        { href: "/nurse/patients/new", label: "Tiếp nhận BN mới", icon: ClipboardPlus },
        { href: "/nurse/queue", label: "Hàng đợi chờ", icon: ListOrdered },
        { href: "/nurse/beds", label: "Quản lý giường", icon: BedDouble },
        { href: "/nurse/patients", label: "Tìm bệnh nhân", icon: ClipboardList },
      ],
    },
  ],
  doctor: [
    {
      title: "Lâm sàng",
      items: [
        { href: "/doctor/dashboard", label: "Hàng đợi ưu tiên", icon: LayoutDashboard },
        { href: "/doctor/cases", label: "Danh sách ca bệnh", icon: Stethoscope },
        { href: "/doctor/ai", label: "AI / XAI", icon: Brain },
        { href: "/doctor/beds", label: "Gán giường", icon: BedDouble },
      ],
    },
  ],
  manager: [
    {
      title: "Quản lý",
      items: [
        { href: "/manager/dashboard", label: "Tổng quan KPI", icon: BarChart3 },
        { href: "/manager/queue", label: "Hàng đợi ED", icon: ListOrdered },
        { href: "/manager/beds", label: "Lưới giường", icon: BedDouble },
        { href: "/manager/performance", label: "Hiệu suất ED", icon: Activity },
        { href: "/manager/alerts", label: "Cảnh báo", icon: AlertTriangle },
      ],
    },
  ],
  admin: [
    {
      title: "Quản trị",
      items: [
        { href: "/admin/dashboard", label: "Tổng quan hệ thống", icon: LayoutDashboard },
        { href: "/admin/users", label: "Quản lý người dùng", icon: Users },
        { href: "/admin/roles", label: "Vai trò & Quyền", icon: Shield },
        { href: "/admin/resources", label: "Tài nguyên ED", icon: Database },
      ],
    },
    {
      title: "Hệ thống",
      items: [
        { href: "/admin/ai-models", label: "AI Models", icon: Brain },
        { href: "/admin/audit", label: "Audit Logs", icon: ScrollText },
        { href: "/admin/monitoring", label: "Giám sát", icon: MonitorDot },
        { href: "/admin/settings", label: "Cài đặt", icon: Settings },
      ],
    },
  ],
};

function NavGroupSection({ group }: { group: NavGroup }) {
  const pathname = usePathname();

  return (
    <SidebarGroup>
      <SidebarGroupLabel className="text-sidebar-foreground/50 tracking-wider uppercase">
        {group.title}
      </SidebarGroupLabel>
      <SidebarMenu>
        {group.items.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href));
          return (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={isActive}
                tooltip={item.label}
                className="data-active:bg-primary/10!"
              >
                <Link href={item.href}>
                  <item.icon />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-medium text-primary-foreground">
                      {item.badge}
                    </span>
                  )}
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}

export function RoleNavGroups({ role }: { role: UserRole }) {
  const groups = ROLE_NAV[role] ?? [];
  return (
    <>
      {groups.map((group) => (
        <NavGroupSection key={group.title} group={group} />
      ))}
    </>
  );
}
