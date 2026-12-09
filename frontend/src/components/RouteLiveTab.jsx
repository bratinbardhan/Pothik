import React, { useEffect, useRef, useState } from "react";
import {
  Route,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  Utensils,
  BedDouble,
  Car,
  Sparkles,
  CheckCircle2,
  Ban,
  Clock,
  Calendar,
  Lock,
  MapPin,
  Wallet,
  ArrowRight,
  Compass,
  Binoculars,
  Leaf,
  Landmark,
  Shield,
  Trees,
} from "lucide-react";
import PothikMap from "./PothikMap";
import { DietBadge, RushBadge, RiskBadge } from "./SemanticBadges";
import { planCorridorRoutes, getEnrouteHub, replanMidTrip, getItineraryDetails } from "../api";
import { usePreferences } from "../context/PreferencesContext";

const ORIGINS = ["Siliguri", "Bagdogra", "NJP", "Darjeeling", "Kalimpong", "Gangtok"];
const HUB_SUGGESTIONS = [
  "Darjeeling",
  "Gangtok",
  "Kalimpong",
  "Mirik",
  "Kurseong",
  "Lava / Rishyap",
  "Lataguri (Dooars)",
  "Pelling",
  "Siliguri",
  "Bagdogra",
];
const DIET_FILTERS = ["All", "Veg", "Non-Veg", "Local"];
const DISRUPTIONS = [
  "Landslide / Roadblock",
  "Heavy Fog / Rain",
  "Group Size Changed",
  "Extend Stay",
];

const DAY_BADGE_COLORS = ["bg-[#2E6F40]", "bg-[#D48822]", "bg-[#2A4356]"];
const STOP_DOT_COLORS = ["bg-[#2E6F40]", "bg-[#D48822]", "bg-[#2A4356]"];
const STAY_GRADIENTS = [
  "bg-gradient-to-br from-[#2A4356] via-[#213B47] to-[#2E6F40]",
  "bg-gradient-to-br from-[#1E3342] via-[#2A4356] to-[#245937]",
  "bg-gradient-to-br from-[#223B4B] via-[#2A4356] to-[#2E6F40]",
];

function getStoppageMeta(rawType) {
  const key = String(rawType || "").toLowerCase();
  if (key.includes("view") || key.includes("peak")) {
    return {
      icon: Binoculars,
      pillClass: "border-sky-200 bg-sky-50 text-sky-800",
    };
  }
  if (key.includes("tea") || key.includes("garden") || key.includes("cafe") || key.includes("picnic")) {
    return {
      icon: Leaf,
      pillClass: "border-emerald-200 bg-emerald-50 text-[#2E6F40]",
    };
  }
  if (key.includes("heritage") || key.includes("landmark") || key.includes("temple")) {
    return {
      icon: Landmark,
      pillClass: "border-amber-200 bg-amber-50 text-[#9A5B0E]",
    };
  }
  if (key.includes("checkpost") || key.includes("border") || key.includes("permit")) {
    return {
      icon: Shield,
      pillClass: "border-rose-200 bg-rose-50 text-[#C0392B]",
    };
  }
  if (key.includes("water") || key.includes("nature") || key.includes("fall")) {
    return {
      icon: Trees,
      pillClass: "border-teal-200 bg-teal-50 text-teal-800",
    };
  }
  if (key.includes("snack") || key.includes("food") || key.includes("atm")) {
    return {
      icon: Utensils,
      pillClass: "border-amber-200 bg-amber-50 text-[#9A5B0E]",
    };
  }
  return {
    icon: MapPin,
    pillClass: "border-[#2A4356]/15 bg-[#F4EFE4] text-[#2A4356]",
  };
}

function humanizeStayNote(rawNote, stayAmt = 0, hasCombo = false) {
  const trimmed = String(rawNote || "").trim();
  const lower = trimmed.toLowerCase();
  if (!trimmed || lower === "verified regional partner listing.") {
    return "Local favorite with warm meals on site.";
  }
  if (lower.includes("combined stay & kitchen facility from regional seed")) {
    return "Cozy rooms with hot home-cooked meals on site.";
  }
  if (lower.includes("local specialty dining stop from regional seed")) {
    return "Local favorite for hot plates, momos, and hill tea.";
  }
  if (lower.includes("verified regional stay listing")) {
    return "Warm mountain stay close to the main bazaar.";
  }
  if (lower.includes("from regional seed")) {
    return hasCombo
      ? "Local favorite with warm meals on site."
      : stayAmt > 0
      ? "Warm mountain stay close to the main bazaar."
      : "Local favorite for hot plates and hill tea.";
  }
  return trimmed;
}

function formatFareBand(rawFare, formatMoney) {
  const text = String(rawFare || "");
  if (!text) return "";
  return text.replace(/[\d,]+/g, (match) => {
    const num = Number(match.replace(/,/g, ""));
    return Number.isFinite(num) ? formatMoney(num) : match;
  });
}

