import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AnimatedNumber,
  isNativeHapticsAvailable,
  PageTransition,
  PothikMotionProvider,
  registerHapticsDriver,
  StaggerItem,
  StaggerList,
  TactileBottomSheet,
  TopographicContourBg,
  triggerLightTick,
  triggerSuccessPulse,
  triggerWarningPulse,
  type HapticsDriver,
} from "@/design-system";

const originalMatchMedia = window.matchMedia;

function setDesktopMatchMedia(isDesktop: boolean): void {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string): MediaQueryList => ({
      matches: query === "(min-width: 768px)" ? isDesktop : false,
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

function clearWindowCapacitor(): void {
  delete (window as unknown as { Capacitor?: unknown }).Capacitor;
}

afterEach(() => {
  delete document.documentElement.dataset.trailMode;
  registerHapticsDriver(null);
  clearWindowCapacitor();
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: originalMatchMedia,
  });
});

describe("Motion choreography, tactile sheets, and haptics", () => {
  it("renders PageTransition children inside PothikMotionProvider", () => {
    render(
      <PothikMotionProvider>
        <PageTransition>
          <p>Siliguri corridor ready</p>
        </PageTransition>
      </PothikMotionProvider>
    );

    expect(screen.getByText("Siliguri corridor ready")).toBeInTheDocument();
  });

  it("renders StaggerList and StaggerItem as ul/li and div with bounded indices", () => {
    render(
      <PothikMotionProvider>
        <StaggerList as="ul">
          <StaggerItem as="li" index={-2}>
            <span>Darjeeling</span>
          </StaggerItem>
          <StaggerItem as="li" index={99}>
            <span>Gangtok</span>
          </StaggerItem>
        </StaggerList>
        <StaggerList>
          <StaggerItem index={1}>
            <p>Kalimpong ridge</p>
          </StaggerItem>
        </StaggerList>
      </PothikMotionProvider>
    );

    expect(screen.getByRole("list")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Darjeeling")).toBeInTheDocument();
    expect(screen.getByText("Gangtok")).toBeInTheDocument();
    expect(screen.getByText("Kalimpong ridge")).toBeInTheDocument();
  });

  it("formats AnimatedNumber with Indian locale and custom formatters", () => {
    const { rerender } = render(
      <PothikMotionProvider>
        <AnimatedNumber value={14500} />
      </PothikMotionProvider>
    );

    const node = screen.getByTestId("animated-number");
    expect(node).toHaveClass("font-mono-num");
    expect(node).toHaveTextContent("14,500");

    rerender(
      <PothikMotionProvider>
        <AnimatedNumber
          value={14500}
          format={(val) => `INR ${Math.round(val)}`}
        />
      </PothikMotionProvider>
    );

    expect(screen.getByTestId("animated-number")).toHaveTextContent("INR 14500");
  });

  it("renders static SVG paths in TopographicContourBg during Trail Mode", () => {
    document.documentElement.dataset.trailMode = "true";

    render(
      <PothikMotionProvider>
        <TopographicContourBg />
      </PothikMotionProvider>
    );

    const svg = screen.getByTestId("topographic-contour-bg");
    expect(svg).toHaveAttribute("data-static", "true");
    expect(svg.querySelectorAll("path")).toHaveLength(3);
  });

  it("keeps TactileBottomSheet closed when open is false and renders mobile sheet when open", () => {
    setDesktopMatchMedia(false);
    const onOpenChange = vi.fn();

    const { rerender } = render(
      <TactileBottomSheet
        open={false}
        onOpenChange={onOpenChange}
        title="Bypass Preview"
        description="Compare NH10 and Lava route"
        footer={<p>Confirm before switching</p>}
      >
        <p>Extra 45 minutes via Kalimpong</p>
      </TactileBottomSheet>
    );

    expect(screen.queryByTestId("tactile-sheet-content")).not.toBeInTheDocument();

    rerender(
      <TactileBottomSheet
        open={true}
        onOpenChange={onOpenChange}
        title="Bypass Preview"
        description="Compare NH10 and Lava route"
        footer={<p>Confirm before switching</p>}
      >
        <p>Extra 45 minutes via Kalimpong</p>
      </TactileBottomSheet>
    );

    const sheet = screen.getByTestId("tactile-sheet-content");
    expect(sheet).toHaveAttribute("data-sheet-layout", "mobile-sheet");
    expect(screen.getByText("Bypass Preview")).toBeInTheDocument();
    expect(screen.getByText("Compare NH10 and Lava route")).toBeInTheDocument();
    expect(screen.getByText("Extra 45 minutes via Kalimpong")).toBeInTheDocument();
    expect(screen.getByText("Confirm before switching")).toBeInTheDocument();
  });

  it("invokes onOpenChange(false) when TactileBottomSheet close button is clicked", () => {
    setDesktopMatchMedia(false);
    const onOpenChange = vi.fn();

    render(
      <TactileBottomSheet
        open={true}
        onOpenChange={onOpenChange}
        title="Field Summary"
      >
        <p>Check dusk cutoff before departure</p>
      </TactileBottomSheet>
    );

    fireEvent.click(screen.getByRole("button", { name: "Close panel" }));
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("switches TactileBottomSheet to desktop side drawer on >= 768px viewports", () => {
    setDesktopMatchMedia(true);

    render(
      <TactileBottomSheet
        open={true}
        onOpenChange={vi.fn()}
        title="Permit Checklist"
        description="Rangpo and Nathula requirements"
      >
        <p>Carry voter ID or passport</p>
      </TactileBottomSheet>
    );

    const drawer = screen.getByTestId("tactile-sheet-content");
    expect(drawer).toHaveAttribute("data-sheet-layout", "desktop-drawer");
    expect(screen.getByText("Carry voter ID or passport")).toBeInTheDocument();
  });

  it("treats haptics as a safe no-op on plain web browsers", async () => {
    expect(isNativeHapticsAvailable()).toBe(false);
    await expect(triggerLightTick()).resolves.toBe(false);
    await expect(triggerSuccessPulse()).resolves.toBe(false);
    await expect(triggerWarningPulse()).resolves.toBe(false);
  });

  it("invokes registered driver and runtime Capacitor Haptics plugins", async () => {
    const driver: HapticsDriver = {
      impact: vi.fn(),
      notification: vi.fn(),
    };
    registerHapticsDriver(driver);

    expect(isNativeHapticsAvailable()).toBe(true);
    await expect(triggerLightTick()).resolves.toBe(true);
    await expect(triggerSuccessPulse()).resolves.toBe(true);
    await expect(triggerWarningPulse()).resolves.toBe(true);
    expect(driver.impact).toHaveBeenCalledWith({ style: "LIGHT" });
    expect(driver.notification).toHaveBeenCalledWith({ type: "SUCCESS" });
    expect(driver.notification).toHaveBeenCalledWith({ type: "WARNING" });

    registerHapticsDriver(null);
    const capImpact = vi.fn();
    const capNotification = vi.fn();
    Object.defineProperty(window, "Capacitor", {
      writable: true,
      configurable: true,
      value: {
        isNativePlatform: () => true,
        Plugins: {
          Haptics: {
            impact: capImpact,
            notification: capNotification,
          },
        },
      },
    });

    expect(isNativeHapticsAvailable()).toBe(true);
    await expect(triggerLightTick()).resolves.toBe(true);
    await expect(triggerWarningPulse()).resolves.toBe(true);
    expect(capImpact).toHaveBeenCalledWith({ style: "LIGHT" });
    expect(capNotification).toHaveBeenCalledWith({ type: "WARNING" });
  });

  it("suppresses light and success haptics in Trail Mode while preserving warning pulse", async () => {
    document.documentElement.dataset.trailMode = "true";
    const driver: HapticsDriver = {
      impact: vi.fn(),
      notification: vi.fn(),
    };
    registerHapticsDriver(driver);

    await expect(triggerLightTick()).resolves.toBe(false);
    await expect(triggerSuccessPulse()).resolves.toBe(false);
    await expect(triggerWarningPulse()).resolves.toBe(true);
    expect(driver.impact).not.toHaveBeenCalled();
    expect(driver.notification).toHaveBeenCalledTimes(1);
    expect(driver.notification).toHaveBeenCalledWith({ type: "WARNING" });
  });
});
