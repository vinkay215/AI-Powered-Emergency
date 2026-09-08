import { AlertTriangle } from "lucide-react";

export interface ErrorStateProps {
  /** Error message to display */
  message: string;
  /** Optional callback for retry action */
  onRetry?: () => void;
}

/**
 * Generic error UI with optional retry button.
 */
export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 space-y-4 text-center">
      <AlertTriangle className="size-12 text-red-500" />
      <p className="text-sm font-medium text-[var(--muted-ink)]">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-2 rounded-md bg-[var(--teal)] px-4 py-2 text-sm font-medium text-white hover:bg-[color-mix(in_oklab,var(--teal)_80%,transparent)]"
        >
          Thử lại
        </button>
      )}
    </div>
  );
}
