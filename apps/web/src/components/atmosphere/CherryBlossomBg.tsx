import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import "./atmosphere.css";

interface BlossomPetal {
  readonly id: number;
  readonly left: string;
  readonly size: number;
  readonly delay: string;
  readonly dur: string;
  readonly sway: string;
  readonly opacity: number;
  readonly tint: string;
}

const PETALS: readonly BlossomPetal[] = [
  { id: 1, left: "3%", size: 15, delay: "0s", dur: "14s", sway: "4.2s", opacity: 0.55, tint: "#F3B6C2" },
  { id: 2, left: "9%", size: 12, delay: "-4s", dur: "17s", sway: "5.1s", opacity: 0.45, tint: "#F8CED7" },
  { id: 3, left: "16%", size: 18, delay: "-8s", dur: "15s", sway: "4.6s", opacity: 0.5, tint: "#EFA1B3" },
  { id: 4, left: "23%", size: 13, delay: "-2s", dur: "19s", sway: "5.8s", opacity: 0.42, tint: "#F5C4CF" },
  { id: 5, left: "31%", size: 16, delay: "-11s", dur: "16s", sway: "4.9s", opacity: 0.48, tint: "#F3B6C2" },
  { id: 6, left: "39%", size: 11, delay: "-6s", dur: "20s", sway: "6.0s", opacity: 0.38, tint: "#FAD9E0" },
  { id: 7, left: "47%", size: 17, delay: "-13s", dur: "15.5s", sway: "4.4s", opacity: 0.46, tint: "#EFA1B3" },
  { id: 8, left: "54%", size: 14, delay: "-3s", dur: "18s", sway: "5.4s", opacity: 0.44, tint: "#F5C4CF" },
  { id: 9, left: "62%", size: 16, delay: "-9s", dur: "14.5s", sway: "4.5s", opacity: 0.52, tint: "#F3B6C2" },
  { id: 10, left: "69%", size: 12, delay: "-1s", dur: "19.5s", sway: "5.6s", opacity: 0.4, tint: "#F8CED7" },
  { id: 11, left: "76%", size: 18, delay: "-7s", dur: "16.5s", sway: "4.8s", opacity: 0.5, tint: "#EFA1B3" },
  { id: 12, left: "83%", size: 13, delay: "-12s", dur: "17.5s", sway: "5.2s", opacity: 0.45, tint: "#F5C4CF" },
  { id: 13, left: "90%", size: 15, delay: "-5s", dur: "15s", sway: "4.3s", opacity: 0.54, tint: "#F3B6C2" },
  { id: 14, left: "95%", size: 12, delay: "-10s", dur: "18.5s", sway: "5.5s", opacity: 0.42, tint: "#FAD9E0" },
  { id: 15, left: "12%", size: 14, delay: "-14s", dur: "21s", sway: "6.2s", opacity: 0.36, tint: "#F8CED7" },
  { id: 16, left: "44%", size: 13, delay: "-16s", dur: "22s", sway: "6.4s", opacity: 0.35, tint: "#F5C4CF" },
  { id: 17, left: "72%", size: 15, delay: "-15s", dur: "19s", sway: "5.3s", opacity: 0.4, tint: "#F3B6C2" },
  { id: 18, left: "87%", size: 17, delay: "-2.5s", dur: "16s", sway: "4.7s", opacity: 0.48, tint: "#EFA1B3" },
];

const BACKDROP_SLOT_ID = "pothik-atmosphere-backdrop";

function useMediaMatches(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return false;
    }
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mql = window.matchMedia(query);
    const handleChange = (event: MediaQueryListEvent): void => {
      setMatches(event.matches);
    };
    setMatches(mql.matches);
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", handleChange);
      return () => mql.removeEventListener("change", handleChange);
    }
    return undefined;
  }, [query]);

  return matches;
}

/**
 * Faithfully ported Himalayan cherry blossom (Prunus cerasoides) ambient backdrop.
 * Renders only on viewports >= 768px when Trail Mode, Reduced Motion, High Contrast,
 * and prefers-reduced-motion are all inactive.
 */
export function CherryBlossomBg() {
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const isTabletOrDesktop = useMediaMatches("(min-width: 768px)");
  const prefersReducedMotion = useMediaMatches(
    "(prefers-reduced-motion: reduce)"
  );
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(() =>
    typeof document !== "undefined"
      ? document.getElementById(BACKDROP_SLOT_ID)
      : null
  );

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    const el = document.getElementById(BACKDROP_SLOT_ID);
    if (el !== portalTarget) {
      setPortalTarget(el);
    }
  }, [portalTarget]);

  if (
    trailMode ||
    reduceMotion ||
    highContrast ||
    prefersReducedMotion ||
    !isTabletOrDesktop ||
    !portalTarget
  ) {
    return null;
  }

  const backdropNode = (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden print-hidden"
      aria-hidden="true"
    >
      {/* Subtle misty Himalayan sky wash */}
      <div
        className="absolute inset-x-0 top-0 h-80 opacity-45"
        style={{
          background:
            "radial-gradient(ellipse at 20% 0%, rgba(201,122,27,0.09), transparent 60%), radial-gradient(ellipse at 85% 5%, rgba(27,94,63,0.08), transparent 55%)",
        }}
      />

      {/* Falling Himalayan Cherry Blossom Petals (Prunus cerasoides) */}
      {PETALS.map((petal) => (
        <span
          key={petal.id}
          className="pothik-petal-wrap"
          style={{
            left: petal.left,
            animationDuration: petal.dur,
            animationDelay: petal.delay,
          }}
        >
          <svg
            width={petal.size}
            height={petal.size}
            viewBox="0 0 24 24"
            className="pothik-petal-sway"
            style={{
              animationDuration: petal.sway,
              opacity: petal.opacity,
            }}
          >
            <path
              d="M12 2C15.8 5.2 19.2 9.4 18.4 14.6C17.8 18.6 14.9 21.5 12 22C9.1 21.5 6.2 18.6 5.6 14.6C4.8 9.4 8.2 5.2 12 2Z"
              fill={petal.tint}
            />
            <path
              d="M12 3.5C13.6 7 14.4 12 12 20.5"
              stroke="#FFFFFF"
              strokeOpacity="0.55"
              strokeWidth="1"
              fill="none"
            />
          </svg>
        </span>
      ))}
    </div>
  );

  // Portal into AppShell's pre-main backdrop slot so petals stay behind
  // <main> content without wrapping <main> in a stacking context that could trap fixed overlays.
  return createPortal(backdropNode, portalTarget);
}

export default CherryBlossomBg;
