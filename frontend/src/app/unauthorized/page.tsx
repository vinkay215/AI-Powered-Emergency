import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--surface)] p-6">
      <div className="w-full max-w-sm rounded-md border border-[var(--line)] bg-white p-6 text-center">
        <p className="font-mono text-sm font-medium text-[var(--urgent)]">403</p>
        <h1 className="mt-2 text-lg font-semibold text-[var(--ink)]">
          Không có quyền truy cập
        </h1>
        <p className="mt-2 text-sm text-[var(--muted-ink)]">
          Tài khoản hiện tại không được phép mở trang này.
        </p>
        <div className="mt-5 flex justify-center gap-3 text-sm">
          <Link href="/login" className="text-[var(--blue)] hover:underline">
            Đăng nhập lại
          </Link>
          <Link href="/" className="text-[var(--muted-ink)] hover:underline">
            Trang chủ
          </Link>
        </div>
      </div>
    </main>
  );
}
