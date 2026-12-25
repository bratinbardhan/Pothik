import type {
  BackendFoodPref,
  ConstraintReport,
  DietPreference,
  TravelerProfile,
} from "@/api/types";
import type { PlanUrlParams } from "@/utils/urlSync";

export type FeasibilityStatus = "unverified" | "verified" | "advisory" | "alert";

export type NormalizedRuleSeverity = "violation" | "advisory" | "verified";

export interface ConstraintItemInput {
  code?: string;
  rule_id?: string;
  category?: string;
  title?: string;
  message?: string;
  reason?: string;
}

export interface TripFixContext {
  days: number;
  departureHour: string;
  travelMonth: number;
  profile: TravelerProfile;
}

export interface SuggestedFixAction {
  id: string;
  label: string;
  rationale: string;
  tripPatch?: Partial<PlanUrlParams>;
  navigateTo?: "/permits" | "/live" | "/vault";
}

export interface NormalizedRuleItem {
  id: string;
  code: string;
  severity: NormalizedRuleSeverity;
  title: string;
  reason: string;
  remediation: string;
  timeBufferMins: number;
}

export interface FeasibilityMetrics {
  score: number;
  status: FeasibilityStatus;
  violationCount: number;
  advisoryCount: number;
  verifiedCount: number;
  headline: string;
  items: NormalizedRuleItem[];
}

export function departureHourToFloat(value: string): number {
  const parts = value.trim().split(":");
  const rawHour = Number(parts[0]);
  const rawMinute = Number(parts[1] ?? "0");
  if (!Number.isFinite(rawHour) || !Number.isFinite(rawMinute)) {
    return 7.5;
  }
  const total = rawHour + rawMinute / 60;
  return Math.max(0, Math.min(23.99, Math.round(total * 100) / 100));
}

export function toBackendFoodPref(diet: DietPreference): BackendFoodPref {
  switch (diet) {
    case "Veg":
      return "Veg";
    case "Non-Veg":
      return "Non-Veg";
    case "Regional":
      return "Local";
    default:
      return "All";
  }
}

export function fromBackendFoodPref(
  raw: string | null | undefined
): DietPreference {
  const normalized = (raw ?? "").trim().toLowerCase();
  if (normalized === "veg" || normalized === "vegetarian") {
    return "Veg";
  }
  if (normalized === "non-veg" || normalized === "non veg" || normalized === "nonveg") {
    return "Non-Veg";
  }
  if (normalized === "local" || normalized === "regional") {
    return "Regional";
  }
  return "Any";
}

function includesAny(haystack: string, keywords: readonly string[]): boolean {
  return keywords.some((token) => haystack.includes(token));
}

