import { describe, expect, it } from "vitest";
import {
  ESI_WAIT_TARGET_MINUTES,
  evaluateWait,
  WAIT_STATUS_LABELS,
} from "@/lib/queue-targets";

describe("ESI_WAIT_TARGET_MINUTES", () => {
  it("đặt mục tiêu 0 phút cho ESI 1 (vào thẳng hồi sức)", () => {
    expect(ESI_WAIT_TARGET_MINUTES[1]).toBe(0);
  });

  it("mục tiêu giảm dần theo mức độ khẩn cấp", () => {
    expect(ESI_WAIT_TARGET_MINUTES[2]).toBeLessThan(ESI_WAIT_TARGET_MINUTES[3]);
    expect(ESI_WAIT_TARGET_MINUTES[3]).toBeLessThan(ESI_WAIT_TARGET_MINUTES[4]);
    expect(ESI_WAIT_TARGET_MINUTES[4]).toBeLessThan(ESI_WAIT_TARGET_MINUTES[5]);
  });
});

describe("evaluateWait", () => {
  it("ESI 1 luôn là immediate bất kể thời gian chờ", () => {
    const result = evaluateWait(1, 45);
    expect(result.status).toBe("immediate");
    expect(result.remainingMinutes).toBe(0);
    expect(result.overByMinutes).toBe(0);
  });

  it("trong ngưỡng khi chờ dưới 80% mục tiêu", () => {
    const result = evaluateWait(2, 5);
    expect(result.status).toBe("on_track");
    expect(result.targetMinutes).toBe(15);
    expect(result.remainingMinutes).toBe(10);
  });

  it("at_risk khi đạt 80% mục tiêu", () => {
    const result = evaluateWait(2, 12);
    expect(result.status).toBe("at_risk");
    expect(result.remainingMinutes).toBe(3);
  });

  it("breached khi vượt mục tiêu và tính số phút vượt", () => {
    const result = evaluateWait(3, 75);
    expect(result.status).toBe("breached");
    expect(result.overByMinutes).toBe(15);
    expect(result.remainingMinutes).toBe(0);
  });

  it("chạm đúng mục tiêu thì coi là breached", () => {
    expect(evaluateWait(2, 15).status).toBe("breached");
  });
});

describe("WAIT_STATUS_LABELS", () => {
  it("có nhãn tiếng Việt cho mọi trạng thái", () => {
    for (const label of Object.values(WAIT_STATUS_LABELS)) {
      expect(label.length).toBeGreaterThan(0);
    }
  });
});
