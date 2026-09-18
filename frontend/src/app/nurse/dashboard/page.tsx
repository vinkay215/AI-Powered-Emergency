"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { useBeds } from "@/lib/bed-store";
import { useWebSocket } from "@/lib/hooks/useWebSocket";
import { toast } from "sonner";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { PlusCircle, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export default function NurseDashboard() {
  const { patients, currentEsi } = useBeds();
  const { isConnected, socket } = useWebSocket();
  const [mounted, setMounted] = useState(false);

  // Nurse typically sees patients they just triaged or are waiting
  const waitingPatients = patients.filter(
    (p) => p.status === "intake" || p.status === "awaiting_review"
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (socket) {
      socket.on('ai:prediction_ready', (data: { stayId: string, esi: number }) => {
        toast.success(`Có kết quả AI (ESI ${data.esi}) cho ca bệnh ${data.stayId}`);
        // In a real app with Zustand, we would update the store here
      });
    }
    return () => {
      if (socket) socket.off('ai:prediction_ready');
    };
  }, [socket]);

  if (!mounted) return null;

  return (
    <AppShell
      role="nurse"
      title="Tiếp nhận & Phân loại"
      subtitle="Điều dưỡng · Theo dõi ca đang chờ xử lý"
    >
      <div className="mb-6 flex gap-4">
        <Link href="/nurse/patients/new" className={cn(buttonVariants({ size: "lg" }), "bg-[var(--teal)] hover:bg-[var(--teal)]/90")}>
          <PlusCircle className="mr-2 h-5 w-5" />
          Tiếp nhận Bệnh nhân Mới
        </Link>
        <Link href="/nurse/patients/search" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
          <Search className="mr-2 h-5 w-5" />
          Tìm Bệnh nhân
        </Link>
      </div>

      <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-6">
        <header className="mb-4">
          <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
            Ca đang chờ tiếp nhận / xử lý
          </h2>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-[var(--ink)]">
            <thead className="bg-[var(--mist)] uppercase text-[var(--muted-ink)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Mã Ca / BN</th>
                <th className="px-4 py-3 font-semibold">Tình trạng</th>
                <th className="px-4 py-3 font-semibold text-center">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-center">ESI</th>
                <th className="px-4 py-3 font-semibold text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {waitingPatients.map((p) => {
                const esi = currentEsi(p);
                return (
                  <tr key={p.id} className="hover:bg-[var(--mist)]/50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-base">{p.name}</div>
                      <div className="text-xs text-[var(--muted-ink)]">{p.visitId}</div>
                    </td>
                    <td className="px-4 py-3 max-w-[200px] truncate">
                      {p.chiefComplaint || "Chưa có thông tin"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="rounded-full bg-blue-100 text-blue-800 px-2 py-1 text-xs font-semibold">
                        {p.status === "intake" ? "Đang tiếp nhận" : "Chờ Bác sĩ"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {esi ? (
                        <EsiBadge level={esi} compact />
                      ) : (
                        <span className="text-xs text-[var(--muted-ink)] animate-pulse">Đang phân tích...</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link 
                        href={`/nurse/ed-stays/${p.id}/triage`}
                        className="inline-flex h-8 items-center justify-center rounded-md border border-[var(--line)] bg-white px-3 text-xs font-medium text-[var(--ink)] shadow-sm hover:bg-[var(--mist)] focus-visible:outline-none"
                      >
                        Tiếp tục Triage
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {waitingPatients.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[var(--muted-ink)]">
                    Không có ca chờ tiếp nhận.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
