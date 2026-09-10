"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth-provider";
import { DEMO_USERS } from "@/lib/auth";
import { roleMeta } from "@/lib/mock-data";

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const result = await login(email, password);
    if (!result.ok) setError(result.error ?? "Đăng nhập thất bại");
    setPending(false);
  }

  function fillDemo(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  }

  return (
    <main className="relative flex min-h-full min-h-dvh flex-1 items-start justify-center clinical-surface px-4 py-6 sm:items-center sm:py-10">
      <div className="pointer-events-none absolute inset-0 hero-grid" />

      <div className="relative z-10 grid w-full max-w-4xl gap-5 lg:grid-cols-[1.1fr_0.9fr] lg:gap-6">
        <section className="animate-fade lg:flex lg:flex-col lg:justify-center">
          <div className="mb-3 inline-flex items-center gap-2 text-[var(--teal)] sm:mb-4">
            <Activity className="size-5" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em]">
              TriageFlow
            </span>
          </div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight text-[var(--ink)] sm:text-3xl lg:text-4xl">
            Đăng nhập theo vai trò để vào đúng workspace.
          </h1>
          <p className="mt-2 max-w-md text-sm text-[var(--muted-ink)] sm:mt-3 sm:text-base">
            Mỗi tài khoản truy cập workspace Khoa Cấp cứu theo vai trò: Điều
            dưỡng, Bác sĩ, Quản lý khoa hoặc Admin.
          </p>
        </section>

        <section className="animate-rise rounded-2xl border border-[var(--line)] bg-white/90 p-4 shadow-[0_1px_0_rgba(16,42,46,0.04)] backdrop-blur sm:p-6">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--ink)] sm:text-2xl">
            Đăng nhập
          </h2>
          <p className="mt-1 text-sm text-[var(--muted-ink)]">
            Prototype Sprint 0 — dùng tài khoản demo bên dưới.
          </p>

          <form onSubmit={onSubmit} className="mt-5 space-y-4 sm:mt-6">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                enterKeyHint="next"
                className="min-h-11 bg-white text-base sm:min-h-8 sm:text-sm"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nurse@hospital.local"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Mật khẩu</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                enterKeyHint="go"
                className="min-h-11 bg-white text-base sm:min-h-8 sm:text-sm"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            {error ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--urgent)]">
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              size="lg"
              className="min-h-12 w-full touch-manipulation"
              disabled={pending}
            >
              {pending ? "Đang đăng nhập…" : "Đăng nhập"}
            </Button>
          </form>

          <div className="mt-5 border-t border-[var(--line)] pt-4 sm:mt-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted-ink)]">
              Tài khoản demo
            </p>
            <ul className="space-y-2">
              {DEMO_USERS.map((u) => (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => fillDemo(u.email, u.password)}
                    className="min-h-12 w-full rounded-xl border border-[var(--line)] px-3 py-2.5 text-left text-sm transition touch-manipulation hover:border-[var(--teal)] hover:bg-[var(--mist)] active:bg-[var(--mist)]"
                  >
                    <span className="font-medium text-[var(--ink)]">
                      {roleMeta[u.role].label}
                    </span>
                    <span className="mt-0.5 block break-all text-xs text-[var(--muted-ink)]">
                      {u.email} / {u.password}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-4 text-center text-sm text-[var(--muted-ink)]">
            <Link href="/" className="inline-flex min-h-10 items-center text-[var(--teal)] hover:underline">
              Về trang chủ
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
