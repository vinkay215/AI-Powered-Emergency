"use client";

import { Fragment, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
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
  "bang-dieu-khien": "Bảng điều khiển",
  "benh-nhan": "Bệnh nhân",
  "tiep-nhan": "Tiếp nhận mới",
  "hang-doi": "Hàng đợi",
  giuong: "Giường bệnh",
  "phan-loai": "Phân loại",
  "luot-cap-cuu": "Lượt cấp cứu",
  "ca-benh": "Ca bệnh",
  "ho-tro-ai": "AI / XAI",
  "hieu-suat": "Hiệu suất",
  "canh-bao": "Cảnh báo",
  "nguoi-dung": "Người dùng",
  "vai-tro": "Vai trò",
  "tai-nguyen": "Tài nguyên",
  "mo-hinh-ai": "Mô hình AI",
  "nhat-ky": "Nhật ký kiểm toán",
  "giam-sat": "Giám sát",
  "cai-dat": "Cài đặt",
  "cau-hinh-hang-doi": "Cấu hình hàng đợi",
  "so-do": "Sơ đồ giường",
};

const ROLE_SEGMENTS = new Set(["nurse", "doctor", "manager", "admin"]);

function buildBreadcrumbs(pathname: string): BreadcrumbSegment[] {
  const allSegments = pathname.split("/").filter(Boolean);
  if (!allSegments.length) return [];

  // Exclude the role segment ("nurse", "doctor", "manager", "admin")
  // to avoid redundant breadcrumbs since user is already in that role context
  const hasRolePrefix = ROLE_SEGMENTS.has(allSegments[0]);
  const roleBase = hasRolePrefix ? `/${allSegments[0]}` : "";
  const segments = hasRolePrefix ? allSegments.slice(1) : allSegments;

  if (!segments.length) {
    return [{ label: "Bảng điều khiển", href: `${roleBase}/bang-dieu-khien` }];
  }

  const crumbs: BreadcrumbSegment[] = [];
  let accPath = roleBase;

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    accPath += `/${seg}`;

    // Mã nghiệp vụ và UUID là tham số động, không tạo link tới route cha không tồn tại.
    if (seg.match(/^[0-9a-f-]{10,}$/i) || seg.match(/^ED-/i) || seg.match(/^DEMO-ED-/i) || seg.match(/^\[/)) {
      crumbs.push({ label: seg.match(/^[0-9a-f-]{10,}$/i) ? "Chi tiết" : seg });
      continue;
    }

    const label = SEGMENT_LABELS[seg] ?? seg;
    const isLast = i === segments.length - 1;

    crumbs.push({
      label,
      href: isLast || ["phan-loai", "luot-cap-cuu"].includes(seg) ? undefined : accPath,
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
      <div className="mx-auto flex w-full max-w-360 items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          <SidebarTrigger className="-ml-1 text-muted-foreground hover:text-foreground" />
          <Separator orientation="vertical" className="mx-2 hidden h-4 sm:block" />

          {/* Mobile page title */}
          <span className="min-w-0 flex-1 truncate text-sm font-medium sm:hidden">
            {title ?? breadcrumbs.at(-1)?.label}
          </span>

          {/* Desktop Breadcrumb */}
          <Breadcrumb className="hidden min-w-0 flex-1 sm:block">
            <BreadcrumbList className="flex-nowrap text-sm">
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                const displayText = isLast ? (title ?? crumb.label) : crumb.label;

                return (
                  <Fragment key={index}>
                    {index > 0 && <BreadcrumbSeparator />}
                    <BreadcrumbItem className="min-w-0">
                      {crumb.href && !isLast ? (
                        <BreadcrumbLink asChild>
                          <Link
                            href={crumb.href}
                            className="max-w-[160px] truncate text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {displayText}
                          </Link>
                        </BreadcrumbLink>
                      ) : (
                        <BreadcrumbPage className="max-w-[260px] truncate font-medium text-foreground">
                          {displayText}
                        </BreadcrumbPage>
                      )}
                    </BreadcrumbItem>
                  </Fragment>
                );
              })}
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        {/* Right side actions */}
        <div className="ml-auto flex items-center gap-1.5">
          <div className="hidden sm:contents">{children}</div>
          <Button type="button" variant="ghost" size="icon" aria-label="Thông báo">
            <Bell className="size-4" />
          </Button>
          <ModeToggle />
          <LanguageDropdown
            trigger={
              <Button type="button" variant="ghost" size="icon" aria-label="Đổi ngôn ngữ">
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
