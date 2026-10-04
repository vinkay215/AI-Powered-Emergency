import { cn } from "@/lib/utils";
import type { EsiLevel } from "@/types";

const ESI_CONFIGS: Record<
  EsiLevel,
  { label: string; className: string; description: string }
> = {
  1: {
    label: "ESI 1",
    className: "esi-badge-1",
    description: "Nguy kịch — cần can thiệp ngay",
  },
  2: {
    label: "ESI 2",
    className: "esi-badge-2",
    description: "Khẩn cấp cao — có thể ảnh hưởng tính mạng",
  },
  3: {
    label: "ESI 3",
    className: "esi-badge-3",
    description: "Khẩn cấp — cần nhiều nguồn lực",
  },
  4: {
    label: "ESI 4",
    className: "esi-badge-4",
    description: "Ít khẩn cấp — cần 1 nguồn lực",
  },
  5: {
    label: "ESI 5",
    className: "esi-badge-5",
    description: "Không khẩn cấp — không cần nguồn lực",
  },
};

interface EsiBadgeProps {
  level: EsiLevel;
  compact?: boolean;
  showDescription?: boolean;
  className?: string;
}

export function EsiBadge({
  level,
  compact = false,
  showDescription = false,
  className,
}: EsiBadgeProps) {
  const config = ESI_CONFIGS[level];
  if (!config) return null;

  if (compact) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums",
          config.className,
          className
        )}
        title={config.description}
        aria-label={`ESI level ${level}: ${config.description}`}
      >
        {level}
      </span>
    );
  }

  return (
    <div className={cn("inline-flex flex-col gap-0.5", className)}>
      <span
        className={cn(
          "inline-flex items-center rounded-md border px-2.5 py-1 text-sm font-semibold",
          config.className
        )}
        aria-label={`ESI level ${level}: ${config.description}`}
      >
        {config.label}
      </span>
      {showDescription && (
        <span className="text-xs text-muted-foreground">{config.description}</span>
      )}
    </div>
  );
}

export function EsiDot({ level }: { level: EsiLevel }) {
  const colors: Record<EsiLevel, string> = {
    1: "bg-red-600",
    2: "bg-orange-500",
    3: "bg-yellow-500",
    4: "bg-green-600",
    5: "bg-blue-500",
  };
  return (
    <span
      className={cn("inline-block size-2 rounded-full", colors[level])}
      aria-label={`ESI ${level}`}
    />
  );
}
