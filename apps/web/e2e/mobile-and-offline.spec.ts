import { expect, test, type Page } from "@playwright/test";

const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
);

interface MockExpense {
  room_code: string;
  paid_by: string;
  category: string;
  amount: number;
  note: string;
  client_uuid: string;
  created_at: string;
}

interface MockRoomState {
  room_code: string;
  origin: string;
  destination: string;
  days: number;
  members: Array<{ name: string; origin: string }>;
  expenses: MockExpense[];
  checklist: Array<{
    id: string;
    label: string;
    category: string;
    priority: string;
    checked: boolean;
  }>;
  checklist_state: Record<string, boolean>;
  stop_votes: Record<string, unknown>;
}

interface MockSyncOp {
  op_id: string;
  op_type: string;
  payload?: Record<string, unknown>;
}

interface MockSyncBody {
  client_id?: string;
  ops?: MockSyncOp[];
}

function makeRoutePlanPayload() {
  return {
    origin: "Siliguri",
    destination: "Gangtok",
    origin_resolved: { name: "Siliguri", lat: 26.7271, lng: 88.3953 },
    destination_resolved: { name: "Gangtok", lat: 27.3314, lng: 88.6138 },
    routing_source: "regional-profiles",
    data_quality: "verified",
    detour_notice: "",
    active_route_id: "nh10-rangpo-gangtok",
    routes: [
      {
        id: "nh10-rangpo-gangtok",
        name: "NH10 Arterial Corridor via Sevoke & Rangpo",
        is_primary: true,
        is_recommended: true,
        blocked: false,
        block_reason: "",
        distance_km: 114,
        duration_min: 255,
        slope_grade: "Gradual River Ascent",
        landslide_risk: "Moderate",
        vehicle_note: "Main Sikkim corridor; keep 45 min Rangpo buffer.",
        highlights: ["Sevoke Bridge", "Rangpo Gate"],
        coordinates: [
          [26.7271, 88.3953],
          [26.8842, 88.4728],
          [27.1756, 88.5318],
          [27.3314, 88.6138],
        ],
      },
      {
        id: "kalimpong-pedong-reshi",
        name: "Kalimpong - Pedong - Reshi Alternate",
        is_primary: false,
        is_recommended: false,
        blocked: false,
        block_reason: "",
        distance_km: 134,
        duration_min: 310,
        slope_grade: "Moderate Hill Ridge",
        landslide_risk: "Low",
        vehicle_note: "Safer ridge bypass during heavy monsoon rain.",
        highlights: ["Kalimpong Deolo", "Pedong Ridge"],
        coordinates: [
          [26.7271, 88.3953],
          [27.0594, 88.4695],
          [27.152, 88.612],
          [27.3314, 88.6138],
        ],
      },
    ],
    enroute_stops: [],
    constraint_report: {
      status: "verified",
      summary: "All regional rules clear.",
      checks_passed: ["Daylight window clear"],
      warnings: [],
      auto_adjustments: {
        recommended_departure_hour: null,
        extra_buffer_mins: 0,
        suggested_staging_hub: null,
        notes: [],
      },
      rules_evaluated: 6,
      badges: ["Verified"],
    },
  };
}

function makeProactiveClearPayload() {
  return {
    status: "clear",
    summary: "No active monsoon disruptions on NH10.",
    checked_at_ist: "25 Dec 2026, 11:30 PM IST",
    source: "forecast",
    triggers: [],
    recommended_actions: [],
    total_inr_delta_estimate: 0,
    constraint_report: {
      status: "verified",
      summary: "All rules clear.",
      checks_passed: ["Daylight clear"],
      warnings: [],
      auto_adjustments: {
        recommended_departure_hour: null,
        extra_buffer_mins: 0,
        suggested_staging_hub: null,
        notes: [],
      },
      rules_evaluated: 5,
      badges: ["Verified"],
    },
  };
}

