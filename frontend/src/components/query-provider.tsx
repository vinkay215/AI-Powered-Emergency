"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * Server-state provider (TanStack Query).
 *
 * QueryClient được tạo một lần qua `useState` để cache ổn định giữa các lần
 * render — pattern khuyến nghị cho Next.js App Router. Toàn bộ dữ liệu từ
 * backend REST (queue, beds, patients, health) đi qua layer này; Zustand và
 * bed-store chỉ giữ UI state / dữ liệu prototype offline.
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 10_000,
            refetchOnWindowFocus: true,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
