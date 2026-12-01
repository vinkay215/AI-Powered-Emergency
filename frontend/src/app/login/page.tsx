"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Activity, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth-provider";

import styles from "./Login.module.css";

function LoginForm() {
  const { login } = useAuth();
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");
  const nextPath = searchParams.get("next") || undefined;

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Hiển thị thông báo nếu bị middleware từ chối quyền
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

  return (
    <section className={styles.formSection}>
      <h2 className={styles.formTitle}>Đăng nhập</h2>
      <p className={styles.formCaption}>
        Hệ thống AI-Emergency — vui lòng đăng nhập để tiếp tục.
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
            placeholder="Nhập tên tài khoản hoặc email"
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
            dưỡng, Bác sĩ, Quản lý khoa hoặc Admin.
          </p>
        </section>

        <Suspense fallback={<div className={styles.formSection}>Đang tải...</div>}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}

