import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import type Lenis from "lenis";
import { getOpenOverlayCount } from "@/native/overlayBackStack";
import { usePreferencesStore } from "@/store/usePreferencesStore";

const OVERLAY_SELECTOR =
  '[role="dialog"], [data-vaul-drawer], [data-scroll-locked]';

function isOverlayOrScrollLockActive(): boolean {
  if (typeof document === "undefined" || !document.body) {
    return false;
  }
  const { body, documentElement } = document;
  if (
    body.hasAttribute("data-scroll-locked") ||
    body.style.overflow === "hidden" ||
    documentElement.style.overflow === "hidden"
  ) {
    return true;
  }
  if (document.querySelector(OVERLAY_SELECTOR) !== null) {
    return true;
  }
  return getOpenOverlayCount() > 0;
}

function shouldDisableLenis(
  pathname: string,
  trailMode: boolean,
  reduceMotion: boolean
): boolean {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    typeof window.matchMedia !== "function" ||
    typeof window.requestAnimationFrame !== "function"
  ) {
    return true;
  }
  if (pathname === "/live" || pathname.startsWith("/live/")) {
    return true;
  }
  if (trailMode || reduceMotion) {
    return true;
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return true;
  }
  if (!window.matchMedia("(pointer: fine)").matches) {
    return true;
  }
  return false;
}

/**
 * Pure side-effect controller that lazy-loads Lenis smooth scrolling only on
 * eligible desktop fine-pointer editorial routes. Never touches /live maps,
 * touch devices, Trail Mode, or Reduced Motion, and pauses whenever a modal
 * or Vaul bottom sheet locks scrolling.
 */
export function SmoothScrollProvider(): null {
  const { pathname } = useLocation();
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);

  useEffect(() => {
    if (shouldDisableLenis(pathname, trailMode, reduceMotion)) {
      return;
    }

    let cancelled = false;
    let instance: Lenis | null = null;
    let rafId = 0;
    let observer: MutationObserver | null = null;
    let isPaused = false;

    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );
    const finePointerQuery = window.matchMedia("(pointer: fine)");

    const teardown = (): void => {
      cancelled = true;
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (instance) {
        instance.destroy();
        instance = null;
      }
    };

    const syncPauseState = (): void => {
      if (!instance) {
        return;
      }
      const locked = isOverlayOrScrollLockActive();
      if (locked && !isPaused) {
        instance.stop();
        isPaused = true;
      } else if (!locked && isPaused) {
        instance.start();
        isPaused = false;
      }
    };

    const handleEnvironmentChange = (): void => {
      if (reducedMotionQuery.matches || !finePointerQuery.matches) {
        teardown();
      }
    };

    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", handleEnvironmentChange);
      finePointerQuery.addEventListener("change", handleEnvironmentChange);
    }

    const setup = async (): Promise<void> => {
      let LenisCtor: typeof Lenis;
      try {
        const mod = await import("lenis");
        LenisCtor = mod.default;
      } catch {
        return;
      }

      if (cancelled) {
        return;
      }

      instance = new LenisCtor({
        duration: 1.05,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1,
        respectReducedMotion: true,
        stopInertiaOnNavigate: true,
      });

      syncPauseState();

      if (typeof MutationObserver !== "undefined" && document.body) {
        observer = new MutationObserver(syncPauseState);
        observer.observe(document.body, {
          attributes: true,
          childList: true,
          subtree: false,
          attributeFilter: ["style", "data-scroll-locked", "class"],
        });
      }

      const onFrame = (time: number): void => {
        if (cancelled || !instance) {
          return;
        }
        instance.raf(time);
        rafId = window.requestAnimationFrame(onFrame);
      };

      rafId = window.requestAnimationFrame(onFrame);
    };

    void setup();

    return () => {
      if (typeof reducedMotionQuery.removeEventListener === "function") {
        reducedMotionQuery.removeEventListener(
          "change",
          handleEnvironmentChange
        );
        finePointerQuery.removeEventListener("change", handleEnvironmentChange);
      }
      teardown();
    };
  }, [pathname, trailMode, reduceMotion]);

  return null;
}

export default SmoothScrollProvider;
