import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import type { ConstraintReport } from "@/api/types";
import { PothikMotionProvider } from "@/design-system/motion";
import { AppRouter } from "@/routes/AppRouter";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";

function resetAllStores(): void {
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
  delete document.documentElement.dataset.trailMode;
  delete document.documentElement.dataset.highContrast;
}

function renderAppAt(initialEntry: string) {
  return render(
    <PothikMotionProvider reducedMotion="always">
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRouter />
      </MemoryRouter>
    </PothikMotionProvider>
  );
}

function makeReport(overrides: Partial<ConstraintReport>): ConstraintReport {
  return {
    status: "verified",
    summary: "Regional safety checks clear.",
    checks_passed: ["Daylight hill transit window clear"],
    warnings: [],
    auto_adjustments: {
      recommended_departure_hour: null,
      extra_buffer_mins: 0,
      suggested_staging_hub: null,
      notes: [],
    },
    rules_evaluated: 6,
    badges: ["Verified"],
    ...overrides,
  };
}

afterEach(() => {
  resetAllStores();
});

describe("Pothik V3 AppShell & Lazy Route Architecture", () => {
  it("redirects root / cleanly to /plan and renders Trip Studio heading", async () => {
    renderAppAt("/");

    const heading = await screen.findByRole(
      "heading",
      { name: "Plan Your Hill Corridor" },
      { timeout: 3000 }
    );
    expect(heading).toBeInTheDocument();
  });

  it("renders all five destinations in desktop and mobile navigation landmarks", async () => {
    renderAppAt("/plan");
    await screen.findByRole(
      "heading",
      { name: "Plan Your Hill Corridor" },
      { timeout: 3000 }
    );

    const desktopNav = screen.getByRole("navigation", {
      name: "Primary navigation",
    });
    const mobileNav = screen.getByRole("navigation", {
      name: "Mobile navigation",
    });

    const desktopExpected = [
      { label: /Trip Studio/i, href: "/plan" },
      { label: /Live Map/i, href: "/live" },
      { label: /Crew Hub/i, href: "/crew" },
      { label: /Permit Desk/i, href: "/permits" },
      { label: /Offline Vault/i, href: "/vault" },
    ];
    for (const item of desktopExpected) {
      const link = within(desktopNav).getByRole("link", { name: item.label });
      expect(link).toHaveAttribute("href", item.href);
    }

    const mobileExpected = [
      { label: "Plan", href: "/plan" },
      { label: "Live Map", href: "/live" },
      { label: "Crew", href: "/crew" },
      { label: "Permits", href: "/permits" },
      { label: "Vault", href: "/vault" },
    ];
    for (const item of mobileExpected) {
      const link = within(mobileNav).getByRole("link", { name: item.label });
      expect(link).toHaveAttribute("href", item.href);
    }
  });

  it("hydrates trip store and TripContextBar from /plan URL query parameters", async () => {
    renderAppAt(
      "/plan?origin=Bagdogra&dest=Gangtok&days=5&travelers=6&budget=42000&profile=Family"
    );

    await screen.findByRole(
      "heading",
      { name: "Plan Your Hill Corridor" },
      { timeout: 3000 }
    );

    const trip = useTripStore.getState();
    expect(trip.origin).toBe("Bagdogra");
    expect(trip.destination).toBe("Gangtok");
    expect(trip.days).toBe(5);
    expect(trip.travelers).toBe(6);
    expect(trip.budgetInr).toBe(42000);
    expect(trip.profile).toBe("Family");

    const contextBar = screen.getByRole("banner");
    expect(within(contextBar).getByText("Bagdogra")).toBeInTheDocument();
    expect(within(contextBar).getByText("Gangtok")).toBeInTheDocument();
    expect(within(contextBar).getByText("5d")).toBeInTheDocument();
    expect(within(contextBar).getByText("6 pax")).toBeInTheDocument();
    expect(within(contextBar).getByText("INR 42,000")).toBeInTheDocument();
  });

  it("normalizes /crew/gtk-5501?guest=1 and displays active room and guest badge", async () => {
    renderAppAt("/crew/gtk-5501?guest=1");

    const roomCodeEl = await screen.findByTestId(
      "active-room-code",
      undefined,
      { timeout: 3000 }
    );
    expect(roomCodeEl).toHaveTextContent("GTK-5501");
    expect(screen.getByText("Guest Access")).toBeInTheDocument();

    const room = useRoomStore.getState();
    expect(room.roomCode).toBe("GTK-5501");
    expect(room.isGuestMode).toBe(true);
  });

  it("navigates across lazy Permits and Vault routes cleanly", async () => {
    renderAppAt("/plan");
    await screen.findByRole(
      "heading",
      { name: "Plan Your Hill Corridor" },
      { timeout: 3000 }
    );

    const desktopNav = screen.getByRole("navigation", {
      name: "Primary navigation",
    });

    fireEvent.click(
      within(desktopNav).getByRole("link", { name: /Permit Desk/i })
    );
    expect(
      await screen.findByRole(
        "heading",
        { name: "Sikkim & Dooars Compliance" },
        { timeout: 3000 }
      )
    ).toBeInTheDocument();

    fireEvent.click(
      within(desktopNav).getByRole("link", { name: /Offline Vault/i })
    );
    expect(
      await screen.findByRole(
        "heading",
        { name: "Dead-Zone Capsule & Hill Utilities" },
        { timeout: 3000 }
      )
    ).toBeInTheDocument();
  });

  it("redirects unknown paths cleanly back to /plan", async () => {
    renderAppAt("/does-not-exist");

    expect(
      await screen.findByRole(
        "heading",
        { name: "Plan Your Hill Corridor" },
        { timeout: 3000 }
      )
    ).toBeInTheDocument();
  });

  it("updates Field Verification Seal dynamically from constraintReport state", async () => {
    renderAppAt("/plan");
    await screen.findByRole(
      "heading",
      { name: "Plan Your Hill Corridor" },
      { timeout: 3000 }
    );

    const seal = screen.getByTestId("field-verification-seal");
    expect(seal).toHaveTextContent("Unverified Draft");

    act(() => {
      useTripStore.getState().setConstraintReport(makeReport({ status: "verified" }));
    });
    expect(screen.getByTestId("field-verification-seal")).toHaveTextContent(
      "Field Verified"
    );

    act(() => {
      useTripStore.getState().setConstraintReport(
        makeReport({
          status: "advisory",
          warnings: [
            {
              code: "WINTER_DUSK_APPROACHING",
              severity: "advisory",
              title: "Dusk arrival window",
              reason: "Estimated arrival approaches 17:00 IST.",
              remediation: "Depart 45 minutes earlier.",
              time_buffer_mins: 45,
            },
          ],
        })
      );
    });
    expect(screen.getByTestId("field-verification-seal")).toHaveTextContent(
      "Advisory"
    );

    act(() => {
      useTripStore.getState().setConstraintReport(
        makeReport({
          status: "violation",
          warnings: [
            {
              code: "NATHULA_CLOSED_DAY",
              severity: "violation",
              title: "Closed day",
              reason: "Nathula Pass is closed on Monday and Tuesday.",
              remediation: "Move pass visit to Wednesday or later.",
              time_buffer_mins: 0,
            },
          ],
        })
      );
    });
    expect(screen.getByTestId("field-verification-seal")).toHaveTextContent(
      "Safety Alert"
    );
  });

  it("updates Offline Readiness Pill across offline, queued, pending, and 5/5 states", async () => {
    renderAppAt("/plan");
    await screen.findByRole(
      "heading",
      { name: "Plan Your Hill Corridor" },
      { timeout: 3000 }
    );

    const pill = screen.getByTestId("offline-readiness-pill");
    expect(pill).toHaveAttribute("href", "/vault");
    expect(pill).toHaveTextContent("Offline Pack 0/5");

    act(() => {
      useConnectivityStore.getState().setOnline(false);
      useConnectivityStore.getState().setPendingOpsCount(0);
    });
    expect(pill).toHaveTextContent("Offline Mode");

    act(() => {
      useConnectivityStore.getState().setPendingOpsCount(3);
    });
    expect(pill).toHaveTextContent("Offline - 3 queued");

    act(() => {
      useConnectivityStore.getState().setOnline(true);
      useConnectivityStore.getState().setPendingOpsCount(2);
    });
    expect(pill).toHaveTextContent("2 pending sync");

    act(() => {
      useConnectivityStore.getState().setPendingOpsCount(0);
      useConnectivityStore.getState().setCapsuleReadySteps(5);
    });
    expect(pill).toHaveTextContent("Dead-Zone Ready 5/5");
  });

  it("updates connectivity store live from browser offline and online events", async () => {
    renderAppAt("/plan");
    await screen.findByRole(
      "heading",
      { name: "Plan Your Hill Corridor" },
      { timeout: 3000 }
    );

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(useConnectivityStore.getState().isOnline).toBe(false);
    expect(screen.getByTestId("offline-readiness-pill")).toHaveTextContent(
      "Offline Mode"
    );

    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(useConnectivityStore.getState().isOnline).toBe(true);
  });

  it("toggles Battery-Saver Trail Mode from the desktop rail and reflects in DOM and TripContextBar", async () => {
    renderAppAt("/plan");
    await screen.findByRole(
      "heading",
      { name: "Plan Your Hill Corridor" },
      { timeout: 3000 }
    );

    const railToggle = screen.getByTestId("rail-trail-mode-toggle");
    expect(railToggle).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.dataset.trailMode).toBeUndefined();

    fireEvent.click(railToggle);

    expect(usePreferencesStore.getState().trailMode).toBe(true);
    expect(document.documentElement.dataset.trailMode).toBe("true");
    expect(railToggle).toHaveAttribute("aria-pressed", "true");
    expect(railToggle).toHaveTextContent("Trail Mode: On");
    expect(within(screen.getByRole("banner")).getByText("Trail Mode")).toBeInTheDocument();
  });

  it("toggles Battery-Saver Trail Mode from Offline Vault and cleans DOM on disable", async () => {
    renderAppAt("/vault");
    await screen.findByRole(
      "heading",
      { name: "Dead-Zone Capsule & Hill Utilities" },
      { timeout: 3000 }
    );

    const vaultToggle = screen.getByTestId("vault-trail-mode-toggle");
    fireEvent.click(vaultToggle);

    expect(usePreferencesStore.getState().trailMode).toBe(true);
    expect(document.documentElement.dataset.trailMode).toBe("true");
    expect(vaultToggle).toHaveTextContent("Disable Trail Mode");

    fireEvent.click(vaultToggle);

    expect(usePreferencesStore.getState().trailMode).toBe(false);
    expect(document.documentElement.dataset.trailMode).toBeUndefined();
    expect(vaultToggle).toHaveTextContent("Enable Trail Mode");
  });
});
