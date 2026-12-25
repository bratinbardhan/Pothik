import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  as?: "h1" | "h2" | "h3";
  action?: ReactNode;
  className?: string;
}

const TITLE_SIZE_CLASSES: Record<"h1" | "h2" | "h3", string> = {
  h1: "text-2xl sm:text-3xl font-semibold tracking-tight",
  h2: "text-xl sm:text-2xl font-semibold tracking-tight",
  h3: "text-lg font-semibold tracking-tight",
};

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  as = "h2",
  action,
  className,
}: SectionHeaderProps) {
  const Heading = as;

  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-3",
        className
      )}
    >
      <div className="min-w-0 flex-1 space-y-1">
        {eyebrow ? (
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]">
            {eyebrow}
          </p>
        ) : null}
        <Heading
          className={cn(
            "font-serif text-[#132625] leading-snug",
            TITLE_SIZE_CLASSES[as]
          )}
        >
          {title}
        </Heading>
        {subtitle ? (
          <p className="text-sm leading-relaxed text-[#3B5250]">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
