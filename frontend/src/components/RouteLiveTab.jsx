import React, { useEffect, useState } from "react";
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
  CheckSquare,
  Square,
  MapPin,
} from "lucide-react";
import PothikMap from "./PothikMap";
import { planCorridorRoutes, getEnrouteHub, replanMidTrip, getItineraryDetails } from "../api";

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
  "Fatigue / Senior Pace",
  "Budget Tightening",
];

export default function RouteLiveTab({
  defaultOrigin = "Siliguri",
  selectedDestination = "Darjeeling",
  days = 3,
  travelers = 2,
  budgetInr = 12000,
  routePlan = null,
  activeRouteId = "",
  setActiveRouteId,
  onRoutePlanChange,
  onSelectRouteId,
  enroutePins = [],
  onEnroutePinsChange,
  itineraryDetails = null,
  onItineraryDetailsChange,
  tripOptions = [],
  selectedOption = null,
  onSelectOption,
  meetupResult = null,
  activeSos = null,
}) {
  const selectRouteId = onSelectRouteId || setActiveRouteId;
  const [origin, setOrigin] = useState(defaultOrigin);
  const [destination, setDestination] = useState(selectedDestination || "Darjeeling");
  const [debouncedDest, setDebouncedDest] = useState(selectedDestination || "Darjeeling");
  const [blockedId, setBlockedId] = useState(null);
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [routeError, setRouteError] = useState("");

  const [hub, setHub] = useState(null);
  const [details, setDetails] = useState(itineraryDetails);
  const [dietFilter, setDietFilter] = useState("All");
  const [stayDineOnly, setStayDineOnly] = useState(false);
  const [lockedDays, setLockedDays] = useState({});
  const [disruption, setDisruption] = useState(DISRUPTIONS[0]);
  const [remainingDays, setRemainingDays] = useState(Math.max(1, Number(days) || 2));
  const [selectedDayFilter, setSelectedDayFilter] = useState("ALL");
  const [replanResult, setReplanResult] = useState(null);
  const [replanning, setReplanning] = useState(false);

  useEffect(() => {
    if (defaultOrigin) {
      setOrigin(defaultOrigin);
    }
  }, [defaultOrigin]);

  useEffect(() => {
    if (itineraryDetails) {
      setDetails(itineraryDetails);
    }
  }, [itineraryDetails]);

  useEffect(() => {
    if (selectedDestination) {
      setDestination(selectedDestination);
      setDebouncedDest(selectedDestination);
      setBlockedId(null);
      setLockedDays({});
      setSelectedDayFilter("ALL");
    }
  }, [selectedDestination]);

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
    setRemainingDays(Math.max(1, Number(days) || 1));
    setLockedDays({});
    setSelectedDayFilter("ALL");
  }, [days]);

  useEffect(() => {
    let active = true;
    async function loadLogistics() {
      try {
        const res = await getItineraryDetails({
          origin,
          destination: debouncedDest,
          days: Math.max(1, Number(days) || 1),
          budget_inr: Math.max(1000, Number(budgetInr) || 12000),
          food_pref: dietFilter,
          stay_and_dine_only: stayDineOnly,
        });
        if (!active) return;
        setDetails(res);
        onEnroutePinsChange?.(res?.enroute_pins || []);
        onItineraryDetailsChange?.(res || null);
      } catch {
        // Keep existing corridor view functional if itinerary details fail
      }
    }
    loadLogistics();
    return () => {
      active = false;
    };
  }, [origin, debouncedDest, days, budgetInr, dietFilter, stayDineOnly]);

  function toggleLockDay(dayNum) {
    setLockedDays((prev) => {
      const next = { ...prev, [dayNum]: !prev[dayNum] };
      const lockedCount = Object.values(next).filter(Boolean).length;
      const totalDays = Math.max(1, (details?.day_plans || []).length || Number(days) || 1);
      setRemainingDays(Math.max(1, totalDays - lockedCount));
      return next;
    });
  }

  async function fetchCorridors(targetOrigin = origin, targetDest = destination, blockCorridor = blockedId) {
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
      onRoutePlanChange?.(planRes);
      if (planRes?.active_route_id) {
        selectRouteId?.(planRes.active_route_id);
      }
      setHub(hubRes);
    } catch (err) {
      setRouteError(err.message || "Could not load hill corridor routes.");
    } finally {
      setLoadingRoutes(false);
    }
  }

  useEffect(() => {
    fetchCorridors(origin, debouncedDest, blockedId);
  }, [origin, debouncedDest, blockedId]);

  async function handleReplan(e) {
    e.preventDefault();
    setReplanning(true);
    try {
      const activeRoute = (routePlan?.routes || []).find((r) => r.id === activeRouteId);
      const res = await replanMidTrip({
        destination: debouncedDest,
        disruption_type: disruption,
        remaining_days: Math.max(1, Number(remainingDays) || 1),
        current_route_name: activeRoute?.name || "",
        travelers: Math.max(1, Number(travelers) || 1),
      });
      setReplanResult(res);
    } catch (err) {
      setRouteError(err.message || "Mid-trip re-planner failed.");
    } finally {
      setReplanning(false);
    }
  }

  const routes = routePlan?.routes || [];
  const lockedDayNumbers = Object.keys(lockedDays)
    .filter((k) => lockedDays[k])
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="space-y-5 text-[#2A4356]">
      {/* Corridor Selector */}
      <div className="rounded-2xl border border-[#2A4356]/15 bg-white p-5 shadow-sm">
        <div className="mb-3">
          <div className="flex items-center gap-2">
            <Route className="h-5 w-5 text-[#D48822]" />
            <h2 className="text-lg font-bold tracking-tight text-[#2A4356]">
              Hill Corridor &amp; Landslide Detours
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#2A4356]/70">
            Compare the main road with vetted hill bypasses and switch routes anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs font-medium text-[#2A4356]/80">
            Origin Hub
            <select
              value={origin}
              onChange={(e) => {
                setBlockedId(null);
                setOrigin(e.target.value);
              }}
              className="mt-1 w-full rounded-lg border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-sm"
            >
              {ORIGINS.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-[#2A4356]/80">
            Destination
            <input
              type="text"
              list="pothik-hubs"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-sm"
            />
            <datalist id="pothik-hubs">
              {HUB_SUGGESTIONS.map((hubName) => (
                <option key={hubName} value={hubName} />
              ))}
            </datalist>
          </label>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => fetchCorridors(origin, destination.trim() || debouncedDest, blockedId)}
              disabled={loadingRoutes}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2A4356] px-3 py-2 text-xs font-semibold text-[#FDFBF7] hover:bg-[#1f3342] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#D48822] ${loadingRoutes ? "animate-spin" : ""}`} />
              Refresh Corridors
            </button>
          </div>
        </div>

        {routePlan?.detour_notice && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#C0392B]/30 bg-[#C0392B]/10 px-3 py-2 text-xs text-[#C0392B]">
            <span className="font-medium">{routePlan.detour_notice}</span>
            <button
              type="button"
              onClick={() => setBlockedId(null)}
              className="shrink-0 rounded bg-[#C0392B] px-2 py-0.5 text-[11px] font-semibold text-white"
            >
              Clear Block
            </button>
          </div>
        )}
      </div>

      {routeError && (
        <div className="flex items-center gap-2 rounded-lg border border-[#C0392B]/30 bg-[#C0392B]/10 p-3 text-xs text-[#C0392B]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{routeError}</span>
        </div>
      )}

      {/* Dedicated Interactive Route & Stoppage Map */}
      <div className="rounded-2xl border border-[#2A4356]/15 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-[#D48822]" />
            <div>
              <h3 className="text-base font-bold tracking-tight text-[#2A4356]">
                Interactive Corridor &amp; Stoppage Map
              </h3>
              <p className="text-xs text-[#2A4356]/70">
                Click any mapped road line to switch corridors or inspect en-route stoppages.
              </p>
            </div>
          </div>
          {routes.length > 0 && (
            <span className="rounded-full bg-[#2E6F40]/10 px-3 py-1 text-xs font-semibold text-[#2E6F40]">
              {(routes.find((r) => r.id === activeRouteId && !r.blocked) || routes[0])?.name || "Route Ready"}
            </span>
          )}
        </div>
        <div className="h-[420px] sm:h-[460px] w-full">
          <PothikMap
            options={tripOptions}
            selectedOption={selectedOption}
            onSelectOption={onSelectOption}
            routes={routes}
            activeRouteId={activeRouteId}
            onSelectRouteId={selectRouteId}
            enroutePins={enroutePins?.length ? enroutePins : details?.enroute_pins || []}
            meetupResult={meetupResult}
            activeSos={activeSos}
          />
        </div>
      </div>

      {/* WB / SK Border Taxi Handoff Alert (F14) */}
      {details?.wb_sk_alert?.active && (
        <div className="rounded-xl border border-[#C0392B]/40 bg-[#D48822]/15 p-3.5 text-xs shadow-sm">
          <div className="flex items-center gap-2 font-bold text-[#C0392B]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#C0392B]" />
            <span>{details.wb_sk_alert.title}</span>
          </div>
          <p className="mt-1 text-[#2A4356] leading-relaxed">{details.wb_sk_alert.message}</p>
        </div>
      )}

      {/* NJP / Bagdogra Return Buffer Alert (F15) */}
      {details?.return_buffer_alert?.active && (
        <div className="rounded-xl border border-[#D48822]/45 bg-[#FDFBF7] p-3.5 text-xs shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-[#2A4356]">
              <Clock className="h-4 w-4 shrink-0 text-[#D48822]" />
              <span>{details.return_buffer_alert.title}</span>
            </div>
            <span className="rounded-full bg-[#D48822] px-2.5 py-0.5 text-[10px] font-bold text-[#FDFBF7]">
              +{details.return_buffer_alert.recommended_buffer_min} min buffer
            </span>
          </div>
          <p className="mt-1 text-[#2A4356]/85 leading-relaxed">
            {details.return_buffer_alert.message}
          </p>
        </div>
      )}

      {/* Primary + Alternate Corridor Cards */}
      <div className="space-y-3">
        {routes.map((r) => {
          const isSelected = r.id === activeRouteId && !r.blocked;
          return (
            <div
              key={r.id}
              className={`rounded-xl border p-4 transition ${
                r.blocked
                  ? "border-[#C0392B]/40 bg-[#C0392B]/5 opacity-80"
                  : isSelected
                  ? "border-[#2E6F40] bg-[#2E6F40]/5 ring-1 ring-[#2E6F40]"
                  : "border-[#2A4356]/15 bg-white"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-[#2A4356]">{r.name}</h3>
                    {r.blocked ? (
                      <span className="rounded-full bg-[#C0392B] px-2 py-0.5 text-[10px] font-semibold text-white">
                        Blocked / Landslide
                      </span>
                    ) : r.is_recommended ? (
                      <span className="rounded-full bg-[#2E6F40]/15 px-2 py-0.5 text-[10px] font-semibold text-[#2E6F40]">
                        Recommended Open
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#2A4356]/10 px-2 py-0.5 text-[10px] font-semibold text-[#2A4356]">
                        Alternate Corridor
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#2A4356]/75">
                    {r.distance_km} km | ~{r.duration_min} min | Grade: {r.slope_grade} | Landslide Risk:{" "}
                    <span className={String(r.landslide_risk).toLowerCase().includes("high") ? "font-semibold text-[#C0392B]" : "font-medium text-[#2E6F40]"}>
                      {r.landslide_risk}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!r.blocked && (
                    <button
                      type="button"
                      onClick={() => selectRouteId?.(r.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        isSelected
                          ? "bg-[#2E6F40] text-[#FDFBF7]"
                          : "bg-[#2A4356] text-[#FDFBF7] hover:bg-[#1f3342]"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isSelected ? "Active on Map" : "Use Route"}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setBlockedId(r.blocked ? null : r.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C0392B]/35 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#C0392B] hover:bg-[#C0392B]/10"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    {r.blocked ? "Reopen" : "Simulate Block"}
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs text-[#2A4356]/85">{r.vehicle_note}</p>

              {Array.isArray(r.highlights) && r.highlights.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {r.highlights.map((h) => (
                    <span
                      key={h}
                      className="rounded-md bg-[#FDFBF7] px-2 py-0.5 text-[11px] text-[#2A4356]/80 border border-[#2A4356]/10"
                    >
                      {h}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Unified Day-by-Day Itinerary with Segmented Day Filters & Lock Completed Day (F05, F11) */}
      {Array.isArray(details?.day_plans) && details.day_plans.length > 0 && (
        <div className="rounded-2xl border border-[#2A4356]/15 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-[#D48822]" />
                <h3 className="text-lg font-bold tracking-tight text-[#2A4356]">
                  Day-by-Day Hill Itinerary
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#2A4356]/70">
                Lock completed days before running the mid-trip re-planner.
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDayFilter("ALL")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                selectedDayFilter === "ALL"
                  ? "bg-[#2A4356] text-[#FDFBF7] shadow-sm"
                  : "border border-[#2A4356]/15 bg-[#FDFBF7] text-[#2A4356] hover:border-[#D48822]"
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
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    isActiveDay
                      ? "bg-[#2A4356] text-[#FDFBF7] shadow-sm"
                      : "border border-[#2A4356]/15 bg-[#FDFBF7] text-[#2A4356] hover:border-[#D48822]"
                  }`}
                >
                  Day {dp.day}
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 space-y-3">
            {details.day_plans
              .filter((dp) => selectedDayFilter === "ALL" || Number(dp.day) === Number(selectedDayFilter))
              .map((dp) => {
                const isLocked = Boolean(lockedDays[dp.day]);
                const rush = String(dp.rush_level || "Moderate");
                const rushClass =
                  rush.toLowerCase() === "low"
                    ? "bg-[#2E6F40]/15 text-[#2E6F40]"
                    : rush.toLowerCase() === "peak"
                    ? "bg-[#C0392B]/15 text-[#C0392B]"
                    : "bg-[#D48822]/20 text-[#2A4356]";
                const dayLabel = `DAY ${String(dp.day).padStart(2, "0")}`;

                return (
                  <div
                    key={dp.day}
                    className={`rounded-2xl border p-4 text-xs transition ${
                      isLocked
                        ? "border-[#2E6F40]/40 bg-[#2E6F40]/5"
                        : "border-[#2A4356]/15 bg-[#FDFBF7]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-[#FDFBF7] ${
                            isLocked ? "bg-[#D48822]" : "bg-[#2E6F40]"
                          }`}
                        >
                          {dayLabel}
                        </span>
                        <div className="text-sm font-bold text-[#2A4356]">{dp.title}</div>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${rushClass}`}>
                        {rush} Rush
                      </span>
                    </div>

                    <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#2A4356]/75">
                      <Clock className="h-3.5 w-3.5 text-[#D48822]" />
                      <span>Best travel hours: {dp.best_hours}</span>
                    </div>

                    <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-[#2A4356]/85">
                      {(dp.stops || []).map((st, idx) => (
                        <li key={idx} className={isLocked ? "line-through opacity-70" : ""}>
                          {st}
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#2A4356]/10 pt-2.5">
                      <span className="text-[11px] font-medium text-[#2A4356]/65">
                        {isLocked
                          ? "Completed & preserved in live re-planning"
                          : `${(dp.stops || []).length} planned hill highlights`}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleLockDay(dp.day)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          isLocked
                            ? "border-[#2E6F40] bg-[#2E6F40] text-[#FDFBF7]"
                            : "border-[#2A4356]/25 bg-white text-[#2A4356] hover:border-[#D48822]"
                        }`}
                      >
                        {isLocked ? (
                          <CheckSquare className="h-3.5 w-3.5" />
                        ) : (
                          <Square className="h-3.5 w-3.5" />
                        )}
                        <span>{isLocked ? "Day Locked" : "Lock Completed Day"}</span>
                        {isLocked && <Lock className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Mid-Trip Live Re-Planner */}
      <div className="rounded-2xl border border-[#2A4356]/15 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#D48822]" />
              <h3 className="text-lg font-bold tracking-tight text-[#2A4356]">
                Mid-Trip Live Re-Planner
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#2A4356]/70">
              Adapt remaining days smoothly for weather shifts, fog, or road disruptions.
            </p>
          </div>
          <span className="rounded-full bg-[#2E6F40]/10 px-2.5 py-1 text-[11px] font-semibold text-[#2E6F40]">
            {lockedDayNumbers.length > 0
              ? `Preserved: Day ${lockedDayNumbers.join(", ")} · Adapting ${remainingDays} day(s)`
              : `Adapting ${remainingDays} active day(s)`}
          </span>
        </div>

        <form onSubmit={handleReplan} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs font-medium text-[#2A4356]/80">
            Live Condition
            <select
              value={disruption}
              onChange={(e) => setDisruption(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-xs"
            >
              {DISRUPTIONS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-[#2A4356]/80">
            Remaining Days
            <input
              type="number"
              min={1}
              max={14}
              value={remainingDays}
              onChange={(e) => setRemainingDays(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-xs"
            />
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={replanning}
              className="w-full rounded-lg bg-[#D48822] px-3 py-2 text-xs font-semibold text-[#FDFBF7] hover:bg-[#b97319] disabled:opacity-60"
            >
              {replanning ? "Adapting Plan..." : "Adapt Remaining Plan"}
            </button>
          </div>
        </form>

        {replanResult && (
          <div className="mt-3 rounded-lg border border-[#2E6F40]/25 bg-[#2E6F40]/5 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#2E6F40]">
                <ShieldCheck className="h-4 w-4" />
                {replanResult.action_title}
              </span>
              <span className="font-semibold text-[#2A4356]">
                Buffer: +{replanResult.added_buffer_min} min | Cost Delta:{" "}
                {replanResult.estimated_cost_delta_inr >= 0 ? "+" : ""}INR{" "}
                {Number(replanResult.estimated_cost_delta_inr || 0).toLocaleString("en-IN")}
              </span>
            </div>
            <p className="mt-1.5 text-[#2A4356]/85">{replanResult.summary}</p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[#2A4356]/80">
              {(replanResult.adjusted_steps || []).map((st, idx) => (
                <li key={idx}>{st}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Stay + Dine Combo & Diet Filter (F12) */}
      {Array.isArray(details?.stays_and_dining) && details.stays_and_dining.length > 0 && (
        <div className="rounded-2xl border border-[#2A4356]/15 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BedDouble className="h-5 w-5 text-[#D48822]" />
                <h3 className="text-lg font-bold tracking-tight text-[#2A4356]">
                  Stays &amp; Dining ({details.destination})
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#2A4356]/70">
                Vetted homestays and regional kitchens filtered by dietary preference.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {DIET_FILTERS.map((diet) => (
                <button
                  key={diet}
                  type="button"
                  onClick={() => setDietFilter(diet)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    dietFilter === diet
                      ? "bg-[#2A4356] text-[#FDFBF7]"
                      : "border border-[#2A4356]/20 bg-[#FDFBF7] text-[#2A4356] hover:border-[#D48822]"
                  }`}
                >
                  {diet}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setStayDineOnly((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  stayDineOnly
                    ? "border-[#2E6F40] bg-[#2E6F40] text-[#FDFBF7]"
                    : "border-[#2A4356]/20 bg-[#FDFBF7] text-[#2A4356] hover:border-[#2E6F40]"
                }`}
              >
                <Utensils className="h-3 w-3" />
                <span>Stay + Dine Combo Only</span>
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {details.stays_and_dining.map((item) => (
              <div
                key={item.name}
                className="overflow-hidden rounded-2xl border border-[#2A4356]/15 bg-[#FDFBF7] text-xs shadow-sm"
              >
                <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#2A4356] to-[#1D303F] px-3.5 py-2.5 text-[#FDFBF7]">
                  <span className="font-bold leading-snug">{item.name}</span>
                  <span className="shrink-0 rounded-full bg-[#D48822] px-2.5 py-0.5 text-[10px] font-bold text-[#FDFBF7]">
                    INR {item.stay_inr}/night
                  </span>
                </div>

                <div className="p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold text-[#2A4356]/80">
                      Avg Meal: INR {item.meal_inr}
                    </span>
                    {item.has_stay_and_dine && (
                      <span className="rounded-full bg-[#2E6F40] px-2.5 py-0.5 text-[10px] font-bold text-[#FDFBF7]">
                        Stay + Dine Combo
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-[11px] leading-relaxed text-[#2A4356]/80">{item.note}</p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {(item.diet_tags || []).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-[#2A4356]/12 bg-white px-2 py-0.5 text-[10px] font-medium text-[#2A4356]/80"
                      >
                        {tag}
                      </span>
                    ))}
                    {item.within_budget && (
                      <span className="rounded-md bg-[#2E6F40]/12 px-2 py-0.5 text-[10px] font-semibold text-[#2E6F40]">
                        Within Budget
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* En-Route Stops, Stays & Cab Stands */}
      {hub && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#2A4356]/15 bg-white p-3.5 shadow-sm text-xs">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-[#2A4356]">
              <Utensils className="h-3.5 w-3.5 text-[#D48822]" />
              En-Route Food Stops
            </div>
            <div className="space-y-2">
              {(hub.food_stops || []).map((f) => (
                <div key={f.name} className="rounded-lg bg-[#FDFBF7] p-2 border border-[#2A4356]/10">
                  <div className="font-semibold">{f.name}</div>
                  <div className="text-[11px] text-[#2E6F40]">~INR {f.avg_cost_inr} / person</div>
                  <p className="mt-0.5 text-[11px] text-[#2A4356]/75">{f.note}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#2A4356]/15 bg-white p-3.5 shadow-sm text-xs">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-[#2A4356]">
              <BedDouble className="h-3.5 w-3.5 text-[#D48822]" />
              Verified Stays
            </div>
            <div className="space-y-2">
              {(hub.stays || []).map((s) => (
                <div key={s.name} className="rounded-lg bg-[#FDFBF7] p-2 border border-[#2A4356]/10">
                  <div className="font-semibold">{s.name}</div>
                  <div className="text-[11px] text-[#2E6F40]">INR {s.per_night_inr} / night</div>
                  <p className="mt-0.5 text-[11px] text-[#2A4356]/75">{s.note}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#2A4356]/15 bg-white p-3.5 shadow-sm text-xs">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-[#2A4356]">
              <Car className="h-3.5 w-3.5 text-[#D48822]" />
              Shared Sumo &amp; Cab Stands
            </div>
            <div className="space-y-2">
              {(hub.cab_stands || []).map((c) => (
                <div key={c.stand} className="rounded-lg bg-[#FDFBF7] p-2 border border-[#2A4356]/10">
                  <div className="font-semibold">{c.stand}</div>
                  <div className="text-[11px] text-[#2E6F40]">~INR {c.approx_fare_inr} ({c.mode})</div>
                  <p className="mt-0.5 text-[11px] text-[#2A4356]/75">{c.note}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
