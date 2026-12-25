import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export type StatusBadgeTone = "neutral" | "verified" | "advisory" | "alert";

export interface StatusBadgeProps {
  tone?: StatusBadgeTone;
  icon?: ReactNode;
  mono?: boolean;
  size?: "sm" | "md";
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<StatusBadgeTone, string> = {
  neutral: "bg-[#F1ECE1] text-[#3B5250] border-[#132625]/15",
  verified: "bg-[#1B5E3F]/10 text-[#1B5E3F] border-[#1B5E3F]/25",
  advisory: "bg-[#C97A1B]/12 text-[#9A5B10] border-[#C97A1B]/30",
  alert: "bg-[#B83227]/10 text-[#B83227] border-[#B83227]/30",
};

const SIZE_CLASSES: Record<"sm" | "md", string> = {
  sm: "px-2.5 py-0.5 text-xs",
  md: "px-3 py-1 text-xs sm:text-sm",
};

export function StatusBadge({
  tone = "neutral",
  icon,
  mono = false,
  size = "sm",
  children,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium leading-tight",
        TONE_CLASSES[tone],
        SIZE_CLASSES[size],
        mono && "font-mono-num",
        className
      )}
    >
      {icon ? (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </span>
  );
}