function buildAdaptedReplan(apiRes, disruptionChoice, destName, remDays, paxCount) {
  const safeDays = Math.max(1, Number(remDays) || 1);
  const safePax = Math.max(1, Number(paxCount) || 1);
  if (disruptionChoice === "Group Size Changed") {
    const vehicleNote =
      safePax === 1
        ? "Switch from private cab to shared Sumo seat from Siliguri/NJP stand"
        : safePax <= 4
        ? "Compact hatchback or 4-seater hill sedan balances steep-grade fare"
        : "Upgrade to Bolero / Innova SUV or split into two shared Sumos";
    return {
      ...(apiRes || {}),
      action_title: `Group Recalibration for ${safePax} ${safePax === 1 ? "Traveler" : "Travelers"}`,
      added_buffer_min: 20,
      estimated_cost_delta_inr: safePax <= 2 ? -650 : 950,
      summary: `Re-balanced transport and room allocation in ${destName} for ${safePax} ${
        safePax === 1 ? "traveler" : "travelers"
      } across ${safeDays} remaining day(s).`,
      adjusted_steps: [
        vehicleNote,
        "Confirm extra bedding or twin-room split with your homestay before arrival.",
        "Open Budget & Split to recalculate exact per-person cab and room shares.",
      ],
    };
  }
  if (disruptionChoice === "Extend Stay") {
    return {
      ...(apiRes || {}),
      action_title: `Relaxed +1 Night Extension in ${destName}`,
      added_buffer_min: 45,
      estimated_cost_delta_inr: 1650 + 550 * safePax,
      summary: `Added breathing room to ${destName} for ${safeDays} remaining day(s) with an unhurried sunrise buffer and local cafe circuit.`,
      adjusted_steps: [
        "Hold checkout by 24 hours with your current homestay to secure multi-night meal rates.",
        "Shift offbeat tea-garden or monastery walks into the extra morning slot.",
        "Recheck NJP / Bagdogra return departure time so descent stays before dusk.",
      ],
    };
  }
  return apiRes;
}

