import { useEffect, useRef, useState } from "react";
import type { VantaEffect, VantaFogOptions } from "vanta/dist/vanta.fog.min";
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

type VantaFogFactory = (options: VantaFogOptions) => VantaEffect;

interface WindowWithVantaAndThree extends Window {
  THREE?: unknown;
  VANTA?: {
    FOG?: VantaFogFactory;
  };
}

/**
 * Copies Three.js's frozen ES module namespace into a plain mutable object.
 * Audited against vanta@0.5.24 dist/vanta.fog.min.js, which reads only:
 * WebGLRenderer, Scene, Color, Vector3, Vector2, ShaderMaterial, TextureLoader,
 * Mesh, PlaneGeometry, and Camera (no PlaneBufferGeometry or sRGBEncoding).
 */
function createCompatThree(
  threeMod: typeof import("three")
): typeof import("three") {
  return Object.assign({}, threeMod);
}

function isVantaFogFactory(value: unknown): value is VantaFogFactory {
  return typeof value === "function";
}

function resolveVantaFogFactory(
  vantaMod: unknown,
  win: WindowWithVantaAndThree
): VantaFogFactory | null {
  if (vantaMod && typeof vantaMod === "object") {
    const primaryDefault = (vantaMod as { default?: unknown }).default;
    if (isVantaFogFactory(primaryDefault)) {
      return primaryDefault;
    }
    if (primaryDefault && typeof primaryDefault === "object") {
      const nestedDefault = (primaryDefault as { default?: unknown }).default;
      if (isVantaFogFactory(nestedDefault)) {
        return nestedDefault;
      }
    }
  }

  const globalFog = win.VANTA?.FOG;
  if (isVantaFogFactory(globalFog)) {
    return globalFog;
  }

  return null;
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

        const [threeMod, vantaMod] = await Promise.all([
          import("three"),
          import("vanta/dist/vanta.fog.min"),
        ]);

        if (cancelled || !containerRef.current || !isMediaEligibleForMist()) {
          return;
        }

        const win = window as WindowWithVantaAndThree;
        const createFogEffect = resolveVantaFogFactory(vantaMod, win);
        if (!createFogEffect) {
          return;
        }

        const compatThree = createCompatThree(threeMod);
        const hadWindowThree = Object.prototype.hasOwnProperty.call(
          win,
          "THREE"
        );
        const prevWindowThree = win.THREE;
        win.THREE = compatThree;

        const restoreWindowThree = (): void => {
          if (win.THREE !== compatThree) {
            return;
          }
          if (hadWindowThree) {
            win.THREE = prevWindowThree;
          } else {
            delete win.THREE;
          }
        };

        try {
          effect = createFogEffect({
            el: containerRef.current,
            THREE: compatThree,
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
        } finally {
          restoreWindowThree();
        }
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
