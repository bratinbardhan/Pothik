import { useEffect, useRef, useState } from "react";
import type { VantaEffect } from "vanta/dist/vanta.fog.min";
import { useShouldDisableMotion } from "@/design-system/motion";
import { usePreferencesStore } from "@/store/usePreferencesStore";

interface BatteryManagerLike {
  readonly charging: boolean;
  readonly level: number;
}

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<BatteryManagerLike>;
}

interface WindowWithCapacitor extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
  };
}

const DESKTOP_FINE_POINTER_QUERY = "(min-width: 1024px) and (pointer: fine)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function isCapacitorNativeShell(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return Boolean(
    (window as WindowWithCapacitor).Capacitor?.isNativePlatform?.()
  );
}

function isMediaEligibleForMist(): boolean {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  if (isCapacitorNativeShell()) {
    return false;
  }
  if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
    return false;
  }
  return window.matchMedia(DESKTOP_FINE_POINTER_QUERY).matches;
}

function hasWebGlSupport(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) {
      return false;
    }
    if ("getExtension" in gl && typeof gl.getExtension === "function") {
      const loseContextExt = gl.getExtension("WEBGL_lose_context");
      loseContextExt?.loseContext();
    }
    return true;
  } catch {
    return false;
  }
}

async function isBatteryTooLow(): Promise<boolean> {
  if (typeof navigator === "undefined") {
    return false;
  }
  const nav = navigator as NavigatorWithBattery;
  if (typeof nav.getBattery !== "function") {
    return false;
  }
  try {
    const battery = await nav.getBattery();
    return !battery.charging && battery.level < 0.1;
  } catch {
    return false;
  }
}

/**
 * Lazy desktop-only Vanta.js FOG mist layer for the /plan Himalayan hero.
 * Dynamically imports three and vanta strictly after all safety, viewport,
 * battery, and WebGL guards pass, and destroys the WebGL effect on unmount.
 */
export function HimalayanMistBg() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const motionOrTrailDisabled = useShouldDisableMotion();

  const [mediaEligible, setMediaEligible] = useState<boolean>(() =>
    isMediaEligibleForMist()
  );

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      setMediaEligible(false);
      return;
    }

    const desktopQuery = window.matchMedia(DESKTOP_FINE_POINTER_QUERY);
    const reducedQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const syncEligibility = () => {
      setMediaEligible(isMediaEligibleForMist());
    };

    syncEligibility();

    if (typeof desktopQuery.addEventListener === "function") {
      desktopQuery.addEventListener("change", syncEligibility);
    }
    if (typeof reducedQuery.addEventListener === "function") {
      reducedQuery.addEventListener("change", syncEligibility);
    }

    return () => {
      if (typeof desktopQuery.removeEventListener === "function") {
        desktopQuery.removeEventListener("change", syncEligibility);
      }
      if (typeof reducedQuery.removeEventListener === "function") {
        reducedQuery.removeEventListener("change", syncEligibility);
      }
    };
  }, []);

  const isEligible =
    mediaEligible &&
    !trailMode &&
    !reduceMotion &&
    !highContrast &&
    !motionOrTrailDisabled;

  useEffect(() => {
    if (!isEligible || !containerRef.current) {
      return;
    }

    let cancelled = false;
    let effect: VantaEffect | null = null;

    const mountMist = async (): Promise<void> => {
      try {
        if (!isMediaEligibleForMist()) {
          return;
        }
        const lowBattery = await isBatteryTooLow();
        if (cancelled || lowBattery || !containerRef.current) {
          return;
        }
        if (!hasWebGlSupport()) {
          return;
        }

        const [THREE, vantaMod] = await Promise.all([
          import("three"),
          import("vanta/dist/vanta.fog.min"),
        ]);

        if (cancelled || !containerRef.current || !isMediaEligibleForMist()) {
          return;
        }

        const createFogEffect = vantaMod.default;
        if (typeof createFogEffect !== "function") {
          return;
        }

        effect = createFogEffect({
          el: containerRef.current,
          THREE,
          mouseControls: false,
          touchControls: false,
          gyroControls: false,
          minHeight: 200,
          minWidth: 200,
          highlightColor: 0xfbf9f4,
          midtoneColor: 0xf1ece1,
          lowlightColor: 0x1b5e3f,
          baseColor: 0x132625,
          blurFactor: 0.65,
          speed: 0.45,
          zoom: 1.0,
        });
      } catch {
        // Abort silently so hero photo and readability scrim remain intact.
      }
    };

    void mountMist();

    return () => {
      cancelled = true;
      try {
        effect?.destroy();
      } catch {
        // Ignore teardown errors if the browser already reclaimed the context.
      }
      effect = null;
    };
  }, [isEligible]);

  if (!isEligible) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-testid="himalayan-mist-bg"
      className="pointer-events-none absolute inset-0 opacity-[0.28] mix-blend-screen print-hidden"
    />
  );
}

export default HimalayanMistBg;
