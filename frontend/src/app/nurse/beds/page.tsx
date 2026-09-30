"use client";

import { useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { PageHeader } from "@/components/layouts/PageHeader";
import { BedMap } from "@/components/bed-map";
import { useBeds } from "@/lib/bed-store";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "sonner";
import { BedDouble } from "lucide-react";
import Link from "next/link";
import { ED_ZONE_LABELS } from "@/types";

export default function NurseBedsPage() {
  const { beds, activePatients, assignBed } = useBeds();
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [selectedBedId, setSelectedBedId] = useState<string>("");

  const availableBeds = beds.filter((b) => b.status === "available");
  const patientsNeedingBed = activePatients.filter((p) => !p.bedId);

  const handleAssign = () => {
    if (!selectedPatientId || !selectedBedId) {
      toast.error("Vui lòng chọn cả bệnh nhân và giường");
      return;
    }

    const result = assignBed(selectedPatientId, selectedBedId);
    if (result.ok) {
      toast.success("Đã gán giường thành công");
      setSelectedPatientId("");
      setSelectedBedId("");
    } else {
      toast.error(result.error);
    }
  };

  return (
    <AppShell
      role="nurse"
      title="Gán giường"
      subtitle="Điều dưỡng · Chọn BN và giường trống"
    >
      <PageHeader
        title="Gán giường ED"
        subtitle="Chọn bệnh nhân chưa có giường, rồi chọn giường trống"
        actions={
          <Link
            href="/nurse/beds/grid"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Xem lưới giường
          </Link>
        }
      />

      <BedMap
        className="mb-4"
        interactive
        selectedBedId={selectedBedId}
        onSelectBed={(bedId) => {
          const bed = beds.find((b) => b.id === bedId);
          if (bed?.status === "available") setSelectedBedId(bedId);
        }}
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="his-panel p-3.5">
          <h3 className="mb-2 border-b border-[var(--line)] pb-2 text-sm font-semibold text-[var(--ink)]">
            1. Bệnh nhân cần giường
          </h3>
          <ul className="max-h-[360px] space-y-1.5 overflow-y-auto">
            {patientsNeedingBed.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelectedPatientId(p.id)}
                  className={cn(
                    "w-full rounded-md border px-3 py-2 text-left text-sm transition-colors",
                    selectedPatientId === p.id
                      ? "border-[var(--blue)] bg-[var(--blue-soft)]"
                      : "border-[var(--line)] hover:border-[var(--blue)]/40"
                  )}
                >
                  <div className="font-medium text-[var(--ink)]">{p.name}</div>
                  <div className="font-mono text-[11px] text-[var(--muted-ink)]">
                    {p.visitId} · {p.age}t
                  </div>
                </button>
              </li>
            ))}
            {patientsNeedingBed.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--muted-ink)]">
                Tất cả bệnh nhân đã được gán giường.
              </p>
            ) : null}
          </ul>
        </section>

        <section className="his-panel flex flex-col p-3.5">
          <h3 className="mb-2 border-b border-[var(--line)] pb-2 text-sm font-semibold text-[var(--ink)]">
            2. Giường trống
          </h3>
          <div className="max-h-[360px] flex-1 overflow-y-auto">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {availableBeds.map((bed) => (
                <button
                  key={bed.id}
                  type="button"
                  onClick={() => setSelectedBedId(bed.id)}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-md border p-3 transition-colors",
                    selectedBedId === bed.id
                      ? "border-[var(--blue)] bg-[var(--blue-soft)] text-[var(--blue-deep)]"
                      : "border-[var(--line)] text-[var(--muted-ink)] hover:border-[var(--blue)]/40"
                  )}
                >
                  <BedDouble className="mb-1 size-5" />
                  <span className="font-mono text-sm font-semibold">{bed.id}</span>
                  <span className="mt-0.5 text-[10px]">
                    {ED_ZONE_LABELS[bed.zone]}
                  </span>
                </button>
              ))}
              {availableBeds.length === 0 ? (
                <p className="col-span-full py-6 text-center text-sm font-medium text-[var(--urgent)]">
                  Không còn giường trống.
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-3 border-t border-[var(--line)] pt-3">
            <Button
              size="sm"
              className="w-full"
              disabled={!selectedPatientId || !selectedBedId}
              onClick={handleAssign}
            >
              Gán {selectedBedId || "…"} cho bệnh nhân
            </Button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
