import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as haptics from "@/design-system/haptics";
import { PothikMotionProvider } from "@/design-system/motion";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import { CORRIDOR_PACK_META_KEY } from "@/sync/corridorPackManager";
import {
  getPendingOps,
  initOfflineStore,
  listBreadcrumbs,
  resetOfflineStoreForTests,
} from "@/sync/offlineStore";
import { resetSyncEngineForTests } from "@/sync/syncEngine";
import {
  evaluateDeadZoneCapsule,
  prepareDeadZoneCapsule,
} from "../capsuleManager";
import { findNearestTraumaHospital } from "../emergencyDirectory";
import {
  buildSosMessageText,
  buildSosSmsHref,
  captureAndStoreGpsFix,
  type GeolocationProvider,
} from "../gpsTracker";
import { OfflineVaultPage } from "../OfflineVaultPage";

function renderVault(reducedMotion: "user" | "always" = "always") {
  return render(
    <PothikMotionProvider reducedMotion={reducedMotion}>
      <MemoryRouter initialEntries={["/vault"]}>
        <OfflineVaultPage />
      </MemoryRouter>
    </PothikMotionProvider>
  );
}

function makeMockPosition(
  latitude: number,
  longitude: number,
  accuracy = 12,
  altitude: number | null = 1650
): GeolocationPosition {
  return {
    coords: {
      latitude,
      longitude,
      accuracy,
      altitude,
      altitudeAccuracy: 5,
      heading: null,
      speed: null,
      toJSON: () => ({}),
    },
    timestamp: Date.parse("2026-12-25T13:30:00.000Z"),
    toJSON: () => ({}),
  };
}

function seedSavedMapPack(): void {
  window.localStorage.setItem(
    CORRIDOR_PACK_META_KEY,
    JSON.stringify([
      {
        packId: "siliguri_gangtok_nh10",
        savedAt: "2026-12-25T12:00:00.000Z",
        tileCount: 48,
        downloadedCount: 48,
        failedCount: 0,
        estimatedMb: 1.0,
        tileUrls: ["https://tile.openstreetmap.org/10/763/432.png"],
      },
    ])
  );
}

beforeEach(async () => {
  window.localStorage.clear();
  await resetOfflineStoreForTests();
  await initOfflineStore({ forceMemoryFallback: true });
  resetSyncEngineForTests();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
  delete document.documentElement.dataset.trailMode;
  delete document.documentElement.dataset.highContrast;
});

afterEach(async () => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  await resetOfflineStoreForTests();
  resetSyncEngineForTests();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
  delete document.documentElement.dataset.trailMode;
  delete document.documentElement.dataset.highContrast;
});

