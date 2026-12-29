import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { useShouldDisableMotion } from "@/design-system/motion";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";

export type EditorialSpotlightTone =
  | "surface"
  | "paper"
  | "emerald"
  | "muga"
  | "vermilion";

export interface EditorialSpotlightCardProps
  extends Omit<
    HTMLAttributes<HTMLElement>,
    | "id"
    | "className"
    | "children"
    | "onPointerMove"
    | "onPointerLeave"
    | "onPointerCancel"
  > {
  children: ReactNode;
  as?: "div" | "section" | "article";
  spotlightColor?: string;
  tone?: EditorialSpotlightTone;
  paddingClassName?: string;
  className?: string;
  id?: string;
  ariaLabel?: string;
  dataTestId?: string;
}

const DEFAULT_SPOTLIGHT_COLOR = "rgba(201, 122, 27, 0.08)";
const SPOTLIGHT_TRANSITION = "opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)";

const TONE_CLASSES: Readonly<Record<EditorialSpotlightTone, string>> = {
  surface:
    "pothik-card bg-[var(--pothik-surface)] border-[color:var(--pothik-hairline)]",
  paper:
    "pothik-card-paper bg-[#F1ECE1] border-[color:var(--pothik-hairline)]",
  emerald:
    "bg-[#1B5E3F]/[0.06] border-[#1B5E3F]/20 shadow-[var(--pothik-shadow-editorial)]",
  muga:
    "bg-[#C97A1B]/[0.08] border-[#C97A1B]/25 shadow-[var(--pothik-shadow-editorial)]",
  vermilion:
    "bg-[#B83227]/[0.06] border-[#B83227]/25 shadow-[var(--pothik-shadow-editorial)]",
};

function canUsePointerSpotlight(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  if (
    typeof navigator !== "undefined" &&
    /\bjsdom\b/i.test(navigator.userAgent)
  ) {
    return false;
  }
  if (typeof window.matchMedia !== "function") {
    return false;
  }
  return (
    window.matchMedia("(pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Light editorial spotlight card inspired by ReactBits SpotlightCard.
 * Uses a DOM ref overlay so pointer movement triggers zero React re-renders,
 * and collapses to a static surface on touch, Trail Mode, High Contrast, and Reduced Motion.
 */
export function EditorialSpotlightCard({
  children,
  as = "div",
  spotlightColor = DEFAULT_SPOTLIGHT_COLOR,
  tone = "surface",
  paddingClassName = "p-5 sm:p-6",
  className,
  id,
  ariaLabel,
  dataTestId,
  "aria-label": nativeAriaLabel,
  ...rest
}: EditorialSpotlightCardProps) {
  const hookDisableMotion = useShouldDisableMotion();
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const [pointerFine, setPointerFine] = useState<boolean>(() =>
    canUsePointerSpotlight()
  );

  const containerRef = useRef<HTMLElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const assignContainerRef = useCallback((node: HTMLElement | null) => {
    containerRef.current = node;
  }, []);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const fineQuery = window.matchMedia("(pointer: fine)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const syncCapability = () => {
      setPointerFine(fineQuery.matches && !motionQuery.matches);
    };
    syncCapability();

    if (
      typeof fineQuery.addEventListener !== "function" ||
      typeof motionQuery.addEventListener !== "function"
    ) {
      return;
    }

    fineQuery.addEventListener("change", syncCapability);
    motionQuery.addEventListener("change", syncCapability);
    return () => {
      fineQuery.removeEventListener("change", syncCapability);
      motionQuery.removeEventListener("change", syncCapability);
    };
  }, []);

  const spotlightEnabled =
    pointerFine &&
    !trailMode &&
    !reduceMotion &&
    !highContrast &&
    !hookDisableMotion;

  useEffect(() => {
    if (!spotlightEnabled && overlayRef.current) {
      overlayRef.current.style.opacity = "0";
      overlayRef.current.style.background = "";
    }
  }, [spotlightEnabled]);

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!spotlightEnabled || event.pointerType === "touch") {
      return;
    }
    const card = containerRef.current;
    const overlay = overlayRef.current;
    if (!card || !overlay) {
      return;
    }

    const rect = card.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
    overlay.style.background = `radial-gradient(360px circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, ${spotlightColor}, transparent 70%)`;
    overlay.style.opacity = "1";
  };

  const handlePointerClear = () => {
    const overlay = overlayRef.current;
    if (overlay) {
      overlay.style.opacity = "0";
    }
  };

  const Component = as;
  const resolvedAriaLabel = ariaLabel ?? nativeAriaLabel;

  return (
    <Component
      ref={assignContainerRef}
      id={id}
      aria-label={resolvedAriaLabel}
      data-testid={dataTestId}
      data-spotlight-enabled={spotlightEnabled ? "true" : "false"}
      onPointerMove={spotlightEnabled ? handlePointerMove : undefined}
      onPointerLeave={spotlightEnabled ? handlePointerClear : undefined}
      onPointerCancel={spotlightEnabled ? handlePointerClear : undefined}
      className={cn(
        "relative overflow-hidden rounded-2xl border print:break-inside-avoid print:border-[#D8D2C5] print:bg-[#FFFFFF] print:shadow-none",
        highContrast
          ? "border-[#132625] bg-[#FFFFFF] shadow-none"
          : TONE_CLASSES[tone],
        paddingClassName,
        className
      )}
      {...rest}
    >
      {spotlightEnabled ? (
        <div
          ref={overlayRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 print-hidden"
          style={{ transition: SPOTLIGHT_TRANSITION }}
        />
      ) : null}
      <div className="relative z-10">{children}</div>
    </Component>
  );
}
