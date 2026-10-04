"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Activity, AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth-provider";
import { toast } from "sonner";

function LoginForm() {
  const { login } = useAuth();
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");
  const nextPath = searchParams.get("next") || undefined;

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const displayError =
    error ||
    (urlError === "access_denied"
      ? "Bạn không có quyền truy cập vào trang vừa yêu cầu."
      : null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const result = await login(identifier, password, nextPath);
    if (!result.ok) {
      setError(result.error ?? "Đăng nhập thất bại");
    } else {
      toast.success("Đăng nhập thành công", {
        description: "Chào mừng bạn quay lại TriageFlow.",
      });
    }
    setPending(false);
  }

  return (
    <div className="mx-auto w-full max-w-sm space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-bold tracking-tight">Đăng nhập</h1>
        <p className="text-sm text-muted-foreground">
          Nhập thông tin tài khoản ED của bạn
        </p>
      </div>

      {displayError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{displayError}</span>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="identifier">Tên đăng nhập hoặc email</Label>
          <Input
            id="identifier"
            type="text"
            autoComplete="username"
            enterKeyHint="next"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              setError(null);
            }}
            placeholder="admin hoặc email@hospital.local"
            required
            disabled={pending}
            className="h-10"
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Mật khẩu</Label>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              enterKeyHint="go"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(null);
              }}
              placeholder="••••••••"
              required
              disabled={pending}
              className="h-10 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              tabIndex={-1}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={pending}
        >
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Đang đăng nhập…
            </>
          ) : (
            "Đăng nhập"
          )}
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        <Link href="/" className="underline underline-offset-4 hover:text-foreground transition-colors">
          Về trang giới thiệu
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="relative flex min-h-svh">
      {/* Left panel - branding */}
      <div className="relative hidden w-[420px] shrink-0 flex-col justify-between bg-zinc-900 p-8 text-white lg:flex xl:w-[480px]">
        <div className="hero-grid absolute inset-0" />
        <div className="relative flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-white/10">
            <Activity className="size-4 text-white" />
          </div>
          <span className="text-sm font-semibold tracking-wide">TriageFlow</span>
        </div>
        <div className="relative space-y-4">
          <blockquote className="space-y-2">
            <p className="text-lg font-medium leading-relaxed text-white/90">
              Hệ thống quản lý Khoa Cấp cứu — phân loại ESI bằng AI, theo dõi
              hàng đợi và điều phối giường bệnh.
            </p>
            <footer className="text-sm text-white/60">
              Emergency Department Management System
            </footer>
          </blockquote>
          <div className="flex flex-wrap gap-2">
            {["ESI Triage", "AI Prediction", "Queue Management", "Bed Tracking"].map(
              (tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white/80"
                >
                  {tag}
                </span>
              )
            )}
          </div>
        </div>
      </div>

      {/* Right panel - login form */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        {/* Mobile logo */}
        <div className="mb-8 flex items-center gap-2 lg:hidden">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary">
            <Activity className="size-4 text-primary-foreground" />
          </div>
          <span className="text-sm font-semibold">TriageFlow · ED Management</span>
        </div>

        <Suspense
          fallback={
            <div className="mx-auto w-full max-w-sm space-y-4 animate-pulse">
              <div className="h-8 rounded-md bg-muted" />
              <div className="h-10 rounded-md bg-muted" />
              <div className="h-10 rounded-md bg-muted" />
              <div className="h-10 rounded-md bg-muted" />
            </div>
          }
        >
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
