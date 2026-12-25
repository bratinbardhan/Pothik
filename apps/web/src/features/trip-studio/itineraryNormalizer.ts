import type {
  BudgetTierOption,
  ItineraryDayPlan,
  ItineraryDetailsResponse,
  RoutePlanResponse,
} from "@/api/types";

export type TimeBlockSlot = "Morning" | "Afternoon" | "Evening";
export type RushLevel = "Low" | "Moderate" | "Peak";

export interface ItineraryActivityBlock {
  slot: TimeBlockSlot;
  title: string;
  detail: string;
  etaText?: string;
}

export interface NormalizedItineraryDay {
  dayNumber: number;
  title: string;
  transitEtaMinutes: number;
  rushLevel: RushLevel;
  estimatedInr: number;
  stayHint?: string;
  blocks: ItineraryActivityBlock[];
}

export interface CostBreakdownCategory {
  id: "stay" | "transport" | "food" | "permits";
  label: "Stay" | "Transport" | "Food" | "Permits & Entry";
  totalInr: number;
  perPersonInr: number;
  sharePercent: number;
  note: string;
}

export interface NormalizedCostBreakdown {
  totalInr: number;
  perPersonInr: number;
  travelers: number;
  days: number;
  categories: CostBreakdownCategory[];
}

export interface NormalizeItineraryInput {
  details?: ItineraryDetailsResponse | null;
  routePlan?: RoutePlanResponse | null;
  origin: string;
  destination: string;
  days: number;
  budgetInr: number;
}

export interface NormalizeReplanInput {
  updatedDays: readonly ItineraryDayPlan[];
  origin: string;
  destination: string;
  budgetInr: number;
  routePlan?: RoutePlanResponse | null;
  fallbackDays?: readonly NormalizedItineraryDay[];
}

export interface ComputeCostBreakdownInput {
  budgetInr: number;
  travelers: number;
  days: number;
  details?: ItineraryDetailsResponse | null;
  activeTier?: BudgetTierOption | null;
  destination: string;
}

const DEFAULT_COST_WEIGHTS = [0.36, 0.32, 0.22, 0.1] as const;

export function formatEtaLabel(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "Local pace";
  }
  const rounded = Math.round(minutes);
  if (rounded < 60) {
    return `~${rounded}m`;
  }
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins === 0 ? `~${hours}h` : `~${hours}h ${mins}m`;
}

