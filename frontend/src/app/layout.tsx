import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { AuthProvider } from "@/components/auth-provider";
import { AppShell } from "@/components/layouts/app-shell";
import { BedProvider } from "@/lib/bed-store";
import { decodeSession, SESSION_COOKIE } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "TriageFlow · AI Emergency Triage",
  description:
    "Hệ thống phân loại bệnh nhân tại Khoa Cấp cứu (ED) và điều phối luồng trong khoa bằng AI",
  appleWebApp: {
    capable: true,
    title: "TriageFlow",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#eef5f5",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const initialUser = decodeSession(cookieStore.get(SESSION_COOKIE)?.value);

  return (
    <html lang="vi" className="h-full antialiased">
      <body className="min-h-full min-h-dvh flex flex-col overflow-x-hidden font-sans">
        <AuthProvider initialUser={initialUser}>
          <BedProvider>
            <AppShell>{children}</AppShell>
          </BedProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
