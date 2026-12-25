import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, pothikApi } from "@/api/client";
import type {
  ConstraintReport,
  ProactiveCheckResponse,
  RoutePlanResponse,
} from "@/api/types";
import * as haptics from "@/design-system/haptics";
import { PothikMotionProvider } from "@/design-system/motion";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import {
  initOfflineStore,
  resetOfflineStoreForTests,
} from "@/sync/offlineStore";
import { resetSyncEngineForTests } from "@/sync/syncEngine";
import {
  buildFieldDossierPayload,
  buildPrintableDossierModel,
  DEFAULT_DOSSIER_OPTIONS,
  sanitizeDossierFilename,
  triggerBlobDownload,
  type DossierBuildInput,
} from "../dossierBuilder";
import FieldDossierSheet from "../FieldDossierSheet";
import { OfflineVaultPage } from "../OfflineVaultPage";

const EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;

function makeConstraintReport(
  overrides?: Partial<ConstraintReport>
): ConstraintReport {
  return {
    status: "advisory",
    summary: "1 advisory detected for Siliguri to Gangtok.",
    checks_passed: ["Daylight departure window available"],
    warnings: [
      {
        code: "WB_SK_BORDER_HANDOFF",
        severity: "advisory",
        title: "WB-SK Checkpost Handoff at Rangpo",
        reason: "Crosses WB to SK border on NH10.",
        remediation: "Transfer to SK-plated vehicle at Rangpo Checkpost.",
        time_buffer_mins: 45,
      },
    ],
    auto_adjustments: {
      recommended_departure_hour: "06:30 IST",
      extra_buffer_mins: 45,
      suggested_staging_hub: "Rangpo",
      notes: ["Leave early to clear border in daylight."],
    },
    rules_evaluated: 7,
    badges: ["WB-SK Handoff (+45m)"],
    ...overrides,
  };
}

function makeProactiveReport(): ProactiveCheckResponse {
  return {
    status: "alert",
    summary: "Heavy rain risk along NH10.",
    checked_at_ist: "2026-12-25 18:30 IST",
    source: "provided",
    triggers: [
      {
        code: "LANDSLIDE_WEATHER_RISK",
        severity: "alert",
        title: "Severe Landslide and Heavy Rain Risk",
        reason: "Forecast rain reaches 24 mm/hr near Teesta.",
        remediation: "Preview Kalimpong - Pedong - Reshi bypass.",
        bypass_corridor: "Kalimpong - Pedong - Reshi",
        inr_delta_estimate: 1250,
        time_buffer_mins: 60,
        action_type: "SWITCH_BYPASS",
        suggested_window: "06:30 IST",
        recommended_departure_shift: "06:30 IST",
      },
    ],
    recommended_actions: ["Review Kalimpong - Pedong - Reshi bypass."],
    total_inr_delta_estimate: 1250,
    constraint_report: makeConstraintReport(),
  };
}

function makeRoutePlan(): RoutePlanResponse {
  return {
    origin: "Siliguri",
    destination: "Gangtok",
    origin_resolved: { name: "Siliguri", lat: 26.7271, lng: 88.3953 },
    destination_resolved: { name: "Gangtok", lat: 27.3314, lng: 88.6138 },
    routing_source: "regional-fallback",
    data_quality: "verified",
    detour_notice: "",
    active_route_id: "nh10-primary",
    routes: [
      {
        id: "nh10-primary",
        name: "NH10 Teesta Highway",
        is_primary: true,
        is_recommended: true,
        blocked: false,
        block_reason: "",
        distance_km: 114,
        duration_min: 240,
        slope_grade: "Moderate",
        landslide_risk: "Moderate",
        vehicle_note: "Standard SUV or shared Sumo to Rangpo.",
        highlights: ["Sevoke", "Rangpo"],
        coordinates: [
          [26.7271, 88.3953],
          [27.3314, 88.6138],
        ],
      },
      {
        id: "kalimpong-bypass",
        name: "Kalimpong - Pedong - Reshi Bypass",
        is_primary: false,
        is_recommended: false,
        blocked: false,
        block_reason: "",
        distance_km: 138,
        duration_min: 300,
        slope_grade: "Steep",
        landslide_risk: "Low",
        vehicle_note: "Use when NH10 faces closures near Teesta.",
        highlights: ["Kalimpong", "Reshi"],
        coordinates: [
          [26.7271, 88.3953],
          [27.0589, 88.4694],
          [27.3314, 88.6138],
        ],
      },
    ],
    enroute_stops: [],
    constraint_report: makeConstraintReport(),
  };
}

