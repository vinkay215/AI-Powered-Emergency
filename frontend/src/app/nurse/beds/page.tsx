"use client";

import { useState } from "react";
import { AppShell } from "@/components/layouts/app-shell";
import { useBeds } from "@/lib/bed-store";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "sonner";
import { ArrowLeft, BedDouble } from "lucide-react";
import Link from "next/link";
import { ED_ZONE_LABELS } from "@/types";

export default function NurseBedsPage() {
  const { beds, activePatients, assignBed } = useBeds();
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [selectedBedId, setSelectedBedId] = useState<string>("");

  const availableBeds = beds.filter((b) => b.status === "available");
  
  // Show patients that need a bed (status is active but no bed assigned)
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
      title="Điều phối Giường ED"
      subtitle="Gán giường cho bệnh nhân mới tiếp nhận"
    >
      <div className="mb-4">
        <Link href="/nurse/dashboard" className={cn(buttonVariants({ variant: "ghost" }), "pl-0 hover:bg-transparent text-muted-foreground hover:text-foreground")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Quay lại Danh sách
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-sm">
          <header className="mb-4 border-b border-border pb-2">
            <h2 className="text-lg font-semibold text-foreground">1. Chọn Bệnh Nhân Cần Giường</h2>
          </header>
          
          <ul className="space-y-2 max-h-[400px] overflow-y-auto">
            {patientsNeedingBed.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelectedPatientId(p.id)}
                  className={cn(
                    "w-full rounded-xl border px-4 py-3 text-left transition-colors",
                    selectedPatientId === p.id
                      ? "border-primary bg-muted"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <div className="font-medium text-foreground">{p.name}</div>
                  <div className="text-sm text-muted-foreground">
                    Mã: {p.visitId} · Tuổi: {p.age}
                  </div>
                </button>
              </li>
            ))}
            {patientsNeedingBed.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Tất cả bệnh nhân hiện tại đã được gán giường.
              </p>
            )}
          </ul>
        </section>

        <section className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-sm flex flex-col">
          <header className="mb-4 border-b border-border pb-2">
            <h2 className="text-lg font-semibold text-foreground">2. Chọn Giường Trống</h2>
          </header>

          <div className="flex-1 overflow-y-auto max-h-[400px]">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {availableBeds.map((bed) => (
                <button
                  key={bed.id}
                  type="button"
                  onClick={() => setSelectedBedId(bed.id)}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-xl border p-4 transition-colors",
                    selectedBedId === bed.id
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/50 text-muted-foreground"
                  )}
                >
                  <BedDouble className="mb-2 h-6 w-6" />
                  <span className="font-bold">{bed.id}</span>
                  <span className="text-xs mt-1">{ED_ZONE_LABELS[bed.zone]}</span>
                </button>
              ))}
              {availableBeds.length === 0 && (
                <p className="col-span-full py-8 text-center text-sm text-red-500 font-medium">
                  Hiện không còn giường trống!
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 border-t border-border pt-4">
            <Button 
              size="lg" 
              className="w-full bg-primary hover:bg-primary/90"
              disabled={!selectedPatientId || !selectedBedId}
              onClick={handleAssign}
            >
              Gán Giường {selectedBedId} cho Bệnh Nhân
            </Button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
