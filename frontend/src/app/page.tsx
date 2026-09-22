import Link from "next/link";
import {
  Activity,
  Stethoscope,
  ClipboardPlus,
  LineChart,
  Shield,
} from "lucide-react";
import { roleMeta } from "@/lib/mock-data";
import type { UserRole } from "@/types";

const icons: Record<UserRole, typeof Stethoscope> = {
  admin: Shield,
  nurse: ClipboardPlus,
  doctor: Stethoscope,
  manager: LineChart,
};

export default function HomePage() {
  return (
    <main className="relative flex min-h-full min-h-dvh flex-1 flex-col overflow-hidden clinical-surface">
      <div className="pointer-events-none absolute inset-0 hero-grid" />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="animate-fade mb-6 max-w-2xl sm:mb-8">
          <div className="mb-4 inline-flex items-center gap-2 text-[var(--teal)] sm:mb-5">
            <Activity className="size-5" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em]">
              TriageFlow
            </span>
          </div>
          <h1 className="font-[family-name:var(--font-display)] text-[1.75rem] font-semibold leading-tight tracking-tight text-[var(--ink)] sm:text-4xl md:text-5xl">
            Phân loại cấp cứu bằng AI — trong phạm vi Khoa Cấp cứu.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--muted-ink)] sm:mt-4 sm:text-base md:text-lg">
            Hệ thống hỗ trợ tiếp nhận, triage ESI, hàng đợi và giường ED (G01–G20).
            Không mở rộng ra nội trú hay quản lý toàn viện.
          </p>
          <div className="mt-5 sm:mt-6">
            <Link
              href="/login"
              className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-[var(--teal)] px-4 text-sm font-medium text-white transition touch-manipulation hover:bg-[var(--teal-deep)] sm:h-11 sm:w-auto"
            >
              Vào hệ thống (chọn vai trò)
            </Link>
          </div>
        </div>

        <div className="animate-rise grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
          {(Object.keys(roleMeta) as UserRole[]).map((role) => {
            const meta = roleMeta[role];
            const Icon = icons[role];
            return (
              <div
                key={role}
                className="rounded-2xl border border-[var(--line)] bg-white/80 p-4 backdrop-blur sm:p-5"
              >
                <div className="mb-3 inline-flex size-10 items-center justify-center rounded-xl bg-[var(--mist)] text-[var(--teal)] sm:mb-4">
                  <Icon className="size-5" />
                </div>
                <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)] sm:text-xl">
                  {meta.label}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted-ink)] sm:mt-2">
                  {meta.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
