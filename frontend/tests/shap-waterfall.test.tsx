import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ShapWaterfall } from "@/components/xai/shap-waterfall";

describe("ShapWaterfall", () => {
  it("hiển thị thông báo khi chưa có giải thích SHAP", () => {
    render(<ShapWaterfall features={[]} predictedEsi={3} />);
    expect(
      screen.getByText("Chưa có giải thích SHAP cho ca này.")
    ).toBeInTheDocument();
  });

  it("render tiêu đề AI dự đoán ESI và độ tin cậy", () => {
    render(
      <ShapWaterfall
        features={[{ feature: "SpO₂ thấp", impact: 0.6 }]}
        predictedEsi={2}
        confidence={0.87}
      />
    );
    expect(screen.getByText("AI dự đoán ESI 2")).toBeInTheDocument();
    expect(screen.getByText(/87%/)).toBeInTheDocument();
  });

  it("render tất cả feature kèm giá trị cơ sở và tổng đóng góp", () => {
    render(
      <ShapWaterfall
        features={[
          { feature: "Nhịp tim cao", impact: 0.5 },
          { feature: "Tuổi trẻ", impact: -0.2 },
        ]}
        predictedEsi={2}
      />
    );
    expect(screen.getByText("Giá trị cơ sở")).toBeInTheDocument();
    expect(screen.getByText("Nhịp tim cao")).toBeInTheDocument();
    expect(screen.getByText("Tuổi trẻ")).toBeInTheDocument();
    expect(screen.getByText("Tổng đóng góp")).toBeInTheDocument();
    // Tổng = 0.5 - 0.2 = +0.30
    expect(screen.getByText("+0.30")).toBeInTheDocument();
  });
});
