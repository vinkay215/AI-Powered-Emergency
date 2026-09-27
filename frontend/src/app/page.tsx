import Link from "next/link";
import { Activity } from "lucide-react";

export default function HomePage() {
  return (
    <main className="flex min-h-full min-h-dvh flex-1 items-center justify-center bg-[var(--surface)] px-4 py-10">
      <div className="w-full max-w-lg text-center">
        <div className="mb-4 inline-flex items-center gap-2 text-[var(--blue)]">
          <Activity className="size-5" />
          <span className="text-sm font-semibold tracking-wide">TriageFlow</span>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
          Hệ thống triage Khoa Cấp cứu
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--muted-ink)]">
          Tiếp nhận, phân loại ESI, hàng đợi và giường ED (G01–G20). Đăng nhập
          theo vai trò để vào workspace phù hợp.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-[var(--blue)] px-5 text-sm font-medium text-white transition hover:bg-[var(--blue-deep)]"
        >
          Đăng nhập
        </Link>
      </div>
    </main>
  );
}