export function resolveFixForConstraintItem(
  item: ConstraintItemInput,
  currentTrip: TripFixContext
): SuggestedFixAction | null {
  const exactCode = (item.code ?? item.rule_id ?? "").trim().toUpperCase();

  switch (exactCode) {
    case "POST_DUSK_HILL_TRANSIT":
      return {
        id: "shift-departure-0700",
        label: "Shift Departure to 07:00",
        rationale:
          "Starting at 07:00 IST keeps hill arrivals comfortably ahead of seasonal dusk cutoffs.",
        tripPatch: { departureHour: "07:00" },
      };
    case "DRIVE_CAP_EXCEEDED":
      return {
        id: "add-recovery-day-0700",
        label: "Add 1 Recovery Day & Start 07:00",
        rationale:
          "Splitting long hill legs with an earlier start brings daily driving inside your traveler profile cap.",
        tripPatch: {
          days: Math.min(14, currentTrip.days + 1),
          departureHour: "07:00",
        },
      };
    case "HIGH_ALTITUDE_ACCLIMATIZATION":
      return {
        id: "add-acclimatization-night",
        label: "Add Acclimatization Night (+1 Day)",
        rationale:
          "Adding a staging night lowers sudden altitude jumps and eases strain above 2,500m.",
        tripPatch: {
          days: Math.min(14, currentTrip.days + 1),
        },
      };
    case "DOOARS_MONSOON_CLOSURE":
      return {
        id: "move-to-november",
        label: "Move Trip to November (Open Season)",
        rationale:
          "Core Dooars forest gates reopen after September 15 with clearer November wildlife conditions.",
        tripPatch: { travelMonth: 11 },
      };
    case "DOOARS_SAFARI_WINDOW":
      return {
        id: "set-safari-shift-0630",
        label: "Shift Departure to 06:30",
        rationale:
          "An early departure improves alignment with timed forest safari entry gates.",
        tripPatch: { departureHour: "06:30" },
      };
    case "SIKKIM_PERMIT_LEAD_TIME":
    case "NATHULA_CLOSED_DAY":
      return {
        id: "open-permit-desk",
        label: "Open Permit Desk",
        rationale:
          "Review accepted non-Aadhaar photo IDs, lead times, and Nathula weekly closure days.",
        navigateTo: "/permits",
      };
    case "WB_SK_BORDER_HANDOFF":
      return {
        id: "inspect-live-handoff",
        label: "Inspect Handoff on Live Map",
        rationale:
          "Check the state border crossing corridor and vehicle switch buffer on the Live Map.",
        navigateTo: "/live",
      };
    case "RETURN_TRANSIT_BUFFER":
      return {
        id: "set-return-buffer-0630",
        label: "Set 06:30 Buffer Departure",
        rationale:
          "Leaving by 06:30 IST protects your rail or flight connection against fog and hill congestion.",
        tripPatch: { departureHour: "06:30" },
      };
    default:
      break;
  }

  const haystack = [
    item.code ?? "",
    item.rule_id ?? "",
    item.category ?? "",
    item.title ?? "",
    item.message ?? "",
    item.reason ?? "",
  ]
    .join(" ")
    .toLowerCase();

  if (haystack.trim().length === 0) {
    return null;
  }

  if (includesAny(haystack, ["dusk", "dark", "night", "sunset", "17:00"])) {
    return {
      id: "shift-departure-0700",
      label: "Shift Departure to 07:00",
      rationale:
        "Starting at 07:00 IST keeps hill arrivals comfortably ahead of seasonal dusk cutoffs.",
      tripPatch: { departureHour: "07:00" },
    };
  }

  if (
    includesAny(haystack, [
      "rangpo",
      "melli",
      "border",
      "handoff",
      "union",
      "wb_sk",
      "wb-sk",
    ])
  ) {
    return {
      id: "inspect-live-handoff",
      label: "Inspect Handoff on Live Map",
      rationale:
        "Check the state border crossing corridor and vehicle switch buffer on the Live Map.",
      navigateTo: "/live",
    };
  }

  if (
    includesAny(haystack, [
      "permit",
      "pap",
      "rap",
      "ilp",
      "nathula",
      "aadhaar",
      "checkpost",
    ])
  ) {
    return {
      id: "open-permit-desk",
      label: "Open Permit Desk",
      rationale:
        "Review accepted non-Aadhaar photo IDs, lead times, and Nathula weekly closure days.",
      navigateTo: "/permits",
    };
  }

  if (
    includesAny(haystack, [
      "monsoon",
      "dooars",
      "gorumara",
      "jaldapara",
      "june",
      "september",
    ])
  ) {
    return {
      id: "move-to-november",
      label: "Move Trip to November (Open Season)",
      rationale:
        "Core Dooars forest gates reopen after September 15 with clearer November wildlife conditions.",
      tripPatch: { travelMonth: 11 },
    };
  }

  if (
    includesAny(haystack, [
      "altitude",
      "ams",
      "acclimat",
      "elevation",
      "gurudongmar",
      "lachung",
      "lachen",
    ])
  ) {
    return {
      id: "add-acclimatization-night",
      label: "Add Acclimatization Night (+1 Day)",
      rationale:
        "Adding a staging night lowers sudden altitude jumps and eases strain above 2,500m.",
      tripPatch: {
        days: Math.min(14, currentTrip.days + 1),
      },
    };
  }

  if (
    includesAny(haystack, [
      "njp",
      "bagdogra",
      "ixb",
      "airport",
      "train",
      "return",
    ])
  ) {
    return {
      id: "set-return-buffer-0630",
      label: "Set 06:30 Buffer Departure",
      rationale:
        "Leaving by 06:30 IST protects your rail or flight connection against fog and hill congestion.",
      tripPatch: { departureHour: "06:30" },
    };
  }

  if (
    includesAny(haystack, [
      "drive_cap",
      "drive cap",
      "drive",
      "hours",
      "cap",
      "fatigue",
      "senior",
      "family",
    ])
  ) {
    return {
      id: "add-recovery-day-0700",
      label: "Add 1 Recovery Day & Start 07:00",
      rationale:
        "Splitting long hill legs with an earlier start brings daily driving inside your traveler profile cap.",
      tripPatch: {
        days: Math.min(14, currentTrip.days + 1),
        departureHour: "07:00",
      },
    };
  }

  if (includesAny(haystack, ["safari"])) {
    return {
      id: "set-safari-shift-0630",
      label: "Shift Departure to 06:30",
      rationale:
        "An early departure improves alignment with timed forest safari entry gates.",
      tripPatch: { departureHour: "06:30" },
    };
  }

  return null;
}

