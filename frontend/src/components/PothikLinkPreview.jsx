import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { autoUpdate, computePosition, flip, offset, shift } from "@floating-ui/dom";
import { Info } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

export default function PothikLinkPreview({
  description = "",
  metaBadge = "",
  coordsLabel = "",
  title = "",
  showTouchTrigger = false,
  className = "",
  children,
}) {
  const prefs = usePreferences() || {};
  const reduceMotion = Boolean(prefs.reduceMotion);
  const highContrast = Boolean(prefs.highContrast);

  const tooltipId = useId();
  const anchorRef = useRef(null);
  const floatingRef = useRef(null);
  const openTimerRef = useRef(0);
  const closeTimerRef = useRef(0);

  const [open, setOpen] = useState(false);
  const [touchMode, setTouchMode] = useState(false);
  const [floatingPos, setFloatingPos] = useState({
    x: 12,
    y: 12,
    placement: "top",
    ready: false,
  });

  const clearTimers = useCallback(() => {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = 0;
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = 0;
    }
  }, []);

  const scheduleOpen = useCallback(() => {
    if (!description && !metaBadge && !coordsLabel) return;
    clearTimers();
    setTouchMode(false);
    openTimerRef.current = window.setTimeout(() => {
      setFloatingPos((prev) => ({ ...prev, ready: false }));
      setOpen(true);
    }, 180);
  }, [clearTimers, description, metaBadge, coordsLabel]);

  const scheduleClose = useCallback(() => {
    clearTimers();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 70);
  }, [clearTimers]);

  const closeImmediately = useCallback(() => {
    clearTimers();
    setOpen(false);
  }, [clearTimers]);

  useEffect(() => {
    if (!open) return undefined;
    const referenceEl = anchorRef.current;
    const floatingEl = floatingRef.current;
    if (!referenceEl || !floatingEl) return undefined;

    let active = true;

    const update = () => {
      computePosition(referenceEl, floatingEl, {
        strategy: "fixed",
        placement: "top",
        middleware: [
          offset(10),
          flip({
            padding: 12,
            fallbackPlacements: [
              "bottom",
              "top-start",
              "top-end",
              "bottom-start",
              "bottom-end",
            ],
          }),
          shift({ padding: 12 }),
        ],
      }).then(({ x, y, placement }) => {
        if (!active) return;
        setFloatingPos({
          x: Math.round(x),
          y: Math.round(y),
          placement,
          ready: true,
        });
      });
    };

    const cleanup = autoUpdate(referenceEl, floatingEl, update);
    return () => {
      active = false;
      cleanup();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    function handleKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    function handleOutsidePointer(e) {
      if (
        anchorRef.current?.contains(e.target) ||
        (touchMode && floatingRef.current?.contains(e.target))
      ) {
        return;
      }
      setOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handleOutsidePointer);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handleOutsidePointer);
    };
  }, [open, touchMode]);

  useEffect(() => clearTimers, [clearTimers]);

  const isTopPlacement = floatingPos.placement.startsWith("top");
  const secondaryMeta = [metaBadge, coordsLabel].filter(Boolean).join(" · ");

  const tooltipPortal =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {open && (
              <div
                ref={floatingRef}
                style={{
                  position: "fixed",
                  left: `${floatingPos.x}px`,
                  top: `${floatingPos.y}px`,
                  maxWidth: "min(240px, calc(100vw - 24px))",
                  zIndex: 80,
                  visibility: floatingPos.ready ? "visible" : "hidden",
                }}
                className={touchMode ? "pointer-events-auto" : "pointer-events-none"}
              >
                <motion.div
                  id={tooltipId}
                  role="tooltip"
                  initial={
                    reduceMotion
                      ? { opacity: 1 }
                      : { opacity: 0, y: isTopPlacement ? 4 : -4 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    reduceMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: isTopPlacement ? 3 : -3 }
                  }
                  transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                  className={`rounded-xl border px-3 py-2 text-left shadow-[0_10px_28px_rgba(19,38,37,0.22)] ${
                    highContrast
                      ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                      : "border-[#132625]/15 bg-[#FBF9F4] text-[#132625]"
                  }`}
                >
                  {description && (
                    <p className="text-[11px] font-medium leading-snug text-[#132625]">
                      {description}
                    </p>
                  )}
                  {secondaryMeta && (
                    <p className="font-mono-num mt-1 text-[10px] text-[#3B5250]">
                      {secondaryMeta}
                    </p>
                  )}
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <span
      ref={anchorRef}
      aria-describedby={open ? tooltipId : undefined}
      onMouseEnter={scheduleOpen}
      onMouseLeave={scheduleClose}
      onFocus={scheduleOpen}
      onBlur={scheduleClose}
      onClick={closeImmediately}
      className={`inline-flex items-center gap-1 ${className}`}
    >
      {children}
      {showTouchTrigger && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setTouchMode(true);
            setFloatingPos((prev) => ({ ...prev, ready: false }));
            setOpen((prev) => !prev);
          }}
          aria-label={`Details for ${title || "link"}`}
          aria-expanded={open}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#132625]/15 bg-[#F1ECE1] text-[#3B5250] transition hover:border-[#C97A1B] hover:text-[#132625] sm:hidden"
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      )}
      {tooltipPortal}
    </span>
  );
}
