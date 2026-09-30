"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BedDouble, X } from "lucide-react";
import { EsiBadge } from "@/components/esi-badge";
import { buttonVariants } from "@/components/ui/button";
import { useBeds, type BedRecord, type PatientRecord } from "@/lib/bed-store";
import { cn } from "@/lib/utils";
import {
  ED_VISIT_STATUS_LABELS,
  ED_ZONE_LABELS,
  type UserRole,
} from "@/types";

/** Shared ED bed grid — click a bed to open patient detail. */
export function BedsGrid({
  className,
  role,
}: {
  className?: string;
  role?: Extract<UserRole, "nurse" | "doctor" | "manager">;
}) {
  const { beds, getBedPatient, currentEsi } = useBeds();
  const [selectedBedId, setSelectedBedId] = useState<string | null>(null);

  const selectedBed = selectedBedId
    ? beds.find((b) => b.id === selectedBedId) ?? null
    : null;
  const selectedPatient = selectedBedId
    ? getBedPatient(selectedBedId) ?? null
    : null;

  const zones = [
    { key: "Resus" as const, beds: beds.filter((b) => b.zone === "Resus") },
    { key: "Acute" as const, beds: beds.filter((b) => b.zone === "Acute") },
    {
      key: "Observation" as const,
      beds: beds.filter((b) => b.zone === "Observation"),
    },
  ];

  useEffect(() => {
    if (!selectedBedId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedBedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedBedId]);

  return (
    <div className={cn("space-y-5", className)}>
      {zones.map((zone) => (
        <section key={zone.key}>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--blue)]">
            {ED_ZONE_LABELS[zone.key]} · {zone.beds.length} giường
          </h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {zone.beds.map((bed) => {
              const isOccupied = bed.status === "occupied";
              const isSelected = selectedBedId === bed.id;
              return (
                <button
                  key={bed.id}
                  type="button"
                  onClick={() => setSelectedBedId(bed.id)}
                  className={cn(
                    "relative flex min-h-[110px] flex-col overflow-hidden rounded-md border p-3 text-left transition-colors",
                    "hover:border-[var(--blue)]",
                    isOccupied
                      ? "border-[var(--blue)]/40 bg-[var(--blue-soft)]/50"
                      : "border-[var(--line)] bg-white",
                    isSelected && "ring-2 ring-[var(--blue)] ring-offset-1"
                  )}
                  aria-haspopup="dialog"
                  aria-label={
                    isOccupied
                      ? `Giường ${bed.id}, bệnh nhân ${bed.patientName ?? ""}`
                      : `Giường ${bed.id}, trống`
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-[var(--ink)]">
                      {bed.id}
                    </span>
                    {isOccupied && bed.esi ? (
                      <EsiBadge level={bed.esi} compact />
                    ) : (
                      <BedDouble
                        className={cn(
                          "size-4",
                          isOccupied
                            ? "text-[var(--blue)]"
                            : "text-[var(--muted-ink)]/50"
                        )}
                      />
                    )}
                  </div>

                  <div className="mt-auto pt-3">
                    {isOccupied ? (
                      <div>
                        <p className="line-clamp-1 text-sm font-medium text-[var(--ink)]">
                          {bed.patientName ?? "Đã có BN"}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--muted-ink)]">
                          {bed.patientId ?? "—"}
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm font-medium text-[var(--blue)]">
                        Trống
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {selectedBed ? (
        <BedPatientDialog
          bed={selectedBed}
          patient={selectedPatient}
          esi={selectedPatient ? currentEsi(selectedPatient) : selectedBed.esi}
          role={role}
          onClose={() => setSelectedBedId(null)}
        />
      ) : null}
    </div>
  );
}

function BedPatientDialog({
  bed,
  patient,
  esi,
  role,
  onClose,
}: {
  bed: BedRecord;
  patient: PatientRecord | null;
  esi?: PatientRecord["aiEsi"] | BedRecord["esi"];
  role?: Extract<UserRole, "nurse" | "doctor" | "manager">;
  onClose: () => void;
}) {
  const empty = bed.status !== "occupied";

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Đóng"
        onClick={onClose}
      />

      <aside
        className="relative z-[101] max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-md border border-[var(--line)] bg-white p-4 shadow-lg sm:rounded-md sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bed-detail-title"
      >
        <div className="mb-3 flex items-start justify-between gap-3 border-b border-[var(--line)] pb-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--blue)]">
              Giường {bed.id} · {ED_ZONE_LABELS[bed.zone]}
            </p>
            <h2
              id="bed-detail-title"
              className="mt-1 text-base font-semibold text-[var(--ink)]"
            >
              {empty
                ? "Giường trống"
                : patient?.name ?? bed.patientName ?? "Bệnh nhân"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[var(--muted-ink)] hover:bg-[var(--mist)] hover:text-[var(--ink)]"
            aria-label="Đóng chi tiết"
          >
            <X className="size-5" />
          </button>
        </div>

        {empty ? (
          <p className="text-sm text-[var(--muted-ink)]">
            Giường này đang trống, chưa có bệnh nhân được gán.
          </p>
        ) : patient ? (
          <div className="space-y-4">
            <dl className="grid gap-3 sm:grid-cols-2">
              <DetailItem label="Mã BN" value={patient.id} mono />
              <DetailItem label="Mã ca ED" value={patient.visitId} mono />
              <DetailItem
                label="Tuổi / Giới tính"
                value={`${patient.age} tuổi · ${patient.sex === "M" ? "Nam" : "Nữ"}`}
              />
              <DetailItem
                label="Trạng thái"
                value={ED_VISIT_STATUS_LABELS[patient.status]}
              />
              <DetailItem label="Đến lúc" value={patient.arrivalAt || "—"} />
              <DetailItem
                label="Thời gian chờ"
                value={`${patient.waitMinutes} phút`}
              />
              <DetailItem
                label="Triệu chứng chính"
                value={patient.chiefComplaint || "—"}
                className="sm:col-span-2"
              />
            </dl>

            <div className="flex flex-wrap items-center gap-3">
              {esi ? <EsiBadge level={esi} /> : null}
              <span className="text-xs text-[var(--muted-ink)]">
                Độ tin cậy AI:{" "}
                {patient.aiConfidence > 0
                  ? `${Math.round(patient.aiConfidence * 100)}%`
                  : "—"}
              </span>
            </div>

            <div className="rounded-md border border-[var(--line)] bg-[var(--mist)] p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted-ink)]">
                Sinh hiệu
              </p>
              <div className="grid grid-cols-3 gap-1.5 text-sm sm:grid-cols-6">
                <Vital label="HR" value={patient.vitals.hr} unit="/ph" />
                <Vital label="RR" value={patient.vitals.rr} unit="/ph" />
                <Vital label="SpO₂" value={patient.vitals.spo2} unit="%" />
                <Vital label="HATT" value={patient.vitals.sbp} unit="mmHg" />
                <Vital label="HATTr" value={patient.vitals.dbp} unit="mmHg" />
                <Vital label="Nhiệt" value={patient.vitals.temp} unit="°C" />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {role === "nurse" &&
              (patient.status === "intake" ||
                patient.status === "awaiting_review") ? (
                <Link
                  href={`/nurse/ed-stays/${patient.id}/triage`}
                  className={cn(buttonVariants({ size: "sm" }))}
                  onClick={onClose}
                >
                  Mở triage
                </Link>
              ) : null}
              {role === "doctor" ? (
                <Link
                  href={`/doctor/ed-stays/${patient.id}`}
                  className={cn(buttonVariants({ size: "sm" }))}
                  onClick={onClose}
                >
                  Xem hồ sơ ca
                </Link>
              ) : null}
              <button
                type="button"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                onClick={onClose}
              >
                Đóng
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <p className="text-[var(--ink)]">
              Giường đang có bệnh nhân. Thông tin tóm tắt:
            </p>
            <dl className="grid gap-2 sm:grid-cols-2">
              <DetailItem label="Tên" value={bed.patientName ?? "—"} />
              <DetailItem label="Mã BN" value={bed.patientId ?? "—"} mono />
            </dl>
            {bed.esi ? <EsiBadge level={bed.esi} /> : null}
            <button
              type="button"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              onClick={onClose}
            >
              Đóng
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

function DetailItem({
  label,
  value,
  className,
  mono,
}: {
  label: string;
  value: string;
  className?: string;
  mono?: boolean;
}) {
  return (
    <div className={className}>
      <dt className="text-[11px] text-[var(--muted-ink)]">{label}</dt>
      <dd
        className={cn(
          "mt-0.5 text-sm font-medium text-[var(--ink)]",
          mono && "font-mono text-xs"
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Vital({
  label,
  value,
  unit,
}: {
  label: string;
  value: number;
  unit: string;
}) {
  const display = value > 0 ? `${value}${unit}` : "—";
  return (
    <div className="rounded-sm bg-white px-1.5 py-1 text-center">
      <p className="text-[10px] uppercase text-[var(--muted-ink)]">{label}</p>
      <p className="font-mono text-xs font-semibold text-[var(--ink)]">
        {display}
      </p>
    </div>
  );
}
