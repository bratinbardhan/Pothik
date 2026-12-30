import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  ArrowRight,
  CloudRain,
  Crosshair,
  Fuel,
  HardDriveDownload,
  HeartPulse,
  Landmark,
  Layers,
  Mountain,
  ShieldCheck,
  SignalZero,
  Sun,
  Sunrise,
  Sunset,
  WifiOff,
  X,
} from "lucide-react";
import { isApiClientError, pothikApi } from "@/api/client";
import { ActionButton } from "@/design-system/ActionButton";
import { FeatureErrorBoundary } from "@/design-system/FeatureErrorBoundary";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { ShimmerSkeleton } from "@/design-system/ShimmerSkeleton";
import { StatusBadge } from "@/design-system/StatusBadge";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useTripStore } from "@/store/useTripStore";
import {
  listSavedCorridorPacks,
  type CorridorPackBounds,
} from "@/sync/corridorPackManager";
import { cn } from "@/utils/cn";
import {
  DEFAULT_ACTIVE_WAYPOINT_CATEGORIES,
  filterWaypointsNearCorridor,
  formatDurationCompact,
  haversineKm,
  normalizeCorridorsFromPlan,
  REGIONAL_COCKPIT_WAYPOINTS,
  TILE_LAYER_CONFIG,
  WAYPOINT_CATEGORY_META,
  WAYPOINT_CATEGORY_ORDER,
  type CockpitWaypoint,
  type MapLayerMode,
  type WaypointCategory,
} from "./corridorGeometry";
import { LeafletMapCanvas } from "./LeafletMapCanvas";
import { LiveLocationBar, type LiveLocationFix } from "./LiveLocationBar";
import {
  detectWebGL2Support,
  resolveAtmospherePreset,
  type AtmosphereMode,
} from "./maplibreAdapters";
import { ProactiveBanner } from "./ProactiveBanner";
import { buildProactiveOverlay } from "./proactiveOverlay";

const LazyCorridorDetailSheet = lazy(() => import("./CorridorDetailSheet"));
const LazyMapLibre3DCanvas = lazy(() => import("./MapLibre3DCanvas"));
const LazyProactiveBypassSheet = lazy(() => import("./ProactiveBypassSheet"));
const LazyOfflinePacksSheet = lazy(() => import("./OfflinePacksSheet"));

function renderAtmosphereIcon(mode: AtmosphereMode) {
  switch (mode) {
    case "dawn":
      return <Sunrise className="h-3 w-3" strokeWidth={1.75} />;
    case "winter_dusk":
      return <Sunset className="h-3 w-3" strokeWidth={1.75} />;
    case "monsoon_mist":
      return <CloudRain className="h-3 w-3" strokeWidth={1.75} />;
    case "daylight":
      return <Sun className="h-3 w-3" strokeWidth={1.75} />;
  }
}

function parseDepartureHourToFloat(value: string): number | undefined {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match || !match[1] || !match[2]) {
    return undefined;
  }
  const hours = Number.parseInt(match[1], 10);
  const minutes = Number.parseInt(match[2], 10);
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return undefined;
  }
  return Number((hours + minutes / 60).toFixed(2));
}

