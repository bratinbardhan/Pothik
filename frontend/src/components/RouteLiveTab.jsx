import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Route,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  Utensils,
  BedDouble,
  Car,
  CheckCircle2,
  Ban,
  Clock,
  Calendar,
  Lock,
  Wallet,
  ArrowRight,
  Compass,
  MapPin,
  ExternalLink,
  X,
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

function isCoord(lat, lng) {
  if (lat === null || lat === undefined || lat === "" || typeof lat === "boolean") return false;
  if (lng === null || lng === undefined || lng === "" || typeof lng === "boolean") return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    Math.abs(nLat) <= 90 &&
    Math.abs(nLng) <= 180
  );
}

function humanizeStayNote(rawNote, stayAmt = 0, hasCombo = false) {
  const trimmed = String(rawNote || "").trim();
  const lower = trimmed.toLowerCase();
  if (!trimmed || lower.includes("verified regional") || lower.includes("from regional seed")) {
    if (lower.includes("dining stop") || (!hasCombo && stayAmt <= 0)) {
      return "Local kitchen known for hot plates, momos, and fresh hill tea.";
    }
    return hasCombo
      ? "Homestay rooms with hot home-cooked meals on site."
      : "Warm mountain stay close to the main bazaar.";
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
  liveLocation = null,
  originCoords = null,
  destCoords = null,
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
  const resolvedInitialOrigin =
    propOrigin || liveLocation?.city || defaultOrigin || members?.[0]?.origin || "Siliguri";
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
  const [focusedStay, setFocusedStay] = useState(null);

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
  const logisticsSeqRef = useRef(0);
  const initialLogisticsMountedRef = useRef(false);

  const originChoices = useMemo(() => {
    const list = [...ORIGINS];
    const extras = [localOrigin, resolvedInitialOrigin, liveLocation?.city].filter(Boolean);
    extras.forEach((item) => {
      const clean = String(item).trim();
      if (clean && !list.some((o) => o.toLowerCase() === clean.toLowerCase())) {
        list.unshift(clean);
      }
    });
    return list;
  }, [localOrigin, resolvedInitialOrigin, liveLocation?.city]);

  function resolveOrigCoords(targetOrigin) {
    const clean = String(targetOrigin || "").trim().toLowerCase();
    const matchesAppOrigin =
      !clean ||
      clean === String(resolvedInitialOrigin || "").trim().toLowerCase() ||
      clean === String(liveLocation?.city || "").trim().toLowerCase() ||
      clean === String(liveLocation?.locality || "").trim().toLowerCase();
    if (!matchesAppOrigin) return { lat: null, lng: null };
    const lat = originCoords?.lat ?? liveLocation?.lat ?? null;
    const lng = originCoords?.lng ?? liveLocation?.lng ?? null;
    return isCoord(lat, lng) ? { lat: Number(lat), lng: Number(lng) } : { lat: null, lng: null };
  }

  function resolveDestCoords(targetDest) {
    const clean = String(targetDest || "").trim().toLowerCase();
    const matchesAppDest =
      !clean ||
      clean === String(resolvedDestProp || "").trim().toLowerCase();
    if (!matchesAppDest) return { lat: null, lng: null };
    const lat = destCoords?.lat ?? selectedOption?.lat ?? null;
    const lng = destCoords?.lng ?? selectedOption?.lng ?? null;
    return isCoord(lat, lng) ? { lat: Number(lat), lng: Number(lng) } : { lat: null, lng: null };
  }

  const activeOrigCoordPair = resolveOrigCoords(localOrigin);
  const activeDestCoordPair = resolveDestCoords(debouncedDest);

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
      setFocusedStay(null);
      setLockedDays({});
      setSelectedDayFilter("ALL");
      setReplanResult(null);
    }
  }, [resolvedDestProp]);

  useEffect(() => {
    setFocusedStay(null);
  }, [selectedOption?.destination_name, debouncedDest]);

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
    const matchesPreloaded =
      !initialLogisticsMountedRef.current &&
      itineraryDetails &&
      dietFilter === "All" &&
      !stayDineOnly &&
      String(itineraryDetails.origin || "").toLowerCase() === localOrigin.toLowerCase() &&
      String(itineraryDetails.destination || "").toLowerCase() === debouncedDest.toLowerCase() &&
      Number(itineraryDetails.days) === safeDays;

    initialLogisticsMountedRef.current = true;
    if (matchesPreloaded) {
      return undefined;
    }

    let cancelled = false;
    const seq = ++logisticsSeqRef.current;

    async function loadLogistics() {
      try {
        const res = await getItineraryDetails({
          origin: localOrigin,
          destination: debouncedDest,
          days: safeDays,
          budget_inr: resolvedBudgetInr,
          food_pref: dietFilter,
          stay_and_dine_only: stayDineOnly,
          travelers: safeTravelers,
          ...(isCoord(activeOrigCoordPair.lat, activeOrigCoordPair.lng)
            ? { origin_lat: activeOrigCoordPair.lat, origin_lng: activeOrigCoordPair.lng }
            : {}),
          ...(isCoord(activeDestCoordPair.lat, activeDestCoordPair.lng)
            ? { dest_lat: activeDestCoordPair.lat, dest_lng: activeDestCoordPair.lng }
            : {}),
        });
        if (cancelled || seq !== logisticsSeqRef.current) return;
        setDetails(res);
        onEnroutePinsChange?.(res?.enroute_pins || []);
        onItineraryDetailsChange?.(res || null);
      } catch {
        // Keep existing corridor and logistics state if refresh fails
      }
    }

    loadLogistics();
    return () => {
      cancelled = true;
    };
  }, [
    localOrigin,
    debouncedDest,
    safeDays,
    safeTravelers,
    resolvedBudgetInr,
    dietFilter,
    stayDineOnly,
    activeOrigCoordPair.lat,
    activeOrigCoordPair.lng,
    activeDestCoordPair.lat,
    activeDestCoordPair.lng,
  ]);

  async function fetchCorridors(
    targetOrigin = localOrigin,
    targetDest = debouncedDest,
    blockCorridor = blockedId
  ) {
    const seq = ++corridorSeqRef.current;
    const oCoords = resolveOrigCoords(targetOrigin);
    const dCoords = resolveDestCoords(targetDest);
    setLoadingRoutes(true);
    setRouteError("");
    try {
      const [planRes, hubRes] = await Promise.all([
        planCorridorRoutes({
          origin: targetOrigin || liveLocation?.city || "Siliguri",
          origin_lat: oCoords.lat,
          origin_lng: oCoords.lng,
          destination: targetDest || selectedOption?.destination_name || "Darjeeling",
          dest_lat: dCoords.lat,
          dest_lng: dCoords.lng,
          blocked_corridor_id: blockCorridor,
        }),
        getEnrouteHub(targetDest, dCoords.lat, dCoords.lng),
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
    const hasMatchingPlan =
      routePlan &&
      Array.isArray(routePlan.routes) &&
      routePlan.routes.length > 0 &&
      !blockedId &&
      String(routePlan.origin || "").toLowerCase() === localOrigin.toLowerCase() &&
      String(routePlan.destination || "").toLowerCase() === debouncedDest.toLowerCase();

    if (hasMatchingPlan) {
      let cancelled = false;
      getEnrouteHub(debouncedDest, activeDestCoordPair.lat, activeDestCoordPair.lng)
        .then((hubRes) => {
          if (!cancelled && hubRes) setHub(hubRes);
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }

    fetchCorridors(localOrigin, debouncedDest, blockedId);
    return undefined;
  }, [
    localOrigin,
    debouncedDest,
    blockedId,
    activeOrigCoordPair.lat,
    activeOrigCoordPair.lng,
    activeDestCoordPair.lat,
    activeDestCoordPair.lng,
  ]);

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
      <section className="rounded-xl border border-[#2A4356]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9A5B0E]">
              <Compass className="h-3.5 w-3.5 text-[#D48822]" />
              <span>Hill Corridor &amp; Itinerary</span>
            </div>
            <h2 className="font-display mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#2A4356]">
              Your journey at a glance
            </h2>
            <p className="mt-1 text-sm text-[#2A4356]/70 tabular-nums">
              {localOrigin} to {debouncedDest} · {safeDays}-day road plan
            </p>
          </div>

          <button
            type="button"
            onClick={() => onGoToTab?.("budget")}
            className="group inline-flex items-center gap-2 rounded-lg bg-[#2A4356] px-4 py-2 text-xs sm:text-sm font-semibold text-[#FDFBF7] transition-colors duration-200 hover:bg-[#1e3242] cursor-pointer"
          >
            <Wallet className="h-4 w-4 text-[#D48822]" />
            <span>Jump to Budget &amp; Split</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>

        {/* Inline Corridor Origin / Destination Selector */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#2A4356]/10 pt-4 sm:grid-cols-12 sm:items-end">
          <label className="sm:col-span-4 text-xs font-medium text-[#2A4356]/80">
            Starting hub
            <select
              value={localOrigin}
              onChange={(e) => {
                setBlockedId(null);
                setLocalOrigin(e.target.value);
              }}
              className="mt-1 w-full rounded-lg border border-[#2A4356]/15 bg-[#F7F3EA]/55 px-3 py-2 text-sm font-medium text-[#2A4356] transition-colors duration-200 focus:border-[#D48822] focus:bg-white focus:outline-none"
            >
              {originChoices.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </label>

          <label className="sm:col-span-5 text-xs font-medium text-[#2A4356]/80">
            Destination
            <input
              type="text"
              list="pothik-hubs"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#2A4356]/15 bg-[#F7F3EA]/55 px-3 py-2 text-sm font-medium text-[#2A4356] transition-colors duration-200 focus:border-[#D48822] focus:bg-white focus:outline-none"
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
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#2A4356]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#2A4356] transition-colors duration-200 hover:border-[#2A4356]/30 hover:bg-[#F7F3EA] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#D48822] ${loadingRoutes ? "animate-spin" : ""}`}
              />
              <span>Refresh Corridors</span>
            </button>
          </div>
        </div>

        {routePlan?.detour_notice && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-r-lg border-l-2 border-[#C0392B] bg-[#C0392B]/[0.05] px-3.5 py-2.5 text-xs text-[#C0392B] tabular-nums">
            <span className="font-semibold">{routePlan.detour_notice}</span>
            <button
              type="button"
              onClick={handleClearBlock}
              className="shrink-0 rounded-md bg-[#C0392B] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors duration-200 hover:bg-[#a33024] cursor-pointer"
            >
              Clear Block
            </button>
          </div>
        )}

        {routeError && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#C0392B]/25 bg-[#C0392B]/5 p-3 text-xs text-[#C0392B]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{routeError}</span>
          </div>
        )}
      </section>

      {/* Regional Safety Alerts Strip */}
      {hasAlerts && (
        <section
          className={`grid grid-cols-1 gap-4 ${
            details?.wb_sk_alert?.active && details?.return_buffer_alert?.active
              ? "lg:grid-cols-2"
              : ""
          }`}
        >
          {details?.wb_sk_alert?.active && (
            <div className="rounded-xl border border-[#C0392B]/25 bg-[#F7F3EA] p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#C0392B]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#C0392B]" />
                <span>{details.wb_sk_alert.title}</span>
              </div>
              <p className="mt-1.5 leading-relaxed text-[#2A4356]">
                {details.wb_sk_alert.message}
              </p>
            </div>
          )}

          {details?.return_buffer_alert?.active && (
            <div className="rounded-xl border border-[#D48822]/30 bg-[#F7F3EA] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-[#2A4356]">
                  <Clock className="h-4 w-4 shrink-0 text-[#D48822]" />
                  <span>{details.return_buffer_alert.title}</span>
                </div>
                <span className="text-[11px] font-semibold text-[#9A5B0E] tabular-nums">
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
        {/* Left Panel: Route Overview, Live Map & Hairline Route Facts */}
        <div className="lg:col-span-7 rounded-xl border border-[#2A4356]/12 bg-white p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Route className="h-4 w-4 text-[#D48822]" />
                <h3 className="font-display text-lg font-bold tracking-tight text-[#2A4356]">
                  Route overview
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#2A4356]/65">
                {localOrigin} to {debouncedDest} · road alignment &amp; roadside halts
              </p>
            </div>
            {activeRoute && (
              <span className="text-xs font-semibold text-[#2E6F40] tabular-nums">
                {activeRoute.distance_km} km · ~{activeRoute.duration_min} min
              </span>
            )}
          </div>

          {focusedStay && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2E6F40]/25 bg-[#F7F3EA] px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#2E6F40]">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>Viewing stay: {focusedStay.name}</span>
              </span>
              <button
                type="button"
                onClick={() => setFocusedStay(null)}
                className="inline-flex items-center gap-1 rounded-md border border-[#2A4356]/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2A4356] transition-colors hover:border-[#2A4356]/35 cursor-pointer"
              >
                <X className="h-3 w-3" />
                <span>Reset to full route</span>
              </button>
            </div>
          )}

          <div id="route-map-container" className="mt-4 h-[360px] sm:h-[400px] w-full">
            <PothikMap
              options={tripOptions}
              selectedOption={selectedOption}
              onSelectOption={onSelectOption}
              routePlan={routePlan}
              routes={routes}
              activeRouteId={resolvedActiveRouteId}
              onSelectRouteId={selectRouteId}
              enroutePins={resolvedPins}
              liveLocation={liveLocation}
              focusedStay={focusedStay}
              meetupResult={meetupResult}
              activeSos={activeSos}
            />
          </div>

          {/* Clean Hairline-Divided Route Facts Strip */}
          <div className="mt-4 grid grid-cols-2 divide-y divide-[#2A4356]/10 rounded-lg border border-[#2A4356]/10 bg-[#F7F3EA]/65 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-3">
              <div className="text-[11px] font-medium text-[#2A4356]/60">
                Active corridor
              </div>
              <div className="font-display mt-1 text-xs sm:text-sm font-bold leading-snug text-[#2A4356]">
                {activeRoute?.name || `${localOrigin} – ${debouncedDest}`}
              </div>
            </div>

            <div className="p-3">
              <div className="text-[11px] font-medium text-[#2A4356]/60">
                Suggested vehicle
              </div>
              <div className="font-display mt-1 text-xs sm:text-sm font-bold leading-snug text-[#2A4356]">
                {travelModeLabel}
              </div>
            </div>

            <div className="p-3">
              <div className="text-[11px] font-medium text-[#2A4356]/60">
                Halts along way
              </div>
              <div className="font-display mt-1 text-xs sm:text-sm font-bold text-[#2A4356] tabular-nums">
                {resolvedPins.length} {resolvedPins.length === 1 ? "halt" : "halts"}
              </div>
            </div>

            <div className="p-3">
              <div className="text-[11px] font-medium text-[#2A4356]/60">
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
          {/* Card 1: Roadside Halts & Tea Stops */}
          <div className="rounded-xl border border-[#2A4356]/12 bg-white p-5">
            <div className="pb-3 border-b border-[#2A4356]/10">
              <h3 className="font-display text-lg font-bold tracking-tight text-[#2A4356]">
                Roadside Halts &amp; Tea Stops
              </h3>
              <p className="mt-0.5 text-xs text-[#2A4356]/65">
                Scenic bends, momo stalls, and checkposts along your climb.
              </p>
            </div>

            {resolvedPins.length > 0 ? (
              <div className="divide-y divide-[#2A4356]/10">
                {resolvedPins.map((pin, idx) => (
                  <div key={`${pin.name}-${idx}`} className="py-3 first:pt-3 last:pb-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-[11px] font-bold text-[#D48822] tabular-nums">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="font-display text-sm font-bold text-[#2A4356]">
                          {pin.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-[#2A4356]/55">
                        {pin.type || "Stop"}
                      </span>
                    </div>
                    {pin.note && (
                      <p className="mt-1 pl-6 text-xs leading-relaxed text-[#2A4356]/75">
                        {pin.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-dashed border-[#2A4356]/20 bg-[#F7F3EA]/70 p-4 text-xs text-[#2A4356]/70">
                Halts load automatically once a road corridor is chosen.
              </div>
            )}

            {Array.isArray(hub?.food_stops) && hub.food_stops.length > 0 && (
              <div className="mt-4 border-t border-[#2A4356]/10 pt-3.5">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#2A4356]">
                  <Utensils className="h-3.5 w-3.5 text-[#D48822]" />
                  <span>Quick Tea &amp; Meal Halts</span>
                </div>
                <div className="divide-y divide-[#2A4356]/10">
                  {hub.food_stops.slice(0, 2).map((f) => (
                    <div key={f.name} className="flex items-start justify-between gap-2 py-2 text-xs">
                      <div>
                        <div className="font-semibold text-[#2A4356]">{f.name}</div>
                        <div className="text-[#2A4356]/70">{f.note}</div>
                      </div>
                      <span className="shrink-0 font-semibold text-[#2E6F40] tabular-nums">
                        ~{formatMoney(f.avg_cost_inr)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Card 2: Compact Mid-Trip Live Re-Planner */}
          <div className="rounded-xl border border-[#2A4356]/12 bg-[#F7F3EA] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-display text-base font-bold text-[#2A4356]">
                Mid-Trip Live Re-Planner
              </h4>
              <span className="text-[11px] font-semibold text-[#2E6F40] tabular-nums">
                {lockedDayNumbers.length > 0
                  ? `Kept: Day ${lockedDayNumbers.join(", ")} · ${remainingDays}d left`
                  : `${remainingDays} active day(s)`}
              </span>
            </div>

            <p className="mt-1 text-xs text-[#2A4356]/75">
              Weather turn, road slide, or crew size shift? Rework your remaining days.
            </p>

            <form onSubmit={handleReplan} className="mt-3 space-y-2.5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <label className="sm:col-span-2 text-xs font-medium text-[#2A4356]/80">
                  What changed
                  <select
                    value={disruption}
                    onChange={(e) => setDisruption(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#2A4356]/15 bg-white px-2.5 py-2 text-xs font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
                  >
                    {DISRUPTIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-medium text-[#2A4356]/80">
                  Days left
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={remainingDays}
                    onChange={(e) => setRemainingDays(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#2A4356]/15 bg-white px-2.5 py-2 text-xs font-medium text-[#2A4356] tabular-nums focus:border-[#D48822] focus:outline-none"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={replanning}
                className="w-full rounded-lg bg-[#D48822] px-3.5 py-2 text-xs font-semibold text-[#FDFBF7] transition-colors duration-200 hover:bg-[#b8731a] disabled:opacity-60 cursor-pointer"
              >
                {replanning ? "Recalculating Plan..." : "Recalculate Remaining Plan"}
              </button>
            </form>

            {replanError && (
              <div className="mt-2.5 rounded-lg border border-[#C0392B]/25 bg-white p-2.5 text-xs text-[#C0392B]">
                {replanError}
              </div>
            )}

            {replanResult && (
              <div className="mt-3 rounded-r-lg border-l-2 border-[#2E6F40] bg-white p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#2E6F40]">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>{replanResult.action_title}</span>
                  </span>
                  <span className="text-[11px] font-semibold text-[#2A4356] tabular-nums">
                    +{replanResult.added_buffer_min} min ·{" "}
                    {Number(replanResult.estimated_cost_delta_inr || 0) >= 0 ? "+" : "-"}
                    {formatMoney(Math.abs(Number(replanResult.estimated_cost_delta_inr || 0)))}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#2A4356]/80">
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
      <section className="rounded-xl border border-[#2A4356]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold tracking-tight text-[#2A4356]">
              Corridors &amp; Landslide Detours
            </h3>
            <p className="mt-0.5 text-xs text-[#2A4356]/65">
              Compare primary hill highways and bypasses, or test a road closure.
            </p>
          </div>
          <span className="text-xs font-medium text-[#2A4356]/55">
            Click any card or line on the map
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
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors duration-200 ${
                  r.blocked
                    ? "border-[#C0392B]/35 bg-[#C0392B]/[0.03]"
                    : isSelected
                    ? "border-[#2E6F40] bg-white ring-1 ring-[#2E6F40]/30 cursor-pointer"
                    : "border-[#2A4356]/12 bg-white hover:border-[#2A4356]/30 cursor-pointer"
                }`}
              >
                <div>
                  {/* Single Clear Status Indicator */}
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    {r.blocked ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#C0392B]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#C0392B]" aria-hidden="true" />
                        Blocked / Landslide
                      </span>
                    ) : isSelected ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2E6F40]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2E6F40]" aria-hidden="true" />
                        Selected Route
                      </span>
                    ) : r.is_recommended ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9A5B0E]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#D48822]" aria-hidden="true" />
                        Recommended
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#2A4356]/60">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#2A4356]/35" aria-hidden="true" />
                        Alternate
                      </span>
                    )}
                    <RiskBadge level={r.landslide_risk} />
                  </div>

                  <h4 className="font-display text-base font-bold leading-snug text-[#2A4356]">
                    {r.name}
                  </h4>

                  <p className="mt-1 text-xs font-medium text-[#2A4356]/70 tabular-nums">
                    {r.distance_km} km · ~{r.duration_min} min · {r.slope_grade}
                  </p>

                  {r.vehicle_note && (
                    <p className="mt-2.5 text-xs leading-relaxed text-[#2A4356]/80">
                      {r.vehicle_note}
                    </p>
                  )}

                  {Array.isArray(r.highlights) && r.highlights.length > 0 && (
                    <p className="mt-2 text-[11px] text-[#2A4356]/60">
                      Via: {r.highlights.join(" · ")}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2A4356]/10 pt-3">
                  {!r.blocked ? (
                    isSelected ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E6F40]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>On your map</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          selectRouteId?.(r.id);
                        }}
                        className="rounded-lg bg-[#2A4356] px-3 py-1.5 text-[11px] font-semibold text-[#FDFBF7] transition-colors duration-200 hover:bg-[#1e3242] cursor-pointer"
                      >
                        Use Route
                      </button>
                    )
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleBlock(r.id);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C0392B]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#C0392B] transition-colors duration-200 hover:border-[#C0392B]/50 hover:bg-[#C0392B]/[0.05] cursor-pointer"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    <span>{r.blocked ? "Reopen" : "Simulate Block"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Day-by-Day Sightseeing Itinerary */}
      <section className="rounded-xl border border-[#2A4356]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2A4356]/10 pb-0">
          <div className="pb-3.5">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#D48822]" />
              <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#2A4356]">
                Day-by-Day Sightseeing Itinerary
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#2A4356]/65">
              Focus on one day at a time, or lock finished days before replanning.
            </p>
          </div>

          {/* Clean Underline Day Tabs */}
          {Array.isArray(details?.day_plans) && details.day_plans.length > 0 && (
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setSelectedDayFilter("ALL")}
                className={`-mb-px border-b-2 pb-3 text-xs transition-colors duration-200 cursor-pointer ${
                  selectedDayFilter === "ALL"
                    ? "border-[#D48822] font-semibold text-[#2A4356]"
                    : "border-transparent font-medium text-[#2A4356]/60 hover:text-[#2A4356]"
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
                    className={`-mb-px border-b-2 pb-3 text-xs tabular-nums transition-colors duration-200 cursor-pointer ${
                      isActiveDay
                        ? "border-[#D48822] font-semibold text-[#2A4356]"
                        : "border-transparent font-medium text-[#2A4356]/60 hover:text-[#2A4356]"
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
              .map((dp) => {
                const isLocked = Boolean(lockedDays[dp.day]);
                const dayLabel = `Day ${String(dp.day).padStart(2, "0")}`;

                return (
                  <article
                    key={dp.day}
                    className={`flex flex-col justify-between overflow-hidden rounded-xl border bg-white transition-colors duration-200 ${
                      isLocked
                        ? "border-[#2E6F40]/45"
                        : "border-[#2A4356]/12 hover:border-[#2A4356]/30"
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A4356]/10 bg-[#F7F3EA] px-5 py-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                          <span className="font-display font-bold text-[#2A4356]">
                            {dayLabel}
                          </span>
                          <span className="text-[#2A4356]/35">·</span>
                          <span className="font-medium text-[#2A4356]/75">{dp.best_hours}</span>
                        </div>
                        <RushBadge level={dp.rush_level} />
                      </div>

                      <div className="p-5">
                        <h4 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#2A4356]">
                          {dp.title}
                        </h4>

                        <ul className="mt-3 space-y-2 text-xs sm:text-sm text-[#2A4356]/85">
                          {(dp.stops || []).map((st, sIdx) => (
                            <li key={sIdx} className="flex items-start gap-2.5">
                              <span
                                className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                                  isLocked ? "bg-[#2E6F40]" : "bg-[#D48822]"
                                }`}
                                aria-hidden="true"
                              />
                              <span className={isLocked ? "line-through opacity-60" : ""}>
                                {st}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2A4356]/10 bg-[#F7F3EA]/55 px-5 py-3 text-xs">
                      <span className="font-medium text-[#2A4356]/65 tabular-nums">
                        {isLocked ? "Done and locked" : `${(dp.stops || []).length} stops`}
                      </span>

                      <label
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                          isLocked
                            ? "border-[#2E6F40] bg-[#2E6F40] text-white"
                            : "border-[#2A4356]/15 bg-white text-[#2A4356] hover:border-[#2A4356]/30"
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
          <div className="mt-4 rounded-lg border border-dashed border-[#2A4356]/20 bg-[#F7F3EA]/70 p-5 text-xs text-[#2A4356]/70">
            Loading daily stops for {debouncedDest}...
          </div>
        )}
      </section>

      {/* Section 3: Where to Stay & Dine + Local Cabs */}
      <section className="space-y-5">
        <div className="rounded-xl border border-[#2A4356]/12 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BedDouble className="h-4 w-4 text-[#D48822]" />
                <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#2A4356]">
                  Where to Stay &amp; Dine ({details?.destination || debouncedDest})
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#2A4356]/65">
                Homestays, hill lodges, and local kitchens around town.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Diet filter">
                {DIET_FILTERS.map((diet) => (
                  <button
                    key={diet}
                    type="button"
                    onClick={() => setDietFilter(diet)}
                    aria-pressed={dietFilter === diet}
                    className="rounded-md cursor-pointer focus:outline-none"
                  >
                    <DietBadge tag={diet} active={dietFilter === diet} />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setStayDineOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-medium transition-colors duration-200 cursor-pointer ${
                  stayDineOnly
                    ? "border-[#2E6F40] bg-[#2E6F40] text-white font-semibold"
                    : "border-[#2A4356]/15 bg-white text-[#2A4356] hover:border-[#2A4356]/30 hover:bg-[#F7F3EA]"
                }`}
              >
                <Utensils className="h-3.5 w-3.5" />
                <span>Stay + Dine Combo Only</span>
              </button>
            </div>
          </div>

          {(() => {
            const staysList =
              Array.isArray(details?.stays_and_dining) && details.stays_and_dining.length > 0
                ? details.stays_and_dining
                : Array.isArray(details?.stays)
                ? details.stays
                : [];
            return staysList.length > 0 ? (
            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
              {staysList.map((item, idx) => {
                const stayAmt = Number(item.stay_inr || item.per_night_inr || 0);
                const mealAmt = Number(item.meal_inr || 240);
                const hasPin = isCoord(item.lat, item.lng);
                const isFocused =
                  focusedStay &&
                  focusedStay.name === item.name &&
                  Number(focusedStay.lat) === Number(item.lat);
                const categoryLabel = item.has_stay_and_dine
                  ? "Stay + Kitchen"
                  : stayAmt > 0
                  ? "Mountain Stay"
                  : "Local Dining";
                const rateText =
                  stayAmt > 0
                    ? `${formatMoney(stayAmt)} / night`
                    : `${formatMoney(mealAmt)} / meal`;

                return (
                  <article
                    key={`${item.name}-${idx}`}
                    className={`flex flex-col justify-between overflow-hidden rounded-xl border bg-white transition-colors duration-200 ${
                      isFocused
                        ? "border-[#2E6F40] ring-1 ring-[#2E6F40]/40"
                        : "border-[#2A4356]/12 hover:border-[#2A4356]/30"
                    }`}
                  >
                    <div>
                      {/* Warm Paper Header Bar */}
                      <div className="border-b border-[#2A4356]/10 bg-[#F7F3EA] px-5 py-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2A4356]/60">
                            {categoryLabel}
                          </span>
                          {item.within_budget && (
                            <span className="text-[11px] font-semibold text-[#2E6F40]">
                              Within budget
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-baseline justify-between gap-3">
                          <h4 className="font-display text-base sm:text-lg font-bold leading-snug text-[#2A4356]">
                            {item.name}
                          </h4>
                          <span className="shrink-0 font-display text-sm font-bold text-[#2A4356] tabular-nums">
                            {rateText}
                          </span>
                        </div>
                      </div>

                      {/* Clean White Body */}
                      <div className="p-5 text-xs">
                        <div className="font-medium text-[#2A4356]/75 tabular-nums">
                          Avg meal: ~<span className="font-semibold text-[#2A4356]">{formatMoney(mealAmt)}</span>
                        </div>

                        <p className="mt-2 leading-relaxed text-[#2A4356]/80">
                          {humanizeStayNote(item.note, stayAmt, item.has_stay_and_dine)}
                        </p>

                        <div className="mt-3.5 flex flex-wrap gap-1.5">
                          {(item.diet_tags || []).map((tag) => (
                            <DietBadge key={tag} tag={tag} />
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Hairline Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2A4356]/10 px-5 py-3 text-xs">
                      {item.has_stay_and_dine ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#2E6F40]">
                          <BedDouble className="h-3.5 w-3.5" />
                          <Utensils className="h-3 w-3" />
                          <span>Stay + Dine</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#2A4356]/75">
                          {stayAmt > 0 ? (
                            <BedDouble className="h-3.5 w-3.5 text-[#D48822]" />
                          ) : (
                            <Utensils className="h-3.5 w-3.5 text-[#D48822]" />
                          )}
                          <span>{stayAmt > 0 ? "Quiet Hill Stay" : "Local Kitchen"}</span>
                        </span>
                      )}

                      {hasPin && (
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedStay(item);
                              document
                                .getElementById("route-map-container")
                                ?.scrollIntoView({ behavior: "smooth", block: "center" });
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#2E6F40]/30 bg-[#2E6F40]/8 px-2.5 py-1 text-[11px] font-semibold text-[#2E6F40] transition-colors hover:bg-[#2E6F40] hover:text-white cursor-pointer"
                          >
                            <MapPin className="h-3 w-3" />
                            <span>Show on Map</span>
                          </button>
                          <a
                            href={`https://maps.google.com/?q=${Number(item.lat)},${Number(item.lng)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2A4356] underline underline-offset-2 transition-colors hover:text-[#D48822]"
                          >
                            <span>Google Maps</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            ) : (
            <div className="mt-4 rounded-lg border border-dashed border-[#2A4356]/20 bg-[#F7F3EA]/70 p-5 text-xs text-[#2A4356]/70">
              No places match this diet filter. Select All to show every stay and kitchen.
            </div>
            );
          })()}
        </div>

        {/* Compact Local Shared Sumo & Hill Cab Directory */}
        <div className="rounded-xl border border-[#2A4356]/12 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Car className="h-4 w-4 text-[#D48822]" />
                <h3 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#2A4356]">
                  Local Shared Sumo &amp; Hill Cab Directory
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#2A4356]/65">
                Typical shared jeep seat and private cab fares around {debouncedDest}.
              </p>
            </div>
            <span className="text-xs font-medium text-[#2A4356]/60">
              Rates in {currency}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cabStands.map((c) => (
              <div
                key={c.stand}
                className="rounded-lg border border-[#2A4356]/12 bg-[#F7F3EA]/60 p-4 text-xs transition-colors duration-200 hover:border-[#2A4356]/30"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="font-display font-bold text-[#2A4356]">{c.stand}</div>
                  <span className="shrink-0 font-semibold text-[#2E6F40] tabular-nums">
                    ~{formatFareBand(c.approx_fare_inr, formatMoney)}
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-semibold text-[#9A5B0E]">{c.mode}</div>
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
