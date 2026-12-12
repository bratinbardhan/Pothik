import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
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
  Check,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import PothikMap from "./PothikMap";
import HimalayanTerrain3D from "./HimalayanTerrain3D";
import PothikSelect from "./PothikSelect";
import { DietBadge, RushBadge, RiskBadge } from "./SemanticBadges";
import { planCorridorRoutes, getEnrouteHub, replanMidTrip, getItineraryDetails } from "../api";
import { usePreferences } from "../context/PreferencesContext";
import {
  TopoContourCorner,
  TeaLeafCorner,
  BotanicalDivider,
  FieldCoordStamp,
} from "./NatureAccents";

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
const DISRUPTION_OPTIONS = [
  {
    value: "Landslide / Roadblock",
    label: "Landslide / Roadblock",
    sublabel: "Switch to open hill corridor",
  },
  {
    value: "Heavy Rain / Dense Fog",
    label: "Heavy Rain / Dense Fog",
    sublabel: "Move to sheltered tea & heritage spots",
  },
  {
    value: "Group Fatigue / Senior Comfort",
    label: "Group Fatigue / Senior Comfort",
    sublabel: "Slow pace & add midday rest",
  },
  {
    value: "Budget Tightened",
    label: "Budget Tightened",
    sublabel: "Trim remaining stay & cab spend",
  },
  {
    value: "Pace Extension / Extra Sightseeing",
    label: "Extra Time / Upgrade Pace",
    sublabel: "Add scenic viewpoints & local gems",
  },
];

const REPLAN_ADJUSTMENTS = [
  { id: "indoor_swap", label: "Swap outdoor spots to indoor cafes & monasteries" },
  { id: "reroute_safest", label: "Switch to lowest-risk open corridor" },
  { id: "slower_pace", label: "Slower hill-safe pacing (2 stops/day)" },
  { id: "trim_budget", label: "Trim remaining budget (~20%)" },
  { id: "must_see_only", label: "Keep only top must-see highlights" },
];

