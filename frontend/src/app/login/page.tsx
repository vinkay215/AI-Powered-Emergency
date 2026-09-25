"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Activity, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth-provider";
import { roleMeta } from "@/lib/mock-data";
import type { UserRole } from "@/types";

import styles from "./Login.module.css";

/** Demo accounts — provision via `scripts/seed_demo_accounts.py`. */
const DEMO_LOGINS: Array<{
  role: UserRole;
  identifier: string;
  password: string;
}> = [
  { role: "admin", identifier: "admin@hospital.local", password: "admin1234" },
  { role: "nurse", identifier: "nurse@hospital.local", password: "nurse1234" },
  { role: "doctor", identifier: "doctor@hospital.local", password: "doctor1234" },
  { role: "manager", identifier: "manager@hospital.local", password: "manager1234" },
];

function LoginForm() {
  const { login } = useAuth();
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");
  const nextPath = searchParams.get("next") || undefined;

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const displayError =
    error ||
    (urlError === "access_denied"
      ? "Bạn không có quyền truy cập vào trang vừa yêu cầu. Vui lòng đăng nhập với tài khoản có vai trò phù hợp."
      : null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const result = await login(identifier, password, nextPath);
    if (!result.ok) {
      setError(result.error ?? "Đăng nhập thất bại");
    }
    setPending(false);
  }

  function fillDemo(demoIdentifier: string, demoPassword: string) {
    setIdentifier(demoIdentifier);
    setPassword(demoPassword);
    setError(null);
  }

  return (
    <section className={styles.formSection}>
      <h2 className={styles.formTitle}>Đăng nhập</h2>
      <p className={styles.formCaption}>
        Hệ thống AI-Emergency — đăng nhập bằng tài khoản được cấp quyền theo vai trò.
      </p>

      {displayError ? (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle className="size-4 shrink-0 text-red-600 mt-0.5" />
          <span>{displayError}</span>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="mt-5 space-y-4 sm:mt-6">
        <div className={styles.inputGroup}>
          <Label htmlFor="identifier">Tên đăng nhập hoặc email</Label>
          <Input
            id="identifier"
            type="text"
            autoComplete="username"
            enterKeyHint="next"
            className={styles.input}
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              setError(null);
            }}
            placeholder="nurse@hospital.local"
            required
            disabled={pending}
          />
        </div>
        <div className={styles.inputGroup}>
          <Label htmlFor="password">Mật khẩu</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            enterKeyHint="go"
            className={styles.input}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            placeholder="••••••••"
            required
            disabled={pending}
          />
        </div>

        <Button
          type="submit"
          size="lg"
          className={styles.button}
          disabled={pending}
        >
          {pending ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" />
              Đang đăng nhập…
            </span>
          ) : (
            "Đăng nhập"
          )}
        </Button>
      </form>

      <div className={styles.demoContainer}>
        <p className={styles.demoTitle}>Tài khoản demo</p>
        <div className={styles.demoList}>
          {DEMO_LOGINS.map((demo) => (
            <button
              key={demo.identifier}
              type="button"
              className={styles.demoButton}
              onClick={() => fillDemo(demo.identifier, demo.password)}
              disabled={pending}
            >
              <span className="font-medium text-[var(--ink)]">
                {roleMeta[demo.role].label}
              </span>
              <span className="mt-0.5 block break-all text-xs text-[var(--muted-ink)]">
                {demo.identifier} / {demo.password}
              </span>
            </button>
          ))}
        </div>
      </div>

      <p className={styles.bottomLink}>
        <Link href="/" className={styles.homeLink}>
          Về trang chủ
        </Link>
      </p>
    </section>
  );
}

export default function LoginPage() {
  return (
    <main className={styles.container}>
      <div className="pointer-events-none absolute inset-0 hero-grid" />

      <div className={styles.gridWrapper}>
        <section className={styles.leftSection}>
          <div className={styles.headerRow}>
            <Activity className="size-5" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em]">
              TriageFlow · AI-Emergency
            </span>
          </div>
          <h1 className={styles.title}>
            Đăng nhập theo vai trò để vào đúng workspace.
          </h1>
          <p className={styles.subtitle}>
            Mỗi tài khoản truy cập workspace Khoa Cấp cứu theo vai trò: Điều
            dưỡng, Bác sĩ, Quản lý khoa hoặc Admin. Phân quyền được kiểm soát
            bằng JWT HttpOnly cookie.
          </p>
        </section>

        <Suspense fallback={<div className={styles.formSection}>Đang tải...</div>}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
