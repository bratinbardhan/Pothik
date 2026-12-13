import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { autoUpdate, computePosition, flip, offset, shift } from "@floating-ui/dom";
import { Compass, ExternalLink, Globe, Info, MapPin } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

function formatDomainLabel(url, external) {
  if (!url) return "pothik.app";
  if (!external && url.startsWith("/")) {
    return `pothik.app${url}`;
  }
  try {
    const parsed = new URL(
      url,
      typeof window !== "undefined" ? window.location.origin : "https://pothik.app"
    );
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return external ? "External Link" : "pothik.app";
  }
}

function PreviewFallbackArt({ variant = "heritage" }) {
  const isMap = variant === "map";
  const isSafety = variant === "safety";
  const accent = isSafety ? "#B83227" : "#C97A1B";

  return (
    <div className="relative h-full w-full bg-[#132625]">
      <svg
        viewBox="0 0 320 120"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M-12,92 C52,62 114,80 182,46 C238,20 282,36 334,14"
          stroke="#1B5E3F"
          strokeWidth="1.25"
          strokeOpacity="0.85"
        />
        <path
          d="M-12,106 C64,78 130,92 204,60 C254,38 292,50 334,34"
          stroke={accent}
          strokeWidth="1"
          strokeOpacity="0.48"
        />

        {isMap ? (
          <>
            <path
              d="M36,88 C96,82 132,46 186,56 C224,62 248,34 274,36"
              stroke="#C97A1B"
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinecap="round"
            />
            <circle cx="36" cy="88" r="5" fill="#1B5E3F" stroke="#FBF9F4" strokeWidth="1.5" />
            <circle cx="274" cy="36" r="6" fill="#C97A1B" stroke="#FBF9F4" strokeWidth="1.5" />
            <circle cx="274" cy="36" r="14" stroke="#C97A1B" strokeOpacity="0.35" strokeWidth="1" />
          </>
        ) : (
          <>
            <path
              d="M148,108 L198,42 L228,74 L258,30 L314,108 Z"
              fill="#1B5E3F"
              fillOpacity="0.26"
              stroke="#FBF9F4"
              strokeWidth="1.35"
              strokeLinejoin="round"
              strokeOpacity="0.78"
            />
            <circle cx="278" cy="30" r="6" fill={accent} />
            <circle
              cx="278"
              cy="30"
              r="13"
              stroke={accent}
              strokeOpacity="0.38"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
          </>
        )}
      </svg>
      <span className="font-display absolute left-3.5 top-3 text-sm font-bold text-[#FBF9F4]/92">
        pothik<span className="text-[#C97A1B]">.</span>
      </span>
    </div>
  );
}

export default function PothikLinkPreview({
  url = "",
  title = "",
  description = "",
  eyebrow = "Link Preview",
  metaBadge = "",
  coordsLabel = "",
  imageSrc = "",
  previewVariant = "heritage",
  external = false,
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
  const [imgFailed, setImgFailed] = useState(false);
  const [floatingPos, setFloatingPos] = useState({
    x: 12,
    y: 12,
    placement: "top",
    ready: false,
  });

  useEffect(() => {
    setImgFailed(false);
  }, [imageSrc]);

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
    clearTimers();
    setTouchMode(false);
    openTimerRef.current = window.setTimeout(() => {
      setFloatingPos((prev) => ({ ...prev, ready: false }));
      setOpen(true);
    }, 170);
  }, [clearTimers]);

  const scheduleClose = useCallback(() => {
    clearTimers();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 80);
  }, [clearTimers]);

  const closeImmediately = useCallback(() => {
    clearTimers();
    setOpen(false);
  }, [clearTimers]);

  // Collision-aware positioning via @floating-ui/dom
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
          offset(14),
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
  }, [open, imageSrc, imgFailed]);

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

  const domainText = formatDomainLabel(url, external);
  const isTopPlacement = floatingPos.placement.startsWith("top");
  const showImage = Boolean(imageSrc) && !imgFailed;

  const previewPortal =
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
                  width: "min(296px, calc(100vw - 24px))",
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
                      : {
                          opacity: 0,
                          y: isTopPlacement ? 6 : -6,
                          scale: 0.98,
                        }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    reduceMotion
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          y: isTopPlacement ? 4 : -4,
                          scale: 0.98,
                        }
                  }
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className={`overflow-hidden rounded-2xl border shadow-[0_20px_46px_rgba(19,38,37,0.28)] ${
                    highContrast
                      ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                      : "border-[#132625]/15 bg-[#FBF9F4] text-[#132625]"
                  }`}
                >
                  {/* Visual Preview Banner (Real Editorial Image or Himalayan SVG Fallback) */}
                  <div className="relative h-[118px] w-full overflow-hidden border-b border-[#132625]/10 bg-[#132625]">
                    {showImage ? (
                      <img
                        src={imageSrc}
                        alt=""
                        loading="eager"
                        onError={() => setImgFailed(true)}
                        className="h-full w-full object-cover object-center"
                      />
                    ) : (
                      <PreviewFallbackArt variant={previewVariant} />
                    )}

                    {/* Subtle lower contrast scrim for badge legibility */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#132625]/65 to-transparent"
                    />

                    {metaBadge && (
                      <span className="font-mono-num absolute bottom-2 right-2.5 rounded-full border border-[#C97A1B]/55 bg-[#132625]/92 px-2.5 py-0.5 text-[10px] font-semibold text-[#FBF9F4]">
                        {metaBadge}
                      </span>
                    )}
                  </div>

                  {/* Clean Editorial Text Body */}
                  <div className="p-3.5">
                    <span className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C97A1B]">
                      <Compass className="h-3 w-3" />
                      <span>{eyebrow}</span>
                    </span>

                    {title && (
                      <p className="font-display mt-1 text-base font-bold leading-snug text-[#132625]">
                        {title}
                      </p>
                    )}

                    {description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#3B5250]">
                        {description}
                      </p>
                    )}

                    {coordsLabel && (
                      <p className="font-mono-num mt-1.5 inline-flex items-center gap-1 text-[10px] text-[#3B5250]">
                        <MapPin className="h-3 w-3 text-[#1B5E3F]" />
                        <span>{coordsLabel}</span>
                      </p>
                    )}

                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#132625]/10 pt-2 text-[10px] text-[#3B5250]">
                      <span className="font-mono-num inline-flex min-w-0 items-center gap-1 truncate">
                        <Globe className="h-3 w-3 shrink-0 text-[#1B5E3F]" />
                        <span className="truncate">{domainText}</span>
                      </span>
                      {external && (
                        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#C97A1B]">
                          <span>New tab</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                  </div>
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
          aria-label={`Preview details for ${title || "link"}`}
          aria-expanded={open}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#132625]/15 bg-[#F1ECE1] text-[#3B5250] transition hover:border-[#C97A1B] hover:text-[#132625] sm:hidden"
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      )}
      {previewPortal}
    </span>
  );
}
