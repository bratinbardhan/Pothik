import { useEffect, type RefObject } from "react";
import { usePreferencesStore } from "@/store/usePreferencesStore";

/**
 * Restrained dynamic GSAP + ScrollTrigger hook scoped to /plan.
 * - Never imports gsap or ScrollTrigger when Trail Mode, Reduce Motion,
 *   High Contrast, OS reduced motion, or missing IntersectionObserver (jsdom) holds.
 * - Leaves above-the-fold sections untouched at opacity 1 to prevent hidden traps.
 * - Scrubs subtle GPU-only vertical parallax on the inner hero <img> on desktop fine pointers.
 */
export function useEditorialScroll(scopeRef: RefObject<HTMLElement | null>): void {
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function" ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    if (trailMode || reduceMotion || highContrast) {
      return;
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionQuery.matches || !scopeRef.current) {
      return;
    }

    let cancelled = false;
    let revert: (() => void) | null = null;

    const handleMotionChange = () => {
      if (motionQuery.matches) {
        cancelled = true;
        revert?.();
        revert = null;
      }
    };

    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", handleMotionChange);
    }

    void (async () => {
      try {
        const [gsapMod, scrollTriggerMod] = await Promise.all([
          import("gsap"),
          import("gsap/ScrollTrigger"),
        ]);

        const scope = scopeRef.current;
        if (cancelled || !scope) {
          return;
        }

        const gsap = gsapMod.gsap ?? gsapMod.default;
        const ScrollTrigger = scrollTriggerMod.ScrollTrigger;
        gsap.registerPlugin(ScrollTrigger);

        const ctx = gsap.context(() => {
          const foldThreshold = window.innerHeight * 0.95;
          const revealTargets = gsap.utils.toArray<HTMLElement>(
            "[data-editorial-reveal]",
            scope
          );

          revealTargets.forEach((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.top < foldThreshold) {
              return;
            }

            gsap.fromTo(
              el,
              { opacity: 0.01, y: 18 },
              {
                opacity: 1,
                y: 0,
                duration: 0.5,
                ease: "power2.out",
                clearProps: "transform,opacity",
                scrollTrigger: {
                  trigger: el,
                  start: "top 92%",
                  once: true,
                },
              }
            );
          });

          const desktopFinePointer = window.matchMedia(
            "(min-width: 1024px) and (pointer: fine)"
          ).matches;

          if (desktopFinePointer) {
            const heroSection = scope.querySelector<HTMLElement>(
              '[data-testid="pothik-hero-landing"]'
            );
            const parallaxImg = heroSection?.querySelector<HTMLImageElement>(
              'img[data-editorial-parallax="true"]'
            );

            if (heroSection && parallaxImg) {
              gsap.to(parallaxImg, {
                yPercent: 5,
                ease: "none",
                scrollTrigger: {
                  trigger: heroSection,
                  start: "top top",
                  end: "bottom top",
                  scrub: 0.4,
                },
              });
            }
          }
        }, scope);

        if (cancelled) {
          ctx.revert();
          return;
        }

        revert = () => ctx.revert();
      } catch {
        // Keep static CSS layout visible if lazy motion chunks cannot load offline.
      }
    })();

    return () => {
      cancelled = true;
      if (typeof motionQuery.removeEventListener === "function") {
        motionQuery.removeEventListener("change", handleMotionChange);
      }
      revert?.();
    };
  }, [scopeRef, trailMode, reduceMotion, highContrast]);
}
