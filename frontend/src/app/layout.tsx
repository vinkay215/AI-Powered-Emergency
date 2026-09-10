import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { IBM_Plex_Sans, Sora } from "next/font/google";
import { AuthProvider } from "@/components/auth-provider";
import { AppShell } from "@/components/layouts/app-shell";
import { BedProvider } from "@/lib/bed-store";
import { decodeSession, SESSION_COOKIE } from "@/lib/auth";
import "./globals.css";

const ibmPlex = IBM_Plex_Sans({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

const sora = Sora({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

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
    <html
      lang="vi"
      className={`${ibmPlex.variable} ${sora.variable} h-full antialiased`}
    >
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
