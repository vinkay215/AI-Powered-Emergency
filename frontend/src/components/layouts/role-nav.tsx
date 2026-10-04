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
        { href: "/nurse/bang-dieu-khien", label: "Bảng điều khiển", icon: LayoutDashboard },
        { href: "/nurse/tiep-nhan", label: "Tiếp nhận BN mới", icon: ClipboardPlus },
        { href: "/nurse/hang-doi", label: "Hàng đợi chờ", icon: ListOrdered },
        { href: "/nurse/giuong", label: "Quản lý giường", icon: BedDouble },
        { href: "/nurse/benh-nhan", label: "Danh sách bệnh nhân", icon: ClipboardList },
      ],
    },
  ],
  doctor: [
    {
      title: "Lâm sàng",
      items: [
        { href: "/doctor/bang-dieu-khien", label: "Hàng đợi ưu tiên", icon: LayoutDashboard },
        { href: "/doctor/ca-benh", label: "Danh sách ca bệnh", icon: Stethoscope },
        { href: "/doctor/ho-tro-ai", label: "AI / XAI", icon: Brain },
        { href: "/doctor/giuong", label: "Gán giường", icon: BedDouble },
      ],
    },
  ],
  manager: [
    {
      title: "Quản lý",
      items: [
        { href: "/manager/bang-dieu-khien", label: "Tổng quan KPI", icon: BarChart3 },
        { href: "/manager/hang-doi", label: "Hàng đợi ED", icon: ListOrdered },
        { href: "/manager/giuong", label: "Lưới giường", icon: BedDouble },
        { href: "/manager/hieu-suat", label: "Hiệu suất ED", icon: Activity },
        { href: "/manager/canh-bao", label: "Cảnh báo", icon: AlertTriangle },
      ],
    },
  ],
  admin: [
    {
      title: "Quản trị",
      items: [
        { href: "/admin/bang-dieu-khien", label: "Tổng quan hệ thống", icon: LayoutDashboard },
        { href: "/admin/nguoi-dung", label: "Quản lý người dùng", icon: Users },
        { href: "/admin/vai-tro", label: "Vai trò & Quyền", icon: Shield },
        { href: "/admin/tai-nguyen", label: "Tài nguyên ED", icon: Database },
      ],
    },
    {
      title: "Hệ thống",
      items: [
        { href: "/admin/mo-hinh-ai", label: "AI Models", icon: Brain },
        { href: "/admin/nhat-ky", label: "Audit Logs", icon: ScrollText },
        { href: "/admin/giam-sat", label: "Giám sát", icon: MonitorDot },
        { href: "/admin/cai-dat", label: "Cài đặt", icon: Settings },
      ],
    },
  ],
};

export function getActiveNavHref(pathname: string, items: NavLink[]): string | null {
  const current = pathname.replace(/\/+$/, "") || "/";

  const contextualParent =
    current.startsWith("/nurse/phan-loai/") || current.startsWith("/nurse/luot-cap-cuu/")
      ? "/nurse/hang-doi"
      : current.startsWith("/doctor/luot-cap-cuu/")
        ? "/doctor/bang-dieu-khien"
        : null;
  if (contextualParent && items.some((item) => item.href === contextualParent)) {
    return contextualParent;
  }

  // 1. Ưu tiên cao nhất: Exact match chính xác URL hiện tại
  const exactMatch = items.find((item) => {
    const itemPath = item.href.replace(/\/+$/, "") || "/";
    return current === itemPath;
  });
  if (exactMatch) {
    return exactMatch.href;
  }

  // 2. Ưu tiên thứ hai: Sub-route match (chỉ áp dụng cho các trang con thực sự thuộc cùng module)
  // Bỏ qua trang gốc hoặc dashboard để tránh match nhầm toàn bộ trang khác
  const prefixMatches = items.filter((item) => {
    const itemPath = item.href.replace(/\/+$/, "") || "/";
    if (itemPath === "/" || itemPath.endsWith("/bang-dieu-khien")) {
      return false;
    }
    return current.startsWith(`${itemPath}/`);
  });

  if (prefixMatches.length > 0) {
    // Nếu có nhiều route cùng prefix, chọn route cụ thể nhất.
    // chọn route cụ thể và dài nhất (most specific match)
    prefixMatches.sort((a, b) => b.href.length - a.href.length);
    return prefixMatches[0].href;
  }

  return null;
}

function NavGroupSection({
  group,
  activeHref,
}: {
  group: NavGroup;
  activeHref: string | null;
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="text-sidebar-foreground/50 tracking-wider uppercase">
        {group.title}
      </SidebarGroupLabel>
      <SidebarMenu>
        {group.items.map((item) => {
          const isActive = item.href === activeHref;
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
  const pathname = usePathname();
  const groups = ROLE_NAV[role] ?? [];
  const allItems = groups.flatMap((group) => group.items);
  const activeHref = getActiveNavHref(pathname, allItems);

  return (
    <>
      {groups.map((group) => (
        <NavGroupSection
          key={group.title}
          group={group}
          activeHref={activeHref}
        />
      ))}
    </>
  );
}
