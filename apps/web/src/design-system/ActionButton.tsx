import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/utils/cn";

export type ActionButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ActionButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ActionButtonVariant;
  size?: "md" | "lg";
  loading?: boolean;
  loadingLabel?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ActionButtonVariant, string> = {
  primary:
    "bg-[#1B5E3F] text-[#FBF9F4] hover:bg-[#154B32] border border-transparent",
  secondary:
    "bg-[#F1ECE1] text-[#132625] hover:bg-[#E7E0D1] border border-[#132625]/15",
  ghost:
    "bg-transparent text-[#132625] hover:bg-[#F1ECE1] border border-transparent",
  danger:
    "bg-[#B83227] text-[#FBF9F4] hover:bg-[#99271E] border border-transparent",
};

const SIZE_CLASSES: Record<"md" | "lg", string> = {
  md: "min-h-[44px] px-4 py-2 text-sm",
  lg: "min-h-[48px] px-5 py-2.5 text-base",
};

export function ActionButton({
  variant = "primary",
  size = "md",
  loading = false,
  loadingLabel,
  leftIcon,
  rightIcon,
  fullWidth = false,
  type = "button",
  disabled,
  className,
  children,
  ...rest
}: ActionButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] disabled:cursor-not-allowed disabled:opacity-60",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && "w-full",
        className
      )}
      {...rest}
    >
      {loading ? (
        <Loader2
          className="h-4 w-4 shrink-0 motion-safe:animate-spin"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      ) : leftIcon ? (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {leftIcon}
        </span>
      ) : null}
      <span>{loading && loadingLabel ? loadingLabel : children}</span>
      {!loading && rightIcon ? (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {rightIcon}
        </span>
      ) : null}
    </button>
  );
}