function makeProactiveAlertPayload() {
  return {
    status: "alert",
    summary: "Heavy rain alert along NH10 between Sevoke and Rangpo.",
    checked_at_ist: "25 Dec 2026, 11:31 PM IST",
    source: "provided",
    triggers: [
      {
        code: "LANDSLIDE_WEATHER_RISK",
        severity: "alert",
        title: "Severe Landslide and Heavy Rain Risk",
        reason: "Rainfall exceeds 22 mm/hr near Teesta gorge bends.",
        remediation:
          "Review Kalimpong - Pedong - Reshi bypass (+65 mins) before departing.",
        bypass_corridor: "Kalimpong - Pedong - Reshi Alternate",
        inr_delta_estimate: 1250,
        time_buffer_mins: 65,
        action_type: "SWITCH_BYPASS",
        suggested_window: null,
        recommended_departure_shift: null,
      },
    ],
    recommended_actions: ["Review Kalimpong - Pedong - Reshi bypass."],
    total_inr_delta_estimate: 1250,
    constraint_report: {
      status: "advisory",
      summary: "Monsoon bypass recommended.",
      checks_passed: [],
      warnings: [],
      auto_adjustments: {
        recommended_departure_hour: null,
        extra_buffer_mins: 65,
        suggested_staging_hub: null,
        notes: [],
      },
      rules_evaluated: 6,
      badges: ["Advisory"],
    },
  };
}

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