export function computeFeasibilityMetrics(
  report: ConstraintReport | null
): FeasibilityMetrics {
  if (!report) {
    return {
      score: 0,
      status: "unverified",
      violationCount: 0,
      advisoryCount: 0,
      verifiedCount: 0,
      headline: "Adjust your route to run regional safety checks.",
      items: [],
    };
  }

  const warningItems: NormalizedRuleItem[] = report.warnings.map(
    (warning, index) => ({
      id: `${warning.code}-${index}`,
      code: warning.code,
      severity: warning.severity === "violation" ? "violation" : "advisory",
      title: warning.title,
      reason: warning.reason,
      remediation: warning.remediation,
      timeBufferMins: warning.time_buffer_mins,
    })
  );

  const passedItems: NormalizedRuleItem[] = report.checks_passed.map(
    (label, index) => ({
      id: `verified-${index}`,
      code: "CHECK_PASSED",
      severity: "verified",
      title: label,
      reason: "Passed deterministic regional hill checks.",
      remediation: "",
      timeBufferMins: 0,
    })
  );

  const violationCount = warningItems.filter(
    (item) => item.severity === "violation"
  ).length;
  const advisoryCount = warningItems.filter(
    (item) => item.severity === "advisory"
  ).length;
  const verifiedCount = passedItems.length;

  let status: FeasibilityStatus;
  let score: number;

  if (violationCount > 0 || report.status === "violation") {
    status = "alert";
    score = Math.max(18, 55 - violationCount * 18 - advisoryCount * 6);
  } else if (advisoryCount > 0 || report.status === "advisory") {
    status = "advisory";
    score = Math.max(62, 88 - advisoryCount * 8);
  } else {
    status = "verified";
    score = 100;
  }

  const headline =
    report.summary.trim().length > 0
      ? report.summary
      : status === "verified"
        ? "All evaluated regional safety checks passed."
        : status === "advisory"
          ? "Plan around regional advisories before departure."
          : "Resolve hard safety alerts before heading into the hills.";

  const orderedItems = [
    ...warningItems.filter((item) => item.severity === "violation"),
    ...warningItems.filter((item) => item.severity === "advisory"),
    ...passedItems,
  ];

  return {
    score,
    status,
    violationCount,
    advisoryCount,
    verifiedCount,
    headline,
    items: orderedItems,
  };
}
