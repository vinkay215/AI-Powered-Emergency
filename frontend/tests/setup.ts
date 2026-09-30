import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Vitest không bật globals nên React Testing Library không tự đăng ký
// cleanup — làm thủ công để mỗi test có DOM sạch.
afterEach(() => {
  cleanup();
});
