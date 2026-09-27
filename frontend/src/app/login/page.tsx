"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  AlertCircle,
  Loader2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Clock,
  Users,
  LayoutGrid,
  Info
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth-provider";
import { roleMeta } from "@/lib/mock-data";
import type { UserRole } from "@/types";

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
  const [showPassword, setShowPassword] = useState(false);
  const [showDemoAccounts, setShowDemoAccounts] = useState(false);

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
    setShowDemoAccounts(false);
  }

  return (
    <div className="flex w-full max-w-md flex-col items-center rounded-2xl bg-white p-8 shadow-xl">
      <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
        <Activity className="size-6" />
      </div>
      <h1 className="mb-1 text-2xl font-bold text-gray-900">AI Emergency</h1>
      <p className="mb-8 text-sm text-gray-500">Đăng nhập để tiếp tục</p>

      {displayError ? (
        <div className="mb-6 flex w-full items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600" role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{displayError}</span>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="w-full space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="identifier" className="text-xs font-semibold text-gray-700">Tên đăng nhập hoặc email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
            <Input
              id="identifier"
              type="text"
              autoComplete="username"
              enterKeyHint="next"
              className="h-11 pl-9 text-sm"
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
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-xs font-semibold text-gray-700">Mật khẩu</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              enterKeyHint="go"
              className="h-11 px-9 text-sm"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(null);
              }}
              placeholder="••••••••"
              required
              disabled={pending}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <Button type="submit" className="h-11 w-full bg-blue-500 text-white hover:bg-blue-600" disabled={pending}>
          {pending ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" />
              Đang đăng nhập…
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              <ArrowRight className="size-4" />
              Đăng nhập
            </span>
          )}
        </Button>
      </form>

      <div className="relative my-6 w-full">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-200"></div>
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-white px-2 text-gray-400">Hoặc đăng nhập với</span>
        </div>
      </div>

      <Button variant="outline" className="h-11 w-full gap-2 text-gray-700" disabled={pending}>
        <LayoutGrid className="size-4 text-blue-500" />
        Tài khoản hệ thống
      </Button>

      <div className="mt-6 w-full rounded-lg bg-slate-50 p-4">
        {showDemoAccounts ? (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold text-gray-700">Chọn tài khoản demo:</p>
              <button onClick={() => setShowDemoAccounts(false)} className="text-xs text-blue-500 hover:underline">Thu gọn</button>
            </div>
            <div className="space-y-2">
              {DEMO_LOGINS.map((demo) => (
                <button
                  key={demo.identifier}
                  onClick={() => fillDemo(demo.identifier, demo.password)}
                  disabled={pending}
                  className="flex w-full items-center justify-between rounded border border-gray-200 bg-white px-3 py-2 text-left text-xs transition hover:border-blue-300 hover:bg-blue-50"
                >
                  <span className="font-medium text-gray-700">{roleMeta[demo.role].label}</span>
                  <span className="text-gray-500">{demo.identifier}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 size-4 shrink-0 text-blue-500" />
            <div>
              <p className="text-sm font-medium text-gray-800">Tài khoản demo</p>
              <button
                type="button"
                className="mt-0.5 text-xs text-blue-500 hover:underline"
                onClick={() => setShowDemoAccounts(true)}
              >
                Xem thông tin tài khoản →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-[#E5EBF2] p-4 sm:p-6 lg:p-8">
      <div className="flex w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Left Panel */}
        <div className="relative hidden w-1/2 flex-col justify-between bg-blue-600 p-10 text-white lg:flex">
          {/* Background Overlay - Replace URL with actual image if needed, or use a css gradient for now to simulate the image */}
          <div 
            className="absolute inset-0 opacity-40 mix-blend-overlay"
            style={{
              backgroundImage: 'url("https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?q=80&w=2053&auto=format&fit=crop")',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          />
          {/* Gradient Overlay for better readability */}
          <div className="absolute inset-0 bg-gradient-to-b from-blue-600/80 via-blue-700/80 to-blue-900/90" />
          
          <div className="relative z-10">
            <div className="mb-16 flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-blue-600">
                <Activity className="size-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold leading-tight tracking-tight">AI Emergency</h2>
                <p className="text-xs font-medium text-blue-100">Hệ thống phân loại bệnh nhân cấp cứu</p>
              </div>
            </div>

            <div className="space-y-2 text-4xl font-semibold tracking-tight text-white/90">
              <p>Nhanh chóng</p>
              <p>Chính xác</p>
              <p>Vì sự sống</p>
            </div>

            <p className="mt-6 max-w-xs text-sm leading-relaxed text-blue-100">
              Ứng dụng trí tuệ nhân tạo hỗ trợ phân loại bệnh nhân và điều phối luồng cấp cứu một cách hiệu quả.
            </p>
          </div>

          <div className="relative z-10 mt-12 grid grid-cols-3 gap-6 border-t border-blue-400/30 pt-8">
            <div className="flex flex-col items-center text-center">
              <ShieldCheck className="mb-3 size-6 text-blue-200" />
              <p className="text-[11px] font-medium leading-snug text-blue-100">Tăng hiệu quả phân loại ESI</p>
            </div>
            <div className="flex flex-col items-center text-center">
              <Clock className="mb-3 size-6 text-blue-200" />
              <p className="text-[11px] font-medium leading-snug text-blue-100">Tối ưu hóa luồng bệnh nhân</p>
            </div>
            <div className="flex flex-col items-center text-center">
              <Users className="mb-3 size-6 text-blue-200" />
              <p className="text-[11px] font-medium leading-snug text-blue-100">Hỗ trợ ra quyết định cho nhân viên y tế</p>
            </div>
          </div>
        </div>

        {/* Right Panel (Form) */}
        <div className="flex w-full flex-col items-center justify-center bg-blue-50/50 p-6 lg:w-1/2 lg:p-12">
          <Suspense
            fallback={
              <div className="flex w-full max-w-md flex-col items-center justify-center rounded-2xl bg-white p-12 shadow-xl">
                <Loader2 className="size-8 animate-spin text-blue-500" />
                <p className="mt-4 text-sm text-gray-500">Đang tải…</p>
              </div>
            }
          >
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
