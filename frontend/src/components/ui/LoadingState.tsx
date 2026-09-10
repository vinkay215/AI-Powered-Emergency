import { Loader2 } from "lucide-react";

export interface LoadingStateProps {
  /** Optional message displayed below the spinner */
  message?: string;
}

/**
 * Centered loading indicator with subtle animation.
 * Use this component while fetching data or during route transitions.
 */
export function LoadingState({ message }: LoadingStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 space-y-4">
      <Loader2 className="animate-spin size-12 text-[var(--teal)]" />
      {message && <p className="text-sm text-[var(--muted-ink)]">{message}</p>}
    </div>
  );
}
