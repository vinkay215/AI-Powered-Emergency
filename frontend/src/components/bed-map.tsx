"use client";

import { cn } from "@/lib/utils";
import type { BedRecord } from "@/lib/mock-data";
import { useBeds } from "@/lib/bed-store";
import { ED_ZONE_LABELS } from "@/types";

export function BedMap({
  className,
  onSelectBed,
  selectedBedId,
  interactive = false,
}: {
  className?: string;
  onSelectBed?: (bedId: string) => void;
  selectedBedId?: string;
  interactive?: boolean;
}) {
  const { beds } = useBeds();
  const available = beds.filter((b) => b.status === "available").length;
  const occupied = beds.filter((b) => b.status === "occupied").length;

  const zones = [
    { key: "Resus" as const, beds: beds.filter((b) => b.zone === "Resus") },
    { key: "Acute" as const, beds: beds.filter((b) => b.zone === "Acute") },
    {
      key: "Observation" as const,
      beds: beds.filter((b) => b.zone === "Observation"),
    },
  ];

  return (
    <section
      className={cn(
        "rounded-2xl border border-[var(--line)] bg-white/90 p-3 sm:p-5",
        className
      )}
    >
      <div className="mb-3 flex flex-col gap-2 sm:mb-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)] sm:text-lg">
            Sơ đồ giường Khoa Cấp cứu
          </h2>
          <p className="mt-1 text-xs text-[var(--muted-ink)] sm:text-sm">
            20 giường ED (G01–G20) · Hồi sức · Cấp cứu · Theo dõi
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-[var(--muted-ink)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded border border-[var(--line)] bg-white" />
            Trống ({available})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded border border-red-300 bg-red-500" />
            Có BN ({occupied})
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {zones.map((zone) => (
          <div key={zone.key}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--teal)]">
              {ED_ZONE_LABELS[zone.key]} ({zone.key})
            </p>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 sm:gap-2">
              {zone.beds.map((bed) => (
                <BedTile
                  key={bed.id}
                  bed={bed}
                  selected={selectedBedId === bed.id}
                  interactive={interactive}
                  onSelect={onSelectBed}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function BedTile({
  bed,
  selected,
  interactive,
  onSelect,
}: {
  bed: BedRecord;
  selected: boolean;
  interactive: boolean;
  onSelect?: (bedId: string) => void;
}) {
  const occupied = bed.status === "occupied";
  const Tag = interactive ? "button" : "div";

  return (
    <Tag
      type={interactive ? "button" : undefined}
      onClick={interactive ? () => onSelect?.(bed.id) : undefined}
      className={cn(
        "min-h-[4.25rem] rounded-xl border p-2 text-left transition touch-manipulation sm:min-h-0 sm:p-2.5",
        occupied
          ? "border-red-400 bg-red-500 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]"
          : "border-[var(--line)] bg-white text-[var(--ink)]",
        interactive &&
          !occupied &&
          "active:scale-[0.98] hover:border-[var(--teal)] hover:bg-[var(--mist)]",
        interactive && occupied && "cursor-not-allowed opacity-90",
        selected && "ring-2 ring-[var(--teal)] ring-offset-1 sm:ring-offset-2"
      )}
      disabled={interactive && occupied}
      title={
        occupied
          ? `${bed.id} · ${bed.patientName ?? "Đã có BN"}`
          : `${bed.id} · Trống · ${ED_ZONE_LABELS[bed.zone]}`
      }
    >
      <p className="text-[11px] font-semibold tracking-wide sm:text-xs">
        {bed.id}
      </p>
      <p
        className={cn(
          "mt-1 truncate text-[9px] leading-tight sm:text-[10px]",
          occupied ? "text-red-50" : "text-[var(--muted-ink)]"
        )}
      >
        {occupied ? bed.patientName : "Trống"}
      </p>
    </Tag>
  );
}