export default function RouteLiveTab({
  selectedOption = null,
  origin: propOrigin,
  defaultOrigin = "Siliguri",
  selectedDestination = "Darjeeling",
  days = 3,
  members = [],
  travelers = 2,
  budgetInr = 12000,
  routePlan = null,
  activeRouteId = "",
  setActiveRouteId,
  onRoutePlanChange,
  onActiveRouteChange,
  onSelectRouteId,
  enroutePins = [],
  onEnroutePinsChange,
  itineraryDetails = null,
  onItineraryDetailsChange,
  tripOptions = [],
  onSelectOption,
  meetupResult = null,
  activeSos = null,
  onGoToTab,
}) {
  const { currency, formatMoney } = usePreferences();
  const selectRouteId = onActiveRouteChange || onSelectRouteId || setActiveRouteId;
  const resolvedInitialOrigin = propOrigin || defaultOrigin || members?.[0]?.origin || "Siliguri";
  const resolvedDestProp = selectedOption?.destination_name || selectedDestination || "Darjeeling";
  const safeDays = Math.max(1, Number(days) || 3);
  const safeTravelers = Math.max(
    1,
    (Array.isArray(members) && members.length > 0 ? members.length : Number(travelers)) || 2
  );
  const resolvedBudgetInr = Math.max(
    1000,
    Number(budgetInr || selectedOption?.estimated_total_inr) || 12000
  );

  const [localOrigin, setLocalOrigin] = useState(resolvedInitialOrigin);
  const [destination, setDestination] = useState(resolvedDestProp);
  const [debouncedDest, setDebouncedDest] = useState(resolvedDestProp);
  const [blockedId, setBlockedId] = useState(null);
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [routeError, setRouteError] = useState("");

  const [hub, setHub] = useState(null);
  const [details, setDetails] = useState(itineraryDetails);
  const [dietFilter, setDietFilter] = useState("All");
  const [stayDineOnly, setStayDineOnly] = useState(false);
  const [lockedDays, setLockedDays] = useState({});
  const [disruption, setDisruption] = useState(DISRUPTIONS[0]);
  const [remainingDays, setRemainingDays] = useState(Math.max(1, safeDays));
  const [selectedDayFilter, setSelectedDayFilter] = useState("ALL");
  const [replanResult, setReplanResult] = useState(null);
  const [replanError, setReplanError] = useState("");
  const [replanning, setReplanning] = useState(false);

  const corridorSeqRef = useRef(0);

  useEffect(() => {
    if (resolvedInitialOrigin) {
      setLocalOrigin(resolvedInitialOrigin);
    }
  }, [resolvedInitialOrigin]);

  useEffect(() => {
    if (itineraryDetails) {
      setDetails(itineraryDetails);
    }
  }, [itineraryDetails]);

  useEffect(() => {
    if (resolvedDestProp) {
      setDestination(resolvedDestProp);
      setDebouncedDest(resolvedDestProp);
      setBlockedId(null);
      setLockedDays({});
      setSelectedDayFilter("ALL");
      setReplanResult(null);
    }
  }, [resolvedDestProp]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const cleaned = destination.trim();
      if (cleaned) {
        setDebouncedDest(cleaned);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [destination]);

  useEffect(() => {
    setRemainingDays(Math.max(1, safeDays));
    setLockedDays({});
    setSelectedDayFilter("ALL");
  }, [safeDays]);

  useEffect(() => {
    let active = true;
    async function loadLogistics() {
      try {
        const res = await getItineraryDetails({
          origin: localOrigin,
          destination: debouncedDest,
          days: safeDays,
          budget_inr: resolvedBudgetInr,
          food_pref: dietFilter,
          stay_and_dine_only: stayDineOnly,
        });
        if (!active) return;
        setDetails(res);
        onEnroutePinsChange?.(res?.enroute_pins || []);
        onItineraryDetailsChange?.(res || null);
      } catch {
        // Keep existing corridor and logistics state if refresh fails
      }
    }
    loadLogistics();
    return () => {
      active = false;
    };
  }, [localOrigin, debouncedDest, safeDays, resolvedBudgetInr, dietFilter, stayDineOnly]);

  async function fetchCorridors(
    targetOrigin = localOrigin,
    targetDest = debouncedDest,
    blockCorridor = blockedId
  ) {
    const seq = ++corridorSeqRef.current;
    setLoadingRoutes(true);
    setRouteError("");
    try {
      const [planRes, hubRes] = await Promise.all([
        planCorridorRoutes({
          origin: targetOrigin,
          destination: targetDest,
          blocked_corridor_id: blockCorridor,
        }),
        getEnrouteHub(targetDest),
      ]);
      if (seq !== corridorSeqRef.current) return;
      onRoutePlanChange?.(planRes);
      if (planRes?.active_route_id) {
        selectRouteId?.(planRes.active_route_id);
      }
      setHub(hubRes);
    } catch (err) {
      if (seq !== corridorSeqRef.current) return;
      setRouteError(err.message || "Could not load hill corridor routes.");
    } finally {
      if (seq === corridorSeqRef.current) {
        setLoadingRoutes(false);
      }
    }
  }

  useEffect(() => {
    fetchCorridors(localOrigin, debouncedDest, blockedId);
  }, [localOrigin, debouncedDest, blockedId]);

  function handleClearBlock() {
    setBlockedId(null);
    if (routePlan?.routes?.length && onRoutePlanChange) {
      const nextRoutes = routePlan.routes.map((rt, idx) => ({
        ...rt,
        blocked: false,
        is_recommended: idx === 0,
      }));
      onRoutePlanChange({
        ...routePlan,
        detour_notice: "",
        active_route_id: nextRoutes[0]?.id || activeRouteId,
        routes: nextRoutes,
      });
      if (nextRoutes[0]?.id) {
        selectRouteId?.(nextRoutes[0].id);
      }
    }
  }

  function handleToggleBlock(routeId) {
    const nextBlocked = blockedId === routeId ? null : routeId;
    setBlockedId(nextBlocked);

    if (routePlan?.routes?.length && onRoutePlanChange) {
      const nextRoutes = routePlan.routes.map((rt) => ({
        ...rt,
        blocked: Boolean(nextBlocked && rt.id === nextBlocked),
        is_recommended: false,
      }));
      const openList = nextRoutes.filter((rt) => !rt.blocked);
      const nextRecommended = openList[0] || nextRoutes[0] || null;
      if (nextRecommended) {
        nextRecommended.is_recommended = true;
      }
      const nextNotice =
        nextBlocked && nextRecommended
          ? `Detour active: rerouted onto ${nextRecommended.name} (${nextRecommended.distance_km} km, ~${nextRecommended.duration_min} min).`
          : "";
      onRoutePlanChange({
        ...routePlan,
        detour_notice: nextNotice,
        active_route_id: nextRecommended?.id || activeRouteId,
        routes: nextRoutes,
      });
      if (nextRecommended?.id) {
        selectRouteId?.(nextRecommended.id);
      }
    }
  }

  function toggleLockDay(dayNum) {
    setLockedDays((prev) => {
      const next = { ...prev, [dayNum]: !prev[dayNum] };
      const lockedCount = Object.values(next).filter(Boolean).length;
      const totalDays = Math.max(1, (details?.day_plans || []).length || safeDays);
      setRemainingDays(Math.max(1, totalDays - lockedCount));
      return next;
    });
  }

  const routes = routePlan?.routes || [];
  const openRoutes = routes.filter((r) => !r.blocked);
  const activeRoute =
    openRoutes.find((r) => r.id === activeRouteId) ||
    openRoutes.find((r) => r.is_recommended) ||
    openRoutes[0] ||
    null;
  const resolvedActiveRouteId = activeRoute?.id || "";
  const resolvedPins = enroutePins?.length ? enroutePins : details?.enroute_pins || [];

  async function handleReplan(e) {
    e.preventDefault();
    setReplanning(true);
    setReplanError("");
    try {
      const res = await replanMidTrip({
        destination: debouncedDest,
        disruption_type: disruption,
        remaining_days: Math.max(1, Number(remainingDays) || 1),
        current_route_name: activeRoute?.name || "",
        travelers: safeTravelers,
      });
      setReplanResult(buildAdaptedReplan(res, disruption, debouncedDest, remainingDays, safeTravelers));
    } catch (err) {
      setReplanError(err.message || "Could not recalculate remaining plan.");
    } finally {
      setReplanning(false);
    }
  }

  const lockedDayNumbers = Object.keys(lockedDays)
    .filter((k) => lockedDays[k])
    .map(Number)
    .sort((a, b) => a - b);

  const travelModeLabel =
    safeTravelers === 1
      ? "Shared Sumo Seat"
      : safeTravelers <= 4
      ? "Private Cab / Shared Sumo"
      : "Hill SUV / Reserved Sumo";

  const riskLabel = activeRoute?.landslide_risk || "Low";

  const cabStands =
    Array.isArray(hub?.cab_stands) && hub.cab_stands.length > 0
      ? hub.cab_stands
      : [
          {
            stand: `${localOrigin} Shared Sumo Counter`,
            mode: "Shared Seat",
            approx_fare_inr: "300 - 450",
            note: "Frequent morning departures from 6:30 AM to 3:30 PM.",
          },
          {
            stand: `${debouncedDest} Reserved Hill SUV Stand`,
            mode: "Reserved Bolero / Innova",
            approx_fare_inr: "3,200 - 4,800",
            note: "Point-to-point hill transfer and full-day sightseeing loop.",
          },
        ];

  const hasAlerts =
    Boolean(details?.wb_sk_alert?.active) || Boolean(details?.return_buffer_alert?.active);

  return (
    <div className="space-y-6 text-[#2A4356]">
      {/* Section Header: Your journey at a glance */}
      <section className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 sm:p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D48822]">
              <Compass className="h-4 w-4" />
              <span>Hill Corridor &amp; Itinerary</span>
            </div>
            <h2 className="font-display mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#2A4356]">
              Your journey at a glance
            </h2>
            <p className="mt-1 text-sm text-[#2A4356]/75">
              {localOrigin} to {debouncedDest} · {safeDays}-day road plan
            </p>
          </div>

          <button
            type="button"
            onClick={() => onGoToTab?.("budget")}
            className="pothik-btn-primary group inline-flex items-center gap-2 rounded-xl bg-[#2A4356] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#FDFBF7] hover:bg-[#1f3342] cursor-pointer"
          >
            <Wallet className="h-4 w-4 text-[#D48822]" />
            <span>Jump to Budget &amp; Split</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>

        {/* Inline Corridor Origin / Destination Selector */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#2A4356]/10 pt-4 sm:grid-cols-12 sm:items-end">
          <label className="sm:col-span-4 text-xs font-semibold text-[#2A4356]/80">
            Origin Hub
            <select
              value={localOrigin}
              onChange={(e) => {
                setBlockedId(null);
                setLocalOrigin(e.target.value);
              }}
              className="mt-1 w-full rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-2 text-sm font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
            >
              {ORIGINS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </label>

          <label className="sm:col-span-5 text-xs font-semibold text-[#2A4356]/80">
            Destination
            <input
              type="text"
              list="pothik-hubs"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-2 text-sm font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
            />
            <datalist id="pothik-hubs">
              {HUB_SUGGESTIONS.map((hubName) => (
                <option key={hubName} value={hubName} />
              ))}
            </datalist>
          </label>

          <div className="sm:col-span-3">
            <button
              type="button"
              onClick={() =>
                fetchCorridors(localOrigin, destination.trim() || debouncedDest, blockedId)
              }
              disabled={loadingRoutes}
              className="pothik-btn-soft inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#2A4356] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#D48822] ${loadingRoutes ? "animate-spin" : ""}`}
              />
              <span>Refresh Corridors</span>
            </button>
          </div>
        </div>

        {routePlan?.detour_notice && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C0392B]/30 bg-[#C0392B]/10 px-3.5 py-2.5 text-xs text-[#C0392B]">
            <span className="font-semibold">{routePlan.detour_notice}</span>
            <button
              type="button"
              onClick={handleClearBlock}
              className="pothik-btn-primary shrink-0 rounded-lg bg-[#C0392B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#a33024] cursor-pointer"
            >
              Clear Block
            </button>
          </div>
        )}

        {routeError && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#C0392B]/30 bg-[#C0392B]/10 p-3 text-xs text-[#C0392B]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{routeError}</span>
          </div>
        )}
      </section>

      {/* Regional Safety Alerts Strip (F14 & F15) */}
      {hasAlerts && (
        <section
          className={`grid grid-cols-1 gap-4 ${
            details?.wb_sk_alert?.active && details?.return_buffer_alert?.active
              ? "lg:grid-cols-2"
              : ""
          }`}
        >
          {details?.wb_sk_alert?.active && (
            <div className="rounded-2xl border border-[#C0392B]/25 bg-[#F6F1E7] p-4 text-xs shadow-sm">
              <div className="flex items-center gap-2 font-bold text-[#C0392B]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#C0392B]" />
                <span>{details.wb_sk_alert.title}</span>
              </div>
              <p className="mt-1.5 leading-relaxed text-[#2A4356]">
                {details.wb_sk_alert.message}
              </p>
            </div>
          )}

          {details?.return_buffer_alert?.active && (
            <div className="rounded-2xl border border-[#D48822]/35 bg-[#F6F1E7] p-4 text-xs shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-[#2A4356]">
                  <Clock className="h-4 w-4 shrink-0 text-[#D48822]" />
                  <span>{details.return_buffer_alert.title}</span>
                </div>
                <span className="rounded-full bg-[#D48822] px-2.5 py-0.5 text-[10px] font-bold text-[#FDFBF7]">
                  +{details.return_buffer_alert.recommended_buffer_min} min buffer
                </span>
              </div>
              <p className="mt-1.5 leading-relaxed text-[#2A4356]/85">
                {details.return_buffer_alert.message}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Section 1: 2-Column Route & Quick Itinerary Grid */}
      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Panel: Route Overview, Live Map & Route Facts */}
        <div className="lg:col-span-7 rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Route className="h-5 w-5 text-[#D48822]" />
                <h3 className="font-display text-lg font-bold tracking-tight text-[#2A4356]">Route overview</h3>
              </div>
              <p className="mt-0.5 text-xs text-[#2A4356]/70">
                {localOrigin} to {debouncedDest} · road route &amp; halts
              </p>
            </div>
            {activeRoute && (
              <span className="rounded-full border border-[#2E6F40]/20 bg-[#E9F3EC] px-3 py-1 text-xs font-semibold text-[#2E6F40]">
                {activeRoute.distance_km} km · ~{activeRoute.duration_min} min
              </span>
            )}
          </div>

          <div className="mt-4 h-[360px] sm:h-[400px] w-full">
            <PothikMap
              options={tripOptions}
              selectedOption={selectedOption}
              onSelectOption={onSelectOption}
              routes={routes}
              activeRouteId={resolvedActiveRouteId}
              onSelectRouteId={selectRouteId}
              enroutePins={resolvedPins}
              meetupResult={meetupResult}
              activeSos={activeSos}
            />
          </div>

          {/* Route Facts Row */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#2A4356]/12 bg-[#FAF6EE] p-3 transition-all duration-200 hover:border-[#D48822]/40">
              <div className="text-[11px] font-semibold text-[#2A4356]/60">
                Suggested road corridor
              </div>
              <div className="font-display mt-1 text-xs sm:text-sm font-bold leading-snug text-[#2A4356]">
                {activeRoute?.name || `${localOrigin} - ${debouncedDest} Corridor`}
              </div>
            </div>

            <div className="rounded-xl border border-[#2A4356]/12 bg-[#FAF6EE] p-3 transition-all duration-200 hover:border-[#D48822]/40">
              <div className="text-[11px] font-semibold text-[#2A4356]/60">
                Travel mode
              </div>
              <div className="font-display mt-1 text-xs sm:text-sm font-bold leading-snug text-[#2A4356]">
                {travelModeLabel}
              </div>
            </div>

            <div className="rounded-xl border border-[#2A4356]/12 bg-[#FAF6EE] p-3 transition-all duration-200 hover:border-[#D48822]/40">
              <div className="text-[11px] font-semibold text-[#2A4356]/60">
                Stoppages mapped
              </div>
              <div className="font-display mt-1 text-xs sm:text-sm font-bold text-[#2A4356]">
                {resolvedPins.length} {resolvedPins.length === 1 ? "halt" : "halts"}
              </div>
            </div>

            <div className="rounded-xl border border-[#2A4356]/12 bg-[#FAF6EE] p-3 transition-all duration-200 hover:border-[#D48822]/40">
              <div className="text-[11px] font-semibold text-[#2A4356]/60">
                Landslide risk
              </div>
              <div className="mt-1.5">
                <RiskBadge level={riskLabel} />
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Stacked Stoppages + Mid-Trip Live Re-Planner */}
        <div className="lg:col-span-5 space-y-5">
          {/* Card 1: En-route stoppages & Quick Tea/Meal Halts */}
          <div className="space-y-4 rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
            <div>
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-[#D48822]" />
                <h3 className="font-display text-lg font-bold tracking-tight text-[#2A4356]">
                  Roadside Halts &amp; Tea Stops
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#2A4356]/70">
                Scenic bends, tea lounges, and border gates along your climb.
              </p>
            </div>

            {resolvedPins.length > 0 ? (
              <div className="space-y-2.5">
                {resolvedPins.map((pin, idx) => {
                  const stopMeta = getStoppageMeta(pin.type);
                  const StopIcon = stopMeta.icon;
                  return (
                    <div
                      key={`${pin.name}-${idx}`}
                      className="rounded-xl border border-[#2A4356]/12 bg-[#FAF6EE] p-3 transition-all duration-200 hover:border-[#D48822]/40 hover:bg-white"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D48822] text-[10px] font-bold text-[#FDFBF7]">
                            {idx + 1}
                          </span>
                          <span className="font-display text-xs font-bold text-[#2A4356]">{pin.name}</span>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${stopMeta.pillClass}`}
                        >
                          <StopIcon className="h-3 w-3 shrink-0" />
                          <span>{pin.type || "Stoppage"}</span>
                        </span>
                      </div>
                      {pin.note && (
                        <p className="mt-1.5 pl-7 text-[11px] leading-relaxed text-[#2A4356]/80">
                          {pin.note}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#2A4356]/20 bg-[#F6F1E7]/70 p-4 text-xs text-[#2A4356]/70">
                Halts appear once your road corridor loads.
              </div>
            )}

            {Array.isArray(hub?.food_stops) && hub.food_stops.length > 0 && (
              <div className="rounded-xl border border-[#2A4356]/12 bg-[#F6F1E7] p-3.5">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#2A4356]">
                  <Utensils className="h-3.5 w-3.5 text-[#D48822]" />
                  <span>Quick Tea &amp; Meal Halts</span>
                </div>
                <div className="space-y-2">
                  {hub.food_stops.slice(0, 2).map((f) => (
                    <div key={f.name} className="flex items-start justify-between gap-2 text-[11px]">
                      <div>
                        <div className="font-semibold text-[#2A4356]">{f.name}</div>
                        <div className="text-[#2A4356]/70">{f.note}</div>
                      </div>
                      <span className="shrink-0 font-bold text-[#2E6F40]">
                        ~{formatMoney(f.avg_cost_inr)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Card 2: Compact Mid-Trip Live Re-Planner */}
          <div className="rounded-2xl border border-[#2A4356]/14 bg-[#FAF6EE] p-5 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#D48822]" />
                <h4 className="font-display text-base font-bold text-[#2A4356]">Mid-Trip Live Re-Planner</h4>
              </div>
              <span className="rounded-full bg-[#2E6F40]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#2E6F40]">
                {lockedDayNumbers.length > 0
                  ? `Preserved: Day ${lockedDayNumbers.join(", ")} · ${remainingDays}d left`
                  : `${remainingDays} active day(s)`}
              </span>
            </div>

            <p className="mt-1 text-[11px] text-[#2A4356]/75">
              Weather turn, road slide, or crew size shift? Rework the rest of your days.
            </p>

            <form onSubmit={handleReplan} className="mt-3 space-y-2.5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <label className="sm:col-span-2 text-[11px] font-semibold text-[#2A4356]/80">
                  Disruption / Change
                  <select
                    value={disruption}
                    onChange={(e) => setDisruption(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#2A4356]/20 bg-white px-2.5 py-2 text-xs font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
                  >
                    {DISRUPTIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-[11px] font-semibold text-[#2A4356]/80">
                  Days Left
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={remainingDays}
                    onChange={(e) => setRemainingDays(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#2A4356]/20 bg-white px-2.5 py-2 text-xs font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={replanning}
                className="pothik-btn-primary w-full rounded-xl bg-[#D48822] px-3.5 py-2.5 text-xs font-bold text-[#FDFBF7] hover:bg-[#b97319] disabled:opacity-60 cursor-pointer"
              >
                {replanning ? "Recalculating Plan..." : "Recalculate Remaining Plan"}
              </button>
            </form>

            {replanError && (
              <div className="mt-2.5 rounded-xl border border-[#C0392B]/25 bg-[#C0392B]/10 p-2.5 text-[11px] text-[#C0392B]">
                {replanError}
              </div>
            )}

            {replanResult && (
              <div className="mt-3 rounded-xl border border-[#2E6F40]/25 bg-white p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#2E6F40]">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>{replanResult.action_title}</span>
                  </span>
                  <span className="text-[11px] font-semibold text-[#2A4356]">
                    +{replanResult.added_buffer_min} min ·{" "}
                    {Number(replanResult.estimated_cost_delta_inr || 0) >= 0 ? "+" : "-"}
                    {formatMoney(Math.abs(Number(replanResult.estimated_cost_delta_inr || 0)))}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#2A4356]/85">
                  {replanResult.summary}
                </p>
                <ul className="mt-2 space-y-1 text-[11px] text-[#2A4356]/80">
                  {(replanResult.adjusted_steps || []).map((st, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2E6F40]" />
                      <span>{st}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Full-Width Section: Corridors & Landslide Detours (3-Column Grid) */}
      <section className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Route className="h-5 w-5 text-[#D48822]" />
            <h3 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#2A4356]">
              Corridors &amp; Landslide Detours
            </h3>
          </div>
          <span className="text-[11px] font-medium text-[#2A4356]/60">
            Pick a route card or tap a line on the map
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {routes.map((r) => {
            const isSelected = r.id === resolvedActiveRouteId && !r.blocked;
            return (
              <div
                key={r.id}
                onClick={() => {
                  if (!r.blocked) selectRouteId?.(r.id);
                }}
                className={`flex flex-col justify-between gap-3 rounded-xl p-4 transition ${
                  r.blocked
                    ? "border border-[#C0392B]/40 bg-[#C0392B]/5"
                    : isSelected
                    ? "pothik-editorial-card border-[#2E6F40] ring-1 ring-[#2E6F40]/45 cursor-pointer"
                    : "pothik-editorial-card cursor-pointer"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-display text-sm sm:text-base font-bold leading-snug text-[#2A4356]">{r.name}</h4>
                    {r.blocked ? (
                      <span className="rounded-full bg-[#C0392B] px-2 py-0.5 text-[10px] font-semibold text-white">
                        Blocked / Landslide
                      </span>
                    ) : isSelected ? (
                      <span className="rounded-full bg-[#2E6F40] px-2 py-0.5 text-[10px] font-semibold text-[#FDFBF7]">
                        Active Route
                      </span>
                    ) : r.is_recommended ? (
                      <span className="rounded-full bg-[#2E6F40]/15 px-2 py-0.5 text-[10px] font-semibold text-[#2E6F40]">
                        Recommended Open
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#2A4356]/10 px-2 py-0.5 text-[10px] font-semibold text-[#2A4356]">
                        Alternate
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#2A4356]/75">
                    <span>
                      {r.distance_km} km · ~{r.duration_min} min · {r.slope_grade}
                    </span>
                    <RiskBadge level={r.landslide_risk} />
                  </div>

                  {r.vehicle_note && (
                    <p className="mt-2 text-[11px] leading-relaxed text-[#2A4356]/80">{r.vehicle_note}</p>
                  )}

                  {Array.isArray(r.highlights) && r.highlights.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {r.highlights.map((h) => (
                        <span
                          key={h}
                          className="rounded-full border border-amber-200/80 bg-[#FAF4E8] px-2.5 py-0.5 text-[10px] font-semibold text-[#7A4A0B]"
                        >
                          {h}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-[#2A4356]/10 pt-3">
                  {!r.blocked && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        selectRouteId?.(r.id);
                      }}
                      className={`pothik-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                        isSelected
                          ? "bg-[#2E6F40] text-[#FDFBF7] hover:bg-[#235631]"
                          : "bg-[#2A4356] text-[#FDFBF7] hover:bg-[#1f3342]"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{isSelected ? "Active" : "Use Route"}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleBlock(r.id);
                    }}
                    className="pothik-btn-soft inline-flex items-center gap-1 rounded-xl border-[#C0392B]/30 px-3 py-1.5 text-[11px] font-semibold text-[#C0392B] hover:border-[#C0392B]/60 cursor-pointer"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    <span>{r.blocked ? "Reopen" : "Simulate Block / Landslide"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: 5-Day Guide Style Sightseeing Itinerary (F05, F11) */}
      <section className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 sm:p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[#D48822]" />
              <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#2A4356]">
                Day-by-Day Sightseeing Itinerary
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#2A4356]/70">
              Check one day at a time, or lock finished days before you replan.
            </p>
          </div>

          {/* Segmented Day Filter Pills */}
          {Array.isArray(details?.day_plans) && details.day_plans.length > 0 && (
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#2A4356]/14 bg-[#FAF6EE] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
              <button
                type="button"
                onClick={() => setSelectedDayFilter("ALL")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  selectedDayFilter === "ALL"
                    ? "bg-[#2A4356] text-[#FDFBF7] shadow-sm"
                    : "text-[#2A4356]/80 hover:bg-white hover:text-[#2A4356]"
                }`}
              >
                All Days
              </button>
              {details.day_plans.map((dp) => {
                const isActiveDay = Number(selectedDayFilter) === Number(dp.day);
                return (
                  <button
                    key={`filter-${dp.day}`}
                    type="button"
                    onClick={() => setSelectedDayFilter(dp.day)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                      isActiveDay
                        ? "bg-[#2A4356] text-[#FDFBF7] shadow-sm"
                        : "text-[#2A4356]/80 hover:bg-white hover:text-[#2A4356]"
                    }`}
                  >
                    Day {dp.day}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {Array.isArray(details?.day_plans) && details.day_plans.length > 0 ? (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
            {details.day_plans
              .filter(
                (dp) => selectedDayFilter === "ALL" || Number(dp.day) === Number(selectedDayFilter)
              )
              .map((dp, idx) => {
                const isLocked = Boolean(lockedDays[dp.day]);
                const dayLabel = `Day ${String(dp.day).padStart(2, "0")}`;
                const badgeColor = isLocked
                  ? "bg-[#D48822]"
                  : DAY_BADGE_COLORS[(Number(dp.day) - 1) % DAY_BADGE_COLORS.length];

                return (
                  <article
                    key={dp.day}
                    className={`pothik-editorial-card flex flex-col justify-between overflow-hidden rounded-2xl ${
                      isLocked
                        ? "border-[#2E6F40]/45 ring-1 ring-[#2E6F40]/25"
                        : ""
                    }`}
                  >
                    <div className="p-5 pb-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-xl px-2.5 py-1 text-[11px] font-bold tracking-wide text-[#FDFBF7] ${badgeColor}`}
                          >
                            {dayLabel}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2A4356]/75">
                            <Clock className="h-3.5 w-3.5 text-[#D48822]" />
                            {dp.best_hours}
                          </span>
                        </div>
                        <RushBadge level={dp.rush_level} />
                      </div>

                      <h4 className="font-display mt-3 text-base sm:text-lg font-bold tracking-tight text-[#2A4356]">
                        {dp.title}
                      </h4>

                      <ul className="mt-3.5 space-y-2.5 text-xs sm:text-sm text-[#2A4356]/85">
                        {(dp.stops || []).map((st, sIdx) => {
                          const dotColor = isLocked
                            ? "bg-[#2E6F40]"
                            : STOP_DOT_COLORS[(idx + sIdx) % STOP_DOT_COLORS.length];
                          return (
                            <li key={sIdx} className="flex items-start gap-2.5">
                              <span
                                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dotColor}`}
                              />
                              <span className={isLocked ? "line-through opacity-65" : ""}>
                                {st}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2A4356]/12 bg-[#FAF6EE] px-5 py-3 text-xs">
                      <span className="font-medium text-[#2A4356]/70">
                        {isLocked
                          ? "Done and locked"
                          : `${(dp.stops || []).length} stops`}
                      </span>

                      <label
                        className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          isLocked
                            ? "pothik-btn-primary bg-[#2E6F40] text-[#FDFBF7]"
                            : "pothik-btn-soft text-[#2A4356]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isLocked}
                          onChange={() => toggleLockDay(dp.day)}
                          className="h-3.5 w-3.5 accent-[#2E6F40] cursor-pointer"
                        />
                        <span>{isLocked ? "Day Locked" : "Lock Completed Day"}</span>
                        {isLocked && <Lock className="h-3.5 w-3.5" />}
                      </label>
                    </div>
                  </article>
                );
              })}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-[#2A4356]/20 bg-[#F6F1E7]/70 p-5 text-xs text-[#2A4356]/70">
            Building day-by-day hill schedule for {debouncedDest}...
          </div>
        )}
      </section>

      {/* Section 3: "Where to Stay & Dine" + Local Cabs (F12, F13) */}
      <section className="space-y-5">
        <div className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 sm:p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BedDouble className="h-5 w-5 text-[#D48822]" />
                <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#2A4356]">
                  Where to Stay &amp; Dine ({details?.destination || debouncedDest})
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#2A4356]/70">
                Homestays, mountain lodges, and warm local kitchens.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#2A4356]/14 bg-[#FAF6EE] p-1">
                {DIET_FILTERS.map((diet) => (
                  <button
                    key={diet}
                    type="button"
                    onClick={() => setDietFilter(diet)}
                    aria-pressed={dietFilter === diet}
                    className="rounded-full transition-transform duration-150 hover:scale-[1.03] cursor-pointer focus:outline-none"
                  >
                    <DietBadge tag={diet} active={dietFilter === diet} />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setStayDineOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  stayDineOnly
                    ? "pothik-btn-primary bg-[#2E6F40] text-[#FDFBF7]"
                    : "pothik-btn-soft text-[#2A4356]"
                }`}
              >
                <Utensils className="h-3.5 w-3.5" />
                <span>Stay + Dine Combo Only</span>
              </button>
            </div>
          </div>

          {Array.isArray(details?.stays_and_dining) && details.stays_and_dining.length > 0 ? (
            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
              {details.stays_and_dining.map((item, idx) => {
                const stayAmt = Number(item.stay_inr || 0);
                const mealAmt = Number(item.meal_inr || 240);
                const categoryLabel = item.has_stay_and_dine
                  ? "Stay + Kitchen"
                  : stayAmt > 0
                  ? "Mountain Stay"
                  : "Local Dining";
                const priceBadge =
                  stayAmt > 0
                    ? `~${formatMoney(stayAmt)} / night`
                    : `~${formatMoney(mealAmt)} / meal`;
                const headerGradient = STAY_GRADIENTS[idx % STAY_GRADIENTS.length];

                return (
                  <article
                    key={`${item.name}-${idx}`}
                    className="pothik-editorial-card flex flex-col overflow-hidden rounded-2xl"
                  >
                    <div
                      className={`relative h-36 overflow-hidden p-5 flex flex-col justify-between text-white ${headerGradient}`}
                    >
                      {/* Subtle Himalayan terrace silhouette watermark */}
                      <svg
                        viewBox="0 0 220 90"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full opacity-15"
                      >
                        <path d="M0,75 L55,28 L105,64 L165,18 L220,58 L220,90 L0,90 Z" fill="#FDFBF7" />
                      </svg>

                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span className="rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                          {categoryLabel}
                        </span>
                        <span className="shrink-0 rounded-full bg-[#D48822] px-2.5 py-0.5 text-[11px] font-bold text-[#FDFBF7] shadow-sm">
                          {priceBadge}
                        </span>
                      </div>

                      <div className="relative z-10">
                        <h4 className="font-display text-lg font-bold leading-snug text-white">
                          {item.name}
                        </h4>
                        <p className="mt-0.5 text-[11px] text-white/80">
                          {details?.destination || debouncedDest} Hill Belt
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between text-xs">
                      <div className="p-5 pb-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#2A4356]">
                            Avg Meal: ~<span className="font-display font-bold">{formatMoney(mealAmt)}</span>
                          </span>
                          {item.within_budget && (
                            <span className="rounded-full bg-[#2E6F40]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#2E6F40]">
                              Within Budget
                            </span>
                          )}
                        </div>

                        <p className="mt-2.5 leading-relaxed text-[#2A4356]/80">
                          {humanizeStayNote(item.note, stayAmt, item.has_stay_and_dine)}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {(item.diet_tags || []).map((tag) => (
                            <DietBadge key={tag} tag={tag} />
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[#2A4356]/12 bg-[#FAF6EE] px-5 py-3">
                        {item.has_stay_and_dine ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2E6F40]/25 bg-[#2E6F40] px-3 py-1 text-[11px] font-bold text-[#FDFBF7]">
                            <BedDouble className="h-3.5 w-3.5" />
                            <Utensils className="h-3 w-3" />
                            <span>Stay + Dine Combo</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2A4356]/15 bg-white px-3 py-1 text-[11px] font-semibold text-[#2A4356]/80">
                            {stayAmt > 0 ? (
                              <BedDouble className="h-3.5 w-3.5 text-[#D48822]" />
                            ) : (
                              <Utensils className="h-3.5 w-3.5 text-[#D48822]" />
                            )}
                            <span>{stayAmt > 0 ? "Quiet Hill Stay" : "Local Kitchen"}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-[#2A4356]/20 bg-[#F6F1E7]/70 p-5 text-xs text-[#2A4356]/70">
              No places match this diet filter. Tap All to see every stay and kitchen.
            </div>
          )}
        </div>

        {/* Compact Local Shared Sumo & Hill Cab Directory */}
        <div className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Car className="h-5 w-5 text-[#D48822]" />
                <h3 className="font-display text-base font-bold tracking-tight text-[#2A4356]">
                  Local Shared Sumo &amp; Hill Cab Directory
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#2A4356]/70">
                Typical shared jeep seat and private cab rates around {debouncedDest}.
              </p>
            </div>
            <span className="rounded-full border border-[#2A4356]/14 bg-[#F6F1E7] px-3 py-1 text-[11px] font-semibold text-[#2A4356]/80">
              {currency} Fare Guide
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cabStands.map((c) => (
              <div
                key={c.stand}
                className="pothik-editorial-card rounded-xl bg-[#FAF6EE] p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-display font-bold text-[#2A4356]">{c.stand}</div>
                  <span className="shrink-0 rounded-full bg-[#2E6F40]/12 px-2 py-0.5 text-[10px] font-bold text-[#2E6F40]">
                    ~{formatFareBand(c.approx_fare_inr, formatMoney)}
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-semibold text-[#D48822]">{c.mode}</div>
                {c.note && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#2A4356]/80">{c.note}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
