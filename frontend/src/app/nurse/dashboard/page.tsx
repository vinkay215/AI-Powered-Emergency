"use client";

import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { useBeds } from "@/lib/bed-store";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Search, Bell, HeartPulse, AlertTriangle, Clock, UserCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { WaitTimeBadge } from "@/components/wait-time-badge";
import { BedBadge } from "@/components/bed-badge";

export default function NurseDashboard() {
  const { patients, currentEsi } = useBeds();
  const [activeTab, setActiveTab] = useState<string>("all");

  const waitingPatients = patients.filter(
    (p) => p.status === "intake" || p.status === "awaiting_review"
  );

  const esi1Count = waitingPatients.filter((p) => currentEsi(p) === 1).length;
  const esi2Count = waitingPatients.filter((p) => currentEsi(p) === 2).length;
  const esi3Count = waitingPatients.filter((p) => currentEsi(p) === 3).length;
  const esi45Count = waitingPatients.filter((p) => {
    const esi = currentEsi(p);
    return esi === 4 || esi === 5;
  }).length;

  const filteredPatients = waitingPatients.filter((p) => {
    const esi = currentEsi(p);
    if (activeTab === "all") return true;
    if (activeTab === "esi1") return esi === 1;
    if (activeTab === "esi2") return esi === 2;
    if (activeTab === "esi3") return esi === 3;
    if (activeTab === "esi45") return esi === 4 || esi === 5;
    return true;
  });

  return (
    <AppShell
      role="nurse"
      title="Danh sách bệnh nhân"
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Danh sách bệnh nhân</h1>
          <p className="mt-1 text-sm text-slate-500">
            Theo dõi và quản lý bệnh nhân cấp cứu theo mức độ ưu tiên
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm kiếm bệnh nhân (tên, mã, ...)"
              className="h-10 w-full min-w-[300px] rounded-full border border-slate-200 bg-white pl-9 pr-4 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <button className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">
            <Bell className="size-5" />
            <span className="absolute right-2 top-2 size-2 rounded-full bg-red-500 ring-2 ring-white"></span>
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-4 rounded-xl border border-red-100 bg-red-50/50 p-4 shadow-sm">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-500">
            <HeartPulse className="size-6" />
          </div>
          <div>
            <h3 className="font-bold text-red-600">ESI 1</h3>
            <p className="text-xs text-red-600/80">{esi1Count} bệnh nhân</p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-xl border-orange-100 bg-orange-50/50 p-4 shadow-sm">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-500">
            <AlertTriangle className="size-6" />
          </div>
          <div>
            <h3 className="font-bold text-orange-600">ESI 2</h3>
            <p className="text-xs text-orange-600/80">{esi2Count} bệnh nhân</p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-xl border-yellow-100 bg-yellow-50/50 p-4 shadow-sm">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-yellow-100 text-yellow-600">
            <Clock className="size-6" />
          </div>
          <div>
            <h3 className="font-bold text-yellow-600">ESI 3</h3>
            <p className="text-xs text-yellow-600/80">{esi3Count} bệnh nhân</p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-xl border-emerald-100 bg-emerald-50/50 p-4 shadow-sm">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <UserCheck className="size-6" />
          </div>
          <div>
            <h3 className="font-bold text-emerald-600">ESI 4-5</h3>
            <p className="text-xs text-emerald-600/80">{esi45Count} bệnh nhân</p>
          </div>
        </div>
      </div>

      <div className="mb-4 flex gap-6 border-b border-slate-200 text-sm font-medium">
        <button
          onClick={() => setActiveTab("all")}
          className={cn(
            "border-b-2 pb-3 transition-colors",
            activeTab === "all" ? "border-blue-500 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
          )}
        >
          Tất cả ({waitingPatients.length})
        </button>
        <button
          onClick={() => setActiveTab("esi1")}
          className={cn(
            "border-b-2 pb-3 transition-colors",
            activeTab === "esi1" ? "border-blue-500 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
          )}
        >
          ESI 1 ({esi1Count})
        </button>
        <button
          onClick={() => setActiveTab("esi2")}
          className={cn(
            "border-b-2 pb-3 transition-colors",
            activeTab === "esi2" ? "border-blue-500 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
          )}
        >
          ESI 2 ({esi2Count})
        </button>
        <button
          onClick={() => setActiveTab("esi3")}
          className={cn(
            "border-b-2 pb-3 transition-colors",
            activeTab === "esi3" ? "border-blue-500 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
          )}
        >
          ESI 3 ({esi3Count})
        </button>
        <button
          onClick={() => setActiveTab("esi45")}
          className={cn(
            "border-b-2 pb-3 transition-colors",
            activeTab === "esi45" ? "border-blue-500 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
          )}
        >
          ESI 4-5 ({esi45Count})
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-4 font-semibold">Bệnh nhân</th>
                <th className="px-6 py-4 font-semibold">Lý do khám</th>
                <th className="px-6 py-4 font-semibold text-center">TG chờ</th>
                <th className="px-6 py-4 font-semibold text-center">Giường</th>
                <th className="px-6 py-4 font-semibold text-center">ESI</th>
                <th className="px-6 py-4 font-semibold text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPatients.map((p) => {
                const esi = currentEsi(p);
                // Simulated wait time based on patient info for demo
                const waitMinutes = p.vitals?.hr ? p.vitals.hr % 30 + 5 : 15;
                
                return (
                  <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                          <UserCheck className="size-5" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-500">
                            {p.visitId} · {p.age}t · {p.sex === "M" ? "Nam" : "Nữ"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-700">
                      {p.chiefComplaint || "—"}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <WaitTimeBadge esi={esi || 3} waitMinutes={waitMinutes} />
                    </td>
                    <td className="px-6 py-4 text-center">
                      <BedBadge bedId={p.assignedBedId} compact />
                    </td>
                    <td className="px-6 py-4 text-center">
                      {esi ? (
                        <EsiBadge level={esi} />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/nurse/ed-stays/${p.id}/triage`}
                        className="inline-flex items-center justify-center rounded bg-blue-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-600 transition-colors"
                      >
                        Xem
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {filteredPatients.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-sm text-slate-500"
                  >
                    Không có bệnh nhân nào trong danh sách.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 bg-white px-6 py-4">
          <p className="text-xs text-slate-500">
            Hiển thị {filteredPatients.length} / {waitingPatients.length} bệnh nhân
          </p>
          <div className="flex items-center gap-1">
            <button className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-400 hover:bg-slate-50">&lt;</button>
            <button className="flex h-7 w-7 items-center justify-center rounded bg-blue-500 text-white font-medium">1</button>
            <button className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium">2</button>
            <button className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-50">&gt;</button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
