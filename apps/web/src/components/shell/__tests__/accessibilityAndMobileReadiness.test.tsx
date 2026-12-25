import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/shell/AppShell";
import { PothikMotionProvider } from "@/design-system/motion";
import { OfflineVaultPage } from "@/features/offline-vault/OfflineVaultPage";
import { inspectMobileReadiness } from "@/native/mobileReadiness";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import {
  initOfflineStore,
  resetOfflineStoreForTests,
} from "@/sync/offlineStore";

function renderShell(initialEntry = "/plan") {
  return render(
    <PothikMotionProvider reducedMotion="always">
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppShell>
          <div>Shell body</div>
        </AppShell>
      </MemoryRouter>
    </PothikMotionProvider>
  );
}

afterEach(async () => {
  vi.restoreAllMocks();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
  delete document.documentElement.dataset.elderlyMode;
  delete document.documentElement.dataset.highContrast;
  delete document.documentElement.dataset.trailMode;
  delete document.documentElement.dataset.reduceMotion;
  delete document.documentElement.dataset.platform;
  document.title = "";
  try {
    window.localStorage.clear();
  } catch {
    // Ignore restricted storage cleanup in test runs.
  }
  await resetOfflineStoreForTests();
});

describe("Sub-Phase 8B: Accessibility, Field Display & Mobile Readiness", () => {
  it("announces route changes politely and updates document title across destinations", () => {
    renderShell("/plan");

    const announcer = screen.getByTestId("route-announcer");
    expect(announcer).toHaveAttribute("role", "status");
    expect(announcer).toHaveAttribute("aria-live", "polite");
    expect(announcer).toHaveAttribute("aria-atomic", "true");
    expect(announcer).toHaveTextContent("Navigated to Trip Studio");
    expect(document.title).toBe("Trip Studio — Pothik");

    const desktopNav = screen.getByRole("navigation", {
      name: "Primary navigation",
    });

    fireEvent.click(
      within(desktopNav).getByRole("link", { name: /Permit Desk/i })
    );
    expect(announcer).toHaveTextContent("Navigated to Permit Desk");
    expect(document.title).toBe("Permit Desk — Pothik");

    fireEvent.click(
      within(desktopNav).getByRole("link", { name: /Offline Vault/i })
    );
    expect(announcer).toHaveTextContent("Navigated to Offline Vault");
    expect(document.title).toBe("Offline Vault — Pothik");
  });

  it("provides focusable #main-content skip target and print-hidden navigation chrome", () => {
    renderShell("/plan");

    const skipLink = screen.getByRole("link", { name: "Skip to content" });
    expect(skipLink).toHaveAttribute("href", "#main-content");

    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main-content");
    expect(main).toHaveAttribute("tabindex", "-1");

    const contextBar = screen.getByRole("banner");
    expect(contextBar.className).toContain("print-hidden");

    const mobileNav = screen.getByRole("navigation", {
      name: "Mobile navigation",
    });
    expect(mobileNav.className).toContain("print-hidden");

    const desktopAside = screen
      .getByRole("navigation", { name: "Primary navigation" })
      .closest("aside");
    expect(desktopAside?.className ?? "").toContain("print-hidden");
  });

  it("lazy-mounts DisplaySettingsSheet with 6 currencies and 4 comfort switches on click", async () => {
    renderShell("/plan");

    expect(screen.queryByTestId("currency-selector-group")).toBeNull();

    fireEvent.click(screen.getByTestId("open-display-settings-btn"));

    const currencyGroup = await screen.findByTestId("currency-selector-group");
    for (const code of ["INR", "USD", "EUR", "GBP", "NPR", "BTN"]) {
      expect(
        within(currencyGroup).getByRole("button", { name: code })
      ).toBeInTheDocument();
    }

    expect(screen.getByTestId("switch-elderly-mode")).toHaveAttribute(
      "role",
      "switch"
    );
    expect(screen.getByTestId("switch-high-contrast")).toHaveAttribute(
      "role",
      "switch"
    );
    expect(screen.getByTestId("switch-trail-mode")).toHaveAttribute(
      "role",
      "switch"
    );
    expect(screen.getByTestId("switch-reduce-motion")).toHaveAttribute(
      "role",
      "switch"
    );
  });

  it("toggles Elderly / Large-Text Mode and displays Large Text badge in TripContextBar", async () => {
    renderShell("/plan");
    fireEvent.click(screen.getByTestId("open-display-settings-btn"));

    const elderlySwitch = await screen.findByTestId("switch-elderly-mode");
    expect(elderlySwitch).toHaveAttribute("aria-checked", "false");

    fireEvent.click(elderlySwitch);

    expect(usePreferencesStore.getState().elderlyMode).toBe(true);
    expect(document.documentElement.dataset.elderlyMode).toBe("true");
    expect(elderlySwitch).toHaveAttribute("aria-checked", "true");
    expect(
      within(screen.getByRole("banner", { hidden: true })).getByText(
        "Large Text"
      )
    ).toBeInTheDocument();

    fireEvent.click(elderlySwitch);
    expect(usePreferencesStore.getState().elderlyMode).toBe(false);
    expect(document.documentElement.dataset.elderlyMode).toBeUndefined();
    expect(
      within(screen.getByRole("banner", { hidden: true })).queryByText(
        "Large Text"
      )
    ).toBeNull();
  });

  it("toggles High-Contrast Sunlight Mode and updates DOM dataset", async () => {
    renderShell("/plan");
    fireEvent.click(screen.getByTestId("open-display-settings-btn"));

    const contrastSwitch = await screen.findByTestId("switch-high-contrast");
    fireEvent.click(contrastSwitch);

    expect(usePreferencesStore.getState().highContrast).toBe(true);
    expect(document.documentElement.dataset.highContrast).toBe("true");
    expect(contrastSwitch).toHaveAttribute("aria-checked", "true");

    fireEvent.click(contrastSwitch);

    expect(usePreferencesStore.getState().highContrast).toBe(false);
    expect(document.documentElement.dataset.highContrast).toBeUndefined();
  });

  it("toggles Reduce Motion and updates DOM dataset", async () => {
    renderShell("/plan");
    fireEvent.click(screen.getByTestId("open-display-settings-btn"));

    const motionSwitch = await screen.findByTestId("switch-reduce-motion");
    fireEvent.click(motionSwitch);

    expect(usePreferencesStore.getState().reduceMotion).toBe(true);
    expect(document.documentElement.dataset.reduceMotion).toBe("true");
    expect(motionSwitch).toHaveAttribute("aria-checked", "true");

    fireEvent.click(motionSwitch);

    expect(usePreferencesStore.getState().reduceMotion).toBe(false);
    expect(document.documentElement.dataset.reduceMotion).toBeUndefined();
  });

  it("toggles Battery-Saver Trail Mode and shows Trail Mode pill in TripContextBar", async () => {
    renderShell("/plan");
    fireEvent.click(screen.getByTestId("open-display-settings-btn"));

    const trailSwitch = await screen.findByTestId("switch-trail-mode");
    fireEvent.click(trailSwitch);

    expect(usePreferencesStore.getState().trailMode).toBe(true);
    expect(document.documentElement.dataset.trailMode).toBe("true");
    expect(
      within(screen.getByRole("banner", { hidden: true })).getByText(
        "Trail Mode"
      )
    ).toBeInTheDocument();
  });

  it("switches visual display currency to USD while keeping budgetInr canonical", async () => {
    renderShell("/plan");
    expect(
      within(screen.getByRole("banner")).getByText("INR 18,000")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("open-display-settings-btn"));
    const usdChip = await screen.findByTestId("currency-chip-USD");
    fireEvent.click(usdChip);

    expect(usePreferencesStore.getState().displayCurrency).toBe("USD");
    expect(useTripStore.getState().budgetInr).toBe(18000);
    expect(
      within(screen.getByRole("banner", { hidden: true })).getByText(
        "USD 216.00"
      )
    ).toBeInTheDocument();
  });

  it("clears all four DOM data attributes cleanly on usePreferencesStore.reset()", () => {
    const prefs = usePreferencesStore.getState();
    prefs.setElderlyMode(true);
    prefs.setHighContrast(true);
    prefs.setTrailMode(true);
    prefs.setReduceMotion(true);

    expect(document.documentElement.dataset.elderlyMode).toBe("true");
    expect(document.documentElement.dataset.highContrast).toBe("true");
    expect(document.documentElement.dataset.trailMode).toBe("true");
    expect(document.documentElement.dataset.reduceMotion).toBe("true");

    prefs.reset();

    expect(document.documentElement.dataset.elderlyMode).toBeUndefined();
    expect(document.documentElement.dataset.highContrast).toBeUndefined();
    expect(document.documentElement.dataset.trailMode).toBeUndefined();
    expect(document.documentElement.dataset.reduceMotion).toBeUndefined();
  });

  it("inspectMobileReadiness handles full native Android and restricted web environments", () => {
    const androidSnapshot = inspectMobileReadiness({
      platform: "android",
      isOnline: true,
      isStandalone: true,
      hasIndexedDb: true,
      hasCacheStorage: true,
      hasGeolocation: true,
    });
    expect(androidSnapshot.platformLabel).toBe("Android App");
    expect(androidSnapshot.isStandalone).toBe(true);
    expect(androidSnapshot.readyChecksCount).toBe(5);
    expect(androidSnapshot.totalChecks).toBe(5);
    expect(androidSnapshot.checks.every((check) => check.status === "ready")).toBe(
      true
    );

    const limitedSnapshot = inspectMobileReadiness({
      platform: "web",
      isOnline: false,
      isStandalone: false,
      hasIndexedDb: false,
      hasCacheStorage: false,
      hasGeolocation: false,
    });
    expect(limitedSnapshot.platformLabel).toBe("Web App");
    expect(limitedSnapshot.isOnline).toBe(false);
    expect(limitedSnapshot.readyChecksCount).toBe(2);
    expect(
      limitedSnapshot.checks.find((check) => check.id === "offline_storage")
        ?.status
    ).toBe("limited");
    expect(
      limitedSnapshot.checks.find((check) => check.id === "offline_maps")?.status
    ).toBe("limited");
    expect(
      limitedSnapshot.checks.find((check) => check.id === "geolocation")?.status
    ).toBe("limited");
  });

  it("renders calm mobile readiness summary with capsule steps and zero dev jargon", async () => {
    act(() => {
      useConnectivityStore.getState().setCapsuleReadySteps(4);
      document.documentElement.dataset.platform = "android";
    });

    renderShell("/plan");
    fireEvent.click(screen.getByTestId("open-display-settings-btn"));

    const summary = await screen.findByTestId("mobile-readiness-summary");
    expect(within(summary).getByText("Android App")).toBeInTheDocument();
    expect(
      within(summary).getByText("Dead-Zone Capsule 4/5")
    ).toBeInTheDocument();

    const text = summary.textContent ?? "";
    expect(text).not.toMatch(
      /Dexie|IndexedDB|WebGL2|Capacitor|CacheStorage|ServiceWorker|SQLite|op_id|client_uuid/i
    );
  });

  it("toggles Elderly / Large-Text Mode inside OfflineVaultPage alongside Trail and Contrast controls", async () => {
    await initOfflineStore({ forceMemoryFallback: true });

    render(
      <PothikMotionProvider reducedMotion="always">
        <MemoryRouter initialEntries={["/vault"]}>
          <OfflineVaultPage />
        </MemoryRouter>
      </PothikMotionProvider>
    );

    const elderlyBtn = await screen.findByTestId("vault-elderly-mode-toggle");
    expect(elderlyBtn).toHaveAttribute("aria-pressed", "false");
    expect(elderlyBtn).toHaveTextContent("Enable Large Text");

    fireEvent.click(elderlyBtn);

    expect(usePreferencesStore.getState().elderlyMode).toBe(true);
    expect(document.documentElement.dataset.elderlyMode).toBe("true");
    expect(elderlyBtn).toHaveAttribute("aria-pressed", "true");
    expect(elderlyBtn).toHaveTextContent("Disable Large Text");

    fireEvent.click(elderlyBtn);

    expect(usePreferencesStore.getState().elderlyMode).toBe(false);
    expect(document.documentElement.dataset.elderlyMode).toBeUndefined();
    expect(elderlyBtn).toHaveTextContent("Enable Large Text");
  });
});
