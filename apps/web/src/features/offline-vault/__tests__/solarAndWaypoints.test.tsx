import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as haptics from "@/design-system/haptics";
import { PothikMotionProvider } from "@/design-system/motion";
import { CrewRosterPanel } from "@/features/crew-hub/CrewRosterPanel";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import {
  initOfflineStore,
  resetOfflineStoreForTests,
} from "@/sync/offlineStore";
import { resetSyncEngineForTests } from "@/sync/syncEngine";
import type { DeadZoneCapsuleState } from "../capsuleManager";
import { DeadZoneCapsuleCard } from "../DeadZoneCapsuleCard";
import { findNearestTraumaHospital } from "../emergencyDirectory";
import { EmergencySosPanel } from "../EmergencySosPanel";
import {
  buildSosMessageText,
  buildSosWhatsAppHref,
} from "../gpsTracker";
import { HillUtilitiesPanel } from "../HillUtilitiesPanel";
import {
  filterMicroWaypoints,
  OFFLINE_MICRO_WAYPOINTS,
} from "../microWaypointsData";
import { MicroWaypointsPanel } from "../MicroWaypointsPanel";
import { OfflineVaultPage } from "../OfflineVaultPage";
import {
  calculateSolarWindow,
  REGIONAL_SOLAR_VIEWPOINTS,
  resolveDefaultViewpoint,
} from "../solarCalculator";

const EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
const HH_MM_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function minutesFromHhMm(value: string): number {
  const [hoursStr, minsStr] = value.split(":");
  return Number(hoursStr) * 60 + Number(minsStr);
}

beforeEach(async () => {
  window.localStorage.clear();
  window.sessionStorage.clear();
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
  window.sessionStorage.clear();
  await resetOfflineStoreForTests();
  resetSyncEngineForTests();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
  delete document.documentElement.dataset.trailMode;
  delete document.documentElement.dataset.highContrast;
});

