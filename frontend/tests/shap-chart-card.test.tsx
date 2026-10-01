import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  ShapChartCard,
  type ClinicalFeatureImpact,
} from "@/components/xai/ShapChartCard";

const SAMPLE_FEATURES: ClinicalFeatureImpact[] = [
  {
    key: "spo2",
    label: "SpO2 (Độ bão hòa Oxy)",
    patientValue: "88 %",
    impact: 0.35,
    percentage: 35,
    referenceRange: "95 – 100 %",
    clinicalMeaning: "Thiếu oxy máu cấp tính",
    clinicalRisk: "critical",
  },
  {
    key: "temp",
    label: "Thân nhiệt",
    patientValue: "37.0 °C",
    impact: -0.1,
    percentage: -10,
    referenceRange: "36.5 – 37.5 °C",
    clinicalMeaning: "Thân nhiệt ổn định",
    clinicalRisk: "normal",
  },
];

describe("ShapChartCard", () => {
  it("render biểu đồ thanh 2 chiều với các chỉ số âm và dương", () => {
    render(
      <ShapChartCard
        predictedEsi={2}
        features={SAMPLE_FEATURES}
        clinicalSummary="Bệnh nhân suy hô hấp cấp."
      />
    );

    expect(
      screen.getByText("Biểu Đồ Giải Thích AI (SHAP Clinical Explainability)")
    ).toBeInTheDocument();
    expect(screen.getByText("SpO2 (Độ bão hòa Oxy)")).toBeInTheDocument();
    expect(screen.getByText("Thân nhiệt")).toBeInTheDocument();
    expect(screen.getByText("+35%")).toBeInTheDocument();
    expect(screen.getByText("-10%")).toBeInTheDocument();
    expect(screen.getByText("Bệnh nhân suy hô hấp cấp.")).toBeInTheDocument();
  });

  it("cho phép chuyển đổi sang chế độ Tác động tích lũy (Cumulative)", () => {
    render(<ShapChartCard predictedEsi={2} features={SAMPLE_FEATURES} />);

    const cumulativeButton = screen.getByRole("button", {
      name: /Tác động tích lũy/i,
    });
    fireEvent.click(cumulativeButton);

    expect(
      screen.getByText(/Minh họa mức độ tích lũy từ giá trị cơ sở/i)
    ).toBeInTheDocument();
    expect(screen.getByText("Tổng điểm quy đổi:")).toBeInTheDocument();
  });

  it("hiển thị tooltip y tế khi di chuột vào feature", () => {
    render(<ShapChartCard predictedEsi={2} features={SAMPLE_FEATURES} />);

    // Tìm item SpO2
    const spo2Text = screen.getByText("SpO2 (Độ bão hòa Oxy)");
    const row = spo2Text.closest(".group");
    expect(row).not.toBeNull();

    if (row) {
      fireEvent.mouseEnter(row);
      expect(screen.getByText("Khoảng an toàn:")).toBeInTheDocument();
      expect(screen.getByText("95 – 100 %")).toBeInTheDocument();
      expect(screen.getByText(/Thiếu oxy máu cấp tính/i)).toBeInTheDocument();
    }
  });
});
