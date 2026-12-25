import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, pothikApi } from "@/api/client";
import type { PermitEvaluationRequest } from "@/api/types";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import { evaluatePermitFallback } from "../permitFallback";
import { PermitDeskPage } from "../PermitDeskPage";

const mockEnqueueRoomOp = vi.fn().mockResolvedValue({
  cancelledLocally: false,
  op: null,
  pendingCount: 1,
});

vi.mock("@/sync/syncEngine", () => ({
  enqueueRoomOp: (...args: unknown[]) => mockEnqueueRoomOp(...args),
}));

function resetAllStores(): void {
  useTripStore.getState().reset();
  useRoomStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
}

beforeEach(() => {
  mockEnqueueRoomOp.mockClear();
  vi.spyOn(pothikApi, "evaluatePermitRequirements").mockImplementation(
    async (payload: PermitEvaluationRequest) => evaluatePermitFallback(payload)
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  resetAllStores();
});

describe("PermitDeskPage & permitFallback (F28)", () => {
  it("renders Sikkim & Dooars Compliance heading and hydrates active destination from useTripStore", async () => {
    useTripStore.getState().setTripParams({
      destination: "Gangtok",
      travelers: 5,
      travelMonth: 10,
    });

    render(<PermitDeskPage />);

    expect(
      screen.getByRole("heading", { name: "Sikkim & Dooars Compliance" })
    ).toBeInTheDocument();

    const gangtokChip = screen.getByRole("button", { name: /Gangtok/i });
    expect(gangtokChip).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("5 pax")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "October" })).toHaveAttribute(
      "aria-checked",
      "true"
    );

    await waitFor(() => {
      expect(pothikApi.evaluatePermitRequirements).toHaveBeenCalledWith(
        expect.objectContaining({
          destination: "Gangtok",
          travelers: 5,
          travel_month: 10,
        }),
        expect.anything()
      );
    });
  });

  it("displays PAP, non-Aadhaar ID trap, accepted vs rejected IDs, and checkpost steps for Nathula Pass", async () => {
    render(<PermitDeskPage />);

    fireEvent.click(screen.getByRole("button", { name: /Nathula Pass/i }));

    const verdict = await screen.findByTestId("permit-verdict-card");
    expect(verdict).toHaveAttribute("data-permit-status", "permit_required");
    expect(within(verdict).getByText("PAP")).toBeInTheDocument();

    const alertsSection = screen.getByTestId("permit-alerts-section");
    expect(within(alertsSection).getByText("Aadhaar Not Accepted")).toBeInTheDocument();
    expect(within(alertsSection).getByText("Voter ID")).toBeInTheDocument();
    expect(within(alertsSection).getByText("Passport")).toBeInTheDocument();
    expect(within(alertsSection).getByText("Driving License")).toBeInTheDocument();
    expect(within(alertsSection).getByText("Aadhaar Card (alone)")).toBeInTheDocument();

    const steps = screen.getByTestId("checkpost-steps-list");
    expect(within(steps).getByText(/Rangpo Checkpost/i)).toBeInTheDocument();
    expect(within(steps).getByText(/3rd Mile Checkpost/i)).toBeInTheDocument();
  });

  it("surfaces the Monday/Tuesday closure alert when Mon is selected for Nathula Pass", async () => {
    render(<PermitDeskPage />);

    fireEvent.click(screen.getByRole("button", { name: /Nathula Pass/i }));
    fireEvent.click(screen.getByRole("radio", { name: "Mon" }));

    const verdict = await screen.findByTestId("permit-verdict-card");
    expect(verdict).toHaveAttribute("data-permit-status", "closed_season");
    expect(within(verdict).getByText("Closed Season")).toBeInTheDocument();

    const alertsSection = screen.getByTestId("permit-alerts-section");
    expect(within(alertsSection).getByText("Closed on Monday")).toBeInTheDocument();
  });

  it("shows Entry Restricted and foreign-national alert for Foreign National visiting Gurudongmar", async () => {
    render(<PermitDeskPage />);

    fireEvent.click(screen.getByRole("button", { name: /Gurudongmar/i }));
    fireEvent.click(screen.getByRole("radio", { name: "Foreign National" }));

    const verdict = await screen.findByTestId("permit-verdict-card");
    expect(verdict).toHaveAttribute("data-permit-status", "restricted_entry");
    expect(within(verdict).getByText("Entry Restricted")).toBeInTheDocument();

    const alertsSection = screen.getByTestId("permit-alerts-section");
    expect(
      within(alertsSection).getByText("Restricted for Foreign & OCI Travelers")
    ).toBeInTheDocument();
  });

  it("surfaces Dooars monsoon sanctuary closure alert for Lataguri in July", async () => {
    render(<PermitDeskPage />);

    fireEvent.click(screen.getByRole("button", { name: /Lataguri \(Dooars\)/i }));
    fireEvent.click(screen.getByRole("radio", { name: "July" }));

    const verdict = await screen.findByTestId("permit-verdict-card");
    expect(verdict).toHaveAttribute("data-permit-status", "closed_season");

    const alertsSection = screen.getByTestId("permit-alerts-section");
    expect(
      within(alertsSection).getByText("Monsoon Sanctuary Closure")
    ).toBeInTheDocument();
    expect(
      within(alertsSection).getByText(/June 16 to September 15/i)
    ).toBeInTheDocument();
  });

  it("triggers the child altitude restriction alert when Child Under 5 is toggled on Gurudongmar", async () => {
    render(<PermitDeskPage />);

    fireEvent.click(screen.getByRole("button", { name: /Gurudongmar/i }));
    const childToggle = screen.getByRole("switch", { name: /Child Under 5/i });
    expect(childToggle).toHaveAttribute("aria-checked", "false");

    fireEvent.click(childToggle);
    expect(childToggle).toHaveAttribute("aria-checked", "true");

    const alertsSection = await screen.findByTestId("permit-alerts-section");
    expect(
      within(alertsSection).getByText("Child Under 5 High-Altitude Alert")
    ).toBeInTheDocument();
  });

  it("updates aria-checked and completion counter when toggling document checklist items", async () => {
    render(<PermitDeskPage />);

    fireEvent.click(screen.getByRole("button", { name: /Nathula Pass/i }));

    const checklist = await screen.findByTestId("permit-documents-checklist");
    const checkboxes = within(checklist).getAllByRole("checkbox");
    expect(checkboxes.length).toBe(3);
    expect(within(checklist).getByText("0 / 3 ready")).toBeInTheDocument();

    const firstCheckbox = checkboxes[0];
    if (!firstCheckbox) {
      throw new Error("Expected first permit document checkbox to exist.");
    }
    expect(firstCheckbox).toHaveAttribute("aria-checked", "false");
    fireEvent.click(firstCheckbox);

    expect(firstCheckbox).toHaveAttribute("aria-checked", "true");
    expect(within(checklist).getByText("1 / 3 ready")).toBeInTheDocument();
  });

  it("falls back cleanly to Offline Regional Rules when API rejects offline", async () => {
    vi.spyOn(pothikApi, "evaluatePermitRequirements").mockRejectedValue(
      new ApiClientError({
        code: "OFFLINE",
        isOffline: true,
        userMessage: "You appear to be offline.",
      })
    );

    render(<PermitDeskPage />);
    fireEvent.click(screen.getByRole("button", { name: /Lachung/i }));

    expect(await screen.findByText("Offline Regional Rules")).toBeInTheDocument();
    const verdict = screen.getByTestId("permit-verdict-card");
    expect(verdict).toHaveAttribute("data-permit-status", "permit_required");
    expect(within(verdict).getByText("RAP")).toBeInTheDocument();
  });

  it("pushes missing permit documents to active Crew Checklist via dynamic syncEngine import", async () => {
    useRoomStore.getState().hydrateFromRouteParam("GTK-5501");

    render(<PermitDeskPage />);
    fireEvent.click(screen.getByRole("button", { name: /Nathula Pass/i }));

    const pushBtn = await screen.findByTestId("push-docs-to-crew-btn");
    fireEvent.click(pushBtn);

    await waitFor(() => {
      expect(mockEnqueueRoomOp).toHaveBeenCalledTimes(3);
    });

    expect(mockEnqueueRoomOp).toHaveBeenCalledWith(
      expect.objectContaining({
        roomCode: "GTK-5501",
        opType: "CHECKLIST_ADD",
        payload: expect.objectContaining({
          category: "Permit Documents",
        }),
      })
    );

    expect(await screen.findByText("Added to Crew Checklist")).toBeInTheDocument();
    const roomChecklist = useRoomStore.getState().checklist;
    expect(Object.keys(roomChecklist).length).toBe(3);
    expect(Object.prototype.hasOwnProperty.call(roomChecklist, "permit-non-aadhaar-photo-id")).toBe(true);
  });

  it("evaluates deterministic fallback rules accurately across regional corridors", () => {
    const nathula = evaluatePermitFallback({
      destination: "Nathula Pass",
      nationality: "indian",
      travelers: 4,
      travel_weekday: "Thu",
      lead_time_hours: 48,
    });
    expect(nathula.permit_code).toBe("PAP");
    expect(nathula.aadhaar_accepted).toBe(false);
    expect(nathula.estimated_total_fee_inr).toBe(1600);

    const gurudongmarForeign = evaluatePermitFallback({
      destination: "Gurudongmar",
      nationality: "foreign",
      travelers: 2,
      travel_month: 11,
    });
    expect(gurudongmarForeign.status).toBe("restricted_entry");
    expect(gurudongmarForeign.documents).toEqual([]);

    const lataguriOpen = evaluatePermitFallback({
      destination: "Lataguri",
      nationality: "indian",
      travelers: 3,
      travel_month: 11,
    });
    expect(lataguriOpen.status).toBe("permit_required");
    expect(lataguriOpen.permit_code).toBe("FOREST_ENTRY");
    expect(lataguriOpen.estimated_total_fee_inr).toBe(450);

    const sandakphu = evaluatePermitFallback({
      destination: "Sandakphu",
      nationality: "indian",
      travelers: 2,
      travel_month: 10,
    });
    expect(sandakphu.permit_code).toBe("FOREST_ENTRY");
    expect(sandakphu.aadhaar_accepted).toBe(true);

    const darjeeling = evaluatePermitFallback({
      destination: "Darjeeling",
      nationality: "indian",
      travelers: 4,
      travel_month: 11,
    });
    expect(darjeeling.status).toBe("no_permit");
    expect(darjeeling.alerts).toEqual([]);
  });

  it("flags short lead time and solo foreign RAP rule cleanly in UI", async () => {
    render(<PermitDeskPage />);

    fireEvent.click(screen.getByRole("button", { name: /Lachung/i }));
    fireEvent.click(screen.getByRole("radio", { name: "12h" }));

    const alertsSection = await screen.findByTestId("permit-alerts-section");
    expect(
      within(alertsSection).getByText("Submission Lead Time Too Short")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "Foreign National" }));
    fireEvent.click(screen.getByRole("button", { name: "Decrease travelers" }));
    fireEvent.click(screen.getByRole("button", { name: "Decrease travelers" }));
    fireEvent.click(screen.getByRole("button", { name: "Decrease travelers" }));

    await waitFor(() => {
      expect(
        within(screen.getByTestId("permit-alerts-section")).getByText(
          "Minimum 2 Foreign Travelers Required"
        )
      ).toBeInTheDocument();
    });
  });
});
