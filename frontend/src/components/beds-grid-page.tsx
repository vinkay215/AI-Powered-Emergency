"use client";

import Link from "next/link";
import { AppShell } from "@/components/layouts/app-shell";
import { PageHeader } from "@/components/layouts/PageHeader";
import { BedsGrid } from "@/components/beds-grid";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

const ROLE_META: Record<
  "nurse" | "doctor" | "manager",
  { home: string; subtitle: string; assignHref?: string }
> = {
  nurse: {
    home: "/nurse/dashboard",
    subtitle: "Điều dưỡng · Trạng thái giường Khoa Cấp cứu",
    assignHref: "/nurse/beds",
  },
  doctor: {
    home: "/doctor/dashboard",
    subtitle: "Bác sĩ · Trạng thái giường Khoa Cấp cứu",
  },
  manager: {
    home: "/manager/dashboard",
    subtitle: "Quản lý khoa · Trạng thái giường cấp cứu",
  },
};

export function BedsGridPage({
  role,
}: {
  role: Extract<UserRole, "nurse" | "doctor" | "manager">;
}) {
  const meta = ROLE_META[role];

  return (
    <AppShell role={role} title="Lưới giường" subtitle={meta.subtitle}>
      <PageHeader
        title="Sơ đồ giường ED (G01–G20)"
        subtitle="Nhấn giường để xem chi tiết bệnh nhân"
        actions={
          <>
            {meta.assignHref ? (
              <Link
                href={meta.assignHref}
                className={cn(buttonVariants({ size: "sm" }))}
              >
                Gán giường
              </Link>
            ) : null}
            <Link
              href={meta.home}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Về tổng quan
            </Link>
          </>
        }
      />

      <BedsGrid role={role} />
    </AppShell>
  );
}
