import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/utils/cn";

export type EditorialCardTone =
  | "canvas"
  | "parchment"
  | "emerald"
  | "muga"
  | "vermilion";

export type EditorialCardPadding = "none" | "sm" | "md" | "lg";

export interface EditorialCardProps extends HTMLAttributes<HTMLElement> {
  as?: "section" | "article" | "div";
  tone?: EditorialCardTone;
  padding?: EditorialCardPadding;
  interactive?: boolean;
  children: ReactNode;
}

const TONE_CLASSES: Record<EditorialCardTone, string> = {
  canvas:
    "pothik-card bg-[var(--pothik-surface)] border-[color:var(--pothik-hairline)]",
  parchment: "bg-[#F1ECE1] border-[color:var(--pothik-hairline)]",
  emerald: "bg-[#1B5E3F]/[0.06] border-[#1B5E3F]/20",
  muga: "bg-[#C97A1B]/[0.08] border-[#C97A1B]/25",
  vermilion: "bg-[#B83227]/[0.06] border-[#B83227]/25",
};

const PADDING_CLASSES: Record<EditorialCardPadding, string> = {
  none: "",
  sm: "p-3 sm:p-4",
  md: "p-4 sm:p-5",
  lg: "p-5 sm:p-6",
};

export function EditorialCard({
  as = "section",
  tone = "canvas",
  padding = "md",
  interactive = false,
  className,
  children,
  ...rest
}: EditorialCardProps) {
  const Component = as;

  return (
    <Component
      className={cn(
        "rounded-2xl border overflow-x-clip print:break-inside-avoid print:border-[#D8D2C5] print:bg-[#FFFFFF] print:shadow-none",
        TONE_CLASSES[tone],
        PADDING_CLASSES[padding],
        interactive &&
          "transition-colors duration-150 hover:border-[color:var(--pothik-hairline-strong)]",
        className
      )}
      {...rest}
    >
      {children}
    </Component>
  );
}
