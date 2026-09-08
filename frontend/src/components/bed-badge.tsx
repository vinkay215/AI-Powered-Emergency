import { cn } from "@/lib/utils";
import { formatBedLabel } from "@/lib/bed-store";

export function BedBadge({
  bedId,
  className,
  compact = false,
}: {
  bedId?: string;
  className?: string;
  compact?: boolean;
}) {
  if (!bedId) {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-md border border-dashed border-[var(--line)] px-2 py-0.5 text-xs text-[var(--muted-ink)]",
          className
        )}
      >
        Chưa xếp giường
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border border-red-300 bg-red-500 px-2 py-0.5 text-xs font-semibold text-white",
        className
      )}
    >
      {compact ? bedId : formatBedLabel(bedId)}
    </span>
  );
}