function renderFilterIcon(category: WaypointCategory) {
  switch (category) {
    case "checkpost":
      return (
        <ShieldCheck
          className="h-3.5 w-3.5 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "hospital":
      return (
        <HeartPulse
          className="h-3.5 w-3.5 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "atm":
      return (
        <Landmark
          className="h-3.5 w-3.5 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "fuel":
      return (
        <Fuel
          className="h-3.5 w-3.5 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "dead_zone":
      return (
        <SignalZero
          className="h-3.5 w-3.5 shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
  }
}

export function LiveCockpitPage() {
  const origin = useTripStore((state) => state.origin);
  const destination = useTripStore((state) => state.destination);
  const days = useTripStore((state) => state.days);
  const travelers = useTripStore((state) => state.travelers);
  const profile = useTripStore((state) => state.profile);
  const travelMonth = useTripStore((state) => state.travelMonth);
  const departureHour = useTripStore((state) => state.departureHour);
  const lockedDays = useTripStore((state) => state.lockedDays);
  const routePlan = useTripStore((state) => state.routePlan);
  const proactiveReport = useTripStore((state) => state.proactiveReport);
  const activeCorridorId = useTripStore((state) => state.activeCorridorId);
  const setActiveCorridorId = useTripStore((state) => state.setActiveCorridorId);
  const setTripParams = useTripStore((state) => state.setTripParams);
  const setRoutePlan = useTripStore((state) => state.setRoutePlan);
  const setProactiveReport = useTripStore((state) => state.setProactiveReport);
  const setConstraintReport = useTripStore((state) => state.setConstraintReport);

  const isOnline = useConnectivityStore((state) => state.isOnline);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);

  const [userFix, setUserFix] = useState<LiveLocationFix | null>(null);

  const [viewMode, setViewMode] = useState<"2d" | "3d">("2d");
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [layerMode, setLayerMode] = useState<MapLayerMode>("street");
  const [activeCategories, setActiveCategories] = useState<WaypointCategory[]>(
    () => [...DEFAULT_ACTIVE_WAYPOINT_CATEGORIES]
  );
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [selectedWaypoint, setSelectedWaypoint] =
    useState<CockpitWaypoint | null>(null);
  const [sheetMounted, setSheetMounted] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [isHydrating, setIsHydrating] = useState(false);
  const [hydrateFailed, setHydrateFailed] = useState(false);

  const [isCheckingProactive, setIsCheckingProactive] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [bypassApplied, setBypassApplied] = useState(false);
  const [bypassSheetMounted, setBypassSheetMounted] = useState(false);
  const [bypassSheetOpen, setBypassSheetOpen] = useState(false);
  const [isApplyingBypass, setIsApplyingBypass] = useState(false);
  const [offlineSheetMounted, setOfflineSheetMounted] = useState(false);
  const [offlineSheetOpen, setOfflineSheetOpen] = useState(false);
  const [previewPackId, setPreviewPackId] = useState<string | null>(null);
  const [packPreviewBounds, setPackPreviewBounds] =
    useState<CorridorPackBounds | null>(null);
  const [savedPacksCount, setSavedPacksCount] = useState<number>(
    () => listSavedCorridorPacks().length
  );
  const interactiveProactiveAbortRef = useRef<AbortController | null>(null);
  const activeCorridorDurationRef = useRef<number | undefined>(undefined);

  /* Hydrate live corridors once when entering /live without an active routePlan */
  useEffect(() => {
    if (routePlan !== null) {
      setIsHydrating(false);
      setHydrateFailed(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setIsHydrating(true);

    void pothikApi
      .planRoutes(
        {
          origin,
          destination,
          age_group: profile,
          departure_hour: parseDepartureHourToFloat(departureHour),
          travel_month: travelMonth,
        },
        { signal: controller.signal }
      )
      .then((response) => {
        if (cancelled || controller.signal.aborted) {
          return;
        }
        setRoutePlan(response);
        if (response.constraint_report) {
          setConstraintReport(response.constraint_report);
        }
        const currentCorridorId = useTripStore.getState().activeCorridorId;
        const stillValid =
          currentCorridorId !== null &&
          response.routes.some((route) => route.id === currentCorridorId);
        if (!stillValid) {
          const defaultId =
            response.active_route_id || response.routes[0]?.id || null;
          setActiveCorridorId(defaultId);
        }
        setHydrateFailed(false);
      })
      .catch((error: unknown) => {
        if (cancelled || controller.signal.aborted) {
          return;
        }
        if (isApiClientError(error) && error.code === "ABORTED") {
          return;
        }
        setHydrateFailed(true);
      })
      .finally(() => {
        if (!cancelled) {
          setIsHydrating(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    routePlan,
    origin,
    destination,
    profile,
    travelMonth,
    departureHour,
    setRoutePlan,
    setConstraintReport,
    setActiveCorridorId,
  ]);

  const corridors = useMemo(
    () => normalizeCorridorsFromPlan(routePlan, origin, destination),
    [routePlan, origin, destination]
  );

  const activeCorridor = useMemo(() => {
    if (corridors.length === 0) {
      return null;
    }
    if (activeCorridorId) {
      const matched = corridors.find((item) => item.id === activeCorridorId);
      if (matched) {
        return matched;
      }
    }
    return (
      corridors.find((item) => item.isPrimary && !item.isBlocked) ??
      corridors.find((item) => !item.isBlocked) ??
      corridors[0] ??
      null
    );
  }, [corridors, activeCorridorId]);

  const hasLiveGeometry = useMemo(
    () =>
      Boolean(
        routePlan &&
          Array.isArray(routePlan.routes) &&
          routePlan.routes.some(
            (route) =>
              Array.isArray(route.coordinates) && route.coordinates.length >= 2
          )
      ),
    [routePlan]
  );

  const isFallbackActive = !hasLiveGeometry || hydrateFailed;
  const showOfflineBadge = !isOnline || isFallbackActive;

  const visibleWaypoints = useMemo(
    () => filterWaypointsNearCorridor(activeCorridor, activeCategories),
    [activeCorridor, activeCategories]
  );

  const atmospherePreset = useMemo(
    () => resolveAtmospherePreset(travelMonth, departureHour),
    [travelMonth, departureHour]
  );

  useEffect(() => {
    activeCorridorDurationRef.current = activeCorridor?.durationMinutes;
  }, [activeCorridor]);

  useEffect(() => {
    return () => {
      interactiveProactiveAbortRef.current?.abort();
    };
  }, []);

  /* Silent read-only background disruption check on mount (never auto-mutates routes) */
  useEffect(() => {
    if (proactiveReport !== null) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    void pothikApi
      .checkProactiveDisruptions(
        {
          origin,
          destination,
          corridor_id: useTripStore.getState().activeCorridorId,
          days,
          travelers,
          age_group: profile,
          route_eta_mins: activeCorridorDurationRef.current,
          departure_hour: parseDepartureHourToFloat(departureHour),
          travel_month: travelMonth,
        },
        { signal: controller.signal }
      )
      .then((response) => {
        if (cancelled || controller.signal.aborted) {
          return;
        }
        setProactiveReport(response);
      })
      .catch(() => {
        // Silent on background mount so offline boots and unmocked tests remain calm.
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    proactiveReport,
    origin,
    destination,
    days,
    travelers,
    profile,
    departureHour,
    travelMonth,
    setProactiveReport,
  ]);

  const proactiveOverlay = useMemo(
    () =>
      buildProactiveOverlay(
        proactiveReport,
        corridors,
        activeCorridor?.id ?? activeCorridorId
      ),
    [proactiveReport, corridors, activeCorridor, activeCorridorId]
  );

  const visibleProactiveOverlay =
    bannerDismissed || bypassApplied ? null : proactiveOverlay;

  const handleRunProactiveCheck = useCallback(async () => {
    void triggerLightTick();
    interactiveProactiveAbortRef.current?.abort();
    const controller = new AbortController();
    interactiveProactiveAbortRef.current = controller;
    setIsCheckingProactive(true);

    try {
      const response = await pothikApi.checkProactiveDisruptions(
        {
          origin,
          destination,
          corridor_id: activeCorridor?.id ?? activeCorridorId,
          days,
          travelers,
          age_group: profile,
          route_eta_mins: activeCorridor?.durationMinutes,
          departure_hour: parseDepartureHourToFloat(departureHour),
          travel_month: travelMonth,
        },
        { signal: controller.signal }
      );
      if (controller.signal.aborted) {
        return;
      }
      setProactiveReport(response);
      setBannerDismissed(false);
      setBypassApplied(false);
      setFallbackNotice(null);
    } catch (error: unknown) {
      if (controller.signal.aborted) {
        return;
      }
      if (isApiClientError(error) && error.code === "ABORTED") {
        return;
      }
      if (isApiClientError(error) && error.code === "RATE_LIMITED") {
        setFallbackNotice(
          "Weather check is briefly paused. Please try again in a moment."
        );
      } else {
        setFallbackNotice(
          "Weather updates are unavailable right now. Showing your active corridor map."
        );
      }
    } finally {
      if (interactiveProactiveAbortRef.current === controller) {
        interactiveProactiveAbortRef.current = null;
        setIsCheckingProactive(false);
      }
    }
  }, [
    origin,
    destination,
    activeCorridor,
    activeCorridorId,
    days,
    travelers,
    profile,
    departureHour,
    travelMonth,
    setProactiveReport,
  ]);

  const handleReviewBypass = useCallback(() => {
    setBypassSheetMounted(true);
    setBypassSheetOpen(true);
  }, []);

  const handleDismissBanner = useCallback(() => {
    setBannerDismissed(true);
  }, []);

  const handleKeepPrimaryRoute = useCallback(() => {
    void triggerLightTick();
    setBannerDismissed(true);
    setBypassSheetOpen(false);
  }, []);

  const handleConfirmBypass = useCallback(async () => {
    if (!proactiveOverlay) {
      setBypassSheetOpen(false);
      return;
    }

    setIsApplyingBypass(true);

    if (
      proactiveOverlay.bypassCorridorId &&
      corridors.some((item) => item.id === proactiveOverlay.bypassCorridorId)
    ) {
      setActiveCorridorId(proactiveOverlay.bypassCorridorId);
    }

    if (proactiveOverlay.suggestedDepartureHour) {
      setTripParams({ departureHour: proactiveOverlay.suggestedDepartureHour });
    }

    if (isOnline) {
      try {
        const replanResponse = await pothikApi.replanRoutes({
          origin,
          destination,
          disruption: proactiveOverlay.headline,
          disruption_type:
            proactiveOverlay.triggers[0]?.category ?? "weather_disruption",
          days_left: days,
          current_route_name: proactiveOverlay.bypassCorridorName,
          travelers,
          age_group: profile,
          departure_hour: parseDepartureHourToFloat(
            proactiveOverlay.suggestedDepartureHour ?? departureHour
          ),
          travel_month: travelMonth,
          locked_days: lockedDays,
        });
        if (replanResponse.constraint_report) {
          setConstraintReport(replanResponse.constraint_report);
        }
      } catch {
        // Keep local confirmed bypass active even if network flickers mid-replan.
      }
    }

    void triggerSuccessPulse();
    setBypassApplied(true);
    setBannerDismissed(false);
    setBypassSheetOpen(false);
    setIsApplyingBypass(false);
  }, [
    proactiveOverlay,
    corridors,
    setActiveCorridorId,
    setTripParams,
    isOnline,
    origin,
    destination,
    days,
    travelers,
    profile,
    departureHour,
    travelMonth,
    lockedDays,
    setConstraintReport,
  ]);

  /* Automatically step back to lightweight 2D when Trail Mode is enabled */
  useEffect(() => {
    if (trailMode && viewMode === "3d") {
      setViewMode("2d");
      setFallbackNotice(
        "3D terrain pauses automatically in Battery-Saver Trail Mode."
      );
    }
  }, [trailMode, viewMode]);

  const handleSelectViewMode = useCallback(
    (nextView: "2d" | "3d") => {
      void triggerLightTick();
      if (nextView === "2d") {
        setFallbackNotice(null);
        setViewMode("2d");
        return;
      }
      if (trailMode) {
        setViewMode("2d");
        setFallbackNotice(
          "3D terrain pauses automatically in Battery-Saver Trail Mode."
        );
        return;
      }
      if (!detectWebGL2Support()) {
        setViewMode("2d");
        setFallbackNotice(
          "3D terrain view is unavailable on this device. Showing 2D corridor map."
        );
        return;
      }
      setFallbackNotice(null);
      setViewMode("3d");
    },
    [trailMode]
  );

  const handleWebglContextLost = useCallback(() => {
    setViewMode("2d");
    setFallbackNotice(
      "3D terrain view paused on this device. Showing 2D corridor map."
    );
  }, []);

  const handleErrorBoundarySwitch2D = useCallback(() => {
    setViewMode("2d");
    setFallbackNotice(
      "Switched to the 2D corridor map for smooth navigation."
    );
  }, []);

  const handleSelectLayer = useCallback((nextMode: MapLayerMode) => {
    void triggerLightTick();
    setLayerMode(nextMode);
  }, []);

  const handleRecenter = useCallback(() => {
    void triggerLightTick();
    setRecenterNonce((prev) => prev + 1);
  }, []);

  const handleSelectCorridor = useCallback(
    (corridorId: string) => {
      void triggerLightTick();
      setActiveCorridorId(corridorId);
    },
    [setActiveCorridorId]
  );

  const handleToggleCategory = useCallback(
    (category: WaypointCategory) => {
      void triggerLightTick();
      if (activeCategories.includes(category)) {
        setActiveCategories((prev) => prev.filter((item) => item !== category));
        setSelectedWaypoint((current) =>
          current?.category === category ? null : current
        );
      } else {
        setActiveCategories((prev) =>
          prev.includes(category) ? prev : [...prev, category]
        );
      }
    },
    [activeCategories]
  );

  const handleSelectWaypoint = useCallback((waypoint: CockpitWaypoint) => {
    void triggerLightTick();
    setSelectedWaypoint(waypoint);
  }, []);

  const handleOpenCorridorSheet = useCallback(() => {
    void triggerLightTick();
    setSheetMounted(true);
    setSheetOpen(true);
  }, []);

  const handleInspectSelectedWaypoint = useCallback(() => {
    void triggerLightTick();
    setSheetMounted(true);
    setSheetOpen(true);
  }, []);

  const handleOpenOfflinePacks = useCallback(() => {
    void triggerLightTick();
    setOfflineSheetMounted(true);
    setOfflineSheetOpen(true);
  }, []);

  const handlePreviewBounds = useCallback(
    (bounds: CorridorPackBounds | null, packId: string | null) => {
      setPackPreviewBounds(bounds);
      setPreviewPackId(packId);
    },
    []
  );

  const handleClearPackPreview = useCallback(() => {
    void triggerLightTick();
    setPackPreviewBounds(null);
    setPreviewPackId(null);
  }, []);

  const handleLocationFix = useCallback((nextFix: LiveLocationFix) => {
    setUserFix(nextFix);
  }, []);

  const handleClearLocationFix = useCallback(() => {
    setUserFix(null);
  }, []);

  const nearestHubLabel = useMemo(() => {
    if (!userFix) {
      return undefined;
    }
    const pool =
      visibleWaypoints.length > 0
        ? visibleWaypoints
        : REGIONAL_COCKPIT_WAYPOINTS;
    let closest: CockpitWaypoint | null = null;
    let closestKm = Number.POSITIVE_INFINITY;
    for (const waypoint of pool) {
      const distance = haversineKm(
        [userFix.lat, userFix.lng],
        [waypoint.lat, waypoint.lng]
      );
      if (distance < closestKm) {
        closestKm = distance;
        closest = waypoint;
      }
    }
    if (!closest || !Number.isFinite(closestKm)) {
      return undefined;
    }
    const distanceLabel =
      closestKm < 0.2
        ? "nearby"
        : closestKm < 100
          ? `${closestKm.toFixed(1)} km`
          : `${Math.round(closestKm)} km`;
    return `${closest.name} (${distanceLabel})`;
  }, [userFix, visibleWaypoints]);

  const hudSurfaceClass = highContrast
    ? "border border-[#132625] bg-[#FFFFFF]"
    : trailMode
      ? "border border-[color:var(--pothik-hairline)] bg-[#FBF9F4]"
      : "border border-[color:var(--pothik-hairline)] bg-[#FBF9F4]/95 shadow-[var(--pothik-shadow-editorial)] backdrop-blur-xs";

  const trackSurfaceClass = highContrast
    ? "border border-[#132625] bg-[#FFFFFF]"
    : trailMode
      ? "border border-[color:var(--pothik-hairline)] bg-[#F1ECE1]"
      : "border border-[color:var(--pothik-hairline)] bg-[#F1ECE1]/95 shadow-[var(--pothik-shadow-editorial)] backdrop-blur-xs";

  const activeSegmentClass = highContrast
    ? "border-2 border-[#132625] bg-[#132625] text-[#FFFFFF] font-bold"
    : "border border-[color:var(--pothik-hairline)] bg-[#FFFFFF] text-[#1B5E3F] shadow-xs";

  const inactiveSegmentClass = highContrast
    ? "border border-transparent text-[#132625] hover:bg-[#F1ECE1]"
    : "border border-transparent text-[#3B5250] hover:text-[#132625]";

  const advisorySurfaceClass = highContrast
    ? "border border-[#132625] bg-[#FFFFFF] text-[#132625]"
    : trailMode
      ? "border border-[#C97A1B]/40 bg-[#FBF9F4] text-[#9A5B10]"
      : "border border-[#C97A1B]/40 bg-[#FBF9F4]/95 text-[#9A5B10] shadow-[var(--pothik-shadow-editorial)] backdrop-blur-xs";

  return (
    <section
      aria-label="Live corridor map cockpit"
      className="flex w-full min-w-0 flex-col gap-2.5"
    >
      {/* Top editorial HUD bar in normal flex flow — never obstructs map tiles or collides with chips */}
      <div
        className={cn(
          "flex w-full min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5",
          hudSurfaceClass
        )}
      >
        {/* Corridor readout */}
        <div className="min-w-0 max-w-full">
          <h1 className="flex max-w-full items-center gap-1.5 font-display text-sm font-semibold leading-tight tracking-[-0.01em] text-[#132625] sm:text-base">
            <span className="truncate">{origin}</span>
            <span className="sr-only"> to </span>
            <ArrowRight
              className="h-3.5 w-3.5 shrink-0 text-[#3B5250]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="truncate">{destination}</span>
          </h1>

          <div className="mt-1 flex flex-wrap items-center gap-2">
            {activeCorridor ? (
              <span className="font-mono-num text-xs font-medium text-[#3B5250]">
                {activeCorridor.distanceKm} km ·{" "}
                {formatDurationCompact(activeCorridor.durationMinutes)}
              </span>
            ) : null}

            {showOfflineBadge ? (
              <StatusBadge
                tone="advisory"
                size="sm"
                icon={<WifiOff className="h-3 w-3" strokeWidth={1.75} />}
              >
                Offline Corridor View
              </StatusBadge>
            ) : (
              <StatusBadge tone="verified" size="sm">
                {isHydrating ? "Updating Route" : "Live Corridor"}
              </StatusBadge>
            )}

            {viewMode === "3d" ? (
              <StatusBadge
                tone={
                  atmospherePreset.mode === "winter_dusk"
                    ? "advisory"
                    : "neutral"
                }
                size="sm"
                icon={renderAtmosphereIcon(atmospherePreset.mode)}
              >
                <span data-testid="atmosphere-badge">
                  {atmospherePreset.label}
                </span>
              </StatusBadge>
            ) : null}
          </div>
        </div>

        {/* Control cluster */}
        <div className="flex min-w-0 max-w-full flex-wrap items-center justify-start gap-1.5 sm:justify-end">
          <div
            role="group"
            aria-label="Map layer mode"
            className={cn(
              "inline-flex items-center rounded-xl p-0.5",
              trackSurfaceClass
            )}
          >
            <button
              type="button"
              data-testid="layer-toggle-street"
              aria-pressed={layerMode === "street"}
              onClick={() => handleSelectLayer("street")}
              className={cn(
                "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                layerMode === "street"
                  ? activeSegmentClass
                  : inactiveSegmentClass
              )}
            >
              <Layers className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{TILE_LAYER_CONFIG.street.label}</span>
            </button>
            <button
              type="button"
              data-testid="layer-toggle-topo"
              aria-pressed={layerMode === "topo"}
              onClick={() => handleSelectLayer("topo")}
              className={cn(
                "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                layerMode === "topo"
                  ? activeSegmentClass
                  : inactiveSegmentClass
              )}
            >
              <Mountain className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{TILE_LAYER_CONFIG.topo.label}</span>
            </button>
          </div>

          <div
            role="group"
            aria-label="Map view mode"
            className={cn(
              "inline-flex items-center rounded-xl p-0.5",
              trackSurfaceClass
            )}
          >
            <button
              type="button"
              data-testid="view-toggle-2d"
              aria-pressed={viewMode === "2d"}
              onClick={() => handleSelectViewMode("2d")}
              className={cn(
                "inline-flex min-h-[44px] items-center whitespace-nowrap rounded-[10px] px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                viewMode === "2d" ? activeSegmentClass : inactiveSegmentClass
              )}
            >
              2D
            </button>
            <button
              type="button"
              data-testid="view-toggle-3d"
              aria-pressed={viewMode === "3d"}
              onClick={() => handleSelectViewMode("3d")}
              className={cn(
                "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                viewMode === "3d" ? activeSegmentClass : inactiveSegmentClass
              )}
            >
              <Mountain className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>3D Terrain</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="open-offline-packs-btn"
            onClick={handleOpenOfflinePacks}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold text-[#132625] transition-colors hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              hudSurfaceClass
            )}
          >
            <HardDriveDownload
              className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Offline Maps</span>
            {savedPacksCount > 0 ? (
              <span
                data-testid="offline-packs-saved-badge"
                className="font-mono-num rounded-full bg-[#1B5E3F] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-[#FBF9F4]"
              >
                {savedPacksCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            data-testid="check-weather-bypass-btn"
            disabled={isCheckingProactive}
            onClick={() => {
              void handleRunProactiveCheck();
            }}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold text-[#132625] transition-colors hover:bg-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              hudSurfaceClass
            )}
          >
            <CloudRain
              className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>
              {isCheckingProactive ? "Checking..." : "Weather Check"}
            </span>
          </button>

          <button
            type="button"
            data-testid="recenter-map-button"
            aria-label="Recenter corridor map"
            onClick={handleRecenter}
            className={cn(
              "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#132625] transition-colors hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              hudSurfaceClass
            )}
          >
            <Crosshair className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      <LiveLocationBar
        onLocationFix={handleLocationFix}
        onClear={handleClearLocationFix}
        activeCorridorLabel={`${origin} to ${destination}`}
        {...(nearestHubLabel !== undefined ? { nearestHubLabel } : {})}
      />

      {/* Normal-flow weather / preview / fallback banners directly above map stage */}
      {proactiveOverlay && !bannerDismissed ? (
        <div className="flex w-full min-w-0 flex-col gap-2">
          <ProactiveBanner
            overlay={proactiveOverlay}
            bypassApplied={bypassApplied}
            displayCurrency={displayCurrency}
            onReviewBypass={handleReviewBypass}
            onDismiss={handleDismissBanner}
          />
        </div>
      ) : null}

      {packPreviewBounds ? (
        <div
          role="status"
          data-testid="pack-preview-banner"
          className={cn(
            "flex w-full max-w-sm items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium",
            advisorySurfaceClass
          )}
        >
          <HardDriveDownload
            className="h-3.5 w-3.5 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1 leading-snug">
            Previewing offline map area
          </span>
          <button
            type="button"
            data-testid="clear-pack-preview-btn"
            onClick={handleClearPackPreview}
            className={cn(
              "inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                : "border-[#C97A1B]/35 bg-[#C97A1B]/12 text-[#9A5B10] hover:bg-[#C97A1B]/20"
            )}
          >
            Clear Preview
          </button>
        </div>
      ) : null}

      {fallbackNotice ? (
        <div
          role="status"
          data-testid="map-fallback-notice"
          className={cn(
            "flex w-full max-w-md items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium",
            advisorySurfaceClass
          )}
        >
          <AlertTriangle
            className="h-3.5 w-3.5 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1 leading-snug">{fallbackNotice}</span>
          <button
            type="button"
            aria-label="Dismiss map notice"
            onClick={() => setFallbackNotice(null)}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#3B5250] transition-colors hover:bg-[#F1ECE1] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Static unobstructed map stage — strictly zero Motion layout wrappers (ADR-004) */}
      <div
        data-testid="live-cockpit-stage"
        className={cn(
          "relative h-[360px] min-h-[320px] w-full min-w-0 overflow-hidden rounded-2xl bg-[#F1ECE1] sm:h-[420px] sm:min-h-[380px] lg:h-[clamp(420px,calc(100dvh-24rem),660px)]",
          highContrast
            ? "border border-[#132625]"
            : "border border-[color:var(--pothik-hairline)] shadow-[var(--pothik-shadow-editorial)]"
        )}
      >
        {viewMode === "3d" ? (
          <FeatureErrorBoundary
            featureName="3D Terrain Map"
            fallbackMode="map"
            onSwitchTo2DMap={handleErrorBoundarySwitch2D}
          >
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-[#F1ECE1] p-4">
                  <ShimmerSkeleton
                    variant="card"
                    label="Loading 3D mountain terrain"
                    className="max-w-sm"
                  />
                </div>
              }
            >
              <LazyMapLibre3DCanvas
                corridors={corridors}
                activeCorridorId={activeCorridor?.id ?? null}
                layerMode={layerMode}
                waypoints={visibleWaypoints}
                travelMonth={travelMonth}
                departureHour={departureHour}
                recenterNonce={recenterNonce}
                proactiveOverlay={visibleProactiveOverlay}
                packPreviewBounds={packPreviewBounds}
                onSelectCorridor={handleSelectCorridor}
                onSelectWaypoint={handleSelectWaypoint}
                onWebglContextLost={handleWebglContextLost}
              />
            </Suspense>
          </FeatureErrorBoundary>
        ) : (
          <LeafletMapCanvas
            corridors={corridors}
            activeCorridorId={activeCorridor?.id ?? null}
            layerMode={layerMode}
            waypoints={visibleWaypoints}
            recenterNonce={recenterNonce}
            proactiveOverlay={visibleProactiveOverlay}
            packPreviewBounds={packPreviewBounds}
            onSelectCorridor={handleSelectCorridor}
            onSelectWaypoint={handleSelectWaypoint}
          />
        )}
      </div>

      {/* Selected waypoint preview in normal flex flow directly below map stage */}
      {selectedWaypoint && !sheetOpen ? (
        <div
          data-testid="selected-waypoint-banner"
          className={cn(
            "flex w-full min-w-0 items-start gap-2 rounded-2xl px-3.5 py-2.5 sm:max-w-md",
            hudSurfaceClass
          )}
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <p className="truncate font-display text-sm font-semibold text-[#132625]">
                {selectedWaypoint.name}
              </p>
              <span className="font-mono-num text-[11px] font-medium text-[#3B5250]">
                {selectedWaypoint.elevationM}m
              </span>
            </div>
            <p className="line-clamp-2 text-xs text-[#3B5250]">
              {selectedWaypoint.networkNote}
            </p>
          </div>
          <button
            type="button"
            onClick={handleInspectSelectedWaypoint}
            className={cn(
              "inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                : "border-[#1B5E3F]/25 bg-[#1B5E3F]/10 text-[#1B5E3F] hover:bg-[#1B5E3F]/20"
            )}
          >
            Details
          </button>
          <button
            type="button"
            aria-label="Dismiss waypoint preview"
            onClick={() => setSelectedWaypoint(null)}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-[#3B5250] transition-colors hover:bg-[#F1ECE1] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Corridor switcher, waypoint filters, and detail sheet trigger in normal flow below map */}
      <div
        className={cn(
          "flex w-full min-w-0 flex-col gap-1.5 rounded-2xl p-2 sm:p-2.5",
          hudSurfaceClass
        )}
      >
        <div
          role="group"
          aria-label="Corridor choices"
          className="flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto sm:flex-wrap"
        >
          {corridors.map((corridor) => {
            const isActive = activeCorridor?.id === corridor.id;
            return (
              <button
                key={corridor.id}
                type="button"
                data-testid={`corridor-chip-${corridor.id}`}
                aria-pressed={isActive}
                onClick={() => handleSelectCorridor(corridor.id)}
                className={cn(
                  "inline-flex min-h-[44px] max-w-[240px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  isActive
                    ? corridor.isBlocked
                      ? highContrast
                        ? "border-[#132625] bg-[#B83227] text-[#FFFFFF] font-semibold"
                        : "border-[#B83227] bg-[#B83227] text-[#FBF9F4]"
                      : highContrast
                        ? "border-[#132625] bg-[#1B5E3F] text-[#FFFFFF] font-semibold"
                        : "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                    : corridor.isBlocked
                      ? highContrast
                        ? "border-[#132625] bg-[#FFFFFF] text-[#B83227]"
                        : "border-[#B83227]/35 bg-[#B83227]/10 text-[#B83227] hover:bg-[#B83227]/20"
                      : highContrast
                        ? "border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                        : "border-[color:var(--pothik-hairline)] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                )}
              >
                <span className="truncate">{corridor.name}</span>
                <span
                  className={cn(
                    "font-mono-num shrink-0 text-[11px]",
                    isActive ? "text-[#FBF9F4]/90" : "text-[#3B5250]"
                  )}
                >
                  {corridor.distanceKm} km
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="group"
            aria-label="Waypoint filters"
            className="flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto sm:flex-wrap"
          >
            {WAYPOINT_CATEGORY_ORDER.map((category) => {
              const isActive = activeCategories.includes(category);
              const meta = WAYPOINT_CATEGORY_META[category];
              return (
                <button
                  key={category}
                  type="button"
                  data-testid={`waypoint-filter-${category}`}
                  aria-pressed={isActive}
                  onClick={() => handleToggleCategory(category)}
                  className={cn(
                    "inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                    isActive
                      ? highContrast
                        ? "border-[#132625] bg-[#1B5E3F] text-[#FFFFFF] font-semibold"
                        : "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                      : highContrast
                        ? "border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                        : "border-[color:var(--pothik-hairline)] bg-[#FFFFFF] text-[#3B5250] hover:border-[#132625]/25 hover:text-[#132625]"
                  )}
                >
                  {renderFilterIcon(category)}
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>

          <ActionButton
            variant="primary"
            data-testid="open-corridor-sheet"
            onClick={handleOpenCorridorSheet}
            className="w-full shrink-0 rounded-full lg:w-auto"
          >
            Inspect Corridor &amp; Waypoints
          </ActionButton>
        </div>
      </div>

      {/* Lazy-mounted tactile detail sheet (keeps vendor-sheet deferred) */}
      {sheetMounted ? (
        <Suspense fallback={null}>
          <LazyCorridorDetailSheet
            open={sheetOpen}
            onOpenChange={setSheetOpen}
            corridor={activeCorridor}
            origin={origin}
            destination={destination}
            waypoints={visibleWaypoints}
            selectedWaypoint={selectedWaypoint}
            isFallbackActive={isFallbackActive}
            onSelectWaypoint={handleSelectWaypoint}
          />
        </Suspense>
      ) : null}

      {/* Lazy-mounted human-confirmed weather bypass sheet */}
      {bypassSheetMounted && proactiveOverlay ? (
        <Suspense fallback={null}>
          <LazyProactiveBypassSheet
            open={bypassSheetOpen}
            onOpenChange={setBypassSheetOpen}
            overlay={proactiveOverlay}
            displayCurrency={displayCurrency}
            isApplying={isApplyingBypass}
            onConfirmBypass={() => {
              void handleConfirmBypass();
            }}
            onKeepPrimary={handleKeepPrimaryRoute}
          />
        </Suspense>
      ) : null}

      {/* Lazy-mounted bounded offline corridor map packs sheet */}
      {offlineSheetMounted ? (
        <Suspense fallback={null}>
          <LazyOfflinePacksSheet
            open={offlineSheetOpen}
            onOpenChange={setOfflineSheetOpen}
            activeDestination={destination}
            previewPackId={previewPackId}
            onPreviewBounds={handlePreviewBounds}
            onSavedPacksChanged={setSavedPacksCount}
          />
        </Suspense>
      ) : null}
    </section>
  );
}
