import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { AuthProvider } from "@/components/auth-provider";
import { BedProvider } from "@/lib/bed-store";
import { QueryProvider } from "@/components/query-provider";
import { RealtimeAlerts } from "@/components/realtime-alerts";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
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
  themeColor: "#f5f7fa",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="vi"
      className={`h-full antialiased ${ibmPlexSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-full min-h-dvh flex flex-col overflow-x-hidden font-sans">
        <QueryProvider>
          <AuthProvider>
            <BedProvider>
              {children}
              <RealtimeAlerts />
            </BedProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
