import React from "react";

export interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Consistent page wrapper with max‑width, padding and subtle entrance animation.
 */
export function PageContainer({ children, className }: PageContainerProps) {
  return (
    <section
      className={`mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8 ${className ?? ""}`}
    >
      {children}
    </section>
  );
}
