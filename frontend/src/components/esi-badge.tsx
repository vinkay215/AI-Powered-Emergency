import { cn } from "@/lib/utils";
import type { EsiLevel } from "@/types";

const esiStyles: Record<EsiLevel, string> = {
  1: "bg-[var(--esi-1)] text-white",
  2: "bg-[var(--esi-2)] text-white",
  3: "bg-[var(--esi-3)] text-[var(--ink)]",
  4: "bg-[var(--esi-4)] text-white",
  5: "bg-[var(--esi-5)] text-white",
};

const esiLabels: Record<EsiLevel, string> = {
  1: "ESI 1 · Hồi sức",
  2: "ESI 2 · Cấp cứu",
  3: "ESI 3 · Khẩn",
  4: "ESI 4 · Ít khẩn",
  5: "ESI 5 · Không khẩn",
};

export function EsiBadge({
  level,
  compact = false,
  className,
}: {
  level: EsiLevel;
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold tracking-wide",
        esiStyles[level],
        className
      )}
    >
      {compact ? `ESI ${level}` : esiLabels[level]}
    </span>
  );
}
