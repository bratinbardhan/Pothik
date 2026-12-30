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

interface VantaRendererLike {
  forceContextLoss?: () => void;
  dispose?: () => void;
  domElement?: HTMLCanvasElement;
}

interface VantaEffectWithRenderer extends VantaEffect {
  renderer?: VantaRendererLike | null;
}

interface WindowWithVantaAndThree extends Window {
  THREE?: unknown;
  VANTA?: {
    FOG?: VantaFogFactory;
  };
}

type MistState =
  | "checking"
  | "ineligible"
  | "low-battery"
  | "no-webgl"
  | "loading"
  | "no-factory"
  | "no-canvas"
  | "mounted"
  | "error";

function setMistDebugState(
  el: HTMLDivElement,
  state: MistState,
  detail?: string
): void {
  el.dataset.mistState = state;
  if (detail) {
    el.dataset.mistError = detail.slice(0, 120);
  } else {
    delete el.dataset.mistError;
  }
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
  if (isVantaFogFactory(vantaMod)) {
    return vantaMod;
  }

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

function hasWebGl2Support(): boolean {
  try {
    const canvas = document.createElement("canvas");
    // Three.js 0.188 WebGLRenderer strictly requires WebGL 2 (dropped WebGL 1 in r163).
    const gl = canvas.getContext("webgl2");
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
    return (
      !battery.charging &&
      typeof battery.level === "number" &&
      Number.isFinite(battery.level) &&
      battery.level < 0.1
    );
  } catch {
    return false;
  }
}

/**
 * Lazy desktop-only Vanta.js FOG mist layer for the /plan Himalayan hero.
 * Dynamically imports three first, attaches window.THREE before evaluating vanta,
 * keeps it attached until unmount teardown, and destroys + releases WebGL context.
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
    const container = containerRef.current;
    if (!isEligible || !container) {
      return;
    }

    let cancelled = false;
    let effect: VantaEffectWithRenderer | null = null;
    let restoreWindowThree: (() => void) | null = null;

    const cleanupEffect = (): void => {
      const activeEffect = effect;
      effect = null;
      const renderer = activeEffect?.renderer ?? null;

      if (activeEffect) {
        try {
          activeEffect.destroy();
        } catch {
          // Ignore teardown errors if the browser already reclaimed the context.
        }
      }

      if (renderer) {
        try {
          renderer.forceContextLoss?.();
          renderer.dispose?.();
        } catch {
          // Ignore disposal errors if the context was already lost.
        }
      }

      const restore = restoreWindowThree;
      restoreWindowThree = null;
      restore?.();
    };

    const mountMist = async (): Promise<void> => {
      try {
        setMistDebugState(container, "checking");

        if (!isMediaEligibleForMist()) {
          setMistDebugState(container, "ineligible");
          return;
        }

        const lowBattery = await isBatteryTooLow();
        if (cancelled || containerRef.current !== container) {
          return;
        }
        if (lowBattery) {
          setMistDebugState(container, "low-battery");
          return;
        }
        if (!hasWebGl2Support()) {
          setMistDebugState(container, "no-webgl");
          return;
        }

        setMistDebugState(container, "loading");

        // Load Three.js before Vanta so window.THREE is populated both during
        // Vanta's top-level module evaluation and throughout the mounted lifecycle.
        const threeMod = await import("three");
        if (
          cancelled ||
          containerRef.current !== container ||
          !isMediaEligibleForMist()
        ) {
          return;
        }

        const compatThree = createCompatThree(threeMod);
        const win = window as WindowWithVantaAndThree;
        const hadWindowThree = Object.prototype.hasOwnProperty.call(
          win,
          "THREE"
        );
        const prevWindowThree = win.THREE;
        win.THREE = compatThree;
        restoreWindowThree = () => {
          if (win.THREE !== compatThree) {
            return;
          }
          if (hadWindowThree) {
            win.THREE = prevWindowThree;
          } else {
            delete win.THREE;
          }
        };

        const vantaMod = await import("vanta/dist/vanta.fog.min");
        if (
          cancelled ||
          containerRef.current !== container ||
          !isMediaEligibleForMist()
        ) {
          cleanupEffect();
          return;
        }

        const createFogEffect = resolveVantaFogFactory(vantaMod, win);
        if (!createFogEffect) {
          cleanupEffect();
          setMistDebugState(container, "no-factory");
          return;
        }

        const created = createFogEffect({
          el: container,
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
        }) as VantaEffectWithRenderer;

        if (cancelled || containerRef.current !== container) {
          effect = created;
          cleanupEffect();
          return;
        }

        effect = created;
        if (container.querySelector("canvas") !== null) {
          setMistDebugState(container, "mounted");
        } else {
          cleanupEffect();
          setMistDebugState(container, "no-canvas");
        }
      } catch (err: unknown) {
        cleanupEffect();
        if (!cancelled && containerRef.current === container) {
          const detail =
            err instanceof Error
              ? `${err.name}: ${err.message}`
              : typeof err === "string"
                ? err
                : "unknown-error";
          setMistDebugState(container, "error", detail);
        }
      }
    };

    void mountMist();

    return () => {
      cancelled = true;
      cleanupEffect();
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
      className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden opacity-[0.28] mix-blend-screen print-hidden"
    />
  );
}

export default HimalayanMistBg;
