import { AlertTriangle, Info, RefreshCw, X } from "lucide-react";
import { cn } from "@/utils/cn";
import { ActionButton } from "./ActionButton";

export interface ErrorNoticeProps {
  title?: string;
  message: string;
  tone?: "advisory" | "alert";
  onRetry?: () => void;
  retryLabel?: string;
  onDismiss?: () => void;
  className?: string;
}

export function ErrorNotice({
  title = "Something went wrong",
  message,
  tone = "alert",
  onRetry,
  retryLabel = "Try Again",
  onDismiss,
  className,
}: ErrorNoticeProps) {
  const isAlert = tone === "alert";

  return (
    <div
      role={isAlert ? "alert" : "status"}
      className={cn(
        "rounded-xl border p-4",
        isAlert
          ? "border-[#B83227]/30 bg-[#B83227]/[0.07] text-[#132625]"
          : "border-[#C97A1B]/30 bg-[#C97A1B]/[0.09] text-[#132625]",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 shrink-0",
            isAlert ? "text-[#B83227]" : "text-[#9A5B10]"
          )}
          aria-hidden="true"
        >
          {isAlert ? (
            <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
          ) : (
            <Info className="h-5 w-5" strokeWidth={1.75} />
          )}
        </span>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-serif text-base font-semibold text-[#132625]">
            {title}
          </p>
          <p className="text-sm leading-relaxed text-[#3B5250]">{message}</p>
          {onRetry ? (
            <div className="pt-2">
              <ActionButton
                variant="secondary"
                onClick={onRetry}
                leftIcon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
              >
                {retryLabel}
              </ActionButton>
            </div>
          ) : null}
        </div>

        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notice"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#3B5250] transition-colors hover:bg-[#132625]/10 hover:text-[#132625]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
