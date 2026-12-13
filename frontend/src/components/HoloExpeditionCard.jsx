import React, { useEffect, useRef } from "react";
import { usePreferences } from "../context/PreferencesContext";

export default function HoloExpeditionCard({
  children,
  surface = "pine", // "pine" | "ivory"
  tone = "pine-gold", // "pine-gold" | "amber" | "vermilion"
  maxTilt = 6,
  interactive = true,
  className = "",
}) {
  const { reduceMotion, highContrast } = usePreferences();
  const cardRef = useRef(null);
  const rafRef = useRef(0);
  const coarsePointerRef = useRef(false);

  const tiltEnabled = interactive && !reduceMotion && !highContrast;

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    coarsePointerRef.current = window.matchMedia?.("(pointer: coarse)")?.matches === true;

    const el = cardRef.current;
    if (!tiltEnabled && el) {
      el.style.setProperty("--holo-rx", "0deg");
      el.style.setProperty("--holo-ry", "0deg");
      el.style.setProperty("--holo-x", "50%");
      el.style.setProperty("--holo-y", "50%");
      el.style.setProperty("--holo-opacity", "0");
    }

    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [tiltEnabled]);

  function handlePointerMove(e) {
    if (!tiltEnabled || coarsePointerRef.current) return;
    if (e.pointerType === "touch") return;
    const el = cardRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const cappedTilt = Math.min(7, Math.max(2, Number(maxTilt) || 6));
    const rx = (0.5 - py) * cappedTilt * 2;
    const ry = (px - 0.5) * cappedTilt * 2;

    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = window.requestAnimationFrame(() => {
      if (!cardRef.current) return;
      cardRef.current.style.setProperty("--holo-x", `${(px * 100).toFixed(2)}%`);
      cardRef.current.style.setProperty("--holo-y", `${(py * 100).toFixed(2)}%`);
      cardRef.current.style.setProperty("--holo-rx", `${rx.toFixed(2)}deg`);
      cardRef.current.style.setProperty("--holo-ry", `${ry.toFixed(2)}deg`);
      cardRef.current.style.setProperty("--holo-opacity", "1");
    });
  }

  function handlePointerLeave() {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty("--holo-rx", "0deg");
    el.style.setProperty("--holo-ry", "0deg");
    el.style.setProperty("--holo-x", "50%");
    el.style.setProperty("--holo-y", "50%");
    el.style.setProperty("--holo-opacity", "0");
  }

  const surfaceClass =
    surface === "ivory"
      ? "bg-gradient-to-b from-[#FFFFFF] to-[#FBF9F4] text-[#132625] border-[#132625]/15 shadow-[0_14px_34px_rgba(19,38,37,0.08)]"
      : "bg-gradient-to-br from-[#132625] via-[#173230] to-[#132625] text-[#FBF9F4] border-[#C97A1B]/35 shadow-[0_22px_52px_rgba(19,38,37,0.28)]";

  const contourStroke =
    tone === "vermilion"
      ? "#B83227"
      : tone === "amber"
      ? "#C97A1B"
      : surface === "ivory"
      ? "#1B5E3F"
      : "#C97A1B";

  const cornerTickClass =
    tone === "vermilion"
      ? "border-[#B83227]/75"
      : "border-[#C97A1B]/75";

  return (
    <div className="pothik-holo-stage relative overflow-visible">
      <div
        ref={cardRef}
        data-holo-tone={tone}
        data-holo-surface={surface}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`pothik-holo-card relative overflow-visible rounded-3xl border ${surfaceClass} ${className}`}
      >
        {/* Inner Clipped Foil, Specular Glare & Topographic Micro-Engraving Layer */}
        {!highContrast && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
          >
            {/* Subtle Engraved Himalayan Topographic Contours */}
            <svg
              viewBox="0 0 360 220"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full opacity-[0.11]"
              fill="none"
            >
              <path
                d="M-10,190 C60,150 120,170 190,132 C255,96 310,115 375,78"
                stroke={contourStroke}
                strokeWidth="1.15"
              />
              <path
                d="M-10,210 C70,174 132,188 206,154 C272,122 320,136 375,104"
                stroke={surface === "ivory" ? "#132625" : "#FBF9F4"}
                strokeWidth="0.95"
              />
              <path
                d="M40,224 C110,192 175,202 248,172 C300,150 338,158 375,134"
                stroke={contourStroke}
                strokeWidth="0.95"
              />
              <circle
                cx="308"
                cy="42"
                r="24"
                stroke={contourStroke}
                strokeWidth="0.85"
                strokeDasharray="3 4"
              />
            </svg>

            {/* Brass / Muga-Gold & Emerald Foil Prism Layer */}
            <div className="pothik-holo-prism absolute inset-0" />

            {/* Pointer-Tracked Radial Specular Sheen */}
            <div className="pothik-holo-glare absolute inset-0" />

            {/* Subtle Embossed Survey Corner Ticks */}
            <span className={`absolute left-3.5 top-3.5 h-3 w-3 border-l border-t ${cornerTickClass}`} />
            <span className={`absolute right-3.5 top-3.5 h-3 w-3 border-r border-t ${cornerTickClass}`} />
            <span className={`absolute bottom-3.5 left-3.5 h-3 w-3 border-b border-l ${cornerTickClass}`} />
            <span className={`absolute bottom-3.5 right-3.5 h-3 w-3 border-b border-r ${cornerTickClass}`} />
          </div>
        )}

        {/* Foreground Interactive Content */}
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}
