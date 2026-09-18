"use client";

import { AppShell } from "@/components/layouts/app-shell";
import { useBeds } from "@/lib/bed-store";
import { cn } from "@/lib/utils";
import { EsiBadge } from "@/components/esi-badge";
import { ArrowLeft, BedDouble } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function ManagerBedsGrid() {
  const { beds } = useBeds();

  return (
    <AppShell
      role="manager"
      title="Sơ đồ Giường (Realtime)"
      subtitle="Quản lý Khoa · Trạng thái giường cấp cứu"
    >
      <div className="mb-4">
        <Link href="/manager/dashboard" className={cn(buttonVariants({ variant: "ghost" }), "pl-0 hover:bg-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Quay lại Tổng quan
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {beds.map((bed) => {
          const isOccupied = bed.status === "occupied";
          
          return (
            <div
              key={bed.id}
              className={cn(
                "relative flex min-h-[140px] flex-col overflow-hidden rounded-2xl border p-4 transition-all",
                isOccupied
                  ? "border-[var(--teal)] bg-[var(--mist)] shadow-sm"
                  : "border-[var(--line)] bg-white/50"
              )}
            >
              <div className="flex items-start justify-between">
                <span className="font-display font-bold text-[var(--ink)]">
                  {bed.id}
                </span>
                {isOccupied && bed.esi ? (
                  <EsiBadge level={bed.esi} compact />
                ) : (
                  <div className={cn(
                    "rounded-full p-1.5",
                    isOccupied ? "bg-[var(--teal)]/10 text-[var(--teal)]" : "bg-gray-100 text-gray-400"
                  )}>
                    <BedDouble className="h-4 w-4" />
                  </div>
                )}
              </div>
              
              <div className="mt-auto pt-4">
                {isOccupied ? (
                  <div>
                    <p className="font-medium text-[var(--ink)] line-clamp-1 text-sm">
                      {bed.patientName}
                    </p>
                    <p className="text-xs text-[var(--muted-ink)] mt-0.5">
                      {bed.patientId}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm font-medium text-[var(--teal)]">Trống</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
