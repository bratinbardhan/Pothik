import { cn } from "@/utils/cn";

export type ShimmerSkeletonVariant = "line" | "card" | "metric" | "circle";

export interface ShimmerSkeletonProps {
  variant?: ShimmerSkeletonVariant;
  lines?: number;
  className?: string;
  label?: string;
}

export function ShimmerSkeleton({
  variant = "line",
  lines = 3,
  className,
  label = "Loading content",
}: ShimmerSkeletonProps) {
  const safeLines = Math.max(1, Math.min(12, Math.floor(lines)));

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={cn("w-full", className)}
    >
      <span className="sr-only">{label}</span>

      {variant === "line" ? (
        <div className="space-y-2.5">
          {Array.from({ length: safeLines }).map((_, index) => {
            const isLastMulti = safeLines > 1 && index === safeLines - 1;
            return (
              <div
                key={index}
                data-testid="shimmer-line"
                className={cn(
                  "pothik-shimmer h-3.5 rounded-md",
                  isLastMulti ? "w-3/4" : "w-full"
                )}
              />
            );
          })}
        </div>
      ) : null}

      {variant === "card" ? (
        <div
          data-testid="shimmer-card"
          className="rounded-xl border border-[#132625]/12 bg-[#FBF9F4] p-4 space-y-3"
        >
          <div className="pothik-shimmer h-4 w-1/3 rounded-md" />
          <div className="pothik-shimmer h-6 w-2/3 rounded-md" />
          <div className="pothik-shimmer h-3.5 w-full rounded-md" />
          <div className="pothik-shimmer h-3.5 w-4/5 rounded-md" />
        </div>
      ) : null}

      {variant === "metric" ? (
        <div data-testid="shimmer-metric" className="space-y-2">
          <div className="pothik-shimmer h-3 w-20 rounded-md" />
          <div className="pothik-shimmer h-7 w-28 rounded-md" />
        </div>
      ) : null}

      {variant === "circle" ? (
        <div
          data-testid="shimmer-circle"
          className="pothik-shimmer h-11 w-11 rounded-full"
        />
      ) : null}
    </div>
  );
}
