import { cn } from "@/lib/utils";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ErrorStateProps {
  /** Error title */
  title?: string;
  /** Error message / description */
  message?: string;
  /** If provided, show a "Retry" button that calls this function */
  onRetry?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Full-area centered error display with optional retry action.
 * Use inside any page or section to indicate an error state.
 */
export function ErrorState({
  title = "Đã xảy ra lỗi",
  message = "Không thể tải dữ liệu. Vui lòng thử lại sau.",
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 py-16 text-center",
        className
      )}
      role="alert"
    >
      <div className="rounded-full bg-red-50 p-3">
        <AlertTriangle className="size-8 text-[var(--urgent)]" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-[var(--ink)]">{title}</h3>
        <p className="max-w-md text-sm text-[var(--muted-ink)]">{message}</p>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="gap-1.5">
          <RefreshCw className="size-4" />
          Thử lại
        </Button>
      )}
    </div>
  );
}
