import { cn } from "@/utils/cn";

export type MonoMetricTone = "default" | "verified" | "advisory" | "alert";

export interface MonoMetricProps {
  label: string;
  value: string | number;
  unit?: string;
  hint?: string;
  tone?: MonoMetricTone;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const VALUE_TONE_CLASSES: Record<MonoMetricTone, string> = {
  default: "text-[#132625]",
  verified: "text-[#1B5E3F]",
  advisory: "text-[#9A5B10]",
  alert: "text-[#B83227]",
};

const VALUE_SIZE_CLASSES: Record<"sm" | "md" | "lg", string> = {
  sm: "text-base",
  md: "text-xl",
  lg: "text-2xl sm:text-3xl",
};

export function MonoMetric({
  label,
  value,
  unit,
  hint,
  tone = "default",
  size = "md",
  className,
}: MonoMetricProps) {
  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <span className="text-xs font-medium text-[#3B5250]">{label}</span>
      <div className="flex items-baseline gap-1.5">
        <span
          className={cn(
            "font-mono-num font-semibold tracking-tight",
            VALUE_TONE_CLASSES[tone],
            VALUE_SIZE_CLASSES[size]
          )}
        >
          {value}
        </span>
        {unit ? (
          <span className="font-mono-num text-xs font-medium text-[#3B5250]">
            {unit}
          </span>
        ) : null}
      </div>
      {hint ? <span className="text-xs text-[#3B5250]">{hint}</span> : null}
    </div>
  );
}
