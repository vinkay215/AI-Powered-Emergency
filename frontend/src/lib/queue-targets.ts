import type { EsiLevel } from "@/types";

/**
 * Mục tiêu thời gian chờ tối đa (phút) theo mức ESI.
 *
 * - ESI 1: vào thẳng buồng hồi sức, không xếp hàng chờ (đặc tả dự án).
 * - ESI 2: can thiệp tức thì, mục tiêu < 10–15 phút (đặc tả dự án).
 * - ESI 3–5: ngưỡng door-to-provider phổ biến, kết hợp cơ chế aging của
 *   hàng đợi để không bệnh nhân nào bị "bỏ quên".
 */
export const ESI_WAIT_TARGET_MINUTES: Record<EsiLevel, number> = {
  1: 0,
  2: 15,
  3: 60,
  4: 120,
  5: 240,
};

export type WaitStatus = "immediate" | "on_track" | "at_risk" | "breached";

export type WaitEvaluation = {
  targetMinutes: number;
  status: WaitStatus;
  /** Phút còn lại trước khi vượt ngưỡng (0 khi ESI 1 hoặc đã vượt). */
  remainingMinutes: number;
  /** Số phút đã vượt ngưỡng (chỉ > 0 khi status = breached). */
  overByMinutes: number;
};

export const WAIT_STATUS_LABELS: Record<WaitStatus, string> = {
  immediate: "Xử trí ngay",
  on_track: "Trong ngưỡng",
  at_risk: "Sắp vượt ngưỡng",
  breached: "Vượt ngưỡng chờ",
};

/** Đạt 80% thời gian mục tiêu thì coi là sắp vượt ngưỡng (at_risk). */
const AT_RISK_RATIO = 0.8;

export function evaluateWait(
  esi: EsiLevel,
  waitMinutes: number
): WaitEvaluation {
  const targetMinutes = ESI_WAIT_TARGET_MINUTES[esi];

  if (esi === 1) {
    return {
      targetMinutes,
      status: "immediate",
      remainingMinutes: 0,
      overByMinutes: 0,
    };
  }

  const remaining = targetMinutes - waitMinutes;
  if (remaining <= 0) {
    return {
      targetMinutes,
      status: "breached",
      remainingMinutes: 0,
      overByMinutes: Math.round(-remaining),
    };
  }
  if (waitMinutes >= targetMinutes * AT_RISK_RATIO) {
    return {
      targetMinutes,
      status: "at_risk",
      remainingMinutes: Math.round(remaining),
      overByMinutes: 0,
    };
  }
  return {
    targetMinutes,
    status: "on_track",
    remainingMinutes: Math.round(remaining),
    overByMinutes: 0,
  };
}