function makeBuildInput(
  overrides?: Partial<DossierBuildInput>
): DossierBuildInput {
  return {
    origin: "Siliguri",
    destination: "Gangtok",
    corridorId: "nh10-primary",
    days: 4,
    travelers: 4,
    budgetInr: 28000,
    profile: "Family",
    travelMonth: 12,
    departureHour: "07:30",
    roomCode: "gtk-5501",
    constraintReport: makeConstraintReport(),
    proactiveReport: makeProactiveReport(),
    routePlan: makeRoutePlan(),
    itineraryDetails: {
      origin: "Siliguri",
      destination: "Gangtok",
      days: 4,
      origin_resolved: { name: "Siliguri", lat: 26.7271, lng: 88.3953 },
      destination_resolved: { name: "Gangtok", lat: 27.3314, lng: 88.6138 },
      data_quality: "verified",
      wb_sk_alert: { active: true, title: "Rangpo", message: "Handoff required" },
      return_buffer_alert: {
        active: false,
        recommended_buffer_min: 0,
        title: "",
        message: "",
      },
      day_plans: [
        {
          day: 1,
          title: "Siliguri to Gangtok",
          best_hours: "07:00 - 15:00 IST",
          rush_level: "Moderate",
          stops: ["Sevoke Coronation Bridge", "Rangpo Checkpost"],
          advisory: "Keep non-Aadhaar ID ready.",
        },
      ],
      stays_and_dining: [],
      enroute_pins: [],
      constraint_report: makeConstraintReport(),
    },
    options: { ...DEFAULT_DOSSIER_OPTIONS },
    ...overrides,
  };
}

function renderVault() {
  return render(
    <PothikMotionProvider reducedMotion="always">
      <MemoryRouter initialEntries={["/vault"]}>
        <OfflineVaultPage />
      </MemoryRouter>
    </PothikMotionProvider>
  );
}

let savedCreateObjectUrl: PropertyDescriptor | undefined;
let savedRevokeObjectUrl: PropertyDescriptor | undefined;
let savedWindowPrint: PropertyDescriptor | undefined;

beforeEach(async () => {
  savedCreateObjectUrl = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  savedRevokeObjectUrl = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
  savedWindowPrint = Object.getOwnPropertyDescriptor(window, "print");

  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: vi.fn(() => "blob:mock-pothik-dossier"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });
  Object.defineProperty(window, "print", {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });

  window.localStorage.clear();
  await resetOfflineStoreForTests();
  await initOfflineStore({ forceMemoryFallback: true });
  resetSyncEngineForTests();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
});

afterEach(async () => {
  vi.restoreAllMocks();

  if (savedCreateObjectUrl) {
    Object.defineProperty(URL, "createObjectURL", savedCreateObjectUrl);
  } else {
    delete (URL as unknown as Record<string, unknown>).createObjectURL;
  }
  if (savedRevokeObjectUrl) {
    Object.defineProperty(URL, "revokeObjectURL", savedRevokeObjectUrl);
  } else {
    delete (URL as unknown as Record<string, unknown>).revokeObjectURL;
  }
  if (savedWindowPrint) {
    Object.defineProperty(window, "print", savedWindowPrint);
  } else {
    delete (window as unknown as Record<string, unknown>).print;
  }

  window.localStorage.clear();
  await resetOfflineStoreForTests();
  resetSyncEngineForTests();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
});

