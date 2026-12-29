import { Fragment, useMemo } from "react";
import * as m from "motion/react-m";
import { EDITORIAL_EASE, useShouldDisableMotion } from "@/design-system/motion";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";

export interface EditorialSplitTextProps {
  text: string;
  as?: "h1" | "h2" | "p";
  className?: string;
  disableMotion?: boolean;
  delay?: number;
  stagger?: number;
  dataTestId?: string;
}

const WORD_DURATION_SEC = 0.45;
const MAX_TOTAL_ENTRANCE_SEC = 0.54;
const MAX_INITIAL_DELAY_SEC = 0.06;

function isStaticFallbackEnvironment(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  if (typeof navigator !== "undefined" && /\bjsdom\b/i.test(navigator.userAgent)) {
    return true;
  }
  if (typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function EditorialSplitText({
  text,
  as = "h1",
  className,
  disableMotion = false,
  delay = 0.04,
  stagger = 0.045,
  dataTestId,
}: EditorialSplitTextProps) {
  const hookDisableMotion = useShouldDisableMotion();
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const shouldRenderStatic =
    disableMotion ||
    hookDisableMotion ||
    trailMode ||
    reduceMotion ||
    highContrast ||
    isStaticFallbackEnvironment();

  const words = useMemo(
    () => text.trim().split(/\s+/).filter((word) => word.length > 0),
    [text]
  );

  const Tag = as;

  if (shouldRenderStatic || words.length === 0) {
    return (
      <Tag className={cn("font-display", className)} data-testid={dataTestId}>
        {text}
      </Tag>
    );
  }

  const safeDelay = Math.max(0, Math.min(delay, MAX_INITIAL_DELAY_SEC));
  const maxStaggerWindow = Math.max(
    0,
    MAX_TOTAL_ENTRANCE_SEC - safeDelay - WORD_DURATION_SEC
  );
  const effectiveStagger =
    words.length > 1
      ? Math.min(Math.max(0, stagger), maxStaggerWindow / (words.length - 1))
      : 0;

  return (
    <Tag
      className={cn("font-display", className)}
      aria-label={text}
      data-testid={dataTestId}
    >
      <span aria-hidden="true">
        {words.map((word, index) => (
          <Fragment key={`${word}-${index}`}>
            <span className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-bottom">
              <m.span
                className="inline-block"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: WORD_DURATION_SEC,
                  delay: safeDelay + index * effectiveStagger,
                  ease: EDITORIAL_EASE,
                }}
              >
                {word}
              </m.span>
            </span>
            {index < words.length - 1 ? " " : null}
          </Fragment>
        ))}
      </span>
    </Tag>
  );
}
