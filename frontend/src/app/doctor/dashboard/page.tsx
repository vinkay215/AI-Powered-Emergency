"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { BedBadge } from "@/components/bed-badge";
import { PatientCarePanel } from "@/components/patient-care-panel";
import { cn } from "@/lib/utils";
import { useBeds } from "@/lib/bed-store";
import { useWebSocket } from "@/lib/hooks/useWebSocket";
import { toast } from "sonner";
import Link from "next/link";
import { AlertCircle } from "lucide-react";

export default function DoctorDashboard() {
  const { activePatients, currentEsi } = useBeds();
  const { isConnected, socket } = useWebSocket();
  const [mounted, setMounted] = useState(false);

  // Sorting based on ESI level and wait minutes (Priority)
  const queue = activePatients
    .slice()
    .sort(
      (a, b) =>
        currentEsi(a) - currentEsi(b) || b.waitMinutes - a.waitMinutes
    );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (socket) {
      // Listen for critical alerts
      socket.on('alert:new', (data: { esi: number, patientId: string }) => {
        if (data.esi <= 2) {
          toast.error(`CẢNH BÁO TỚI BÁC SĨ: Ca bệnh ESI ${data.esi} mới được thêm vào hàng đợi!`, {
            icon: <AlertCircle className="text-red-500" />,
            duration: 10000,
          });
          // Note: Browser policy might block audio without user interaction
          try {
            const audio = new Audio('/alert.mp3'); 
            audio.play().catch(e => console.warn('Audio playback prevented:', e));
          } catch(e) {}
        }
      });
    }
    return () => {
      if (socket) socket.off('alert:new');
    };
  }, [socket]);

  if (!mounted) return null;

  return (
    <AppShell
      role="doctor"
      title="Hàng đợi ED (Realtime)"
      subtitle="Khoa Cấp cứu · Danh sách phân loại bệnh nhân"
    >
      <div className="mb-4 sm:mb-6">
        <PatientCarePanel
          title={`Trạng thái kết nối WS: ${isConnected ? '🟢 Đã kết nối' : '🔴 Mất kết nối'}`}
          showMap={false}
        />
      </div>

      <div className="grid gap-4 sm:gap-6">
        <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-3 sm:p-5">
          <header className="mb-3 flex items-end justify-between gap-2 sm:mb-4">
            <div className="min-w-0">
              <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
                Hàng đợi ưu tiên
              </h2>
              <p className="text-xs text-[var(--muted-ink)] sm:text-sm">
                Sắp xếp theo độ ưu tiên (ESI + thời gian chờ)
              </p>
            </div>
            <span className="shrink-0 text-sm font-medium text-[var(--teal)]">
              {queue.length} Bệnh nhân
            </span>
          </header>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[var(--ink)]">
              <thead className="bg-[var(--mist)] uppercase text-[var(--muted-ink)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Bệnh nhân</th>
                  <th className="px-4 py-3 font-semibold">Tình trạng / Triệu chứng</th>
                  <th className="px-4 py-3 font-semibold">TG Chờ</th>
                  <th className="px-4 py-3 font-semibold text-center">Giường</th>
                  <th className="px-4 py-3 font-semibold text-center">ESI (AI)</th>
                  <th className="px-4 py-3 font-semibold text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {queue.map((p) => {
                  const esi = currentEsi(p);
                  const isCritical = esi === 1 || esi === 2;
                  
                  return (
                    <tr 
                      key={p.id} 
                      className={cn(
                        "hover:bg-[var(--mist)]/50 transition-colors",
                        isCritical ? "bg-red-50/50" : ""
                      )}
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-base">
                          {p.name}
                        </div>
                        <div className="text-xs text-[var(--muted-ink)]">
                          {p.visitId} · {p.age} tuổi · {p.sex}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-[250px] truncate">
                        {p.chiefComplaint}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          "font-medium", 
                          p.waitMinutes > 30 ? "text-orange-500" : ""
                        )}>
                          {p.waitMinutes} phút
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <BedBadge bedId={p.bedId} compact />
                      </td>
                      <td className="px-4 py-3 text-center">
                         <div className={cn("inline-flex items-center justify-center", isCritical ? "animate-pulse" : "")}>
                           <EsiBadge level={esi} compact />
                         </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link 
                          href={`/doctor/ed-stays/${p.id}`}
                          className="inline-flex h-9 items-center justify-center rounded-md bg-[var(--teal)] px-4 py-2 text-sm font-medium text-white shadow hover:bg-[var(--teal)]/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        >
                          Khám & Xem XAI
                        </Link>
                      </td>
                    </tr>
                  );
                })}
                {queue.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--muted-ink)]">
                      Không có bệnh nhân trong hàng đợi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
