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
      ? "Bạn không có quyền truy cập vào trang vừa yêu cầu. Vui lòng đăng nhập với tài khoản phù hợp."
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
    <section className={styles.panel}>
      <div className={styles.brand}>
        <Activity className="size-4" />
        <span className="text-xs font-semibold tracking-wide">TriageFlow</span>
      </div>

      <h1 className={styles.formTitle}>Đăng nhập</h1>
      <p className={styles.formCaption}>
        Tài khoản được cấp theo vai trò trong Khoa Cấp cứu.
      </p>

      {displayError ? (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{displayError}</span>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="mt-5 space-y-3.5">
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

        <Button type="submit" className={styles.button} disabled={pending}>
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
        <table className={styles.demoTable}>
          <thead>
            <tr>
              <th>Vai trò</th>
              <th>Điền nhanh</th>
            </tr>
          </thead>
          <tbody>
            {DEMO_LOGINS.map((demo) => (
              <tr key={demo.identifier}>
                <td>{roleMeta[demo.role].label}</td>
                <td>
                  <button
                    type="button"
                    onClick={() => fillDemo(demo.identifier, demo.password)}
                    disabled={pending}
                  >
                    {demo.identifier}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
      <Suspense
        fallback={
          <div className={styles.panel}>
            <p className="text-sm text-[var(--muted-ink)]">Đang tải…</p>
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </main>
  );
}
