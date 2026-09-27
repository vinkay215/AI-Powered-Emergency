"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { AppShell } from "@/components/layouts/app-shell";
import { PageHeader } from "@/components/layouts/PageHeader";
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
      subtitle="Điều dưỡng · Tra cứu hồ sơ ED"
    >
      <PageHeader
        title="Tra cứu"
        subtitle={`${results.length} kết quả${query.trim() ? ` cho “${query.trim()}”` : ""}`}
      />

      <div className="his-panel mb-3 p-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1">
            <label
              htmlFor="patient-search"
              className="text-xs font-medium text-[var(--muted-ink)]"
            >
              Từ khóa
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--muted-ink)]" />
              <Input
                id="patient-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tên, mã BN, mã ca, triệu chứng…"
                className="h-9 bg-white pl-8 text-sm"
                autoFocus
              />
            </div>
          </div>
          <div className="space-y-1 sm:w-48">
            <label
              htmlFor="status-filter"
              className="text-xs font-medium text-[var(--muted-ink)]"
            >
              Trạng thái
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | EdVisitStatus)
              }
              className="h-9 w-full rounded-md border border-[var(--line)] bg-white px-2 text-sm"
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
      </div>

      <div className="his-table-wrap">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--line)] bg-[var(--mist)] text-[11px] uppercase tracking-wide text-[var(--muted-ink)]">
            <tr>
              <th className="px-3 py-2.5 font-semibold">Bệnh nhân</th>
              <th className="px-3 py-2.5 font-semibold">Triệu chứng</th>
              <th className="px-3 py-2.5 text-center font-semibold">Trạng thái</th>
              <th className="px-3 py-2.5 text-center font-semibold">ESI</th>
              <th className="px-3 py-2.5 text-center font-semibold">Giường</th>
              <th className="px-3 py-2.5 text-right font-semibold">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {results.map((p) => {
              const esi = currentEsi(p);
              const bed = getPatientBed(p.id);
              const canTriage =
                p.status === "intake" || p.status === "awaiting_review";

              return (
                <tr key={p.id} className="hover:bg-[var(--mist)]/60">
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-[var(--ink)]">{p.name}</div>
                    <div className="font-mono text-[11px] text-[var(--muted-ink)]">
                      {p.id} · {p.visitId} · {p.age}t ·{" "}
                      {p.sex === "M" ? "Nam" : "Nữ"}
                    </div>
                  </td>
                  <td className="max-w-[200px] truncate px-3 py-2.5">
                    {p.chiefComplaint || "—"}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span className="rounded-sm bg-[var(--blue-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--blue-deep)]">
                      {ED_VISIT_STATUS_LABELS[p.status]}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <EsiBadge level={esi} compact />
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono text-xs text-[var(--muted-ink)]">
                    {bed?.id ?? p.bedId ?? "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {canTriage ? (
                      <Link
                        href={`/nurse/ed-stays/${p.id}/triage`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-7")}
                      >
                        Triage
                      </Link>
                    ) : (
                      <Link
                        href="/nurse/beds"
                        className="text-xs font-medium text-[var(--blue)] hover:underline"
                      >
                        Giường
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
            {results.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-10 text-center text-sm text-[var(--muted-ink)]"
                >
                  Không tìm thấy bệnh nhân phù hợp.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
