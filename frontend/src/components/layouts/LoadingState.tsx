import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export interface LoadingStateProps {
  /** Message displayed under the spinner */
  message?: string;
  /** Additional CSS classes */
  className?: string;
  /** Size of the spinner icon */
  size?: "sm" | "md" | "lg";
}

const SIZES = {
  sm: "size-5",
  md: "size-8",
  lg: "size-12",
} as const;

/**
 * Full-area centered loading spinner with optional message.
 * Use inside any page or section to indicate loading state.
 */
export function LoadingState({
  message = "Đang tải dữ liệu…",
  className,
  size = "md",
}: LoadingStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 py-16 text-[var(--muted-ink)]",
        className
      )}
      role="status"
      aria-live="polite"
    >
      <Loader2 className={cn(SIZES[size], "animate-spin text-[var(--teal)]")} />
      {message && <p className="text-sm animate-pulse">{message}</p>}
    </div>
  );
}
