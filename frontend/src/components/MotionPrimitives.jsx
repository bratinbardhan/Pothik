import React, { useEffect, useRef } from "react";
import { usePreferences } from "../context/PreferencesContext";

export function AnimatedNumber({
  value,
  format = (n) => Math.round(n).toLocaleString("en-IN"),
  durationMs = 340,
  className = "",
}) {
  const { reduceMotion } = usePreferences();
  const numericTarget = Number(value);
  const isValid = Number.isFinite(numericTarget);

  const spanRef = useRef(null);
  const prevValueRef = useRef(isValid ? numericTarget : 0);
  const formatRef = useRef(format);
  formatRef.current = format;

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return undefined;

    if (!isValid) {
      el.textContent = formatRef.current(0);
      return undefined;
    }

    const startVal = prevValueRef.current;
    const endVal = numericTarget;

    if (reduceMotion || Math.abs(endVal - startVal) < 0.01) {
      el.textContent = formatRef.current(endVal);
      prevValueRef.current = endVal;
      return undefined;
    }

    let frameId = 0;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (endVal - startVal) * eased;

      if (spanRef.current) {
        spanRef.current.textContent = formatRef.current(progress >= 1 ? endVal : current);
      }

      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      } else {
        prevValueRef.current = endVal;
      }
    }

    frameId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(frameId);
      prevValueRef.current = endVal;
    };
  }, [numericTarget, isValid, durationMs, reduceMotion]);

  // Keep displayed text immediately in sync when formatter changes (e.g., INR -> USD switch)
  useEffect(() => {
    if (spanRef.current && isValid) {
      spanRef.current.textContent = format(numericTarget);
    }
  }, [format, isValid, numericTarget]);

  return (
    <span ref={spanRef} className={`font-mono-num ${className}`}>
      {isValid ? format(numericTarget) : format(0)}
    </span>
  );
}

export function LivePulseBeacon({
  active = true,
  tone = "forest",
  size = "sm",
  className = "",
}) {
  const { reduceMotion, highContrast } = usePreferences();

  const colorMap = {
    forest: { dot: "bg-[#1B5E3F]", ring: "bg-[#1B5E3F]/45" },
    gold: { dot: "bg-[#C97A1B]", ring: "bg-[#C97A1B]/45" },
    alert: { dot: "bg-[#B83227]", ring: "bg-[#B83227]/45" },
  };
  const palette = colorMap[tone] || colorMap.forest;
  const dim = size === "md" ? "h-2.5 w-2.5" : "h-2 w-2";

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${dim} ${className}`}
      aria-hidden="true"
    >
      {active && !reduceMotion && !highContrast && (
        <span
          className={`pothik-pulse-ring absolute inset-0 rounded-full ${palette.ring}`}
        />
      )}
      <span
        className={`relative inline-block rounded-full border border-[#FBF9F4] ${dim} ${palette.dot}`}
      />
    </span>
  );
}