async function installDeterministicApiMocks(page: Page): Promise<void> {
  let proactiveCheckCount = 0;

  const roomState: MockRoomState = {
    room_code: "GTK-5501",
    origin: "Siliguri",
    destination: "Gangtok",
    days: 4,
    members: [
      { name: "Meera", origin: "NJP" },
      { name: "Bratin", origin: "Siliguri" },
    ],
    expenses: [],
    checklist: [],
    checklist_state: {},
    stop_votes: {},
  };

  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      body: TRANSPARENT_PNG,
    })
  );
  await page.route("https://*.tile.openstreetmap.org/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      body: TRANSPARENT_PNG,
    })
  );
  await page.route("https://*.tile.opentopomap.org/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      body: TRANSPARENT_PNG,
    })
  );
  await page.route("https://fonts.googleapis.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" })
  );
  await page.route("https://fonts.gstatic.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "font/woff2", body: Buffer.alloc(0) })
  );

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const method = request.method().toUpperCase();

    if (pathname === "/api/health") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          service: "pothik-api",
          version: "3.0.0",
          journal_mode: "wal",
          seed_destinations: 10,
          tables: ["trip_rooms", "room_members", "expenses", "room_ops", "sos_events"],
          features: ["F22_constraints", "F23_offline_sync", "F24_proactive_triggers"],
        }),
      });
    }

    if (pathname === "/api/routes/plan") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(makeRoutePlanPayload()),
      });
    }

    if (pathname === "/api/routes/proactive-check") {
      proactiveCheckCount += 1;
      const payload =
        proactiveCheckCount === 1
          ? makeProactiveClearPayload()
          : makeProactiveAlertPayload();
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(payload),
      });
    }

    if (pathname === "/api/routes/replan") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          destination: "Gangtok",
          origin: "Siliguri",
          disruption: "Severe Landslide and Heavy Rain Risk",
          disruption_type: "rain_landslide",
          days_left: 3,
          remaining_days: 3,
          action_title: "Bypass applied via Kalimpong ridge",
          added_buffer_min: 65,
          estimated_cost_delta_inr: 1250,
          summary: "Route adapted for Kalimpong bypass.",
          applied_changes: ["Locked Day 1 preserved"],
          adjusted_steps: ["Depart via Kalimpong ridge"],
          updated_days_plan: [],
          recommend_corridor_switch: true,
          corridor_guidance: "Use Kalimpong - Pedong - Reshi corridor.",
          budget_adjustment: {
            delta_inr: 1250,
            suggested_tier: null,
            adjusted_total_inr: null,
            adjusted_per_person_inr: null,
            note: "Indicative ridge bypass buffer.",
          },
          packing_additions: [],
          custom_note_applied: null,
          updated_at_ist: "25 Dec 2026, 11:32 PM IST",
          constraint_report: {
            status: "verified",
            summary: "Bypass corridor checks clear.",
            checks_passed: ["Daylight clear"],
            warnings: [],
            auto_adjustments: {
              recommended_departure_hour: null,
              extra_buffer_mins: 0,
              suggested_staging_hub: null,
              notes: [],
            },
            rules_evaluated: 6,
            badges: ["Verified"],
          },
        }),
      });
    }

    if (pathname === "/api/plan/budget-options") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          query: {
            origin: "Siliguri",
            destination: "Darjeeling",
            days: 3,
            travelers: 2,
            budget_inr: 18000,
          },
          options: [],
          budget_fit: {
            fits_any: true,
            fits: true,
            strict_budget: false,
            budget_cap_applied: false,
            entered_budget_per_person_inr: 9000,
            entered_total_budget_inr: 18000,
            travelers: 2,
            days: 3,
            matched_count: 0,
            min_regional_per_person_inr: 5500,
            closest_options: [],
            within_budget_alternatives: [],
            advisory: "Review hill departure timing and permits.",
          },
          requested_destination_fit: null,
          within_budget_alternatives: [],
        }),
      });
    }

    if (pathname === "/api/itinerary/details") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          origin: "Siliguri",
          destination: "Darjeeling",
          days: 3,
          origin_resolved: { name: "Siliguri", lat: 26.7271, lng: 88.3953 },
          destination_resolved: { name: "Darjeeling", lat: 27.041, lng: 88.2663 },
          data_quality: "verified",
          wb_sk_alert: { active: false, title: "", message: "" },
          return_buffer_alert: {
            active: false,
            recommended_buffer_min: 0,
            title: "",
            message: "",
          },
          day_plans: [
            {
              day: 1,
              title: "Siliguri to Darjeeling ascent",
              best_hours: "07:00 - 15:00 IST",
              rush_level: "Moderate",
              stops: ["Kurseong", "Chowrasta"],
              estimated_inr: 6000,
            },
          ],
          stays_and_dining: [],
          enroute_pins: [],
          constraint_report: {
            status: "verified",
            summary: "Corridor verified.",
            checks_passed: ["Daylight clear"],
            warnings: [],
            auto_adjustments: {
              recommended_departure_hour: null,
              extra_buffer_mins: 0,
              suggested_staging_hub: null,
              notes: [],
            },
            rules_evaluated: 5,
            badges: ["Verified"],
          },
        }),
      });
    }

    if (pathname === "/api/intelligence/fares") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          currency: "INR",
          matched_route_id: "siliguri_gangtok",
          is_estimated_fallback: false,
          origin: "Siliguri",
          destination: "Gangtok",
          corridor_id: "nh10-rangpo-gangtok",
          distance_km: 114,
          typical_duration_min: 255,
          travelers: 4,
          travel_month: 11,
          season_key: "peak_spring_autumn",
          season_label: "Peak (Spring / Autumn)",
          season_multiplier: 1.2,
          recommended_tier: "reserved_suv",
          recommended_reason: "Comfortable hill climb.",
          tiers: [],
          cross_border_wb_sk: true,
          handoff_hub: "Rangpo",
          rangpo_split_inr: null,
          anti_overcharge_tip: "Confirm fixed stand rate before boarding.",
        }),
      });
    }

    if (pathname === "/api/intelligence/ams") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          origin: "Siliguri",
          destination: "Darjeeling",
          days: 3,
          travel_month: 11,
          traveler_profile: "Family",
          is_estimated_fallback: false,
          max_elevation_m: 2042,
          max_sleep_elevation_m: 2042,
          max_single_night_gain_m: 1920,
          overall_risk: "low",
          requires_acclimatization_night: false,
          flags: [],
          elevation_profile: [
            {
              day_number: 0,
              stop_name: "Siliguri",
              elevation_m: 122,
              sleep_gain_m: 0,
              oxygen_pct: 99,
              estimated_night_temp_c: 17,
              risk_level: "low",
              is_day_excursion: false,
              note: "Plains baseline.",
            },
            {
              day_number: 1,
              stop_name: "Darjeeling",
              elevation_m: 2042,
              sleep_gain_m: 1920,
              oxygen_pct: 79,
              estimated_night_temp_c: 5,
              risk_level: "low",
              is_day_excursion: false,
              note: "Mid-hill stay.",
            },
          ],
          acclimatization_tips: ["Stay hydrated steadily."],
          nearest_medical_hub: "Darjeeling Eden District Hospital",
        }),
      });
    }

    if (pathname === "/api/intelligence/permits") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          currency: "INR",
          matched_zone_id: "nathula_pass",
          zone_name: "Nathula Pass",
          destination: "Nathula Pass",
          is_estimated_fallback: false,
          status: "permit_required",
          permit_code: "PAP",
          permit_label: "Protected Area Permit (PAP)",
          issuing_authority: "Registered Gangtok tour operator via Sikkim Tourism",
          minimum_lead_time_hours: 24,
          estimated_fee_per_person_inr: 400,
          estimated_total_fee_inr: 1600,
          aadhaar_accepted: false,
          accepted_ids: ["Voter ID", "Passport", "Driving License"],
          rejected_ids: ["Aadhaar Card (alone)"],
          closed_weekdays: ["Mon", "Tue"],
          alerts: [],
          documents: [],
          checkpost_steps: [],
          wb_sk_handoff_note: "Allow 45 min WB-to-SK vehicle handoff at Rangpo.",
          summary_note: "PAP required for Nathula Pass.",
        }),
      });
    }

    if (pathname.startsWith("/api/rooms/") && pathname.endsWith("/sync-ops") && method === "POST") {
      let body: MockSyncBody = {};
      try {
        body = (request.postDataJSON() ?? {}) as MockSyncBody;
      } catch {
        body = {};
      }
      const ops = Array.isArray(body.ops) ? body.ops : [];
      const appliedIds: string[] = [];

      for (const op of ops) {
        appliedIds.push(op.op_id);
        const payload = op.payload ?? {};
        if (op.op_type === "MEMBER_JOIN" && typeof payload.member_name === "string") {
          const name = payload.member_name.trim();
          if (
            name.length > 0 &&
            !roomState.members.some((m) => m.name.toLowerCase() === name.toLowerCase())
          ) {
            roomState.members.push({
              name,
              origin: typeof payload.origin === "string" ? payload.origin : "Siliguri",
            });
          }
        } else if (op.op_type === "EXPENSE_ADD") {
          const clientUuid =
            typeof payload.client_uuid === "string"
              ? payload.client_uuid
              : `exp-${appliedIds.length}`;
          if (!roomState.expenses.some((exp) => exp.client_uuid === clientUuid)) {
            roomState.expenses.unshift({
              room_code: roomState.room_code,
              paid_by: typeof payload.paid_by === "string" ? payload.paid_by : "Bratin",
              category:
                typeof payload.category === "string" ? payload.category : "Transport",
              amount: Number(payload.amount ?? 0),
              note: typeof payload.note === "string" ? payload.note : "Shared expense",
              client_uuid: clientUuid,
              created_at: new Date().toISOString(),
            });
          }
        }
      }

      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          room_code: roomState.room_code,
          client_id: body.client_id ?? "playwright-client",
          applied_op_ids: appliedIds,
          duplicate_op_ids: [],
          rejected_ops: [],
          results: [],
          room_state: roomState,
        }),
      });
    }

    if (pathname.startsWith("/api/rooms/") && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(roomState),
      });
    }

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({}),
    });
  });
}

