import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { EsiAlertBanner } from "@/components/ai/EsiAlertBanner";

describe("EsiAlertBanner", () => {
  it("render khối cảnh báo đỏ khi ESI = 1", () => {
    render(
      <EsiAlertBanner
        esiLevel={1}
        patientName="Nguyễn Văn A"
        patientCode="BN-001"
        alertReason="SpO2 = 78%, trụy mạch"
      />
    );

    expect(screen.getByText("CẢNH BÁO ESI 1 · HỒI SỨC")).toBeInTheDocument();
    expect(screen.getByText("Nguyễn Văn A")).toBeInTheDocument();
    expect(screen.getByText(/SpO2 = 78%, trụy mạch/i)).toBeInTheDocument();
  });

  it("render khối cảnh báo cam khi ESI = 2", () => {
    render(
      <EsiAlertBanner
        esiLevel={2}
        patientName="Trần Thị B"
        patientCode="BN-002"
        alertReason="Đau ngực dữ dội, SpO2 88%"
      />
    );

    expect(screen.getByText("CẢNH BÁO ESI 2 · CẤP CỨU KHẨN")).toBeInTheDocument();
    expect(screen.getByText("Trần Thị B")).toBeInTheDocument();
  });

  it("không hiển thị khi ESI = 3, 4, 5 (không phải cấp cứu khẩn)", () => {
    const { container } = render(
      <EsiAlertBanner
        esiLevel={3}
        patientName="Lê Văn C"
        patientCode="BN-003"
        alertReason="Đau bụng"
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it("cho phép nhân viên bấm Xác nhận xử lý (Acknowledge)", () => {
    const handleAck = vi.fn();
    render(
      <EsiAlertBanner
        esiLevel={1}
        patientName="Phạm Văn D"
        patientCode="BN-004"
        alertReason="Hôn mê sâu GCS 6"
        onAcknowledge={handleAck}
      />
    );

    const ackButton = screen.getByRole("button", {
      name: /Xác nhận xử lý/i,
    });
    fireEvent.click(ackButton);

    expect(handleAck).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Đã xác nhận tiếp nhận")).toBeInTheDocument();
  });

  it("cho phép bấm tắt/bật chuông cảnh báo (Mute/Unmute)", () => {
    render(
      <EsiAlertBanner
        esiLevel={2}
        patientName="Vũ Thị E"
        patientCode="BN-005"
        alertReason="Khó thở cấp"
        autoSiren={true}
      />
    );

    const muteButton = screen.getByRole("button", {
      name: /Tắt chuông/i,
    });
    fireEvent.click(muteButton);

    expect(screen.getByText("Đã tắt chuông")).toBeInTheDocument();
  });

  it("render thẻ tiếp nhận phân luồng ESI 3, 4, 5 khi showAllLevels = true và cho phép Y tá bấm 'Y tá xác nhận xử lý'", () => {
    const handleAck = vi.fn();
    render(
      <EsiAlertBanner
        showAllLevels={true}
        esiLevel={3}
        patientName="Lê Văn C"
        patientCode="BN-003"
        alertReason="Đau bụng hạ sườn phải sốt 38.5°C"
        userRole="nurse"
        onAcknowledge={handleAck}
      />
    );

    // Kiểm tra thông tin ESI 3
    expect(screen.getByText(/TIẾP NHẬN PHÂN LUỒNG ESI 3/i)).toBeInTheDocument();
    expect(screen.getByText("Lê Văn C")).toBeInTheDocument();

    // Kiểm tra nút Y tá xác nhận xử lý
    const nurseButton = screen.getByRole("button", {
      name: /Y tá xác nhận xử lý/i,
    });
    expect(nurseButton).toBeInTheDocument();

    fireEvent.click(nurseButton);
    expect(handleAck).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Đã xác nhận tiếp nhận")).toBeInTheDocument();
  });

  it("khóa nút xác nhận đối với Y tá khi ca bệnh là ESI 1 hoặc 2", () => {
    render(
      <EsiAlertBanner
        esiLevel={1}
        patientName="Nguyễn Văn A"
        patientCode="BN-001"
        userRole="nurse"
      />
    );

    // Nút Bác sĩ duyệt ESI 1 bị vô hiệu hóa đối với Y tá
    const lockedBtn = screen.getByRole("button", {
      name: /Bác sĩ duyệt ESI 1/i,
    });
    expect(lockedBtn).toBeInTheDocument();
    expect(lockedBtn).toBeDisabled();
  });
});
