import type { ReactNode } from "react";
import { Compass } from "lucide-react";
import { cn } from "@/utils/cn";

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-[#132625]/12 bg-[#F1ECE1]/60 px-5 py-8 text-center",
        className
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 600 180"
        fill="none"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full text-[#132625]/[0.07]"
      >
        <path
          d="M-20 140 C 80 95, 160 155, 270 110 C 370 70, 460 130, 620 85"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <path
          d="M-20 110 C 100 60, 190 120, 300 75 C 400 35, 490 95, 620 55"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M-20 165 C 95 130, 210 175, 330 140 C 430 110, 520 155, 620 120"
          stroke="currentColor"
          strokeWidth="1"
        />
      </svg>

      <div className="relative z-10 mx-auto flex max-w-md flex-col items-center gap-3">
        <div
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#132625]/15 bg-[#FBF9F4] text-[#1B5E3F]"
          aria-hidden="true"
        >
          {icon ?? <Compass className="h-5 w-5" strokeWidth={1.75} />}
        </div>
        <h3 className="font-serif text-lg font-semibold text-[#132625]">
          {title}
        </h3>
        <p className="text-sm leading-relaxed text-[#3B5250]">{description}</p>
        {action ? <div className="pt-1">{action}</div> : null}
      </div>
    </div>
  );
}