test.describe("Pothik V3 Mobile (360x800) & Offline E2E", () => {
  test("renders all 5 Travel OS routes at 360px with zero horizontal overflow", async ({
    page,
  }) => {
    await installDeterministicApiMocks(page);

    const routeChecks: ReadonlyArray<{
      path: string;
      heading: string;
    }> = [
      { path: "/plan", heading: "Plan Your Hill Corridor" },
      { path: "/live", heading: "Siliguri" },
      { path: "/crew", heading: "Shared Trip Room & Ledger" },
      { path: "/permits", heading: "Sikkim & Dooars Compliance" },
      { path: "/vault", heading: "Dead-Zone Capsule & Hill Utilities" },
    ];

    for (const check of routeChecks) {
      await page.goto(check.path);
      await expect(
        page.getByRole("heading", { level: 1, name: new RegExp(check.heading, "i") })
      ).toBeVisible();
      await assertNoHorizontalOverflow(page);
    }
  });

  test("enforces F24 Human-in-the-Loop proactive bypass on Live Map without auto-mutating", async ({
    page,
  }) => {
    await installDeterministicApiMocks(page);

    await page.goto("/live");
    await expect(page.getByTestId("corridor-chip-nh10-rangpo-gangtok")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await expect(page.getByTestId("proactive-banner")).toHaveAttribute(
      "data-proactive-status",
      "clear"
    );

    await page.getByTestId("check-weather-bypass-btn").click();

    const banner = page.getByTestId("proactive-banner");
    await expect(banner).toHaveAttribute("data-proactive-status", "alert");
    await expect(banner).toContainText("+65 min");
    await expect(banner).toContainText("+INR 1,250");

    // Must NOT auto-mutate active corridor prior to explicit confirmation.
    await expect(page.getByTestId("corridor-chip-nh10-rangpo-gangtok")).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await page.getByTestId("review-bypass-btn").click();
    const confirmBtn = page.getByTestId("confirm-apply-bypass-btn");
    await expect(confirmBtn).toBeVisible();
    await confirmBtn.click();

    await expect(page.getByTestId("proactive-banner")).toHaveAttribute(
      "data-proactive-status",
      "applied"
    );
    await expect(page.getByTestId("proactive-banner")).toContainText(
      "Confirmed bypass active"
    );
    await expect(page.getByTestId("corridor-chip-kalimpong-pedong-reshi")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await assertNoHorizontalOverflow(page);
  });

  test("persists offline Crew Hub expenses in real IndexedDB across browser reload", async ({
    page,
  }) => {
    await installDeterministicApiMocks(page);
    // Abort room API calls to simulate a complete dead-zone offline session.
    await page.route("**/api/rooms/**", (route) =>
      route.abort("internetdisconnected")
    );

    await page.goto("/crew/gtk-5501?guest=1");
    await expect(page.getByTestId("active-room-code")).toHaveText("GTK-5501");
    await expect(page.getByText("Guest Access")).toBeVisible();

    await page.getByLabel("Your name for this crew").fill("Bratin");
    await page.getByRole("button", { name: "Join Crew" }).click();
    await expect(page.getByText("waiting to sync")).toBeVisible();

    await page.getByRole("tab", { name: /Expenses & UPI/i }).click();
    await page.getByLabel("Expense Description").fill("Rangpo SUV leg");
    await page.getByLabel("Amount (INR)").fill("4000");
    await page.getByRole("button", { name: "Add Expense" }).click();

    await expect(page.getByText("Rangpo SUV leg")).toBeVisible();
    await expect(page.getByText(/2 changes waiting to sync/i)).toBeVisible();

    await page.reload();
    await expect(page.getByTestId("active-room-code")).toHaveText("GTK-5501");
    await page.getByRole("tab", { name: /Expenses & UPI/i }).click();
    await expect(page.getByText("Rangpo SUV leg")).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test("generates offline SVG UPI QR with zero localStorage or sessionStorage VPA leakage", async ({
    page,
  }) => {
    await installDeterministicApiMocks(page);

    await page.goto("/crew/GTK-5501?guest=1");
    await expect(page.getByTestId("active-room-code")).toHaveText("GTK-5501");
    await expect(page.getByText("Meera")).toBeVisible();

    await page.getByRole("tab", { name: /Expenses & UPI/i }).click();
    await page.getByLabel("Expense Description").fill("Rangpo SUV leg");
    await page.getByLabel("Amount (INR)").fill("4000");
    await page.getByLabel("Paid By").selectOption("Bratin");
    await page.getByRole("button", { name: "Add Expense" }).click();

    await expect(page.getByText("Rangpo SUV leg")).toBeVisible();
    await page.getByTestId("settle-upi-btn-0").click();

    const sampleHandle = "teammate@okaxis";
    const handleInput = page.getByTestId("upi-vpa-input");
    await expect(handleInput).toBeVisible();
    await handleInput.fill(sampleHandle);

    const qrImg = page.getByTestId("offline-upi-qr-img");
    await expect(qrImg).toBeVisible();
    const src = (await qrImg.getAttribute("src")) ?? "";
    expect(src.startsWith("data:image/svg+xml")).toBe(true);
    await expect
      .poll(async () =>
        qrImg.evaluate((el) => (el as HTMLImageElement).naturalWidth)
      )
      .toBeGreaterThan(0);

    await page.getByRole("button", { name: "Close panel" }).click();
    await expect(page.getByTestId("offline-upi-qr-img")).toHaveCount(0);

    const storageDump = await page.evaluate(() => ({
      local: JSON.stringify(window.localStorage),
      session: JSON.stringify(window.sessionStorage),
    }));
    expect(storageDump.local).not.toContain(sampleHandle);
    expect(storageDump.local).not.toContain("okaxis");
    expect(storageDump.session).not.toContain(sampleHandle);
    expect(storageDump.session).not.toContain("okaxis");

    // Reopening confirms transient input state was cleared on close.
    await page.getByTestId("settle-upi-btn-0").click();
    await expect(page.getByTestId("upi-vpa-input")).toHaveValue("");
  });

  test("operates Offline Vault capsule, solar calculator, micro-waypoints, and phrasebook at 360px", async ({
    page,
  }) => {
    await installDeterministicApiMocks(page);

    await page.goto("/vault");
    await expect(
      page.getByRole("heading", { name: "Dead-Zone Capsule & Hill Utilities" })
    ).toBeVisible();

    await page.getByTestId("prepare-capsule-btn").click();
    await expect(page.getByTestId("capsule-radial-progress")).toBeVisible();
    await expect(page.getByTestId("capsule-step-trip_snapshot")).toHaveAttribute(
      "data-step-ready",
      "true"
    );

    await expect(page.getByTestId("solar-calculator-card")).toBeVisible();

    const waypointsPanel = page.getByTestId("micro-waypoints-panel");
    await expect(waypointsPanel).toBeVisible();
    await waypointsPanel.getByTestId("waypoint-filter-dead_zone").click();
    await expect(
      waypointsPanel.getByTestId("waypoint-card-dz_teesta_gorge")
    ).toBeVisible();
    await expect(
      waypointsPanel.getByTestId("waypoint-card-atm_rangpo_bazaar")
    ).toHaveCount(0);

    const phrasebook = page.getByTestId("hill-phrasebook-panel");
    await expect(phrasebook).toBeVisible();
    await phrasebook.getByTestId("show-phrase-cab_fare_to_hub").click();
    await expect(phrasebook.getByTestId("phrase-show-card")).toBeVisible();

    await assertNoHorizontalOverflow(page);
  });
});
