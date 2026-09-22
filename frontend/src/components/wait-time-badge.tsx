import { cn } from "@/lib/utils";
import {
  evaluateWait,
  WAIT_STATUS_LABELS,
  type WaitStatus,
} from "@/lib/queue-targets";
import type { EsiLevel } from "@/types";

const STATUS_STYLES: Record<WaitStatus, string> = {
  immediate: "border-[var(--urgent)] bg-red-50 text-[var(--urgent)]",
  on_track: "border-[var(--line)] bg-white text-[var(--muted-ink)]",
  at_risk: "border-amber-300 bg-amber-50 text-amber-700",
  breached: "border-red-300 bg-red-50 text-[var(--urgent)]",
};

/**
 * Badge thời gian chờ so với mục tiêu theo mức ESI (đặc tả: ESI 2 < 15 phút,
 * ESI 3–5 có cơ chế aging chống bỏ quên). Vượt ngưỡng → nhấp nháy đỏ để
 * điều dưỡng/bác sĩ chú ý điều phối.
 */
export function WaitTimeBadge({
  esi,
  waitMinutes,
  showTarget = true,
  className,
}: {
  esi: EsiLevel;
  waitMinutes: number;
  showTarget?: boolean;
  className?: string;
}) {
  const evaluation = evaluateWait(esi, waitMinutes);
  const label = WAIT_STATUS_LABELS[evaluation.status];

  let text: string;
  if (evaluation.status === "immediate") {
    text = "Xử trí ngay";
  } else if (evaluation.status === "breached") {
    text = `Chờ ${waitMinutes}′ · vượt ${evaluation.overByMinutes}′`;
  } else {
    text = showTarget
      ? `Chờ ${waitMinutes}′ / ${evaluation.targetMinutes}′`
      : `Chờ ${waitMinutes}′`;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums whitespace-nowrap",
        STATUS_STYLES[evaluation.status],
        evaluation.status === "breached" && "animate-pulse",
        className
      )}
      title={`${label} · mục tiêu ESI ${esi}: ${evaluation.targetMinutes} phút`}
    >
      {text}
    </span>
  );
}
