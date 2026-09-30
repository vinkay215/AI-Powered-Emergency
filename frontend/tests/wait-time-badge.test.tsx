import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { WaitTimeBadge } from "@/components/wait-time-badge";

describe("WaitTimeBadge", () => {
  it("ESI 1 hiển thị xử trí ngay", () => {
    render(<WaitTimeBadge esi={1} waitMinutes={3} />);
    expect(screen.getByText("Xử trí ngay")).toBeInTheDocument();
  });

  it("hiển thị chờ / mục tiêu khi trong ngưỡng", () => {
    render(<WaitTimeBadge esi={2} waitMinutes={5} />);
    expect(screen.getByText("Chờ 5′ / 15′")).toBeInTheDocument();
  });

  it("hiển thị số phút vượt khi quá ngưỡng và có nhãn title", () => {
    render(<WaitTimeBadge esi={3} waitMinutes={75} />);
    expect(screen.getByText("Chờ 75′ · vượt 15′")).toBeInTheDocument();
  });

  it("ẩn mục tiêu khi showTarget=false", () => {
    render(<WaitTimeBadge esi={2} waitMinutes={5} showTarget={false} />);
    expect(screen.getByText("Chờ 5′")).toBeInTheDocument();
  });
});
