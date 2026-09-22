import { describe, expect, it } from "vitest";
import {
  classifyAlert,
  describePrediction,
  isCriticalEsi,
  REALTIME_EVENTS,
} from "@/lib/realtime/events";

describe("isCriticalEsi", () => {
  it("ESI 1 và 2 là nguy kịch", () => {
    expect(isCriticalEsi(1)).toBe(true);
    expect(isCriticalEsi(2)).toBe(true);
  });

  it("ESI 3-5 không nguy kịch", () => {
    expect(isCriticalEsi(3)).toBe(false);
    expect(isCriticalEsi(5)).toBe(false);
  });

  it("giá trị không phải số hợp lệ thì không nguy kịch", () => {
    expect(isCriticalEsi(undefined)).toBe(false);
    expect(isCriticalEsi("1")).toBe(false);
    expect(isCriticalEsi(NaN)).toBe(false);
  });
});

describe("classifyAlert", () => {
  it("trả về null khi payload rỗng hoặc thiếu nội dung", () => {
    expect(classifyAlert(null)).toBeNull();
    expect(classifyAlert(undefined)).toBeNull();
    expect(classifyAlert({})).toBeNull();
  });

  it("ESI 1-2 → critical với id ổn định", () => {
    const result = classifyAlert({ visitId: "V1", esi: 1 });
    expect(result?.severity).toBe("critical");
    expect(result?.id).toBe("alert-V1");
  });

  it("severity=critical được ưu tiên kể cả khi không có ESI", () => {
    const result = classifyAlert({ patientId: "P9", severity: "critical" });
    expect(result?.severity).toBe("critical");
    expect(result?.id).toBe("alert-P9");
  });

  it("ESI thường → warning", () => {
    const result = classifyAlert({ visitId: "V2", esi: 4 });
    expect(result?.severity).toBe("warning");
  });

  it("dùng title/message từ backend khi có", () => {
    const result = classifyAlert({
      visitId: "V3",
      esi: 1,
      title: "Quá tải buồng cấp cứu",
      message: "Cần điều phối ngay",
    });
    expect(result?.title).toBe("Quá tải buồng cấp cứu");
    expect(result?.description).toBe("Cần điều phối ngay");
  });
});

describe("describePrediction", () => {
  it("trả về undefined khi không có payload", () => {
    expect(describePrediction(null)).toBeUndefined();
    expect(describePrediction({})).toBeUndefined();
  });

  it("ghép ca, ESI và độ tin cậy", () => {
    const text = describePrediction({ stayId: "S1", esi: 2, confidence: 0.91 });
    expect(text).toContain("Ca S1");
    expect(text).toContain("ESI 2");
    expect(text).toContain("91%");
  });
});

describe("REALTIME_EVENTS", () => {
  it("tên sự kiện khớp contract backend", () => {
    expect(REALTIME_EVENTS.alertNew).toBe("alert:new");
    expect(REALTIME_EVENTS.predictionReady).toBe("ai:prediction_ready");
    expect(REALTIME_EVENTS.queueUpdated).toBe("queue:updated");
    expect(REALTIME_EVENTS.bedUpdated).toBe("bed:updated");
  });
});
