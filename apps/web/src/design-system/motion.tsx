import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  LazyMotion,
  MotionConfig,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import * as m from "motion/react-m";
import { cn } from "@/utils/cn";

/**
 * Editorial cubic-bezier easing curve locked by ADR-004.
 * GPU-only rule: animate only transform, opacity, clip-path, or SVG pathLength.
 * Map isolation rule: NEVER wrap Leaflet or MapLibre GL containers in layout wrappers.
 */
export const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

export const GENTLE_SPRING = {
  type: "spring",
  stiffness: 220,
  damping: 26,
  mass: 0.9,
} as const;

export const SNAPPY_SPRING = {
  type: "spring",
  stiffness: 380,
  damping: 32,
  mass: 0.75,
} as const;

const STAGGER_STEP_SEC = 0.04;
const STAGGER_CAP_SEC = 0.24;

const loadMotionFeatures = () =>
  import("./motionFeatures").then((mod) => mod.default);

export function isTrailModeActive(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return document.documentElement.dataset.trailMode === "true";
}

function isMotionSuppressed(): boolean {
  if (isTrailModeActive()) {
    return true;
  }
  if (typeof document === "undefined") {
    return false;
  }
  const { reduceMotion, highContrast } = document.documentElement.dataset;
  return reduceMotion === "true" || highContrast === "true";
}

export function useShouldDisableMotion(): boolean {
  const prefersReduced = useReducedMotion();
  const [domDisabled, setDomDisabled] = useState<boolean>(() =>
    isMotionSuppressed()
  );

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    const sync = () => {
      setDomDisabled(isMotionSuppressed());
    };
    sync();

    if (typeof MutationObserver === "undefined") {
      return;
    }
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: [
        "data-trail-mode",
        "data-reduce-motion",
        "data-high-contrast",
      ],
    });
    return () => observer.disconnect();
  }, []);

  return Boolean(prefersReduced || domDisabled);
}

export interface PothikMotionProviderProps {
  children: ReactNode;
  reducedMotion?: "user" | "always" | "never";
}

export function PothikMotionProvider({
  children,
  reducedMotion = "user",
}: PothikMotionProviderProps) {
  return (
    <MotionConfig reducedMotion={reducedMotion}>
      <LazyMotion features={loadMotionFeatures} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}

export interface PageTransitionProps {
  children: ReactNode;
  className?: string;
}

export function PageTransition({ children, className }: PageTransitionProps) {
  const disableMotion = useShouldDisableMotion();

  if (disableMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
      className={className}
    >
      {children}
    </m.div>
  );
}

export interface StaggerListProps {
  children: ReactNode;
  className?: string;
  as?: "div" | "ul";
}

export function StaggerList({
  children,
  className,
  as = "div",
}: StaggerListProps) {
  if (as === "ul") {
    return <ul className={className}>{children}</ul>;
  }
  return <div className={className}>{children}</div>;
}

export interface StaggerItemProps {
  children: ReactNode;
  index?: number;
  className?: string;
  as?: "div" | "li";
}

export function StaggerItem({
  children,
  index = 0,
  className,
  as = "div",
}: StaggerItemProps) {
  const disableMotion = useShouldDisableMotion();
  const safeIndex = Math.max(0, Math.floor(index));
  const delay = Math.min(safeIndex * STAGGER_STEP_SEC, STAGGER_CAP_SEC);

  if (disableMotion) {
    if (as === "li") {
      return <li className={className}>{children}</li>;
    }
    return <div className={className}>{children}</div>;
  }

  const transition = {
    duration: 0.22,
    delay,
    ease: EDITORIAL_EASE,
  } as const;

  if (as === "li") {
    return (
      <m.li
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transition}
        className={className}
      >
        {children}
      </m.li>
    );
  }

  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={transition}
      className={className}
    >
      {children}
    </m.div>
  );
}

export interface AnimatedNumberProps {
  value: number;
  format?: (val: number) => string;
  className?: string;
  "aria-label"?: string;
}

function defaultInrFormatter(val: number): string {
  return Math.round(val).toLocaleString("en-IN");
}

export function AnimatedNumber({
  value,
  format = defaultInrFormatter,
  className,
  "aria-label": ariaLabel,
}: AnimatedNumberProps) {
  const disableMotion = useShouldDisableMotion();
  const safeTarget = Number.isFinite(value) ? value : 0;
  const motionVal = useMotionValue(safeTarget);
  const springVal = useSpring(motionVal, GENTLE_SPRING);
  const formatRef = useRef(format);
  formatRef.current = format;

  const [displayText, setDisplayText] = useState<string>(() =>
    format(safeTarget)
  );

  useEffect(() => {
    if (disableMotion) {
      motionVal.jump(safeTarget);
      setDisplayText(formatRef.current(safeTarget));
      return;
    }
    setDisplayText(formatRef.current(springVal.get()));
    motionVal.set(safeTarget);
  }, [disableMotion, format, motionVal, safeTarget, springVal]);

  useEffect(() => {
    if (disableMotion) {
      return;
    }
    const unsubscribe = springVal.on("change", (latest) => {
      setDisplayText(formatRef.current(latest));
    });
    return () => unsubscribe();
  }, [disableMotion, springVal]);

  return (
    <span
      className={cn("font-mono-num", className)}
      aria-label={ariaLabel}
      data-testid="animated-number"
    >
      {displayText}
    </span>
  );
}

export interface TopographicContourBgProps {
  className?: string;
}

const CONTOUR_PATHS = [
  {
    id: "ridge-mid",
    d: "M-20 140 C 90 92, 180 156, 290 108 C 390 66, 480 128, 620 82",
    strokeWidth: 1.25,
    delay: 0,
  },
  {
    id: "ridge-high",
    d: "M-20 102 C 110 56, 200 116, 315 72 C 415 32, 500 94, 620 52",
    strokeWidth: 1,
    delay: 0.08,
  },
  {
    id: "ridge-low",
    d: "M-20 168 C 100 132, 215 178, 335 142 C 435 112, 520 156, 620 122",
    strokeWidth: 1,
    delay: 0.16,
  },
] as const;

export function TopographicContourBg({ className }: TopographicContourBgProps) {
  const disableMotion = useShouldDisableMotion();

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 180"
      fill="none"
      preserveAspectRatio="none"
      data-testid="topographic-contour-bg"
      data-static={disableMotion ? "true" : "false"}
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full text-[#132625]/[0.07]",
        className
      )}
    >
      {CONTOUR_PATHS.map((contour) =>
        disableMotion ? (
          <path
            key={contour.id}
            d={contour.d}
            stroke="currentColor"
            strokeWidth={contour.strokeWidth}
          />
        ) : (
          <m.path
            key={contour.id}
            d={contour.d}
            stroke="currentColor"
            strokeWidth={contour.strokeWidth}
            initial={{ pathLength: 0.15, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{
              duration: 0.9,
              delay: contour.delay,
              ease: EDITORIAL_EASE,
            }}
          />
        )
      )}
    </svg>
  );
}