function allocateByWeights(
  total: number,
  weights: readonly number[]
): number[] {
  if (weights.length === 0) {
    return [];
  }
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.round(total)) : 0;
  if (safeTotal === 0) {
    return weights.map(() => 0);
  }

  const weightSum = weights.reduce(
    (sum, w) => sum + (Number.isFinite(w) && w > 0 ? w : 0),
    0
  );
  if (weightSum <= 0) {
    return weights.map(() => 0);
  }

  const rawShares = weights.map((w) => {
    const safeW = Number.isFinite(w) && w > 0 ? w : 0;
    return (safeTotal * safeW) / weightSum;
  });
  const floors = rawShares.map((val) => Math.floor(val));
  let remainder = safeTotal - floors.reduce((sum, val) => sum + val, 0);

  const rankedIndices = rawShares
    .map((val, index) => ({ index, frac: val - Math.floor(val) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);

  for (let i = 0; i < rankedIndices.length && remainder > 0; i += 1) {
    const entry = rankedIndices[i];
    if (entry !== undefined && floors[entry.index] !== undefined) {
      floors[entry.index] = (floors[entry.index] ?? 0) + 1;
      remainder -= 1;
    }
  }

  return floors;
}

function allocateEvenly(total: number, count: number): number[] {
  if (count <= 0) {
    return [];
  }
  return allocateByWeights(
    total,
    Array.from({ length: count }, () => 1)
  );
}

function normalizeRushLevel(
  raw: string | undefined,
  fallback: RushLevel
): RushLevel {
  const low = (raw ?? "").trim().toLowerCase();
  if (low === "low") {
    return "Low";
  }
  if (low === "peak" || low === "high") {
    return "Peak";
  }
  if (low === "moderate" || low === "medium" || low === "med") {
    return "Moderate";
  }
  return fallback;
}

function resolvePrimaryRouteDurationMin(
  routePlan: RoutePlanResponse | null | undefined
): number | null {
  if (!routePlan || !Array.isArray(routePlan.routes) || routePlan.routes.length === 0) {
    return null;
  }
  const active =
    routePlan.routes.find((route) => route.id === routePlan.active_route_id) ??
    routePlan.routes.find((route) => route.is_recommended) ??
    routePlan.routes.find((route) => route.is_primary) ??
    routePlan.routes[0];

  if (
    active &&
    typeof active.duration_min === "number" &&
    Number.isFinite(active.duration_min) &&
    active.duration_min > 0
  ) {
    return Math.round(active.duration_min);
  }
  return null;
}

function estimateDayTransitMins(
  rawDay: ItineraryDayPlan | null,
  dayNumber: number,
  totalDays: number,
  routePlan: RoutePlanResponse | null | undefined,
  details: ItineraryDetailsResponse | null | undefined
): number {
  if (
    rawDay &&
    typeof rawDay.transit_eta_min === "number" &&
    Number.isFinite(rawDay.transit_eta_min) &&
    rawDay.transit_eta_min >= 0
  ) {
    return Math.round(rawDay.transit_eta_min);
  }

  const baseDuration = resolvePrimaryRouteDurationMin(routePlan) ?? 180;
  const isFirstDay = dayNumber === 1;
  const isLastDay = totalDays > 1 && dayNumber === totalDays;

  if (isFirstDay) {
    return baseDuration;
  }
  if (isLastDay) {
    const returnBuffer = details?.return_buffer_alert?.active
      ? Math.max(0, Math.round(details.return_buffer_alert.recommended_buffer_min || 0))
      : 0;
    return baseDuration + returnBuffer;
  }
  return 90;
}

function buildBlocksFromStops(
  rawStops: readonly string[],
  dayNumber: number,
  totalDays: number,
  transitMinutes: number,
  origin: string,
  destination: string,
  bestHours?: string
): ItineraryActivityBlock[] {
  const cleaned = rawStops
    .map((stop) => stop.trim())
    .filter((stop) => stop.length > 0);
  const etaTag = transitMinutes > 0 ? formatEtaLabel(transitMinutes) : undefined;
  const isTransitBoundary = dayNumber === 1 || (totalDays > 1 && dayNumber === totalDays);

  if (cleaned.length >= 3) {
    const middleStops = cleaned.slice(1, cleaned.length - 1);
    return [
      {
        slot: "Morning",
        title: cleaned[0] ?? `Morning departure toward ${destination}`,
        detail: bestHours
          ? `Recommended window: ${bestHours}.`
          : `Early start for calmer mountain traffic.`,
        etaText: isTransitBoundary ? etaTag : undefined,
      },
      {
        slot: "Afternoon",
        title: middleStops[0] ?? `Explore ${destination} local circuit`,
        detail:
          middleStops.length > 1
            ? middleStops.slice(1).join(" · ")
            : `Pace mid-day stops with a short tea and lunch pause.`,
      },
      {
        slot: "Evening",
        title:
          cleaned[cleaned.length - 1] ?? `Unwind near ${destination} town center`,
        detail:
          dayNumber === totalDays && totalDays > 1
            ? `Arrive at ${origin} ahead of evening congestion.`
            : `Wrap up hill transit before seasonal dusk cutoffs.`,
      },
    ];
  }

  if (cleaned.length === 2) {
    return [
      {
        slot: "Morning",
        title: cleaned[0] ?? `Depart ${origin} early`,
        detail: bestHours
          ? `Recommended window: ${bestHours}.`
          : `Keep a comfortable hill driving pace.`,
        etaText: isTransitBoundary ? etaTag : undefined,
      },
      {
        slot: "Afternoon",
        title: cleaned[1] ?? `Local sightseeing in ${destination}`,
        detail: `Allow unhurried breaks for viewpoints and regional meals.`,
      },
      {
        slot: "Evening",
        title:
          dayNumber === totalDays && totalDays > 1
            ? `Arrival wrap-up in ${origin}`
            : `Relaxed evening tea & rest in ${destination}`,
        detail:
          dayNumber === totalDays && totalDays > 1
            ? `Buffer-protected return arrival.`
            : `Settle in before dusk and confirm next-day start time.`,
      },
    ];
  }

  if (cleaned.length === 1) {
    return [
      {
        slot: "Morning",
        title: cleaned[0] ?? `Morning corridor leg`,
        detail: bestHours
          ? `Recommended window: ${bestHours}.`
          : `Follow verified corridor daylight guidance.`,
        etaText: isTransitBoundary ? etaTag : undefined,
      },
      {
        slot: "Afternoon",
        title: `Midday local meal & heritage stop`,
        detail: `Pause around ${destination} before afternoon mist builds.`,
      },
      {
        slot: "Evening",
        title:
          dayNumber === totalDays && totalDays > 1
            ? `Safe return arrival at ${origin}`
            : `Calm evening walk & stay check-in`,
        detail: `Review tomorrow's departure timing and weather window.`,
      },
    ];
  }

  return buildFallbackBlocks(dayNumber, totalDays, transitMinutes, origin, destination);
}

function buildFallbackBlocks(
  dayNumber: number,
  totalDays: number,
  transitMinutes: number,
  origin: string,
  destination: string
): ItineraryActivityBlock[] {
  const etaTag = formatEtaLabel(transitMinutes);

  if (totalDays === 1) {
    return [
      {
        slot: "Morning",
        title: `Depart ${origin} toward ${destination}`,
        detail: `Early daylight start for clear mountain visibility.`,
        etaText: etaTag,
      },
      {
        slot: "Afternoon",
        title: `Explore ${destination} viewpoints & local kitchen`,
        detail: `Focus on two key stops with a calm lunch break.`,
      },
      {
        slot: "Evening",
        title: `Return transit to ${origin}`,
        detail: `Begin descent ahead of seasonal dusk cutoffs.`,
      },
    ];
  }

  if (dayNumber === 1) {
    return [
      {
        slot: "Morning",
        title: `Hill ascent from ${origin} to ${destination}`,
        detail: `Start early to clear foothill traffic and ridge fog.`,
        etaText: etaTag,
      },
      {
        slot: "Afternoon",
        title: `Mid-corridor tea break & stay check-in`,
        detail: `Allow unhurried check-in and light acclimatization walk.`,
      },
      {
        slot: "Evening",
        title: `Town promenade & early regional dinner`,
        detail: `Wrap up outdoors before winter dusk and review Day 2.`,
      },
    ];
  }

  if (dayNumber === totalDays) {
    return [
      {
        slot: "Morning",
        title: `Sunrise walk & local market stop in ${destination}`,
        detail: `Collect keepsakes and check out cleanly before midday.`,
      },
      {
        slot: "Afternoon",
        title: `Buffer-protected descent toward ${origin}`,
        detail: `Holds extra margin for fog, crossings, and hill traffic.`,
        etaText: etaTag,
      },
      {
        slot: "Evening",
        title: `Arrive at ${origin} hub`,
        detail: `Close out trip receipts and verify return connections.`,
      },
    ];
  }

  return [
    {
      slot: "Morning",
      title: `Golden-window ridge viewpoints around ${destination}`,
      detail: `Catch clear mountain horizons before midday clouds build.`,
      etaText: etaTag,
    },
    {
      slot: "Afternoon",
      title: `Monastery, tea estate & artisan trail`,
      detail: `Unhurried local circuit paired with regional dining.`,
    },
    {
      slot: "Evening",
      title: `Warm cafe halt & rest`,
      detail: `Keep evening light to stay fresh for next-day transit.`,
    },
  ];
}

export function normalizeItineraryDays(
  input: NormalizeItineraryInput
): NormalizedItineraryDay[] {
  const cleanOrigin = input.origin.trim() || "Siliguri";
  const cleanDestination = input.destination.trim() || "Darjeeling";
  const safeDays = Math.max(1, Math.min(14, Math.round(input.days || 1)));
  const safeBudget = Number.isFinite(input.budgetInr)
    ? Math.max(0, Math.round(input.budgetInr))
    : 0;
  const primaryStay = input.details?.stays_and_dining?.find(
    (item) => (item.stay_inr ?? 0) > 0
  )?.name;

  const rawDays = input.details?.day_plans;
  if (Array.isArray(rawDays) && rawDays.length > 0) {
    const count = rawDays.length;
    const allocatedCosts = allocateEvenly(safeBudget, count);

    return rawDays.map((rawDay, index) => {
      const dayNumber =
        typeof rawDay.day === "number" &&
        Number.isFinite(rawDay.day) &&
        rawDay.day >= 1
          ? Math.round(rawDay.day)
          : index + 1;
      const defaultRush: RushLevel =
        dayNumber === 1 ? "Moderate" : dayNumber === count && count > 1 ? "Low" : "Moderate";
      const transitEtaMinutes = estimateDayTransitMins(
        rawDay,
        dayNumber,
        count,
        input.routePlan,
        input.details
      );
      const stopsSource =
        Array.isArray(rawDay.stops) && rawDay.stops.length > 0
          ? rawDay.stops
          : Array.isArray(rawDay.activities)
            ? rawDay.activities
            : [];
      const estimatedInr =
        typeof rawDay.estimated_inr === "number" &&
        Number.isFinite(rawDay.estimated_inr) &&
        rawDay.estimated_inr >= 0
          ? Math.round(rawDay.estimated_inr)
          : (allocatedCosts[index] ?? 0);

      const isFinalDay = count > 1 && dayNumber === count;
      return {
        dayNumber,
        title: rawDay.title?.trim() || `${cleanDestination} Day ${dayNumber}`,
        transitEtaMinutes,
        rushLevel: normalizeRushLevel(rawDay.rush_level, defaultRush),
        estimatedInr,
        stayHint: rawDay.stay_hint ?? (isFinalDay ? undefined : primaryStay),
        blocks: buildBlocksFromStops(
          stopsSource,
          dayNumber,
          count,
          transitEtaMinutes,
          cleanOrigin,
          cleanDestination,
          rawDay.best_hours
        ),
      };
    });
  }

  const allocatedCosts = allocateEvenly(safeBudget, safeDays);
  const fallbackDays: NormalizedItineraryDay[] = [];

  for (let i = 0; i < safeDays; i += 1) {
    const dayNumber = i + 1;
    const transitEtaMinutes = estimateDayTransitMins(
      null,
      dayNumber,
      safeDays,
      input.routePlan,
      input.details
    );
    const isFirst = dayNumber === 1;
    const isLast = safeDays > 1 && dayNumber === safeDays;
    const title =
      safeDays === 1
        ? `${cleanOrigin} to ${cleanDestination} Day Loop`
        : isFirst
          ? `${cleanOrigin} to ${cleanDestination} Hill Ascent`
          : isLast
            ? `Buffer-Protected Return to ${cleanOrigin}`
            : `${cleanDestination} Tea, Culture & Viewpoints`;
    const rushLevel: RushLevel = isFirst
      ? "Moderate"
      : isLast
        ? "Low"
        : dayNumber === 2
          ? "Peak"
          : "Low";

    fallbackDays.push({
      dayNumber,
      title,
      transitEtaMinutes,
      rushLevel,
      estimatedInr: allocatedCosts[i] ?? 0,
      stayHint: isLast ? undefined : primaryStay,
      blocks: buildFallbackBlocks(
        dayNumber,
        safeDays,
        transitEtaMinutes,
        cleanOrigin,
        cleanDestination
      ),
    });
  }

  return fallbackDays;
}

export function normalizeReplanDayPlans(
  input: NormalizeReplanInput
): NormalizedItineraryDay[] {
  const cleanOrigin = input.origin.trim() || "Siliguri";
  const cleanDestination = input.destination.trim() || "Darjeeling";
  const rawDays = input.updatedDays;
  if (rawDays.length === 0) {
    return input.fallbackDays ? [...input.fallbackDays] : [];
  }

  const count = rawDays.length;
  const allocatedCosts = allocateEvenly(
    Number.isFinite(input.budgetInr) ? Math.max(0, Math.round(input.budgetInr)) : 0,
    count
  );

  return rawDays.map((rawDay, index) => {
    const dayNumber =
      typeof rawDay.day === "number" &&
      Number.isFinite(rawDay.day) &&
      rawDay.day >= 1
        ? Math.round(rawDay.day)
        : index + 1;
    const fallbackMatch = input.fallbackDays?.find(
      (item) => item.dayNumber === dayNumber
    );
    const transitEtaMinutes = estimateDayTransitMins(
      rawDay,
      dayNumber,
      count,
      input.routePlan,
      null
    );
    const stopsSource =
      Array.isArray(rawDay.stops) && rawDay.stops.length > 0
        ? rawDay.stops
        : Array.isArray(rawDay.activities)
          ? rawDay.activities
          : [];
    const estimatedInr =
      typeof rawDay.estimated_inr === "number" &&
      Number.isFinite(rawDay.estimated_inr) &&
      rawDay.estimated_inr >= 0
        ? Math.round(rawDay.estimated_inr)
        : (fallbackMatch?.estimatedInr ?? allocatedCosts[index] ?? 0);

    return {
      dayNumber,
      title:
        rawDay.title?.trim() ||
        fallbackMatch?.title ||
        `${cleanDestination} Adapted Day ${dayNumber}`,
      transitEtaMinutes,
      rushLevel: normalizeRushLevel(
        rawDay.rush_level,
        fallbackMatch?.rushLevel ?? "Moderate"
      ),
      estimatedInr,
      stayHint: rawDay.stay_hint ?? fallbackMatch?.stayHint,
      blocks: buildBlocksFromStops(
        stopsSource,
        dayNumber,
        count,
        transitEtaMinutes,
        cleanOrigin,
        cleanDestination,
        rawDay.best_hours
      ),
    };
  });
}

export function mergeReplanPreservingLockedDays(
  previousDays: readonly NormalizedItineraryDay[],
  replannedDays: readonly NormalizedItineraryDay[],
  lockedDays: readonly number[]
): NormalizedItineraryDay[] {
  const lockedSet = new Set(lockedDays);
  const lockedMap = new Map<number, NormalizedItineraryDay>();

  for (const day of previousDays) {
    if (lockedSet.has(day.dayNumber)) {
      lockedMap.set(day.dayNumber, day);
    }
  }

  const merged = new Map<number, NormalizedItineraryDay>();

  for (const day of replannedDays) {
    const lockedCopy = lockedMap.get(day.dayNumber);
    merged.set(day.dayNumber, lockedCopy ?? day);
  }

  for (const [dayNumber, lockedCopy] of lockedMap.entries()) {
    if (!merged.has(dayNumber)) {
      merged.set(dayNumber, lockedCopy);
    }
  }

  return Array.from(merged.values()).sort(
    (a, b) => a.dayNumber - b.dayNumber
  );
}

export function computeCostBreakdown(
  input: ComputeCostBreakdownInput
): NormalizedCostBreakdown {
  const safeTravelers =
    Number.isFinite(input.travelers) && input.travelers >= 1
      ? Math.round(input.travelers)
      : 1;
  const safeDays =
    Number.isFinite(input.days) && input.days >= 1
      ? Math.round(input.days)
      : 1;
  const cleanDest = input.destination.trim() || "hill corridor";
  const stayHint = input.details?.stays_and_dining?.find(
    (item) => (item.stay_inr ?? 0) > 0
  )?.name;

  const tier = input.activeTier;
  const tierStay =
    tier && Number.isFinite(tier.stay_inr) ? Math.max(0, Math.round(tier.stay_inr)) : 0;
  const tierTransport =
    tier && Number.isFinite(tier.transport_inr)
      ? Math.max(0, Math.round(tier.transport_inr))
      : 0;
  const tierFood =
    tier && Number.isFinite(tier.food_inr) ? Math.max(0, Math.round(tier.food_inr)) : 0;
  const tierPermits =
    tier && Number.isFinite(tier.activities_inr) && Number.isFinite(tier.buffer_inr)
      ? Math.max(0, Math.round(tier.activities_inr + tier.buffer_inr))
      : 0;
  const tierSum = tierStay + tierTransport + tierFood + tierPermits;

  let totalInr: number;
  let amounts: number[];

  if (tierSum > 0) {
    totalInr = tierSum;
    amounts = [tierStay, tierTransport, tierFood, tierPermits];
  } else {
    totalInr = Number.isFinite(input.budgetInr)
      ? Math.max(0, Math.round(input.budgetInr))
      : 0;
    amounts = allocateByWeights(totalInr, DEFAULT_COST_WEIGHTS);
  }

  const shares = totalInr > 0 ? allocateByWeights(100, amounts) : [0, 0, 0, 0];

  const stayTotal = amounts[0] ?? 0;
  const transportTotal = amounts[1] ?? 0;
  const foodTotal = amounts[2] ?? 0;
  const permitsTotal = amounts[3] ?? 0;

  const categories: CostBreakdownCategory[] = [
    {
      id: "stay",
      label: "Stay",
      totalInr: stayTotal,
      perPersonInr: Math.round(stayTotal / safeTravelers),
      sharePercent: shares[0] ?? 0,
      note: stayHint
        ? `Estimated rooms around ${stayHint} for ${Math.max(1, safeDays - 1)} night(s).`
        : `Warm hill rooms or homestays in ${cleanDest} for ${Math.max(1, safeDays - 1)} night(s).`,
    },
    {
      id: "transport",
      label: "Transport",
      totalInr: transportTotal,
      perPersonInr: Math.round(transportTotal / safeTravelers),
      sharePercent: shares[1] ?? 0,
      note:
        tier?.vehicle_recommendation
          ? `${tier.vehicle_recommendation} including mountain gradient allowance.`
          : "Includes hill cab fuel, waiting hours, and border transfer buffer.",
    },
    {
      id: "food",
      label: "Food",
      totalInr: foodTotal,
      perPersonInr: Math.round(foodTotal / safeTravelers),
      sharePercent: shares[2] ?? 0,
      note: "Daily regional meals, morning tea stops, and drinking water.",
    },
    {
      id: "permits",
      label: "Permits & Entry",
      totalInr: permitsTotal,
      perPersonInr: Math.round(permitsTotal / safeTravelers),
      sharePercent: shares[3] ?? 0,
      note: "Covers monastery/park entry fees, checkpost paperwork, and contingency margin.",
    },
  ];

  return {
    totalInr,
    perPersonInr: Math.round(totalInr / safeTravelers),
    travelers: safeTravelers,
    days: safeDays,
    categories,
  };
}