describe("Offline Vault — Dead-Zone Capsule & Emergency GPS SOS (6B)", () => {
  it("resolves nearest verified trauma hospitals using Haversine distance", () => {
    const gangtok = findNearestTraumaHospital(27.331, 88.613);
    expect(gangtok.hospital.name).toContain("STNM Hospital");
    expect(gangtok.distanceKm).toBeLessThan(5);

    const darjeeling = findNearestTraumaHospital(27.041, 88.266);
    expect(darjeeling.hospital.name).toContain("Darjeeling District Hospital");
    expect(darjeeling.distanceKm).toBeLessThan(5);

    const siliguri = findNearestTraumaHospital(26.727, 88.395);
    expect(siliguri.hospital.name).toContain("North Bengal Medical College");
    expect(siliguri.distanceKm).toBeLessThan(8);
  });

  it("captures and persists a live GPS fix into offlineStore breadcrumbs", async () => {
    const provider: GeolocationProvider = {
      getCurrentPosition: (success) => {
        success(makeMockPosition(27.3314, 88.6138, 11, 1650));
      },
    };

    const result = await captureAndStoreGpsFix({ geolocation: provider });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.lat).toBeCloseTo(27.3314, 4);
      expect(result.record.lng).toBeCloseTo(88.6138, 4);
      expect(result.record.accuracyM).toBe(11);
      expect(result.record.elevationM).toBe(1650);
    }

    const stored = await listBreadcrumbs();
    expect(stored.length).toBe(1);
  });

  it("handles permission-denied and unsupported geolocation gracefully without throwing", async () => {
    const deniedProvider: GeolocationProvider = {
      getCurrentPosition: (_success, error) => {
        error?.({
          code: 1,
          message: "User denied Geolocation",
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        });
      },
    };

    const denied = await captureAndStoreGpsFix({ geolocation: deniedProvider });
    expect(denied.ok).toBe(false);
    if (!denied.ok) {
      expect(denied.reason).toBe("permission_denied");
      expect(denied.userMessage.toLowerCase()).toContain("permission");
    }

    const unsupported = await captureAndStoreGpsFix({ geolocation: null });
    expect(unsupported.ok).toBe(false);
    if (!unsupported.ok) {
      expect(unsupported.reason).toBe("unsupported");
      expect(unsupported.userMessage.toLowerCase()).toContain("unavailable");
    }
  });

  it("builds a clean ASCII zero-emoji SOS text message and sms href", () => {
    const hospital = findNearestTraumaHospital(27.3314, 88.6138);
    const text = buildSosMessageText({
      senderName: "Bratin",
      corridorLabel: "Siliguri to Gangtok",
      roomCode: "GTK-5501",
      breadcrumb: {
        lat: 27.3314,
        lng: 88.6138,
        accuracyM: 12,
        elevationM: 1650,
        recordedAt: "2026-12-25T13:30:00.000Z",
      },
      nearestHospital: hospital,
      customNote: "Delay near Rangpo",
    });

    expect(text).toContain("POTHIK SOS");
    expect(text).toContain("Bratin");
    expect(text).toContain("GTK-5501");
    expect(text).toContain("27.3314, 88.6138");
    expect(text).toContain("STNM Hospital");
    expect(/^[\x20-\x7E]+$/.test(text)).toBe(true);

    const smsHref = buildSosSmsHref(text);
    expect(smsHref.startsWith("sms:?body=")).toBe(true);
    expect(decodeURIComponent(smsHref.slice("sms:?body=".length))).toBe(text);
  });

  it("evaluates Dead-Zone Capsule readiness and syncs capsuleReadySteps", async () => {
    const emptyState = await evaluateDeadZoneCapsule({
      origin: "Siliguri",
      destination: "Gangtok",
      roomCode: null,
      trailMode: false,
      highContrast: false,
    });
    expect(emptyState.readyCount).toBe(0);
    expect(useConnectivityStore.getState().capsuleReadySteps).toBe(0);

    seedSavedMapPack();
    const partialState = await evaluateDeadZoneCapsule({
      origin: "Siliguri",
      destination: "Gangtok",
      roomCode: null,
      trailMode: true,
      highContrast: false,
    });
    expect(partialState.readyCount).toBe(2);
    expect(useConnectivityStore.getState().capsuleReadySteps).toBe(2);
  });

  it("packages active trip, hub breadcrumb, and reaches 5/5 when a corridor pack is saved", async () => {
    seedSavedMapPack();
    const prepared = await prepareDeadZoneCapsule({
      trip: {
        origin: "Siliguri",
        destination: "Gangtok",
        days: 4,
        travelers: 4,
        budgetInr: 28000,
        profile: "Family",
        diet: "Any",
        travelMonth: 11,
        departureHour: "07:30",
        activeCorridorId: "nh10-rangpo-gangtok",
        lockedDays: [],
        constraintReport: null,
        proactiveReport: null,
        routePlan: null,
      },
      roomCode: null,
      currentBreadcrumbsCount: 0,
    });

    expect(prepared.readyCount).toBe(5);
    expect(useConnectivityStore.getState().capsuleReadySteps).toBe(5);
    expect((await listBreadcrumbs()).length).toBe(1);
  });

  it("renders OfflineVaultPage with heading, capsule card, SOS panel, and helplines", async () => {
    renderVault();

    expect(
      screen.getByRole("heading", { name: "Dead-Zone Capsule & Hill Utilities" })
    ).toBeInTheDocument();
    expect(screen.getByTestId("dead-zone-capsule-card")).toBeInTheDocument();

    const sosPanel = screen.getByTestId("emergency-sos-panel");
    expect(within(sosPanel).getByText("112")).toBeInTheDocument();
    expect(within(sosPanel).getByText("108")).toBeInTheDocument();
    expect(within(sosPanel).getByText("1070")).toBeInTheDocument();
    expect(screen.getByTestId("sos-call-112")).toHaveAttribute("href", "tel:112");
  });

  it("prepares Dead-Zone Capsule on click and updates readiness steps and store", async () => {
    const successSpy = vi
      .spyOn(haptics, "triggerSuccessPulse")
      .mockResolvedValue(true);

    renderVault();
    fireEvent.click(screen.getByTestId("prepare-capsule-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("capsule-step-trip_snapshot")).toHaveAttribute(
        "data-step-ready",
        "true"
      );
      expect(screen.getByTestId("capsule-step-sos_breadcrumbs")).toHaveAttribute(
        "data-step-ready",
        "true"
      );
    });

    expect(successSpy).toHaveBeenCalled();
    expect(useConnectivityStore.getState().capsuleReadySteps).toBe(4);
    expect(screen.getByTestId("dead-zone-capsule-card")).toHaveAttribute(
      "data-ready-steps",
      "4"
    );
  });

  it("captures live GPS fix in UI, shows coordinates, updates counter, and finds nearest hospital", async () => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) => {
          success(makeMockPosition(27.3314, 88.6138, 9, 1650));
        },
      },
    });

    renderVault();
    fireEvent.click(screen.getByTestId("capture-gps-btn"));

    const sosPanel = screen.getByTestId("emergency-sos-panel");
    const latestPosCard = screen.getByTestId("latest-gps-position");
    const nearestCard = screen.getByTestId("nearest-hospital-card");

    expect(
      await within(latestPosCard).findByText("27.33140, 88.61380")
    ).toBeInTheDocument();
    expect(
      within(sosPanel).getByText("1 / 50 breadcrumbs saved")
    ).toBeInTheDocument();
    expect(
      within(nearestCard).getByText(/STNM Hospital \(Sochakgang\)/i)
    ).toBeInTheDocument();
  });

  it("queues SOS_OFFLINE_PING for active crew room when offline and fires warning haptic", async () => {
    const warnSpy = vi
      .spyOn(haptics, "triggerWarningPulse")
      .mockResolvedValue(true);

    useConnectivityStore.getState().setOnline(false);
    useRoomStore.getState().hydrateFromRouteParam("GTK-5501");

    renderVault();
    const sosBtn = await screen.findByTestId("broadcast-crew-sos-btn");
    fireEvent.click(sosBtn);

    expect(
      await screen.findByText("Crew SOS ping queued for GTK-5501")
    ).toBeInTheDocument();
    expect(warnSpy).toHaveBeenCalled();

    const ops = await getPendingOps({ roomCode: "GTK-5501" });
    expect(ops.length).toBe(1);
    expect(ops[0]?.op_type).toBe("SOS_OFFLINE_PING");
    expect(useConnectivityStore.getState().pendingOpsCount).toBe(1);
  });

  it("toggles Trail Mode and High-Contrast Mode and switches progress bar to static", async () => {
    renderVault("user");

    const trailBtn = screen.getByTestId("vault-trail-mode-toggle");
    const contrastBtn = screen.getByTestId("vault-high-contrast-toggle");

    act(() => {
      fireEvent.click(trailBtn);
    });
    expect(usePreferencesStore.getState().trailMode).toBe(true);
    expect(document.documentElement.dataset.trailMode).toBe("true");
    await waitFor(() => {
      expect(screen.getByTestId("capsule-progress-bar")).toHaveAttribute(
        "data-static",
        "true"
      );
    });

    act(() => {
      fireEvent.click(contrastBtn);
    });
    expect(usePreferencesStore.getState().highContrast).toBe(true);
    expect(document.documentElement.dataset.highContrast).toBe("true");

    act(() => {
      fireEvent.click(trailBtn);
    });
    expect(usePreferencesStore.getState().trailMode).toBe(false);
    expect(document.documentElement.dataset.trailMode).toBeUndefined();
  });

  it("copies formatted SOS message to clipboard and shows confirmation copy", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    renderVault();
    fireEvent.click(screen.getByTestId("copy-sos-btn"));

    expect(
      await screen.findByText("SOS coordinates copied")
    ).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(String(writeText.mock.calls[0]?.[0] ?? "")).toContain("POTHIK SOS");
  });
});
