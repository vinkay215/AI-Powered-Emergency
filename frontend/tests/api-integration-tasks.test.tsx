import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AiResultCard } from "@/components/ai/AiResultCard";
import { EsiAlertBanner } from "@/components/ai/EsiAlertBanner";
import { ShapChartCard } from "@/components/xai/ShapChartCard";
import { audioVisualAlertManager } from "@/lib/alert-manager";

describe("Sprint 3 Tasks #91 - #95 (AI Inference API Payload Integration)", () => {
  it("Task #91: Nhận confidence_score dạng float (0.942) và hiển thị thành 94.2%", () => {
    render(
      <AiResultCard
        predicted_esi={2}
        confidence_score={0.942}
      />
    );

    // Kiểm tra tỷ lệ phần trăm được chuyển đổi chính xác
    expect(screen.getByText("94.2%")).toBeInTheDocument();
  });

  it("Task #92: Kích hoạt EsiAlertBanner và AudioVisualAlertManager khi predicted_esi <= 2", () => {
    const playToneSpy = vi.spyOn(audioVisualAlertManager, "startSiren");

    render(
      <EsiAlertBanner
        predicted_esi={1}
        patient_name="Trần Văn Toàn"
        patient_code="BN-2026-0001"
        alert_reason="Ngừng hô hấp tuần hoàn, SpO2 72%"
        autoSiren={true}
      />
    );

    // Kiểm tra banner hiển thị đầy đủ thông tin bệnh nhân và ESI 1
    expect(screen.getByText("CẢNH BÁO ESI 1 · HỒI SỨC")).toBeInTheDocument();
    expect(screen.getByText("Trần Văn Toàn")).toBeInTheDocument();
    expect(screen.getByText(/Ngừng hô hấp tuần hoàn, SpO2 72%/i)).toBeInTheDocument();

    // Kiểm tra AudioVisualAlertManager đã được gọi
    expect(playToneSpy).toHaveBeenCalledWith(1);
    playToneSpy.mockRestore();
  });

  it("Task #93: Hiển thị model_version dưới chân thẻ kết quả AI phục vụ kiểm toán (v1.2-lightgbm)", () => {
    render(
      <AiResultCard
        predicted_esi={3}
        confidence_score={0.885}
        model_version="v1.2-lightgbm"
      />
    );

    expect(screen.getByText("v1.2-lightgbm")).toBeInTheDocument();
    expect(screen.getByText("88.5%")).toBeInTheDocument();
  });

  it("Task #94: Đọc JSON explainability_shap và hỗ trợ chuyển đổi giữa biểu đồ 2 chiều và tác động tích lũy", () => {
    const mockShapData = {
      spo2: 0.35,
      heart_rate: 0.22,
      temperature: -0.05,
    };

    render(
      <ShapChartCard
        predicted_esi={2}
        explainability_shap={mockShapData}
        allowToggleMode={true}
      />
    );

    // Kiểm tra mặc định là biểu đồ thanh ngang 2 chiều
    expect(screen.getByText("SpO2 (Độ bão hòa Oxy máu)")).toBeInTheDocument();
    expect(screen.getByText("+35%")).toBeInTheDocument();

    // Chuyển sang biểu đồ tác động tích lũy (waterfall)
    const toggleButton = screen.getByRole("button", { name: /Tác động tích lũy/i });
    fireEvent.click(toggleButton);

    expect(screen.getByText(/Minh họa mức độ tích lũy/i)).toBeInTheDocument();
    expect(screen.getByText(/Tổng điểm quy đổi/i)).toBeInTheDocument();
  });

  it("Task #95: Đọc clinical_features & symptom_features và diễn giải y khoa thân thiện kèm tooltip", () => {
    const mockClinicalFeatures = [
      { key: "spo2", value: "88%", impact: 0.35 },
      { key: "heart_rate", value: "135 bpm", impact: 0.22 },
    ];
    const mockSymptomFeatures = [
      { key: "chief_complaint", value: "Đau thắt ngực lan vai", impact: 0.18 },
    ];

    render(
      <ShapChartCard
        predicted_esi={2}
        clinical_features={mockClinicalFeatures}
        symptom_features={mockSymptomFeatures}
      />
    );

    // Kiểm tra hiển thị ngôn ngữ y tế thân thiện
    expect(screen.getByText("SpO2 (Độ bão hòa Oxy máu)")).toBeInTheDocument();
    expect(screen.getByText("88%")).toBeInTheDocument();
    expect(screen.getByText("Nhịp tim (Heart Rate)")).toBeInTheDocument();
    expect(screen.getByText("135 bpm")).toBeInTheDocument();
    expect(screen.getByText("Triệu chứng: Đau ngực dữ dội")).toBeInTheDocument();
    expect(screen.getByText("Đau thắt ngực lan vai")).toBeInTheDocument();
  });
});