const DEFAULT_ADJUSTMENTS_BY_DISRUPTION = {
  "Landslide / Roadblock": ["reroute_safest", "must_see_only"],
  "Heavy Rain / Dense Fog": ["indoor_swap", "slower_pace"],
  "Group Fatigue / Senior Comfort": ["slower_pace", "must_see_only"],
  "Budget Tightened": ["trim_budget", "must_see_only"],
  "Pace Extension / Extra Sightseeing": [],
};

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
  replanState = null,
  budgetSnapshot = null,
  onApplyReplan,
  onRevertReplan,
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
  const [disruption, setDisruption] = useState(
    () => replanState?.disruption || DISRUPTION_OPTIONS[0].value
  );
  const [selectedAdjustments, setSelectedAdjustments] = useState(
    () =>
      DEFAULT_ADJUSTMENTS_BY_DISRUPTION[
        replanState?.disruption || DISRUPTION_OPTIONS[0].value
      ] || ["reroute_safest", "must_see_only"]
  );
  const [remainingDays, setRemainingDays] = useState(() =>
    Math.max(1, Math.min(7, safeDays))
  );
  const [customNote, setCustomNote] = useState(
    () => replanState?.custom_note_applied || ""
  );
  const [selectedDayFilter, setSelectedDayFilter] = useState("ALL");
  const [replanResult, setReplanResult] = useState(null);
  const [replanError, setReplanError] = useState("");
  const [replanning, setReplanning] = useState(false);

  const corridorSeqRef = useRef(0);
  const logisticsSeqRef = useRef(0);
  const initialLogisticsMountedRef = useRef(false);
  const replanStateRef = useRef(replanState);
  replanStateRef.current = replanState;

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
    setRemainingDays(Math.max(1, Math.min(7, safeDays)));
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
        const activeReplan = replanStateRef.current;
        const keepAdaptedDays =
          activeReplan &&
          Array.isArray(activeReplan.updated_days_plan) &&
          activeReplan.updated_days_plan.length > 0 &&
          String(activeReplan.destination || "").trim().toLowerCase() ===
            debouncedDest.trim().toLowerCase();
        const mergedRes = keepAdaptedDays
          ? {
              ...res,
              day_plans: activeReplan.updated_days_plan,
              days_plan: activeReplan.updated_days_plan,
            }
          : res;
        setDetails(mergedRes);
        onEnroutePinsChange?.(mergedRes?.enroute_pins || []);
        onItineraryDetailsChange?.(mergedRes || null);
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

  function handleDisruptionChange(nextVal) {
    setDisruption(nextVal);
    const defaults = DEFAULT_ADJUSTMENTS_BY_DISRUPTION[nextVal];
    if (Array.isArray(defaults)) {
      setSelectedAdjustments(defaults);
    }
  }

  function toggleAdjustment(adjId) {
    setSelectedAdjustments((prev) =>
      prev.includes(adjId) ? prev.filter((id) => id !== adjId) : [...prev, adjId]
    );
  }

  async function handleReplan(e) {
    e.preventDefault();
    setReplanning(true);
    setReplanError("");
    const safeDaysLeft = Math.max(1, Math.min(7, Number(remainingDays) || 1));
    try {
      const res = await replanMidTrip({
        destination: debouncedDest,
        origin: localOrigin,
        disruption,
        days_left: safeDaysLeft,
        current_route_name: activeRoute?.name || "",
        travelers: safeTravelers,
        requested_changes: selectedAdjustments,
        custom_note: customNote.trim() || null,
        current_days_plan: Array.isArray(details?.day_plans) ? details.day_plans : null,
        current_total_inr: Number(budgetSnapshot?.totalInr || resolvedBudgetInr || 0) || null,
      });
      setReplanResult(res);
      setSelectedDayFilter("ALL");
      onApplyReplan?.(res);
    } catch (err) {
      setReplanError(err.message || "Could not adapt remaining plan.");
    } finally {
      setReplanning(false);
    }
  }

  function handleRevert() {
    setReplanResult(null);
    setReplanError("");
    setSelectedDayFilter("ALL");
    onRevertReplan?.();
  }

  const isReplanActive = Boolean(
    replanState &&
      String(replanState.destination || "").trim().toLowerCase() ===
        debouncedDest.trim().toLowerCase()
  );
  const displayedReplan = isReplanActive ? replanState : replanResult;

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
    <div className="space-y-6 text-[#162A2C]">
      {/* Section Header: Your journey at a glance */}
      <section className="relative z-20 overflow-visible rounded-2xl border border-[#162A2C]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#C87D1E]" />
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#162A2C]">
                Your journey at a glance
              </h2>
            </div>
            <p className="mt-1 text-sm text-[#162A2C]/70">
              {localOrigin} to {debouncedDest} ·{" "}
              <span className="font-mono-num">{safeDays}</span>-day hill corridor plan
            </p>
          </div>

          <button
            type="button"
            onClick={() => onGoToTab?.("budget")}
            className="pothik-btn-primary pothik-tactile-btn group inline-flex items-center gap-2 rounded-lg bg-[#162A2C] px-4 py-2 text-xs sm:text-sm font-semibold text-[#FAF8F3] hover:bg-[#0F1F21] cursor-pointer"
          >
            <Wallet className="h-4 w-4 text-[#C87D1E]" />
            <span>Jump to Budget &amp; Split</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>

        {/* Inline Corridor Origin / Destination Selector */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#162A2C]/10 pt-4 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-4 text-xs font-medium text-[#162A2C]/80">
            <span className="mb-1 block">Starting hub</span>
            <PothikSelect
              ariaLabel="Starting hub"
              icon={MapPin}
              value={localOrigin}
              onChange={(val) => {
                setBlockedId(null);
                setLocalOrigin(val);
              }}
              options={originChoices.map((o) => ({ value: o, label: o }))}
            />
          </div>

          <label className="sm:col-span-5 text-xs font-medium text-[#162A2C]/80">
            Destination
            <input
              type="text"
              list="pothik-hubs"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="mt-1 h-[42px] w-full rounded-xl border border-[#162A2C]/15 bg-[#FAF8F3] px-3.5 py-2.5 text-sm font-medium text-[#162A2C] transition-colors duration-200 focus:border-[#C87D1E] focus:bg-white focus:outline-none"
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
              className="pothik-tactile-btn inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#162A2C]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#162A2C] transition-colors duration-200 hover:border-[#162A2C]/30 hover:bg-[#F2EDE3] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#C87D1E] ${loadingRoutes ? "animate-spin" : ""}`}
              />
              <span>Refresh Corridors</span>
            </button>
          </div>
        </div>

        {routePlan?.detour_notice && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#B83227]/30 bg-[#B83227]/[0.05] px-3.5 py-2.5 text-xs text-[#B83227] font-mono-num">
            <span className="font-semibold">{routePlan.detour_notice}</span>
            <button
              type="button"
              onClick={handleClearBlock}
              className="shrink-0 rounded-md bg-[#B83227] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors duration-200 hover:bg-[#98271E] cursor-pointer"
            >
              Clear Block
            </button>
          </div>
        )}

        {routeError && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#B83227]/25 bg-[#B83227]/5 p-3 text-xs text-[#B83227]">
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
            <div className="rounded-xl border border-[#B83227]/25 bg-[#F2EDE3] p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#B83227]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#B83227]" />
                <span>{details.wb_sk_alert.title}</span>
              </div>
              <p className="mt-1.5 leading-relaxed text-[#162A2C]">
                {details.wb_sk_alert.message}
              </p>
            </div>
          )}

          {details?.return_buffer_alert?.active && (
            <div className="rounded-xl border border-[#C87D1E]/30 bg-[#F2EDE3] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-[#162A2C]">
                  <Clock className="h-4 w-4 shrink-0 text-[#C87D1E]" />
                  <span>{details.return_buffer_alert.title}</span>
                </div>
                <span className="font-mono-num text-[11px] font-semibold text-[#9A5D12]">
                  +{details.return_buffer_alert.recommended_buffer_min} min buffer
                </span>
              </div>
              <p className="mt-1.5 leading-relaxed text-[#162A2C]/85">
                {details.return_buffer_alert.message}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Section 1: 2-Column Route & Quick Itinerary Grid */}
      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Panel: Route Overview, Live Map & Hairline Route Facts */}
        <div className="lg:col-span-7 rounded-2xl border border-[#162A2C]/12 bg-white p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Route className="h-4 w-4 text-[#C87D1E]" />
                <h3 className="font-display text-lg font-bold tracking-tight text-[#162A2C]">
                  Route overview
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#162A2C]/65">
                {localOrigin} to {debouncedDest} · road alignment &amp; roadside halts
              </p>
            </div>
            {activeRoute && (
              <span className="font-mono-num text-xs font-semibold text-[#1F5E3B]">
                {activeRoute.distance_km} km · ~{activeRoute.duration_min} min
              </span>
            )}
          </div>

          {focusedStay && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1F5E3B]/25 bg-[#F2EDE3] px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F5E3B]">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>Viewing stay: {focusedStay.name}</span>
              </span>
              <button
                type="button"
                onClick={() => setFocusedStay(null)}
                className="inline-flex items-center gap-1 rounded-md border border-[#162A2C]/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#162A2C] transition-colors hover:border-[#162A2C]/35 cursor-pointer"
              >
                <X className="h-3 w-3" />
                <span>Reset to full route</span>
              </button>
            </div>
          )}

          <div id="route-map-container" className="mt-4 h-[360px] sm:h-[420px] w-full">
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
          <div className="mt-4 grid grid-cols-2 divide-y divide-[#162A2C]/10 rounded-lg border border-[#162A2C]/10 bg-[#F2EDE3]/65 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-3">
              <div className="text-[11px] font-medium text-[#162A2C]/60">
                Active corridor
              </div>
              <div className="font-display mt-1 text-xs sm:text-sm font-bold leading-snug text-[#162A2C]">
                {activeRoute?.name || `${localOrigin} – ${debouncedDest}`}
              </div>
            </div>

            <div className="p-3">
              <div className="text-[11px] font-medium text-[#162A2C]/60">
                Suggested vehicle
              </div>
              <div className="font-display mt-1 text-xs sm:text-sm font-bold leading-snug text-[#162A2C]">
                {travelModeLabel}
              </div>
            </div>

            <div className="p-3">
              <div className="text-[11px] font-medium text-[#162A2C]/60">
                Halts along way
              </div>
              <div className="font-mono-num mt-1 text-xs sm:text-sm font-bold text-[#162A2C]">
                {resolvedPins.length} {resolvedPins.length === 1 ? "halt" : "halts"}
              </div>
            </div>

            <div className="p-3">
              <div className="text-[11px] font-medium text-[#162A2C]/60">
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
          <div className="pothik-plate rounded-2xl p-5">
            <div className="pb-3 border-b border-[#162A2C]/10">
              <h3 className="font-display text-lg font-bold tracking-tight text-[#162A2C]">
                Roadside Halts &amp; Tea Stops
              </h3>
              <p className="mt-0.5 text-xs text-[#162A2C]/65">
                Scenic bends, momo stalls, and checkposts along your climb.
              </p>
            </div>

            {resolvedPins.length > 0 ? (
              <div className="divide-y divide-[#162A2C]/10">
                {resolvedPins.map((pin, idx) => (
                  <div key={`${pin.name}-${idx}`} className="py-3 first:pt-3 last:pb-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono-num text-[11px] font-semibold text-[#C87D1E]">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="font-display text-sm font-bold text-[#162A2C]">
                          {pin.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-[#162A2C]/55">
                        {pin.type || "Stop"}
                      </span>
                    </div>
                    {pin.note && (
                      <p className="mt-1 pl-6 text-xs leading-relaxed text-[#162A2C]/75">
                        {pin.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-dashed border-[#162A2C]/20 bg-[#F2EDE3]/70 p-4 text-xs text-[#162A2C]/70">
                Halts load automatically once a road corridor is chosen.
              </div>
            )}

            {Array.isArray(hub?.food_stops) && hub.food_stops.length > 0 && (
              <div className="mt-4 border-t border-[#162A2C]/10 pt-3.5">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#162A2C]">
                  <Utensils className="h-3.5 w-3.5 text-[#C87D1E]" />
                  <span>Quick Tea &amp; Meal Halts</span>
                </div>
                <div className="divide-y divide-[#162A2C]/10">
                  {hub.food_stops.slice(0, 2).map((f) => (
                    <div key={f.name} className="flex items-start justify-between gap-2 py-2 text-xs">
                      <div>
                        <div className="font-semibold text-[#162A2C]">{f.name}</div>
                        <div className="text-[#162A2C]/70">{f.note}</div>
                      </div>
                      <span className="font-mono-num shrink-0 font-semibold text-[#1F5E3B]">
                        ~{formatMoney(f.avg_cost_inr)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Card 2: Guided Mid-Trip Live Re-Planner */}
          <div className="pothik-paper-panel pothik-topo-surface overflow-visible rounded-2xl p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-display text-base font-bold text-[#162A2C]">
                Mid-Trip Live Re-Planner
              </h4>
              <span className="font-mono-num text-[11px] font-semibold text-[#1F5E3B]">
                {lockedDayNumbers.length > 0
                  ? `Kept: Day ${lockedDayNumbers.join(", ")} · ${remainingDays}d left`
                  : `${remainingDays} ${remainingDays === 1 ? "day" : "days"} left`}
              </span>
            </div>

            <p className="mt-1 text-xs text-[#162A2C]/75">
              Choose what changed and exactly how to adapt your itinerary, route, and budget.
            </p>

            <form onSubmit={handleReplan} className="mt-3.5 space-y-3.5">
              {/* Step 1: What changed? */}
              <div className="text-xs font-medium text-[#162A2C]/85">
                <span className="mb-1.5 block font-semibold text-[#162A2C]">
                  1. What changed?
                </span>
                <PothikSelect
                  ariaLabel="What changed"
                  value={disruption}
                  onChange={handleDisruptionChange}
                  options={DISRUPTION_OPTIONS}
                  menuClassName="min-w-[260px]"
                />
              </div>

              {/* Step 2: Choose adjustments to apply */}
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-[#162A2C]">
                  2. Choose adjustments to apply
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {REPLAN_ADJUSTMENTS.map((adj) => {
                    const isSelected = selectedAdjustments.includes(adj.id);
                    return (
                      <button
                        key={adj.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => toggleAdjustment(adj.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors duration-150 cursor-pointer ${
                          isSelected
                            ? "border-[#1F5E3B] bg-[#1F5E3B] text-[#FAF8F3]"
                            : "border-[#162A2C]/15 bg-white text-[#162A2C] hover:border-[#162A2C]/35 hover:bg-[#FAF8F3]"
                        }`}
                      >
                        {isSelected ? (
                          <Check className="h-3 w-3 shrink-0" />
                        ) : (
                          <Plus className="h-3 w-3 shrink-0 text-[#C87D1E]" />
                        )}
                        <span>{adj.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Remaining days & optional specifics */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
                <div className="sm:col-span-4">
                  <span className="mb-1 block text-xs font-semibold text-[#162A2C]">
                    3. Days left
                  </span>
                  <div className="inline-flex h-[40px] w-full items-center justify-between rounded-xl border border-[#162A2C]/15 bg-[#FAF8F3] px-2">
                    <button
                      type="button"
                      aria-label="Decrease remaining days"
                      onClick={() =>
                        setRemainingDays((prev) => Math.max(1, (Number(prev) || 1) - 1))
                      }
                      disabled={remainingDays <= 1}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#162A2C] transition-colors hover:bg-[#F2EDE3] disabled:opacity-35 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-num text-xs font-bold text-[#162A2C]">
                      {remainingDays}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase remaining days"
                      onClick={() =>
                        setRemainingDays((prev) => Math.min(7, (Number(prev) || 1) + 1))
                      }
                      disabled={remainingDays >= 7}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#162A2C] transition-colors hover:bg-[#F2EDE3] disabled:opacity-35 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <label className="sm:col-span-8 text-xs font-semibold text-[#162A2C]">
                  Custom change note (optional)
                  <input
                    type="text"
                    value={customNote}
                    onChange={(e) => setCustomNote(e.target.value)}
                    placeholder="e.g. Skip Tiger Hill, add Glenary's or closer tea stay"
                    className="mt-1 h-[40px] w-full rounded-xl border border-[#162A2C]/15 bg-[#FAF8F3] px-3 py-2 text-xs font-medium text-[#162A2C] placeholder:text-[#162A2C]/45 focus:border-[#C87D1E] focus:bg-white focus:outline-none"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={replanning}
                className="pothik-btn-primary pothik-tactile-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#C87D1E] px-3.5 py-2.5 text-xs font-semibold text-[#FAF8F3] hover:bg-[#AE6B17] disabled:opacity-60 cursor-pointer"
              >
                {replanning && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                <span>{replanning ? "Adapting plan..." : "Adapt Remaining Plan"}</span>
              </button>
            </form>

            {replanError && (
              <div className="mt-2.5 rounded-lg border border-[#B83227]/25 bg-white p-2.5 text-xs text-[#B83227]">
                {replanError}
              </div>
            )}

            {displayedReplan && (
              <div className="mt-3 rounded-lg border border-[#1F5E3B]/30 bg-[#1F5E3B]/[0.06] p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F5E3B]">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>{displayedReplan.action_title || "Adapted Remaining Plan"}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-[11px] font-semibold text-[#162A2C]">
                      {Number(displayedReplan.budget_adjustment?.delta_inr ?? displayedReplan.estimated_cost_delta_inr ?? 0) >= 0 ? "+" : "-"}
                      {formatMoney(Math.abs(Number(displayedReplan.budget_adjustment?.delta_inr ?? displayedReplan.estimated_cost_delta_inr ?? 0)))}
                    </span>
                    <button
                      type="button"
                      onClick={handleRevert}
                      className="inline-flex items-center gap-1 rounded-md border border-[#162A2C]/15 bg-white px-2 py-1 text-[11px] font-semibold text-[#162A2C] transition-colors hover:border-[#162A2C]/35 hover:bg-[#FAF8F3] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Revert to original</span>
                    </button>
                  </div>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#162A2C]/85">
                  {displayedReplan.summary}
                </p>
                <ul className="mt-2 space-y-1 text-[11px] text-[#162A2C]/85">
                  {(displayedReplan.applied_changes || displayedReplan.adjusted_steps || []).map((st, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1F5E3B]" />
                      <span>{st}</span>
                    </li>
                  ))}
                </ul>
                {displayedReplan.custom_note_applied && (
                  <div className="mt-2 border-t border-[#1F5E3B]/15 pt-2 text-[11px] font-medium text-[#1F5E3B]">
                    Custom note applied: {displayedReplan.custom_note_applied}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <BotanicalDivider label="Hill Corridors" />

      {/* Full-Width Section: Corridors & Landslide Detours (3-Column Grid) */}
      <section className="rounded-2xl border border-[#162A2C]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold tracking-tight text-[#162A2C]">
              Corridors &amp; Landslide Detours
            </h3>
            <p className="mt-0.5 text-xs text-[#162A2C]/65">
              Compare primary hill highways and bypasses, or test a road closure.
            </p>
          </div>
          <span className="text-xs font-medium text-[#162A2C]/55">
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
                className={`pothik-plate group flex flex-col justify-between gap-3 rounded-2xl p-4 ${
                  r.blocked
                    ? "border-[#B83227]/40 bg-[#B83227]/[0.03]"
                    : isSelected
                    ? "border-[#1F5E3B] ring-1 ring-[#1F5E3B]/35 cursor-pointer"
                    : "cursor-pointer"
                }`}
              >
                <TopoContourCorner />
                <div className="relative z-10">
                  {/* Single Clear Status Indicator */}
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    {r.blocked ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#B83227]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#B83227]" aria-hidden="true" />
                        Blocked / Landslide
                      </span>
                    ) : isSelected ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1F5E3B]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#1F5E3B]" aria-hidden="true" />
                        Selected Route
                      </span>
                    ) : r.is_recommended ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9A5D12]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#C87D1E]" aria-hidden="true" />
                        Recommended
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#162A2C]/60">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#162A2C]/35" aria-hidden="true" />
                        Alternate
                      </span>
                    )}
                    <RiskBadge level={r.landslide_risk} />
                  </div>

                  <h4 className="font-display text-base font-bold leading-snug text-[#162A2C]">
                    {r.name}
                  </h4>

                  <p className="font-mono-num mt-1 text-xs font-medium text-[#162A2C]/70">
                    {r.distance_km} km · ~{r.duration_min} min · {r.slope_grade}
                  </p>

                  {r.vehicle_note && (
                    <p className="mt-2.5 text-xs leading-relaxed text-[#162A2C]/80">
                      {r.vehicle_note}
                    </p>
                  )}

                  {Array.isArray(r.highlights) && r.highlights.length > 0 && (
                    <p className="mt-2 text-[11px] text-[#162A2C]/60">
                      Via: {r.highlights.join(" · ")}
                    </p>
                  )}
                </div>

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[#162A2C]/10 pt-3">
                  {!r.blocked ? (
                    isSelected ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F5E3B]">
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
                        className="rounded-lg bg-[#162A2C] px-3 py-1.5 text-[11px] font-semibold text-[#FAF8F3] transition-colors duration-200 hover:bg-[#0F1F21] cursor-pointer"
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
                    className="inline-flex items-center gap-1 rounded-lg border border-[#B83227]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#B83227] transition-colors duration-200 hover:border-[#B83227]/50 hover:bg-[#B83227]/[0.05] cursor-pointer"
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

      {/* Interactive 3D Himalayan Ridge Elevation Relief (isolated outside Framer Motion layout wrappers) */}
      <div>
        <HimalayanTerrain3D
          destination={debouncedDest || selectedOption?.destination_name || "Darjeeling"}
          region={selectedOption?.region || routePlan?.destination_resolved?.region || "Eastern Himalayas"}
          elevationM={routePlan?.destination_resolved?.elevation_m || selectedOption?.elevation_m || 2042}
          distanceKm={activeRoute?.distance_km || null}
        />
      </div>

      <BotanicalDivider label="Daily Trail" />

      {/* Section 2: Day-by-Day Sightseeing Itinerary */}
      <section className="rounded-2xl border border-[#162A2C]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#162A2C]/10 pb-0">
          <div className="pb-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Calendar className="h-4 w-4 text-[#C87D1E]" />
              <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#162A2C]">
                Day-by-Day Sightseeing Itinerary
              </h3>
              {isReplanActive && (
                <div className="inline-flex items-center gap-2 rounded-full border border-[#1F5E3B]/30 bg-[#1F5E3B]/10 px-3 py-0.5 text-[11px] font-semibold text-[#1F5E3B]">
                  <span>Adapted for {replanState.disruption || replanState.disruption_type}</span>
                  <button
                    type="button"
                    onClick={handleRevert}
                    className="underline underline-offset-2 hover:text-[#162A2C] cursor-pointer"
                  >
                    Revert
                  </button>
                </div>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#162A2C]/65">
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
                    ? "border-[#C87D1E] font-semibold text-[#162A2C]"
                    : "border-transparent font-medium text-[#162A2C]/60 hover:text-[#162A2C]"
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
                    className={`font-mono-num -mb-px border-b-2 pb-3 text-xs transition-colors duration-200 cursor-pointer ${
                      isActiveDay
                        ? "border-[#C87D1E] font-semibold text-[#162A2C]"
                        : "border-transparent font-medium text-[#162A2C]/60 hover:text-[#162A2C]"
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
                  <motion.div
                    key={dp.day}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: "some" }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="flex"
                  >
                    <article
                      className={`pothik-plate group flex w-full flex-col justify-between overflow-visible rounded-2xl ${
                        isLocked ? "border-[#1F5E3B]/50 ring-1 ring-[#1F5E3B]/20" : ""
                      }`}
                    >
                      <TopoContourCorner />
                      <div className="relative z-10">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-2xl border-b border-[#162A2C]/10 bg-[#F2EDE3] px-5 py-3">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                            <span className="font-bold text-[#162A2C]">
                              {dayLabel}
                            </span>
                            <span className="text-[#162A2C]/35">·</span>
                            <span className="font-medium text-[#162A2C]/75">{dp.best_hours}</span>
                            {dp.adapted && (
                              <span className="font-sans rounded bg-[#C87D1E]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#9A5D12]">
                                Adapted
                              </span>
                            )}
                          </div>
                          <RushBadge level={dp.rush_level} />
                        </div>

                        <div className="p-5">
                          <h4 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#162A2C]">
                            {dp.title}
                          </h4>

                          <ul className="mt-3 space-y-2 text-xs sm:text-sm text-[#162A2C]/85">
                            {(dp.stops || dp.activities || []).map((st, sIdx) => (
                              <li key={sIdx} className="flex items-start gap-2.5">
                                <span
                                  className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                                    isLocked ? "bg-[#1F5E3B]" : "bg-[#C87D1E]"
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className={isLocked ? "line-through opacity-60" : ""}>
                                  {st}
                                </span>
                              </li>
                            ))}
                          </ul>

                          {dp.advisory && (
                            <p className="mt-3 border-t border-[#162A2C]/10 pt-2.5 text-[11px] leading-relaxed text-[#1F5E3B]">
                              {dp.advisory}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-[#162A2C]/10 bg-[#F2EDE3]/55 px-5 py-3 text-xs">
                        <span className="font-mono-num font-medium text-[#162A2C]/65">
                          {isLocked ? "Done and locked" : `${(dp.stops || []).length} stops`}
                        </span>

                        <label
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                            isLocked
                              ? "border-[#1F5E3B] bg-[#1F5E3B] text-white"
                              : "border-[#162A2C]/15 bg-white text-[#162A2C] hover:border-[#162A2C]/30"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isLocked}
                            onChange={() => toggleLockDay(dp.day)}
                            className="h-3.5 w-3.5 accent-[#1F5E3B] cursor-pointer"
                          />
                          <span>{isLocked ? "Day Locked" : "Lock Completed Day"}</span>
                          {isLocked && <Lock className="h-3.5 w-3.5" />}
                        </label>
                      </div>
                    </article>
                  </motion.div>
                );
              })}
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-[#162A2C]/20 bg-[#F2EDE3]/70 p-5 text-xs text-[#162A2C]/70">
            Loading daily stops for {debouncedDest}...
          </div>
        )}
      </section>

      <BotanicalDivider label="Local Stays & Kitchens" />

      {/* Section 3: Where to Stay & Dine + Local Cabs */}
      <section className="space-y-5">
        <div className="rounded-2xl border border-[#162A2C]/12 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BedDouble className="h-4 w-4 text-[#C87D1E]" />
                <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#162A2C]">
                  Where to Stay &amp; Dine ({details?.destination || debouncedDest})
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#162A2C]/65">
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
                    ? "border-[#1F5E3B] bg-[#1F5E3B] text-white font-semibold"
                    : "border-[#162A2C]/15 bg-white text-[#162A2C] hover:border-[#162A2C]/30 hover:bg-[#F2EDE3]"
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
                  <motion.div
                    key={`${item.name}-${idx}`}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: "some" }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="flex"
                  >
                    <article
                      className={`pothik-plate group flex w-full flex-col justify-between overflow-visible rounded-2xl ${
                        isFocused ? "border-[#1F5E3B] ring-1 ring-[#1F5E3B]/40" : ""
                      }`}
                    >
                      <TeaLeafCorner position="bottom-right" />

                      <div className="relative z-10">
                        {/* Warm Paper Header Bar */}
                        <div className="rounded-t-2xl border-b border-[#162A2C]/10 bg-[#F2EDE3] px-5 py-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#162A2C]/60">
                              {categoryLabel}
                            </span>
                            {item.within_budget && (
                              <span className="text-[11px] font-semibold text-[#1F5E3B]">
                                Within budget
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex items-baseline justify-between gap-3">
                            <h4 className="font-display text-base sm:text-lg font-bold leading-snug text-[#162A2C]">
                              {item.name}
                            </h4>
                            <span className="font-mono-num shrink-0 text-sm font-semibold text-[#162A2C]">
                              {rateText}
                            </span>
                          </div>
                        </div>

                        {/* Clean Ivory Body */}
                        <div className="p-5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-medium text-[#162A2C]/75">
                              Avg meal:{" "}
                              <span className="font-mono-num font-semibold text-[#162A2C]">
                                ~{formatMoney(mealAmt)}
                              </span>
                            </div>
                            <FieldCoordStamp lat={item.lat} lng={item.lng} />
                          </div>

                          <p className="mt-2 leading-relaxed text-[#162A2C]/80">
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
                      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-[#162A2C]/10 px-5 py-3 text-xs">
                        {item.has_stay_and_dine ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F5E3B]">
                            <BedDouble className="h-3.5 w-3.5" />
                            <Utensils className="h-3 w-3" />
                            <span>Stay + Dine</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#162A2C]/75">
                            {stayAmt > 0 ? (
                              <BedDouble className="h-3.5 w-3.5 text-[#C87D1E]" />
                            ) : (
                              <Utensils className="h-3.5 w-3.5 text-[#C87D1E]" />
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
                              className="inline-flex items-center gap-1 rounded-md border border-[#1F5E3B]/30 bg-[#1F5E3B]/8 px-2.5 py-1 text-[11px] font-semibold text-[#1F5E3B] transition-colors hover:bg-[#1F5E3B] hover:text-white cursor-pointer"
                            >
                              <MapPin className="h-3 w-3" />
                              <span>Show on Map</span>
                            </button>
                            <a
                              href={`https://maps.google.com/?q=${Number(item.lat)},${Number(item.lng)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#162A2C] underline underline-offset-2 transition-colors hover:text-[#C87D1E]"
                            >
                              <span>Google Maps</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    </article>
                  </motion.div>
                );
              })}
            </div>
            ) : (
            <div className="mt-4 rounded-lg border border-dashed border-[#162A2C]/20 bg-[#F2EDE3]/70 p-5 text-xs text-[#162A2C]/70">
              No places match this diet filter. Select All to show every stay and kitchen.
            </div>
            );
          })()}
        </div>

        {/* Compact Local Shared Sumo & Hill Cab Directory */}
        <div className="pothik-paper-panel rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Car className="h-4 w-4 text-[#C87D1E]" />
                <h3 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#162A2C]">
                  Local Shared Sumo &amp; Hill Cab Directory
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#162A2C]/65">
                Typical shared jeep seat and private cab fares around {debouncedDest}.
              </p>
            </div>
            <span className="font-mono-num text-xs font-medium text-[#162A2C]/60">
              Rates in {currency}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cabStands.map((c) => (
              <div
                key={c.stand}
                className="pothik-plate rounded-xl p-4 text-xs"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="font-display font-bold text-[#162A2C]">{c.stand}</div>
                  <span className="font-mono-num shrink-0 font-semibold text-[#1F5E3B]">
                    ~{formatFareBand(c.approx_fare_inr, formatMoney)}
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-semibold text-[#9A5D12]">{c.mode}</div>
                {c.note && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#162A2C]/80">{c.note}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