describe("Recovery Sub-Phase 10A — Solar, Micro-Waypoints, Radial Ring, WhatsApp SOS & Room QR", () => {
  it("calculates Tiger Hill winter solstice sunrise and sunset within +/- 3 mins IST", () => {
    const tigerHill = REGIONAL_SOLAR_VIEWPOINTS[0]!;
    const winter = calculateSolarWindow(tigerHill, 12, 21);

    const sunriseMins = minutesFromHhMm(winter.sunriseIst);
    const sunsetMins = minutesFromHhMm(winter.sunsetIst);

    expect(sunriseMins).toBeGreaterThanOrEqual(6 * 60 + 19);
    expect(sunriseMins).toBeLessThanOrEqual(6 * 60 + 25);
    expect(sunsetMins).toBeGreaterThanOrEqual(16 * 60 + 45);
    expect(sunsetMins).toBeLessThanOrEqual(16 * 60 + 51);
    expect(winter.isWinterEarlyDusk).toBe(true);
  });

  it("calculates Tiger Hill summer solstice sunrise and sunset accurately", () => {
    const tigerHill = REGIONAL_SOLAR_VIEWPOINTS[0]!;
    const summer = calculateSolarWindow(tigerHill, 6, 21);

    const sunriseMins = minutesFromHhMm(summer.sunriseIst);
    const sunsetMins = minutesFromHhMm(summer.sunsetIst);

    expect(sunriseMins).toBeGreaterThanOrEqual(4 * 60 + 41);
    expect(sunriseMins).toBeLessThanOrEqual(4 * 60 + 47);
    expect(sunsetMins).toBeGreaterThanOrEqual(18 * 60 + 31);
    expect(sunsetMins).toBeLessThanOrEqual(18 * 60 + 37);
    expect(summer.isWinterEarlyDusk).toBe(false);
  });

  it("computes valid HH:MM solar windows for all 4 viewpoints and resolves defaults", () => {
    for (const vp of REGIONAL_SOLAR_VIEWPOINTS) {
      const win = calculateSolarWindow(vp, 11, 15);
      for (const stamp of [
        win.dawnIst,
        win.sunriseIst,
        win.morningGoldenEndIst,
        win.solarNoonIst,
        win.eveningGoldenStartIst,
        win.sunsetIst,
        win.duskIst,
        win.recommendedLeaveTimeIst,
      ]) {
        expect(stamp).toMatch(HH_MM_PATTERN);
      }
      expect(win.daylightMinutes).toBeGreaterThan(500);
    }

    expect(resolveDefaultViewpoint("Gangtok").name).toBe("Tashi Viewpoint");
    expect(resolveDefaultViewpoint("Sandakphu").name).toBe("Sandakphu Ridge");
    expect(resolveDefaultViewpoint("Pelling").name).toBe(
      "Pelling Skywalk & Helipad"
    );
    expect(resolveDefaultViewpoint("Darjeeling").name).toBe("Tiger Hill");
  });

  it("renders solar calculator card, switches viewpoints/months, and toggles early winter dusk badge", () => {
    useTripStore.getState().setTripParams({
      destination: "Darjeeling",
      travelMonth: 12,
    });

    render(<HillUtilitiesPanel />);

    const card = screen.getByTestId("solar-calculator-card");
    expect(card).toHaveTextContent("Tiger Hill");
    expect(screen.getByTestId("solar-dusk-badge")).toHaveTextContent(
      "Early Winter Dusk <= 17:15 IST"
    );

    fireEvent.click(screen.getByTestId("solar-viewpoint-sandakphu"));
    expect(card).toHaveTextContent("Sandakphu Ridge");
    expect(card).toHaveTextContent("3,636 m");

    fireEvent.change(screen.getByTestId("solar-month-select"), {
      target: { value: "6" },
    });
    expect(screen.getByTestId("solar-dusk-badge")).toHaveTextContent(
      "Extended Daylight Window"
    );
  });

  it("covers all 5 waypoint categories with zero emojis and filters accurately", () => {
    const categories = new Set(OFFLINE_MICRO_WAYPOINTS.map((wp) => wp.category));
    expect(categories).toEqual(
      new Set(["atm", "fuel", "dead_zone", "checkpost", "hospital"])
    );
    expect(OFFLINE_MICRO_WAYPOINTS.length).toBeGreaterThanOrEqual(29);

    for (const wp of OFFLINE_MICRO_WAYPOINTS) {
      const combined = `${wp.name} ${wp.corridor} ${wp.hoursNote} ${wp.networkNote} ${wp.fieldTip}`;
      expect(EMOJI_PATTERN.test(combined)).toBe(false);
      expect(combined.includes("\u20b9")).toBe(false);
    }

    const deadZones = filterMicroWaypoints(OFFLINE_MICRO_WAYPOINTS, {
      category: "dead_zone",
    });
    expect(deadZones.length).toBe(5);
    expect(deadZones.some((wp) => wp.id === "dz_teesta_gorge")).toBe(true);

    const rangpoAtms = filterMicroWaypoints(OFFLINE_MICRO_WAYPOINTS, {
      category: "atm",
      query: "rangpo",
    });
    expect(rangpoAtms.length).toBeGreaterThan(0);
    expect(rangpoAtms.every((wp) => wp.category === "atm")).toBe(true);
    expect(rangpoAtms.some((wp) => wp.id === "atm_rangpo_bazaar")).toBe(true);

    const rangpoBazaarAtm = filterMicroWaypoints(OFFLINE_MICRO_WAYPOINTS, {
      category: "atm",
      query: "rangpo bazaar",
    });
    expect(rangpoBazaarAtm.map((wp) => wp.id)).toEqual(["atm_rangpo_bazaar"]);
  });

  it("renders MicroWaypointsPanel, filters Dead Zones and ATMs, and resets empty search", () => {
    render(<MicroWaypointsPanel />);

    const panel = screen.getByTestId("micro-waypoints-panel");
    expect(within(panel).getByText("Bundled Offline")).toBeInTheDocument();
    expect(screen.getByTestId("waypoint-card-dz_teesta_gorge")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("waypoint-filter-dead_zone"));
    expect(screen.getByTestId("waypoint-card-dz_teesta_gorge")).toBeInTheDocument();
    expect(
      screen.queryByTestId("waypoint-card-atm_rangpo_bazaar")
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("waypoint-filter-atm"));
    expect(screen.getByTestId("waypoint-card-atm_rangpo_bazaar")).toBeInTheDocument();
    expect(
      screen.queryByTestId("waypoint-card-dz_teesta_gorge")
    ).not.toBeInTheDocument();

    fireEvent.change(screen.getByTestId("waypoint-search-input"), {
      target: { value: "no-such-waypoint-xyz" },
    });
    expect(screen.getByText("No matching corridor markers")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("waypoint-clear-filter-btn"));
    expect(screen.getByTestId("waypoint-card-dz_teesta_gorge")).toBeInTheDocument();
  });

  it("renders animated SVG radial progress ring and falls back to static in Trail Mode", async () => {
    const capsuleState: DeadZoneCapsuleState = {
      readyCount: 3,
      totalSteps: 5,
      lastCheckedAt: "2026-12-25T12:00:00.000Z",
      savedPacksCount: 1,
      savedTripAt: "2026-12-25T12:00:00.000Z",
      breadcrumbsCount: 1,
      steps: [
        {
          id: "trip_snapshot",
          stepNumber: 1,
          title: "Active Trip Saved Locally",
          detail: "Saved.",
          ready: true,
        },
        {
          id: "corridor_map_pack",
          stepNumber: 2,
          title: "Offline Corridor Map Pack",
          detail: "Saved.",
          ready: true,
        },
        {
          id: "permits_and_crew",
          stepNumber: 3,
          title: "Permit & Crew Room Snapshot",
          detail: "Saved.",
          ready: true,
        },
        {
          id: "sos_breadcrumbs",
          stepNumber: 4,
          title: "GPS Breadcrumb & Trauma Directory Armed",
          detail: "Pending.",
          ready: false,
        },
        {
          id: "field_readiness",
          stepNumber: 5,
          title: "Field Display & Trail Readiness",
          detail: "Pending.",
          ready: false,
        },
      ],
    };

    const { rerender } = render(
      <PothikMotionProvider reducedMotion="user">
        <MemoryRouter>
          <DeadZoneCapsuleCard
            state={capsuleState}
            isPreparing={false}
            onPrepareCapsule={() => {}}
          />
        </MemoryRouter>
      </PothikMotionProvider>
    );

    const card = screen.getByTestId("dead-zone-capsule-card");
    expect(within(card).getByText("3/5")).toBeInTheDocument();
    expect(screen.getByTestId("capsule-radial-progress")).toHaveAttribute(
      "data-static",
      "false"
    );

    act(() => {
      document.documentElement.dataset.trailMode = "true";
    });
    rerender(
      <PothikMotionProvider reducedMotion="user">
        <MemoryRouter>
          <DeadZoneCapsuleCard
            state={{ ...capsuleState, readyCount: 5 }}
            isPreparing={false}
            onPrepareCapsule={() => {}}
          />
        </MemoryRouter>
      </PothikMotionProvider>
    );

    expect(within(card).getByText("5/5")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId("capsule-radial-progress")).toHaveAttribute(
        "data-static",
        "true"
      );
    });
  });

  it("builds a clean WhatsApp SOS href and triggers warning haptic from EmergencySosPanel", () => {
    const warnSpy = vi
      .spyOn(haptics, "triggerWarningPulse")
      .mockResolvedValue(true);

    const hospital = findNearestTraumaHospital(27.3314, 88.6138);
    const msg = buildSosMessageText({
      senderName: "Bratin",
      corridorLabel: "Siliguri to Gangtok",
      roomCode: "GTK-5501",
      breadcrumb: {
        lat: 27.3314,
        lng: 88.6138,
        accuracyM: 8,
        elevationM: 1650,
        recordedAt: "2026-12-25T13:30:00.000Z",
      },
      nearestHospital: hospital,
      customNote: "Waiting near Rangpo",
    });

    const waHref = buildSosWhatsAppHref(msg);
    expect(waHref.startsWith("https://wa.me/?text=")).toBe(true);
    const decoded = decodeURIComponent(waHref.slice("https://wa.me/?text=".length));
    expect(decoded).toContain("27.3314, 88.6138");
    expect(decoded).toContain("STNM Hospital");
    expect(EMOJI_PATTERN.test(decoded)).toBe(false);

    render(
      <EmergencySosPanel
        breadcrumbs={[
          {
            lat: 27.3314,
            lng: 88.6138,
            accuracyM: 8,
            elevationM: 1650,
            recordedAt: "2026-12-25T13:30:00.000Z",
          },
        ]}
        onBreadcrumbsChange={() => {}}
      />
    );

    const waLink = screen.getByTestId("sos-whatsapp-link");
    expect(waLink).toHaveTextContent("Share SOS on WhatsApp");
    expect(waLink.getAttribute("href") ?? "").toMatch(/^https:\/\/wa\.me\/\?text=/);
    fireEvent.click(waLink);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it("toggles offline room-join QR in CrewRosterPanel with zero external QR URLs or VPA tokens", () => {
    render(
      <CrewRosterPanel
        roomCode="GTK-5501"
        members={[{ name: "Bratin", origin: "Siliguri" }]}
        guestName="Bratin"
        onJoinAsGuest={() => {}}
      />
    );

    expect(screen.queryByTestId("room-join-qr-img")).not.toBeInTheDocument();

    const toggleBtn = screen.getByTestId("toggle-room-qr-btn");
    expect(toggleBtn).toHaveTextContent("Show Room Join QR");
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveTextContent("Hide Room Join QR");

    const plate = screen.getByTestId("room-join-qr-plate");
    expect(plate).toHaveTextContent("/crew/GTK-5501?guest=1");

    const qrImg = screen.getByTestId("room-join-qr-img");
    const src = qrImg.getAttribute("src") ?? "";
    expect(src.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);

    const decodedSvg = decodeURIComponent(
      src.slice("data:image/svg+xml;charset=utf-8,".length)
    );
    expect(decodedSvg).toContain("<svg");
    expect(decodedSvg).toContain("#FFFFFF");

    const plateText = (plate.textContent ?? "").toLowerCase();
    for (const bad of ["upi://", "vpa", "upi_id", "qrserver", "quickchart"]) {
      expect(src.toLowerCase()).not.toContain(bad);
      expect(plateText).not.toContain(bad);
    }

    fireEvent.click(toggleBtn);
    expect(screen.queryByTestId("room-join-qr-img")).not.toBeInTheDocument();
  });

  it("mounts solar calculator and micro-waypoints cleanly inside OfflineVaultPage with zero console errors", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await act(async () => {
      render(
        <PothikMotionProvider reducedMotion="always">
          <MemoryRouter initialEntries={["/vault"]}>
            <OfflineVaultPage />
          </MemoryRouter>
        </PothikMotionProvider>
      );
    });

    expect(screen.getByTestId("solar-calculator-card")).toBeInTheDocument();
    expect(screen.getByTestId("micro-waypoints-panel")).toBeInTheDocument();
    expect(screen.getByTestId("capsule-radial-progress")).toBeInTheDocument();
    expect(screen.getByTestId("sos-whatsapp-link")).toBeInTheDocument();

    await waitFor(() => {
      expect(errorSpy).not.toHaveBeenCalled();
    });
  });
});
