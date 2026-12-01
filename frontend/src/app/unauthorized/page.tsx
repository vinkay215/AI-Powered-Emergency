import Link from "next/link";

export default function UnauthorizedPage() {
  return <main className="flex min-h-dvh items-center justify-center p-6 text-center"><div><h1 className="text-3xl font-bold">403</h1><p className="mt-2 text-[var(--muted-ink)]">Bạn không có quyền truy cập trang này.</p><Link className="mt-5 inline-block text-[var(--teal)] underline" href="/">Về trang chủ</Link></div></main>;
}
