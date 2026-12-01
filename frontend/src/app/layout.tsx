import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth-provider";
import { BedProvider } from "@/lib/bed-store";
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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full min-h-dvh flex flex-col overflow-x-hidden font-sans">
        <AuthProvider>
          <BedProvider>
            {children}
          </BedProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
