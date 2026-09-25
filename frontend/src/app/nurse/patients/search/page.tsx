"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { AppShell } from "@/components/layouts/app-shell";
import { EsiBadge } from "@/components/esi-badge";
import { Input } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { useBeds } from "@/lib/bed-store";
import { cn } from "@/lib/utils";
import { ED_VISIT_STATUS_LABELS, type EdVisitStatus } from "@/types";

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export default function NursePatientSearchPage() {
  const { patients, currentEsi, getPatientBed } = useBeds();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | EdVisitStatus>("all");

  const results = useMemo(() => {
    const q = normalize(query);
    return patients
      .filter((p) => (statusFilter === "all" ? true : p.status === statusFilter))
      .filter((p) => {
        if (!q) return true;
        const haystack = normalize(
          [p.name, p.id, p.visitId, p.chiefComplaint, p.bedId ?? ""].join(" ")
        );
        return haystack.includes(q);
      })
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }, [patients, query, statusFilter]);

  return (
    <AppShell
      role="nurse"
      title="Tìm bệnh nhân"
      subtitle="Điều dưỡng · Tra cứu theo tên, mã BN hoặc mã ca"
    >
      <section className="rounded-2xl border border-[var(--line)] bg-white/90 p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <label htmlFor="patient-search" className="text-sm font-medium text-[var(--ink)]">
              Từ khóa
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted-ink)]" />
              <Input
                id="patient-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tên, mã BN (P-…), mã ca (ED-…), triệu chứng…"
                className="min-h-11 bg-white pl-9 text-base sm:min-h-9 sm:text-sm"
                autoFocus
              />
            </div>
          </div>
          <div className="space-y-1.5 sm:w-52">
            <label htmlFor="status-filter" className="text-sm font-medium text-[var(--ink)]">
              Trạng thái
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | EdVisitStatus)
              }
              className="min-h-11 w-full rounded-md border border-[var(--line)] bg-white px-3 text-sm text-[var(--ink)] sm:min-h-9"
            >
              <option value="all">Tất cả</option>
              {(Object.keys(ED_VISIT_STATUS_LABELS) as EdVisitStatus[]).map(
                (status) => (
                  <option key={status} value={status}>
                    {ED_VISIT_STATUS_LABELS[status]}
                  </option>
                )
              )}
            </select>
          </div>
        </div>

        <p className="mt-3 text-sm text-[var(--muted-ink)]">
          {results.length} kết quả
          {query.trim() ? ` cho “${query.trim()}”` : ""}
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm text-[var(--ink)]">
            <thead className="bg-[var(--mist)] uppercase text-[var(--muted-ink)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Bệnh nhân</th>
                <th className="px-4 py-3 font-semibold">Triệu chứng</th>
                <th className="px-4 py-3 font-semibold text-center">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-center">ESI</th>
                <th className="px-4 py-3 font-semibold text-center">Giường</th>
                <th className="px-4 py-3 font-semibold text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {results.map((p) => {
                const esi = currentEsi(p);
                const bed = getPatientBed(p.id);
                const canTriage =
                  p.status === "intake" || p.status === "awaiting_review";

                return (
                  <tr key={p.id} className="hover:bg-[var(--mist)]/50">
                    <td className="px-4 py-3">
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-[var(--muted-ink)]">
                        {p.id} · {p.visitId} · {p.age}t · {p.sex === "M" ? "Nam" : "Nữ"}
                      </div>
                    </td>
                    <td className="max-w-[220px] truncate px-4 py-3">
                      {p.chiefComplaint || "—"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-800">
                        {ED_VISIT_STATUS_LABELS[p.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <EsiBadge level={esi} compact />
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-[var(--muted-ink)]">
                      {bed?.id ?? p.bedId ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canTriage ? (
                        <Link
                          href={`/nurse/ed-stays/${p.id}/triage`}
                          className={cn(
                            buttonVariants({ variant: "outline", size: "sm" })
                          )}
                        >
                          Triage
                        </Link>
                      ) : (
                        <Link
                          href="/nurse/beds"
                          className={cn(
                            buttonVariants({ variant: "ghost", size: "sm" })
                          )}
                        >
                          Xem giường
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
              {results.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-[var(--muted-ink)]"
                  >
                    Không tìm thấy bệnh nhân phù hợp.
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