describe("Offline Field Dossier PDF Export & Print Fallback (7A / F26)", () => {
  it("builds backend-exact FieldDossierRequest, respects toggles, and strips forbidden payment keys", () => {
    const injectedConstraint = {
      ...makeConstraintReport(),
      upi_vpa: "secret@ybl",
      nested: { payee_vpa: "hidden@okaxis", upi_id: "leak@upi", safe: "kept" },
    } as unknown as ConstraintReport;

    const fullPayload = buildFieldDossierPayload(
      makeBuildInput({ constraintReport: injectedConstraint })
    );

    expect(fullPayload.origin).toBe("Siliguri");
    expect(fullPayload.destination).toBe("Gangtok");
    expect(fullPayload.corridor_id).toBe("nh10-primary");
    expect(fullPayload.days).toBe(4);
    expect(fullPayload.travelers).toBe(4);
    expect(fullPayload.age_group).toBe("Family");
    expect(fullPayload.budget_inr).toBe(28000);
    expect(fullPayload.departure_hour).toBe(7.5);
    expect(fullPayload.travel_month).toBe(12);
    expect(fullPayload.room_code).toBe("GTK-5501");
    expect(fullPayload.itinerary).toHaveLength(1);
    expect(fullPayload.route_summary).toMatchObject({
      id: "nh10-primary",
      name: "NH10 Teesta Highway",
      alternates: [
        expect.objectContaining({
          id: "kalimpong-bypass",
          name: "Kalimpong - Pedong - Reshi Bypass",
        }),
      ],
    });

    const serialized = JSON.stringify(fullPayload).toLowerCase();
    expect(serialized).not.toContain("secret@ybl");
    expect(serialized).not.toContain("hidden@okaxis");
    expect(serialized).not.toContain("leak@upi");
    expect(serialized).not.toContain("upi_vpa");
    expect(serialized).not.toContain("payee_vpa");
    expect(serialized).not.toContain("upi_id");
    expect(serialized).toContain("kept");

    const trimmedPayload = buildFieldDossierPayload(
      makeBuildInput({
        options: {
          ...DEFAULT_DOSSIER_OPTIONS,
          includeSafetyReport: false,
          includeWeatherAdvisory: false,
          includeCrewRoom: false,
        },
      })
    );
    expect(trimmedPayload.constraint_report).toBeNull();
    expect(trimmedPayload.proactive_report).toBeNull();
    expect(trimmedPayload.room_code).toBeNull();
  });

  it("sanitizes valid backend PDF filenames and builds slugged fallbacks", () => {
    expect(
      sanitizeDossierFilename("Gangtok", "pothik-field-dossier-gangtok.pdf")
    ).toBe("pothik-field-dossier-gangtok.pdf");
    expect(
      sanitizeDossierFilename("Gangtok", "../../unsafe name?.pdf")
    ).toBe("unsafe-name.pdf");
    expect(sanitizeDossierFilename("Gangtok", "not-a-pdf.txt")).toBe(
      "pothik-field-dossier-gangtok.pdf"
    );
    expect(sanitizeDossierFilename("Lava / Rishyap & Tiffin", null)).toBe(
      "pothik-field-dossier-lava-rishyap-tiffin.pdf"
    );
  });

  it("downloads a Blob via temporary anchor and always revokes the object URL", () => {
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const blob = new Blob(["%PDF-1.4"], { type: "application/pdf" });

    const result = triggerBlobDownload(blob, "pothik-field-dossier-gangtok.pdf");

    expect(result).toEqual({
      downloaded: true,
      filename: "pothik-field-dossier-gangtok.pdf",
    });
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-pothik-dossier");
  });

  it("builds printable offline dossier model with non-Aadhaar reminder, 112/108 helplines, and zero emojis", () => {
    const model = buildPrintableDossierModel(makeBuildInput());

    expect(model.title).toBe("Pothik Offline Field Dossier");
    expect(model.corridorLine).toContain("Siliguri to Gangtok");
    expect(model.metadataLine).toContain("INR 28,000");
    expect(model.roomCode).toBe("GTK-5501");
    expect(model.safetyBullets.some((line) => line.includes("Rangpo"))).toBe(true);
    expect(model.permitBullets.some((line) => line.includes("Aadhaar"))).toBe(true);
    expect(model.helplines.map((h) => h.number)).toEqual(
      expect.arrayContaining(["112", "108", "1070"])
    );

    const combined = [
      model.title,
      model.corridorLine,
      model.metadataLine,
      ...model.safetyBullets,
      ...model.permitBullets,
      ...model.helplines.map((h) => `${h.number} ${h.label} ${h.scope}`),
    ].join(" ");
    expect(EMOJI_PATTERN.test(combined)).toBe(false);

    const stripped = buildPrintableDossierModel(
      makeBuildInput({
        options: {
          includeSafetyReport: false,
          includeWeatherAdvisory: false,
          includeCrewRoom: false,
          includeEmergencyDirectory: false,
          includePermitReminder: false,
        },
      })
    );
    expect(stripped.roomCode).toBeNull();
    expect(stripped.safetyBullets).toHaveLength(0);
    expect(stripped.permitBullets).toHaveLength(0);
    expect(stripped.helplines).toHaveLength(0);
  });

  it("renders all 5 section toggles, zero-VPA privacy notice, and corridor snapshot in FieldDossierSheet", () => {
    const { options: _unused, ...baseInput } = makeBuildInput({ roomCode: null });
    void _unused;

    render(
      <FieldDossierSheet
        open={true}
        onOpenChange={() => {}}
        buildInput={baseInput}
        displayCurrency="INR"
        isOnline={true}
        onDossierExported={() => {}}
        onTriggerPrintFallback={() => {}}
      />
    );

    expect(screen.getAllByRole("checkbox")).toHaveLength(5);
    expect(
      screen.getByText(/Receiver UPI IDs and payment handles are strictly excluded/i)
    ).toBeInTheDocument();
    expect(screen.getByText("Siliguri to Gangtok")).toBeInTheDocument();

    const crewToggle = screen.getByTestId("dossier-section-includeCrewRoom");
    expect(crewToggle).toBeDisabled();
    expect(crewToggle).toHaveAttribute("aria-checked", "false");
    expect(within(crewToggle).getByText("No active room")).toBeInTheDocument();
  });

  it("exports A4 Field Dossier PDF, triggers blob download, fires haptic pulse, and confirms save", async () => {
    const pdfBlob = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    const exportSpy = vi
      .spyOn(pothikApi, "exportFieldDossier")
      .mockResolvedValue({
        blob: pdfBlob,
        filename: "pothik-field-dossier-gangtok.pdf",
        requestId: "req-7a-1",
      });
    const successSpy = vi
      .spyOn(haptics, "triggerSuccessPulse")
      .mockResolvedValue(true);
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const onExported = vi.fn();

    const { options: _unused, ...baseInput } = makeBuildInput();
    void _unused;

    render(
      <FieldDossierSheet
        open={true}
        onOpenChange={() => {}}
        buildInput={baseInput}
        displayCurrency="INR"
        isOnline={true}
        onDossierExported={onExported}
        onTriggerPrintFallback={() => {}}
      />
    );

    fireEvent.click(screen.getByTestId("download-dossier-pdf-btn"));

    expect(
      await screen.findByText("Saved pothik-field-dossier-gangtok.pdf for offline use.")
    ).toBeInTheDocument();
    expect(exportSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-pothik-dossier");
    expect(successSpy).toHaveBeenCalledTimes(1);
    expect(onExported).toHaveBeenCalledWith("pothik-field-dossier-gangtok.pdf");
  });

  it("renders calm advisory offline ErrorNotice pointing to Print-Clean Offline View on network failure", async () => {
    vi.spyOn(pothikApi, "exportFieldDossier").mockRejectedValue(
      new ApiClientError({
        code: "OFFLINE",
        isOffline: true,
        userMessage: "Offline.",
      })
    );

    const { options: _unused, ...baseInput } = makeBuildInput();
    void _unused;

    render(
      <FieldDossierSheet
        open={true}
        onOpenChange={() => {}}
        buildInput={baseInput}
        displayCurrency="INR"
        isOnline={true}
        onDossierExported={() => {}}
        onTriggerPrintFallback={() => {}}
      />
    );

    fireEvent.click(screen.getByTestId("download-dossier-pdf-btn"));

    const statusNotice = await screen.findByRole("status");
    expect(statusNotice).toHaveTextContent("Print-Clean Offline View");
  });

  it("renders calm rate-limit guidance on HTTP 429 RATE_LIMITED errors", async () => {
    vi.spyOn(pothikApi, "exportFieldDossier").mockRejectedValue(
      new ApiClientError({
        code: "RATE_LIMITED",
        status: 429,
        isOffline: false,
        userMessage: "Rate limited.",
      })
    );

    const { options: _unused, ...baseInput } = makeBuildInput();
    void _unused;

    render(
      <FieldDossierSheet
        open={true}
        onOpenChange={() => {}}
        buildInput={baseInput}
        displayCurrency="INR"
        isOnline={true}
        onDossierExported={() => {}}
        onTriggerPrintFallback={() => {}}
      />
    );

    fireEvent.click(screen.getByTestId("download-dossier-pdf-btn"));

    const statusNotice = await screen.findByRole("status");
    expect(statusNotice).toHaveTextContent(/Too many export requests right now/i);
  });

  it("triggers Print-Clean Offline View without calling the export API", () => {
    const exportSpy = vi.spyOn(pothikApi, "exportFieldDossier");
    const onPrint = vi.fn();

    const { options: _unused, ...baseInput } = makeBuildInput();
    void _unused;

    render(
      <FieldDossierSheet
        open={true}
        onOpenChange={() => {}}
        buildInput={baseInput}
        displayCurrency="INR"
        isOnline={false}
        onDossierExported={() => {}}
        onTriggerPrintFallback={onPrint}
      />
    );

    expect(
      screen.getByText("Offline — Print Fallback Ready")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("print-offline-dossier-btn"));
    expect(onPrint).toHaveBeenCalledTimes(1);
    expect(exportSpy).not.toHaveBeenCalled();
  });

  it("respects unchecked section toggles before calling exportFieldDossier", async () => {
    const exportSpy = vi
      .spyOn(pothikApi, "exportFieldDossier")
      .mockResolvedValue({
        blob: new Blob(["%PDF-1.4"], { type: "application/pdf" }),
        filename: "pothik-field-dossier-gangtok.pdf",
        requestId: null,
      });

    const { options: _unused, ...baseInput } = makeBuildInput();
    void _unused;

    render(
      <FieldDossierSheet
        open={true}
        onOpenChange={() => {}}
        buildInput={baseInput}
        displayCurrency="INR"
        isOnline={true}
        onDossierExported={() => {}}
        onTriggerPrintFallback={() => {}}
      />
    );

    fireEvent.click(screen.getByTestId("dossier-section-includeSafetyReport"));
    fireEvent.click(screen.getByTestId("dossier-section-includeCrewRoom"));
    fireEvent.click(screen.getByTestId("download-dossier-pdf-btn"));

    await waitFor(() => {
      expect(exportSpy).toHaveBeenCalledTimes(1);
    });

    const sentPayload = exportSpy.mock.calls[0]?.[0];
    expect(sentPayload?.constraint_report).toBeNull();
    expect(sentPayload?.room_code).toBeNull();
  });

  it("lazy-mounts FieldDossierSheet inside OfflineVaultPage, updates card badge, and syncs Step 5 capsule readiness", async () => {
    useTripStore.getState().setTripParams({
      origin: "Siliguri",
      destination: "Gangtok",
      days: 4,
      travelers: 4,
      budgetInr: 28000,
    });
    vi.spyOn(pothikApi, "exportFieldDossier").mockResolvedValue({
      blob: new Blob(["%PDF-1.4"], { type: "application/pdf" }),
      filename: "pothik-field-dossier-gangtok.pdf",
      requestId: null,
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    renderVault();

    expect(screen.queryByTestId("download-dossier-pdf-btn")).not.toBeInTheDocument();
    expect(screen.getByTestId("field-dossier-card")).toHaveTextContent(
      "A4 PDF Ready"
    );
    expect(screen.getByTestId("printable-dossier-summary")).toHaveTextContent(
      "112"
    );
    await waitFor(() => {
      expect(screen.getByTestId("capsule-step-field_readiness")).toHaveAttribute(
        "data-step-ready",
        "false"
      );
    });
    expect(useConnectivityStore.getState().capsuleReadySteps).toBe(0);

    fireEvent.click(screen.getByTestId("open-dossier-sheet-btn"));
    const downloadBtn = await screen.findByTestId(
      "download-dossier-pdf-btn",
      undefined,
      { timeout: 3000 }
    );
    fireEvent.click(downloadBtn);

    await waitFor(() => {
      expect(screen.getByTestId("field-dossier-card")).toHaveTextContent(
        "Dossier Exported"
      );
      expect(screen.getByTestId("capsule-step-field_readiness")).toHaveAttribute(
        "data-step-ready",
        "true"
      );
    });

    expect(useConnectivityStore.getState().capsuleReadySteps).toBe(1);
    expect(screen.getByTestId("field-dossier-last-saved")).toHaveTextContent(
      "pothik-field-dossier-gangtok.pdf"
    );

    fireEvent.click(screen.getByTestId("quick-print-dossier-btn"));
    expect(window.print).toHaveBeenCalledTimes(1);
  });
});
