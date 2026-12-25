import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

if (typeof globalThis.ResizeObserver === "undefined") {
  class ResizeObserverPolyfill implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }

  Object.defineProperty(globalThis, "ResizeObserver", {
    writable: true,
    configurable: true,
    value: ResizeObserverPolyfill,
  });
}

if (typeof Element !== "undefined") {
  if (typeof Element.prototype.hasPointerCapture !== "function") {
    Object.defineProperty(Element.prototype, "hasPointerCapture", {
      writable: true,
      configurable: true,
      value: () => false,
    });
  }
  if (typeof Element.prototype.setPointerCapture !== "function") {
    Object.defineProperty(Element.prototype, "setPointerCapture", {
      writable: true,
      configurable: true,
      value: () => {},
    });
  }
  if (typeof Element.prototype.releasePointerCapture !== "function") {
    Object.defineProperty(Element.prototype, "releasePointerCapture", {
      writable: true,
      configurable: true,
      value: () => {},
    });
  }
}

afterEach(() => {
  cleanup();
});
