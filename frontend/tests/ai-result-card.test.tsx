import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AiResultCard } from "@/components/ai/AiResultCard";

describe("AiResultCard", () => {
  it("hiển thị cấp độ ESI dự đoán và nhãn an toàn y tế bắt buộc", () => {
    render(<AiResultCard predictedEsi={2} confidence={0.942} />);

    // Kiểm tra ESI 2
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("Cấp cứu khẩn (Emergent)")).toBeInTheDocument();

    // Kiểm tra nhãn Decision-Support Only bắt buộc
    expect(
      screen.getByText("Quy định an toàn lâm sàng (Decision-Support Only)")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Kết quả gợi ý hỗ trợ quyết định/i)
    ).toBeInTheDocument();
  });

  it("hiển thị độ tin cậy, model version và latency", () => {
    render(
      <AiResultCard
        predictedEsi={1}
        confidence={0.965}
        modelVersion="v2.0-xgboost"
        latencyMs={42}
      />
    );

    expect(screen.getByText("96.5%")).toBeInTheDocument();
    expect(screen.getByText("v2.0-xgboost")).toBeInTheDocument();
    expect(screen.getByText("42ms")).toBeInTheDocument();
  });

  it("gọi callback onConfirm khi bác sĩ bấm xác nhận ESI", () => {
    const handleConfirm = vi.fn();
    render(
      <AiResultCard
        predictedEsi={3}
        confidence={0.88}
        onConfirm={handleConfirm}
      />
    );

    const confirmButton = screen.getByRole("button", {
      name: /Xác nhận ESI 3/i,
    });
    fireEvent.click(confirmButton);

    expect(handleConfirm).toHaveBeenCalledWith(3);
  });

  it("cho phép bác sĩ mở form ghi đè ESI và nhập lý do", () => {
    const handleOverride = vi.fn();
    render(
      <AiResultCard
        predictedEsi={4}
        confidence={0.85}
        onOverride={handleOverride}
      />
    );

    // Bấm nút điều chỉnh
    const editButton = screen.getByRole("button", {
      name: /Điều chỉnh ESI khác/i,
    });
    fireEvent.click(editButton);

    expect(screen.getByText("Điều chỉnh mức ESI lâm sàng")).toBeInTheDocument();

    // Chọn mức ESI 2
    const esi2Button = screen.getByRole("button", { name: "2" });
    fireEvent.click(esi2Button);

    // Nhập lý do
    const reasonInput = screen.getByPlaceholderText(/Bệnh nhân có tiền sử/i);
    fireEvent.change(reasonInput, {
      target: { value: "Bệnh nhân bắt đầu khó thở tím tái" },
    });

    // Bấm lưu thay đổi
    const saveButton = screen.getByRole("button", {
      name: /Lưu thay đổi ESI 2/i,
    });
    fireEvent.click(saveButton);

    expect(handleOverride).toHaveBeenCalledWith(
      2,
      "Bệnh nhân bắt đầu khó thở tím tái"
    );
  });

  it("khóa nút xác nhận và hiển thị thông báo an toàn y tế khi người xem là Điều dưỡng (userRole = 'nurse')", () => {
    render(
      <AiResultCard
        predictedEsi={2}
        confidence={0.92}
        userRole="nurse"
      />
    );

    // Thông báo phân quyền chỉ bác sĩ mới có quyền
    expect(
      screen.getByText(/Chỉ Bác sĩ điều trị mới có quyền xác nhận hoặc ghi đè phân cấp ESI/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Điều dưỡng \(Nurse\)/i)
    ).toBeInTheDocument();

    // Không hiển thị nút xác nhận hay điều chỉnh
    expect(screen.queryByRole("button", { name: /Xác nhận ESI/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Điều chỉnh ESI khác/i })).not.toBeInTheDocument();
  });

  it("cho phép bác sĩ duyệt khi isDoctor=true hoặc userRole='doctor'", () => {
    render(
      <AiResultCard
        predictedEsi={1}
        confidence={0.99}
        isDoctor={true}
      />
    );

    expect(screen.getByRole("button", { name: /Xác nhận ESI 1/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Điều chỉnh ESI khác/i })).toBeInTheDocument();
  });

  it("cho phép bác sĩ bấm 'Thay đổi mức ESI' khi kết quả đã được duyệt trước đó", () => {
    const handleReopen = vi.fn();
    render(
      <AiResultCard
        predictedEsi={2}
        confidence={0.92}
        status="confirmed"
        confirmedEsi={2}
        isDoctor={true}
        onReopen={handleReopen}
      />
    );

    const reconfirmBtn = screen.getByRole("button", { name: /Thay đổi mức ESI/i });
    expect(reconfirmBtn).toBeInTheDocument();
    fireEvent.click(reconfirmBtn);
    expect(handleReopen).toHaveBeenCalled();
  });

  it("khóa quyền thay đổi ESI đối với điều dưỡng khi kết quả đã duyệt", () => {
    render(
      <AiResultCard
        predictedEsi={2}
        confidence={0.92}
        status="confirmed"
        confirmedEsi={2}
        userRole="nurse"
        isDoctor={false}
      />
    );

    expect(screen.queryByRole("button", { name: /Thay đổi mức ESI/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Y tá chỉ có quyền xác nhận xử lý — Không được thay đổi mức ESI/i)).toBeInTheDocument();
  });

  it("cho phép Điều dưỡng (userRole = 'nurse') xác nhận xử lý và KHÔNG hiển thị nút thay đổi ESI đối với các ca ESI khác (ESI 3, 4, 5)", () => {
    const handleConfirm = vi.fn();
    const handleOverride = vi.fn();

    render(
      <AiResultCard
        predictedEsi={4}
        confidence={0.91}
        userRole="nurse"
        onConfirm={handleConfirm}
        onOverride={handleOverride}
      />
    );

    // Điều dưỡng thấy nút xác nhận xử lý ca bệnh
    const confirmBtn = screen.getByRole("button", { name: /^Xác nhận xử lý$/i });
    expect(confirmBtn).toBeInTheDocument();

    // Điều dưỡng KHÔNG thấy nút điều chỉnh thay đổi ESI
    expect(screen.queryByRole("button", { name: /Điều chỉnh ESI khác/i })).not.toBeInTheDocument();

    fireEvent.click(confirmBtn);
    expect(handleConfirm).toHaveBeenCalledWith(4);
  });

  it("khóa quyền thay đổi ESI đối với Điều dưỡng khi kết quả đã xác nhận xử lý", () => {
    const handleReopen = vi.fn();
    render(
      <AiResultCard
        predictedEsi={3}
        confidence={0.88}
        status="confirmed"
        confirmedEsi={3}
        userRole="nurse"
        onReopen={handleReopen}
      />
    );

    // Điều dưỡng không có nút thay đổi mức ESI (chỉ bác sĩ mới được thay đổi ESI)
    expect(screen.queryByRole("button", { name: /Thay đổi mức ESI/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Y tá chỉ có quyền xác nhận xử lý — Không được thay đổi mức ESI/i)).toBeInTheDocument();
  });
});
