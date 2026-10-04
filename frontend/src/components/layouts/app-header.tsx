"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "./mode-toggle";
import { Bell, Languages } from "lucide-react";
import { UserMenu } from "./user-menu";
import { LanguageDropdown } from "./language-dropdown";

type BreadcrumbSegment = {
  label: string;
  href?: string;
};

// Map của pathname prefix -> label để tạo breadcrumb
const SEGMENT_LABELS: Record<string, string> = {
  // Roles
  nurse: "Điều dưỡng",
  doctor: "Bác sĩ",
  manager: "Quản lý khoa",
  admin: "Quản trị",
  // Feature pages
  dashboard: "Bảng điều khiển",
  patients: "Bệnh nhân",
  new: "Tiếp nhận mới",
  queue: "Hàng đợi",
  beds: "Giường bệnh",
  triage: "Phân loại",
  cases: "Ca bệnh",
  ai: "AI / XAI",
  performance: "Hiệu suất",
  alerts: "Cảnh báo",
  users: "Người dùng",
  roles: "Vai trò",
  resources: "Tài nguyên",
  "ai-models": "AI Models",
  audit: "Audit Logs",
  monitoring: "Giám sát",
  settings: "Cài đặt",
  "queue-config": "Cấu hình hàng đợi",
  "ed-stays": "Lần vào ED",
  grid: "Lưới giường",
};

function buildBreadcrumbs(pathname: string): BreadcrumbSegment[] {
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: BreadcrumbSegment[] = [];

  let accPath = "";
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    accPath += `/${seg}`;

    // Skip dynamic segments (UUIDs/IDs)
    if (seg.match(/^[0-9a-f-]{10,}$/) || seg.match(/^\[/)) {
      crumbs.push({ label: "Chi tiết" });
      continue;
    }

    const label = SEGMENT_LABELS[seg] ?? seg;
    const isLast = i === segments.length - 1;

    crumbs.push({
      label,
      href: isLast ? undefined : accPath,
    });
  }

  return crumbs;
}

type AppHeaderProps = React.HTMLAttributes<HTMLElement> & {
  fixed?: boolean;
  title?: string;
};

export function AppHeader({ className, fixed, title, children, ...props }: AppHeaderProps) {
  const [offset, setOffset] = useState(0);
  const pathname = usePathname();
  const breadcrumbs = buildBreadcrumbs(pathname);

  useEffect(() => {
    const onScroll = () => {
      setOffset(document.documentElement.scrollTop || document.body.scrollTop);
    };
    document.addEventListener("scroll", onScroll, { passive: true });
    return () => document.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "z-50 shrink-0 border-b bg-card transition-[box-shadow]",
        fixed && "sticky top-0",
        offset > 10 && fixed ? "shadow-sm" : "shadow-none",
        className
      )}
      {...props}
    >
      <div className="mx-auto flex w-full max-w-360 items-center justify-between gap-6 px-4 py-2 sm:px-6">
      <div className="flex min-w-0 items-center gap-4">
      <SidebarTrigger className="[&_svg]:size-5!" />
      <Separator orientation="vertical" className="hidden h-4! self-center sm:block" />

      <span className="min-w-0 flex-1 truncate text-sm font-medium sm:hidden">
        {title ?? breadcrumbs.at(-1)?.label}
      </span>

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="hidden min-w-0 flex-1 items-center sm:flex">
        <ol className="flex items-center gap-1 text-sm text-muted-foreground">
          {breadcrumbs.map((crumb, index) => (
            <li key={index} className="flex items-center gap-1">
              {index > 0 && (
                <span className="mx-1 text-muted-foreground/50">/</span>
              )}
              {crumb.href ? (
                <Link
                  href={crumb.href}
                  className="hover:text-foreground transition-colors truncate max-w-[120px]"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-foreground font-medium truncate max-w-[180px]">
                  {title ?? crumb.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      </div>

      {/* Right side actions */}
      <div className="ml-auto flex items-center gap-1.5">
        <div className="hidden sm:contents">{children}</div>
        <Button type="button" variant="ghost" size="icon-lg" aria-label="Thông báo">
          <Bell className="size-4" />
        </Button>
        <ModeToggle />
        <LanguageDropdown
          trigger={
            <Button type="button" variant="ghost" size="icon-lg" aria-label="Đổi ngôn ngữ">
              <Languages className="size-4" />
            </Button>
          }
        />
        <UserMenu />
      </div>
      </div>
    </header>
  );
}
