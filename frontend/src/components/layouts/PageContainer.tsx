import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface PageContainerProps {
  children: ReactNode;
  className?: string;
}

/** Tight HIS content wrapper. */
export function PageContainer({ children, className }: PageContainerProps) {
  return (
    <section
      className={cn(
        "mx-auto w-full max-w-7xl px-3 py-3 sm:px-4 sm:py-4 lg:px-6",
        className
      )}
    >
      {children}
    </section>
  );
}
