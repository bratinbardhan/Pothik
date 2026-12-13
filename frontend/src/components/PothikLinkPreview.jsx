import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Compass, ExternalLink, Globe, Info, MapPin } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

function formatDomainLabel(url, external) {
  if (!url) return "pothik";
  if (!external && url.startsWith("/")) {
    return `pothik.app${url}`;
  }
  try {
    const parsed = new URL(url, typeof window !== "undefined" ? window.location.origin : "https://pothik.app");
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return external ? "External Link" : "pothik.app";
  }
}

export default function PothikLinkPreview({
  url = "",
  title = "",
  description = "",
  eyebrow = "Link Preview",
  metaBadge = "",
  coordsLabel = "",
  imageSrc = "",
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
  const cardRef = useRef(null);
  const openTimerRef = useRef(0);
  const closeTimerRef = useRef(0);

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 12, placement: "top" });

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

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor || typeof window === "undefined") return;

    const rect = anchor.getBoundingClientRect();
    const cardW = Math.min(312, window.innerWidth - 24);
    const estH = imageSrc ? 210 : 148;
    const gap = 10;

    let left = rect.left + rect.width / 2 - cardW / 2;
    left = Math.max(12, Math.min(window.innerWidth - cardW - 12, left));

    const spaceAbove = rect.top;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placeAbove = spaceAbove >= estH + gap || spaceAbove > spaceBelow;
    const top = placeAbove
      ? Math.max(12, rect.top - gap)
      : Math.min(window.innerHeight - 16, rect.bottom + gap);

    setCoords({
      top,
      left,
      width: cardW,
      placement: placeAbove ? "top" : "bottom",
    });
  }, [imageSrc]);

  const scheduleOpen = useCallback(() => {
    clearTimers();
    openTimerRef.current = window.setTimeout(() => {
      updatePosition();
      setOpen(true);
    }, 150);
  }, [clearTimers, updatePosition]);

  const scheduleClose = useCallback(() => {
    clearTimers();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 120);
  }, [clearTimers]);

  useEffect(() => {
    if (!open) return undefined;

    function handleKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    function handleOutsideClick(e) {
      if (
        anchorRef.current?.contains(e.target) ||
        cardRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    }
    function handleScrollOrResize() {
      setOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handleOutsideClick);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handleOutsideClick);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open]);

  useEffect(() => clearTimers, [clearTimers]);

  const domainText = formatDomainLabel(url, external);

  const previewPortal =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={cardRef}
                id={tooltipId}
                role="tooltip"
                onMouseEnter={clearTimers}
                onMouseLeave={scheduleClose}
                initial={
                  reduceMotion
                    ? { opacity: 1 }
                    : { opacity: 0, y: coords.placement === "top" ? 6 : -6, scale: 0.98 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  reduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: coords.placement === "top" ? 4 : -4, scale: 0.98 }
                }
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: "fixed",
                  top: coords.top,
                  left: coords.left,
                  width: coords.width,
                  transform:
                    coords.placement === "top" ? "translateY(-100%)" : "translateY(0)",
                  zIndex: 80,
                }}
                className={`overflow-hidden rounded-2xl border shadow-[0_18px_40px_rgba(19,38,37,0.24)] ${
                  highContrast
                    ? "border-[#FFFFFF] bg-[#132625] text-[#FFFFFF]"
                    : "border-[#C97A1B]/40 bg-[#132625] text-[#FBF9F4]"
                }`}
              >
                {imageSrc && (
                  <div className="relative h-24 w-full overflow-hidden border-b border-white/10 bg-[#132625]">
                    <img
                      src={imageSrc}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#132625]/80 via-transparent to-transparent"
                    />
                  </div>
                )}

                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C97A1B]">
                      <Compass className="h-3 w-3" />
                      <span>{eyebrow}</span>
                    </span>
                    {metaBadge && (
                      <span className="font-mono-num rounded-full border border-[#1B5E3F]/60 bg-[#1B5E3F]/30 px-2 py-0.5 text-[10px] font-semibold text-[#FBF9F4]">
                        {metaBadge}
                      </span>
                    )}
                  </div>

                  {title && (
                    <p className="font-display mt-1.5 text-base font-bold leading-snug text-[#FBF9F4]">
                      {title}
                    </p>
                  )}

                  {description && (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#FBF9F4]/78">
                      {description}
                    </p>
                  )}

                  {coordsLabel && (
                    <p className="font-mono-num mt-2 inline-flex items-center gap-1 text-[10px] text-[#FBF9F4]/65">
                      <MapPin className="h-3 w-3 text-[#C97A1B]" />
                      <span>{coordsLabel}</span>
                    </p>
                  )}

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[10px] text-[#FBF9F4]/65">
                    <span className="font-mono-num inline-flex min-w-0 items-center gap-1 truncate">
                      <Globe className="h-3 w-3 shrink-0 text-[#C97A1B]" />
                      <span className="truncate">{domainText}</span>
                    </span>
                    {external && (
                      <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#C97A1B]">
                        <span>Opens new tab</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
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
      className={`inline-flex items-center gap-1 ${className}`}
    >
      {children}
      {showTouchTrigger && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            updatePosition();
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
