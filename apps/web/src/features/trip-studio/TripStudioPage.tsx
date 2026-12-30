import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  MapPin,
  Minus,
  Plus,
  Search,
  Share2,
} from "lucide-react";
import heroPhoto from "@/assets/hero.png";
import { HeritagePanoramaSvg } from "@/components/atmosphere/HeritagePanoramaSvg";
import { NerWaveDivider } from "@/components/atmosphere/NerWaveDivider";
import { EditorialSplitText } from "@/components/crafted/EditorialSplitText";
import { FloatingPlannerBar } from "@/components/crafted/FloatingPlannerBar";
import { isApiClientError, pothikApi } from "@/api/client";
import type {
  AmsAssessmentResponse,
  BudgetOptionsResponse,
  BudgetTierOption,
  DietPreference,
  FareBenchmarkResponse,
  GeocodeSuggestion,
  TravelerProfile,
} from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { ErrorNotice } from "@/design-system/ErrorNotice";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import { AnimatedNumber, useShouldDisableMotion } from "@/design-system/motion";
import { SectionHeader } from "@/design-system/SectionHeader";
import { ShimmerSkeleton } from "@/design-system/ShimmerSkeleton";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useTripStore } from "@/store/useTripStore";
import { cn } from "@/utils/cn";
import { formatDisplayMoney } from "@/utils/money";
import { buildPlanSearchParams } from "@/utils/urlSync";
import { AltitudeAmsChart } from "./AltitudeAmsChart";
import { FareBenchmarkCard } from "./FareBenchmarkCard";
import {
  departureHourToFloat,
  toBackendFoodPref,
  type SuggestedFixAction,
  type TripFixContext,
} from "./fixMapper";
import { ExploreGallery } from "./ExploreGallery";
import { HotPicksStrip } from "./HotPicksStrip";
import {
  computeCostBreakdown,
  mergeReplanPreservingLockedDays,
  normalizeItineraryDays,
  normalizeReplanDayPlans,
  type NormalizedItineraryDay,
} from "./itineraryNormalizer";
import { ItineraryTimeline } from "./ItineraryTimeline";
import { LiveFeasibilityGauge } from "./LiveFeasibilityGauge";
import {
  BUDGET_SLIDER_MAX_INR,
  BUDGET_SLIDER_MIN_INR,
  BUDGET_SLIDER_STEP_INR,
  DEPARTURE_HOUR_OPTIONS,
  MONTH_OPTIONS,
  REGIONAL_CORRIDOR_PRESETS,
  type RegionalCorridorPreset,
} from "./regionalPresets";
import { useEditorialScroll } from "./useEditorialScroll";
import { VibePromptCard } from "./VibePromptCard";

const LazyExplainableRuleSheet = lazy(() => import("./ExplainableRuleSheet"));
const LazyCostBreakdownSheet = lazy(() => import("./CostBreakdownSheet"));
const LazyHimalayanMistBg = lazy(
  () => import("@/components/atmosphere/HimalayanMistBg")
);
const LazySharePreviewModal = lazy(
  () => import("@/components/sharing/SharePreviewModal")
);

const PROFILE_OPTIONS: readonly TravelerProfile[] = [
  "Youth",
  "Family",
  "Seniors",
  "Mixed",
] as const;

const DIET_OPTIONS: readonly DietPreference[] = [
  "Any",
  "Veg",
  "Non-Veg",
  "Regional",
] as const;

const DEBOUNCE_MS = 250;

interface PlaceSearchFieldProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (nextValue: string) => void;
}

function PlaceSearchField({
  id,
  label,
  value,
  placeholder,
  onChange,
}: PlaceSearchFieldProps) {
  const [userEdited, setUserEdited] = useState(false);
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!userEdited) {
      return;
    }
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void pothikApi
        .searchPlaces({ q: trimmed, limit: 5 }, { signal: controller.signal })
        .then((response) => {
          if (controller.signal.aborted) {
            return;
          }
          const items = Array.isArray(response.results) ? response.results : [];
          setSuggestions(items);
          setIsOpen(items.length > 0);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setSuggestions([]);
            setIsOpen(false);
          }
        });
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [userEdited, value]);

  const handleSelect = (suggestion: GeocodeSuggestion) => {
    void triggerLightTick();
    setUserEdited(false);
    setSuggestions([]);
    setIsOpen(false);
    onChange(suggestion.name);
  };

  return (
    <div className="relative min-w-0 flex-1 space-y-1.5">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-[#3B5250]"
      >
        {label}
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#3B5250]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? `${id}-suggestions` : undefined}
          aria-autocomplete="list"
          onChange={(event) => {
            setUserEdited(true);
            onChange(event.target.value);
          }}
          onBlur={() => {
            setIsOpen(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setIsOpen(false);
            }
          }}
          className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[#FBF9F4] py-2 pr-3 pl-9 text-base text-[#132625] placeholder:text-[#3B5250]/85 transition-colors focus:border-[#1B5E3F] focus:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
        />
      </div>

      {isOpen && suggestions.length > 0 ? (
        <ul
          id={`${id}-suggestions`}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute right-0 left-0 z-40 mt-1 max-h-60 overflow-y-auto rounded-xl border border-[color:var(--pothik-hairline)] bg-[#FFFFFF] p-1 shadow-[var(--pothik-shadow-floating)]"
        >
          {suggestions.map((suggestion, index) => (
            <li key={`${suggestion.name}-${suggestion.lat}-${index}`} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handleSelect(suggestion)}
                className="flex min-h-[44px] w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-sm text-[#132625] transition-colors hover:bg-[#F1ECE1] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1B5E3F]"
              >
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {suggestion.name}
                  </span>
                  {suggestion.state || suggestion.locality ? (
                    <span className="block truncate text-xs text-[#3B5250]">
                      {[suggestion.locality, suggestion.state]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function resolveOptionTotals(
  option: BudgetTierOption,
  travelers: number
): { totalInr: number; perPersonInr: number } {
  const safePax = Math.max(1, travelers);
  const rawTotal =
    typeof option.estimated_total_inr === "number" &&
    Number.isFinite(option.estimated_total_inr)
      ? option.estimated_total_inr
      : 0;
  const rawPerPerson =
    typeof option.per_person_inr === "number" &&
    Number.isFinite(option.per_person_inr)
      ? option.per_person_inr
      : 0;

  if (rawTotal > 0 && rawPerPerson > 0) {
    return { totalInr: rawTotal, perPersonInr: rawPerPerson };
  }
  if (rawTotal > 0) {
    return { totalInr: rawTotal, perPersonInr: Math.round(rawTotal / safePax) };
  }
  return {
    totalInr: Math.round(rawPerPerson * safePax),
    perPersonInr: rawPerPerson,
  };
}

export function TripStudioPage() {
  const navigate = useNavigate();
  const pageScopeRef = useRef<HTMLDivElement | null>(null);
  useEditorialScroll(pageScopeRef);

  const origin = useTripStore((state) => state.origin);
  const destination = useTripStore((state) => state.destination);
  const days = useTripStore((state) => state.days);
  const travelers = useTripStore((state) => state.travelers);
  const budgetInr = useTripStore((state) => state.budgetInr);
  const profile = useTripStore((state) => state.profile);
  const diet = useTripStore((state) => state.diet);
  const travelMonth = useTripStore((state) => state.travelMonth);
  const departureHour = useTripStore((state) => state.departureHour);
  const lockedDays = useTripStore((state) => state.lockedDays);
  const routePlan = useTripStore((state) => state.routePlan);
  const itineraryDetails = useTripStore((state) => state.itineraryDetails);
  const constraintReport = useTripStore((state) => state.constraintReport);
  const isPlanning = useTripStore((state) => state.isPlanning);

  const setTripParams = useTripStore((state) => state.setTripParams);
  const toggleLockedDay = useTripStore((state) => state.toggleLockedDay);
  const setRoutePlan = useTripStore((state) => state.setRoutePlan);
  const setItineraryDetails = useTripStore((state) => state.setItineraryDetails);
  const setConstraintReport = useTripStore((state) => state.setConstraintReport);
  const setActiveCorridorId = useTripStore((state) => state.setActiveCorridorId);
  const setPlanningStatus = useTripStore((state) => state.setPlanningStatus);

  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const disableMotion = useShouldDisableMotion();
  const staticHero = disableMotion || trailMode || reduceMotion || highContrast;

  const [budgetResponse, setBudgetResponse] =
    useState<BudgetOptionsResponse | null>(null);
  const [fareBenchmark, setFareBenchmark] =
    useState<FareBenchmarkResponse | null>(null);
  const [amsAssessment, setAmsAssessment] =
    useState<AmsAssessmentResponse | null>(null);
  const [fareLoading, setFareLoading] = useState(false);
  const [amsLoading, setAmsLoading] = useState(false);
  const [noticeError, setNoticeError] = useState<{
    isOffline: boolean;
    message: string;
  } | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [replannedDays, setReplannedDays] = useState<
    NormalizedItineraryDay[] | null
  >(null);
  const [isReplanning, setIsReplanning] = useState(false);
  const [replanNotice, setReplanNotice] = useState<string | null>(null);

  const [sheetMounted, setSheetMounted] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [costSheetMounted, setCostSheetMounted] = useState(false);
  const [costSheetOpen, setCostSheetOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const departureOptions = useMemo(() => {
    if (DEPARTURE_HOUR_OPTIONS.some((opt) => opt.value === departureHour)) {
      return DEPARTURE_HOUR_OPTIONS;
    }
    return [
      ...DEPARTURE_HOUR_OPTIONS,
      { value: departureHour, label: `${departureHour} IST` },
    ].sort((a, b) => a.value.localeCompare(b.value));
  }, [departureHour]);

  const tripFixContext: TripFixContext = useMemo(
    () => ({
      days,
      departureHour,
      travelMonth,
      profile,
    }),
    [days, departureHour, travelMonth, profile]
  );

  useEffect(() => {
    setReplannedDays(null);
    setReplanNotice(null);
  }, [origin, destination, days, profile]);

  useEffect(() => {
    const cleanOrigin = origin.trim();
    const cleanDestination = destination.trim();
    if (cleanOrigin.length === 0 || cleanDestination.length === 0) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const departureFloat = departureHourToFloat(departureHour);
      const foodPref = toBackendFoodPref(diet);

      setPlanningStatus(true, null);
      setFareLoading(true);
      setAmsLoading(true);

      void (async () => {
        const [fareResult, amsResult] = await Promise.allSettled([
          pothikApi.getFareBenchmark(
            {
              origin: cleanOrigin,
              destination: cleanDestination,
              travelers,
              travel_month: travelMonth,
            },
            { signal: controller.signal }
          ),
          pothikApi.getAmsAssessment(
            {
              origin: cleanOrigin,
              destination: cleanDestination,
              days,
              travel_month: travelMonth,
              traveler_profile: profile,
            },
            { signal: controller.signal }
          ),
        ]);

        if (controller.signal.aborted) {
          return;
        }

        if (fareResult.status === "fulfilled") {
          setFareBenchmark(fareResult.value);
        }
        if (amsResult.status === "fulfilled") {
          setAmsAssessment(amsResult.value);
        }

        setFareLoading(false);
        setAmsLoading(false);
      })();

      void pothikApi
        .getItineraryDetails(
          {
            origin: cleanOrigin,
            destination: cleanDestination,
            days,
            budget_inr: budgetInr,
            food_pref: foodPref,
            travelers,
            age_group: profile,
            departure_hour: departureFloat,
            travel_month: travelMonth,
          },
          { signal: controller.signal }
        )
        .then((details) => {
          if (!controller.signal.aborted && details) {
            setItineraryDetails(details);
          }
        })
        .catch(() => {
          // Keep deterministic fallback timeline active if itinerary details fail or abort.
        });

      void (async () => {
        const [routeResult, budgetResult] = await Promise.allSettled([
          pothikApi.planRoutes(
            {
              origin: cleanOrigin,
              destination: cleanDestination,
              age_group: profile,
              departure_hour: departureFloat,
              travel_month: travelMonth,
            },
            { signal: controller.signal }
          ),
          pothikApi.getBudgetOptions(
            {
              origin: cleanOrigin,
              destination: cleanDestination,
              preferred_destination: cleanDestination,
              days,
              travelers,
              budget_inr: budgetInr,
              total_budget_inr: budgetInr,
              age_group: profile,
              food_pref: foodPref,
              departure_hour: departureFloat,
              travel_month: travelMonth,
              strict_budget: true,
            },
            { signal: controller.signal }
          ),
        ]);

        if (controller.signal.aborted) {
          return;
        }

        const routeAborted =
          routeResult.status === "rejected" &&
          isApiClientError(routeResult.reason) &&
          routeResult.reason.code === "ABORTED";
        const budgetAborted =
          budgetResult.status === "rejected" &&
          isApiClientError(budgetResult.reason) &&
          budgetResult.reason.code === "ABORTED";

        if (routeAborted && budgetAborted) {
          return;
        }

        let nextError: { isOffline: boolean; message: string } | null = null;

        if (routeResult.status === "fulfilled") {
          setRoutePlan(routeResult.value);
          setConstraintReport(routeResult.value.constraint_report ?? null);
          if (routeResult.value.active_route_id) {
            setActiveCorridorId(routeResult.value.active_route_id);
          }
        } else if (!routeAborted) {
          const reason: unknown = routeResult.reason;
          if (isApiClientError(reason)) {
            nextError = {
              isOffline: reason.isOffline,
              message: reason.userMessage,
            };
          } else {
            nextError = {
              isOffline: false,
              message:
                "Unable to check regional safety right now. Saved trip details remain available.",
            };
          }
        }

        if (budgetResult.status === "fulfilled") {
          setBudgetResponse(budgetResult.value);
          const fallbackReport =
            budgetResult.value.options[0]?.constraint_report;
          if (routeResult.status === "rejected" && !routeAborted && fallbackReport) {
            setConstraintReport(fallbackReport);
          }
        } else if (!budgetAborted && !nextError) {
          const reason: unknown = budgetResult.reason;
          if (isApiClientError(reason)) {
            nextError = {
              isOffline: reason.isOffline,
              message: reason.userMessage,
            };
          } else {
            nextError = {
              isOffline: false,
              message:
                "Budget tiers could not refresh right now. Your inputs are preserved.",
            };
          }
        }

        setNoticeError(nextError);
        setPlanningStatus(false, nextError?.message ?? null);
      })();
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    origin,
    destination,
    days,
    travelers,
    budgetInr,
    profile,
    diet,
    travelMonth,
    departureHour,
    refreshNonce,
    setPlanningStatus,
    setRoutePlan,
    setItineraryDetails,
    setConstraintReport,
    setActiveCorridorId,
  ]);

  const handleApplyPreset = (preset: RegionalCorridorPreset) => {
    void triggerLightTick();
    setTripParams({
      origin: preset.origin,
      destination: preset.destination,
      days: preset.days,
      travelers: preset.travelers,
      budgetInr: preset.budgetInr,
      profile: preset.profile,
      travelMonth: preset.travelMonth,
      departureHour: preset.departureHour,
    });
  };

  const handleSwapEndpoints = () => {
    void triggerLightTick();
    setTripParams({ origin: destination, destination: origin });
  };

  const handleApplyFix = (fix: SuggestedFixAction) => {
    if (fix.navigateTo) {
      void triggerLightTick();
      navigate(fix.navigateTo);
      return;
    }
    if (fix.tripPatch) {
      void triggerSuccessPulse();
      setTripParams(fix.tripPatch);
    }
  };

  const handleOpenRuleSheet = () => {
    setSheetMounted(true);
    setSheetOpen(true);
  };

  const handleOpenCostSheet = () => {
    setCostSheetMounted(true);
    setCostSheetOpen(true);
  };

  const handleRetry = () => {
    void triggerLightTick();
    setRefreshNonce((prev) => prev + 1);
  };

  const sliderBudgetValue = Math.min(
    BUDGET_SLIDER_MAX_INR,
    Math.max(BUDGET_SLIDER_MIN_INR, budgetInr)
  );
  const perPersonBudget = Math.round(budgetInr / Math.max(1, travelers));

  const shareOrigin = origin.trim() || "Siliguri";
  const shareDestination = destination.trim() || "Darjeeling";
  const activeMonthLabel = useMemo(
    () =>
      MONTH_OPTIONS.find((option) => option.value === travelMonth)?.label ??
      "November",
    [travelMonth]
  );
  const formattedShareBudget = formatDisplayMoney(budgetInr, displayCurrency);
  const formattedSharePerPerson = formatDisplayMoney(
    perPersonBudget,
    displayCurrency
  );
  const planShareUrl = useMemo(() => {
    const query = buildPlanSearchParams({
      origin: shareOrigin,
      destination: shareDestination,
      days,
      travelers,
      budgetInr,
      profile,
      travelMonth,
      departureHour,
    });
    const path = query.length > 0 ? `/plan?${query}` : "/plan";
    if (typeof window !== "undefined" && window.location.origin) {
      return `${window.location.origin}${path}`;
    }
    return `https://pothik-planner.vercel.app${path}`;
  }, [
    shareOrigin,
    shareDestination,
    days,
    travelers,
    budgetInr,
    profile,
    travelMonth,
    departureHour,
  ]);
  const planShareMetaItems = useMemo(
    () =>
      [
        { label: "Days", value: String(days) },
        { label: "Travelers", value: String(travelers) },
        { label: "Budget", value: formattedShareBudget },
        { label: "Month", value: activeMonthLabel },
      ] as const,
    [days, travelers, formattedShareBudget, activeMonthLabel]
  );
  const planShareText = [
    `Pothik Corridor Plan: ${shareOrigin} to ${shareDestination}`,
    `${days} ${days === 1 ? "Day" : "Days"} | ${travelers} ${travelers === 1 ? "Traveler" : "Travelers"} | ${profile} | ${activeMonthLabel}`,
    `Group Budget: ${formattedShareBudget} (${formattedSharePerPerson} per person)`,
  ].join("\n");

  const displayedOptions: BudgetTierOption[] = useMemo(() => {
    if (!budgetResponse) {
      return [];
    }
    if (budgetResponse.options.length > 0) {
      return budgetResponse.options.slice(0, 3);
    }
    return budgetResponse.budget_fit.closest_options.slice(0, 3);
  }, [budgetResponse]);

  const baseItineraryDays = useMemo(
    () =>
      normalizeItineraryDays({
        details: itineraryDetails,
        routePlan,
        origin,
        destination,
        days,
        budgetInr,
      }),
    [itineraryDetails, routePlan, origin, destination, days, budgetInr]
  );

  const activeItineraryDays = replannedDays ?? baseItineraryDays;

  const costBreakdown = useMemo(
    () =>
      computeCostBreakdown({
        budgetInr,
        travelers,
        days: activeItineraryDays.length || days,
        details: itineraryDetails,
        activeTier: budgetResponse?.options[0] ?? null,
        destination,
      }),
    [
      budgetInr,
      travelers,
      activeItineraryDays.length,
      days,
      itineraryDetails,
      budgetResponse,
      destination,
    ]
  );

  const handleTriggerReplan = async (reason: "weather" | "pace" | "budget") => {
    if (isReplanning || activeItineraryDays.length === 0) {
      return;
    }

    const currentDays = activeItineraryDays;
    const currentLocked = [...lockedDays];
    const activeRouteName =
      routePlan?.routes.find(
        (route) => route.id === routePlan.active_route_id || route.is_recommended
      )?.name ?? "";

    setIsReplanning(true);
    setReplanNotice(null);

    try {
      const response = await pothikApi.replanRoutes({
        origin,
        destination,
        disruption:
          reason === "weather"
            ? "Weather / Rain Advisory"
            : reason === "pace"
              ? "Slower Pace"
              : "Budget Trim",
        disruption_type: reason,
        days_left: currentDays.length,
        remaining_days: currentDays.length,
        current_route_name: activeRouteName,
        travelers,
        current_days_plan: currentDays.map((day) => ({
          day: day.dayNumber,
          title: day.title,
          best_hours: "07:00 AM - 04:30 PM",
          rush_level: day.rushLevel,
          stops: day.blocks.map((block) => block.title),
          estimated_inr: day.estimatedInr,
          transit_eta_min: day.transitEtaMinutes,
          stay_hint: day.stayHint,
        })),
        current_total_inr: budgetInr,
        age_group: profile,
        departure_hour: departureHourToFloat(departureHour),
        travel_month: travelMonth,
        locked_days: currentLocked,
      });

      const normalizedReplanned = normalizeReplanDayPlans({
        updatedDays: response.updated_days_plan ?? [],
        origin,
        destination,
        budgetInr,
        routePlan,
        fallbackDays: currentDays,
      });

      const merged = mergeReplanPreservingLockedDays(
        currentDays,
        normalizedReplanned,
        currentLocked
      );

      setReplannedDays(merged);
      if (response.constraint_report) {
        setConstraintReport(response.constraint_report);
      }

      void triggerSuccessPulse();
      if (currentLocked.length > 0) {
        const labelList = currentLocked
          .map((num) => `Day ${num}`)
          .join(", ");
        setReplanNotice(
          `Remaining days adapted. Locked ${labelList} preserved intact.`
        );
      } else {
        setReplanNotice("Schedule adapted for current hill conditions.");
      }
    } catch (err) {
      const message = isApiClientError(err)
        ? err.userMessage
        : "Could not adapt remaining days right now. Your saved schedule stays unchanged.";
      setReplanNotice(
        currentLocked.length > 0
          ? `${message} Locked day plans remain preserved.`
          : message
      );
    } finally {
      setIsReplanning(false);
    }
  };

  const requestedFit = budgetResponse?.requested_destination_fit ?? null;

  const recommendedFareMaxInr = useMemo(() => {
    if (!fareBenchmark) {
      return null;
    }
    const tier = fareBenchmark.tiers.find(
      (item) => item.tier_id === fareBenchmark.recommended_tier
    );
    if (
      !tier ||
      !tier.available ||
      tier.total_max_inr === null ||
      tier.total_max_inr <= 0
    ) {
      return null;
    }
    return tier.total_max_inr;
  }, [fareBenchmark]);

  const handleAddAcclimatizationNight = () => {
    setTripParams({ days: Math.min(14, days + 1) });
  };

  const handleJumpToPlanner = () => {
    void triggerLightTick();
    const target = document.getElementById("corridor-planner-controls");
    if (target) {
      target.scrollIntoView({
        behavior: staticHero ? "auto" : "smooth",
        block: "start",
      });
    }
  };

  const handleSelectGalleryDestination = (destinationName: string) => {
    void triggerLightTick();
    setTripParams({ destination: destinationName });
    const target = document.getElementById("corridor-planner-controls");
    if (target && typeof target.scrollIntoView === "function") {
      target.scrollIntoView({
        behavior: staticHero ? "auto" : "smooth",
        block: "start",
      });
    }
  };

  return (
    <div
      ref={pageScopeRef}
      className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6 overflow-x-clip"
    >
      <div className="relative w-full min-w-0 max-w-full">
        <section
          data-testid="pothik-hero-landing"
          aria-label="Himalayan corridor planner overview"
          className={cn(
            "relative flex min-h-[280px] flex-col justify-between overflow-hidden rounded-[28px] border bg-[#132625] px-5 pt-8 pb-12 text-[#FBF9F4] sm:min-h-[340px] sm:px-8 sm:pt-10 sm:pb-16 lg:min-h-[400px] lg:px-12 lg:pt-12 lg:pb-20 print-hidden",
            highContrast
              ? "border-[#FFFFFF] shadow-none"
              : "border-[color:var(--pothik-hairline)] shadow-[var(--pothik-shadow-editorial)]"
          )}
        >
        {trailMode ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 420"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            data-testid="pothik-hero-topo-fallback"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <g stroke="#FBF9F4" strokeOpacity="0.14" strokeWidth="1.25">
              <path d="M-40 330 C160 250 320 340 520 265 C710 190 900 280 1240 195" />
              <path d="M-40 280 C150 195 340 290 560 205 C760 130 930 220 1240 140" />
              <path d="M-40 225 C170 135 370 235 595 145 C800 65 980 165 1240 85" />
              <path d="M-40 165 C190 80 410 175 630 88 C840 12 1030 105 1240 38" />
              <path d="M-40 380 C190 315 390 385 620 325 C830 270 1020 340 1240 265" />
              <path d="M520 420 C650 345 770 305 900 325 C1015 342 1125 300 1240 315" />
              <ellipse cx="930" cy="155" rx="145" ry="52" strokeOpacity="0.1" />
              <ellipse cx="930" cy="155" rx="88" ry="30" strokeOpacity="0.12" />
              <ellipse cx="260" cy="295" rx="115" ry="38" strokeOpacity="0.09" />
            </g>
          </svg>
        ) : highContrast ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[#132625]"
          />
        ) : (
          <>
            <img
              src={heroPhoto}
              alt="Kanchenjunga ridge and Himalayan stupa overlooking Darjeeling and Sikkim hills"
              loading="eager"
              fetchPriority="high"
              decoding="async"
              data-editorial-parallax="true"
              className="pointer-events-none absolute -top-[6%] left-0 h-[112%] w-full object-cover object-center"
            />
            {!staticHero ? (
              <Suspense fallback={null}>
                <LazyHimalayanMistBg />
              </Suspense>
            ) : null}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(105deg, rgba(19, 38, 37, 0.84) 0%, rgba(19, 38, 37, 0.62) 48%, rgba(19, 38, 37, 0.28) 100%)",
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
              style={{
                background:
                  "linear-gradient(180deg, rgba(19, 38, 37, 0) 0%, rgba(19, 38, 37, 0.58) 100%)",
              }}
            />
          </>
        )}

        <div className="relative z-10 flex max-w-2xl flex-col gap-3.5 sm:gap-4">
          <EditorialSplitText
            as="h2"
            text="The hills are calling. Let's plan your escape."
            disableMotion={staticHero}
            className={cn(
              "font-display max-w-2xl text-3xl font-semibold leading-[1.12] tracking-tight sm:text-4xl lg:text-5xl",
              highContrast ? "text-[#FFFFFF]" : "text-[#FBF9F4]"
            )}
          />
          <p
            className={cn(
              "max-w-xl font-sans text-sm leading-relaxed sm:text-base",
              highContrast ? "text-[#FFFFFF]" : "text-[#FBF9F4]/[0.88]"
            )}
          >
            Verified hill corridors, monsoon bypasses, permit rules, and offline-ready budgets across North Bengal, Dooars, and Sikkim.
          </p>
        </div>

        <div
          className={cn(
            "relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4 sm:mt-8",
            highContrast ? "border-[#FFFFFF]/40" : "border-[#FBF9F4]/20"
          )}
        >
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm">
            <span
              className={cn(
                "inline-flex min-w-0 items-center gap-1.5 font-mono-num",
                highContrast ? "text-[#FFFFFF]" : "text-[#FBF9F4]"
              )}
            >
              <MapPin
                className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="truncate">{origin.trim() || "Siliguri"}</span>
              <ArrowRight
                className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="truncate">
                {destination.trim() || "Darjeeling"}
              </span>
            </span>
            <span
              className={cn(
                "font-mono-num text-xs",
                highContrast ? "text-[#FFFFFF]" : "text-[#FBF9F4]/80"
              )}
            >
              {days}d · {travelers} pax ·{" "}
              {formatDisplayMoney(budgetInr, displayCurrency)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleJumpToPlanner}
            className={cn(
              "inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C97A1B]",
              highContrast
                ? "border-[#FFFFFF] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                : "border-[#FBF9F4]/30 bg-[#132625]/70 text-[#FBF9F4] hover:border-[#C97A1B] hover:bg-[#132625]"
            )}
          >
            <span>Jump to Corridor Planner</span>
            <ArrowDown
              className={cn(
                "h-3.5 w-3.5",
                highContrast ? "text-[#9A5B10]" : "text-[#C97A1B]"
              )}
              strokeWidth={2}
              aria-hidden="true"
            />
          </button>
        </div>
        </section>

        <FloatingPlannerBar
          id="corridor-planner-controls"
          header={
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <SectionHeader
                as="h1"
                eyebrow="Trip Studio"
                title="Plan Your Hill Corridor"
                subtitle="Set your route, budget ceiling, departure time, and traveler pace with live hill safety checks."
                className="min-w-0 flex-1"
              />
              <button
                type="button"
                data-testid="open-plan-share-preview-btn"
                onClick={() => {
                  void triggerLightTick();
                  setShareModalOpen(true);
                }}
                className="print-hidden inline-flex min-h-[44px] shrink-0 self-start items-center justify-center gap-1.5 rounded-full border border-[color:var(--pothik-hairline-strong)] bg-[var(--pothik-surface)] px-4 py-2 text-xs font-semibold text-[#132625] transition-colors duration-150 hover:border-[#1B5E3F] hover:bg-[#FBF9F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
              >
                <Share2
                  className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Share Plan</span>
              </button>
            </div>
          }
          vibeSlot={<VibePromptCard embedded onBudgetOptions={setBudgetResponse} />}
        >
          <div className="space-y-4 sm:space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <PlaceSearchField
                id="trip-origin-input"
                label="Origin"
                value={origin}
                placeholder="Search hill towns or stations"
                onChange={(nextOrigin) =>
                  setTripParams({ origin: nextOrigin })
                }
              />

              <button
                type="button"
                aria-label="Swap origin and destination"
                onClick={handleSwapEndpoints}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center self-center rounded-full border border-[color:var(--pothik-hairline)] bg-[#F1ECE1] text-[#132625] transition-colors duration-150 hover:border-[#1B5E3F] hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:self-end"
              >
                <ArrowLeftRight
                  className="h-4 w-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>

              <PlaceSearchField
                id="trip-destination-input"
                label="Destination"
                value={destination}
                placeholder="Search hill towns or passes"
                onChange={(nextDestination) =>
                  setTripParams({ destination: nextDestination })
                }
              />
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[color:var(--pothik-hairline)] pt-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-start">
              <div className="space-y-1.5 lg:col-span-3">
                <span className="block text-xs font-medium text-[#3B5250]">
                  Duration (Days)
                </span>
                <div className="flex items-center justify-between rounded-xl border border-[color:var(--pothik-hairline)] bg-[#FBF9F4] p-1">
                  <button
                    type="button"
                    aria-label="Decrease days"
                    disabled={days <= 1}
                    onClick={() => {
                      void triggerLightTick();
                      setTripParams({ days: days - 1 });
                    }}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#132625] transition-colors hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <span className="font-mono-num text-sm font-semibold text-[#132625]">
                    {days} {days === 1 ? "day" : "days"}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase days"
                    disabled={days >= 14}
                    onClick={() => {
                      void triggerLightTick();
                      setTripParams({ days: days + 1 });
                    }}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#132625] transition-colors hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 lg:col-span-3">
                <span className="block text-xs font-medium text-[#3B5250]">
                  Travelers
                </span>
                <div className="flex items-center justify-between rounded-xl border border-[color:var(--pothik-hairline)] bg-[#FBF9F4] p-1">
                  <button
                    type="button"
                    aria-label="Decrease travelers"
                    disabled={travelers <= 1}
                    onClick={() => {
                      void triggerLightTick();
                      setTripParams({ travelers: travelers - 1 });
                    }}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#132625] transition-colors hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <span className="font-mono-num text-sm font-semibold text-[#132625]">
                    {travelers} pax
                  </span>
                  <button
                    type="button"
                    aria-label="Increase travelers"
                    disabled={travelers >= 20}
                    onClick={() => {
                      void triggerLightTick();
                      setTripParams({ travelers: travelers + 1 });
                    }}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#132625] transition-colors hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 sm:col-span-2 lg:col-span-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <label
                    htmlFor="budget-slider"
                    className="text-xs font-medium text-[#3B5250]"
                  >
                    Total Group Budget Ceiling
                  </label>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <AnimatedNumber
                      value={budgetInr}
                      format={(value) =>
                        formatDisplayMoney(value, displayCurrency)
                      }
                      className="text-xl font-semibold tracking-tight text-[#132625]"
                      aria-label={`Total budget ${formatDisplayMoney(budgetInr, displayCurrency)}`}
                    />
                    <span className="font-mono-num text-xs text-[#3B5250]">
                      ({formatDisplayMoney(perPersonBudget, displayCurrency)} / pax)
                    </span>
                  </div>
                </div>
                <input
                  id="budget-slider"
                  type="range"
                  min={BUDGET_SLIDER_MIN_INR}
                  max={BUDGET_SLIDER_MAX_INR}
                  step={BUDGET_SLIDER_STEP_INR}
                  value={sliderBudgetValue}
                  onChange={(event) => {
                    const nextVal = Number(event.target.value);
                    if (Number.isFinite(nextVal)) {
                      setTripParams({ budgetInr: nextVal });
                    }
                  }}
                  className="h-11 w-full cursor-pointer accent-[#1B5E3F]"
                />
                <div className="flex justify-between font-mono-num text-[11px] text-[#3B5250]">
                  <span>{formatDisplayMoney(BUDGET_SLIDER_MIN_INR, displayCurrency)}</span>
                  <span>{formatDisplayMoney(BUDGET_SLIDER_MAX_INR, displayCurrency)}</span>
                </div>
              </div>
            </div>

            <div
              className={cn(
                "space-y-3 rounded-2xl border border-[color:var(--pothik-hairline)] p-3 sm:p-4",
                highContrast ? "bg-[#FFFFFF]" : "bg-[#F1ECE1]/55"
              )}
            >
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-end">
                <div className="space-y-1.5 lg:col-span-6">
                  <span className="block text-xs font-medium text-[#3B5250]">
                    Traveler Profile
                  </span>
                  <div
                    role="group"
                    aria-label="Traveler profile"
                    className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
                  >
                    {PROFILE_OPTIONS.map((option) => {
                      const active = profile === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            void triggerLightTick();
                            setTripParams({ profile: option });
                          }}
                          className={cn(
                            "min-h-[44px] rounded-lg border px-2.5 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                            active
                              ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                              : "border-[color:var(--pothik-hairline)] bg-[#FFFFFF] text-[#132625] hover:bg-[#FBF9F4]"
                          )}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 lg:col-span-3">
                  <label
                    htmlFor="travel-month-select"
                    className="block text-xs font-medium text-[#3B5250]"
                  >
                    Travel Month
                  </label>
                  <select
                    id="travel-month-select"
                    value={travelMonth}
                    onChange={(event) => {
                      const nextMonth = Number(event.target.value);
                      if (Number.isFinite(nextMonth)) {
                        void triggerLightTick();
                        setTripParams({ travelMonth: nextMonth });
                      }
                    }}
                    className="min-h-[44px] w-full rounded-lg border border-[color:var(--pothik-hairline)] bg-[#FFFFFF] px-3 py-2 text-base text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                  >
                    {MONTH_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 lg:col-span-3">
                  <label
                    htmlFor="departure-hour-select"
                    className="block text-xs font-medium text-[#3B5250]"
                  >
                    Departure Hour
                  </label>
                  <select
                    id="departure-hour-select"
                    value={departureHour}
                    onChange={(event) => {
                      void triggerLightTick();
                      setTripParams({ departureHour: event.target.value });
                    }}
                    className="min-h-[44px] w-full rounded-lg border border-[color:var(--pothik-hairline)] bg-[#FFFFFF] px-3 py-2 font-mono-num text-base text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                  >
                    {departureOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-[color:var(--pothik-hairline)] pt-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="shrink-0 text-xs font-medium text-[#3B5250]">
                  Food Preference
                </span>
                <div
                  role="group"
                  aria-label="Food preference"
                  className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap"
                >
                  {DIET_OPTIONS.map((option) => {
                    const active = diet === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          void triggerLightTick();
                          setTripParams({ diet: option });
                        }}
                        className={cn(
                          "min-h-[44px] rounded-lg border px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                          active
                            ? "border-[#1B5E3F]/40 bg-[#1B5E3F]/10 text-[#1B5E3F]"
                            : "border-[color:var(--pothik-hairline)] bg-[#FFFFFF] text-[#132625] hover:bg-[#FBF9F4]"
                        )}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </FloatingPlannerBar>

        <section
          aria-label="Regional corridor presets"
          className="mt-4 w-full min-w-0 max-w-full sm:mt-5 print-hidden"
        >
          <div className="flex w-full min-w-0 max-w-full flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <span className="shrink-0 font-mono text-[11px] font-medium uppercase tracking-wider text-[#3B5250]">
              Quick corridors
            </span>
            <div className="flex w-full min-w-0 max-w-full items-center gap-2 overflow-x-auto pb-1.5 [-webkit-overflow-scrolling:touch] [scrollbar-width:thin] sm:flex-1">
              {REGIONAL_CORRIDOR_PRESETS.map((preset) => {
                const isActive =
                  origin.trim().toLowerCase() === preset.origin.toLowerCase() &&
                  destination.trim().toLowerCase() ===
                    preset.destination.toLowerCase();

                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isActive}
                    title={preset.tag}
                    onClick={() => handleApplyPreset(preset)}
                    className={cn(
                      "inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                      isActive
                        ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                        : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] text-[#132625] hover:border-[#1B5E3F] hover:bg-[#F1ECE1]"
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {noticeError ? (
        <ErrorNotice
          tone="advisory"
          title={
            noticeError.isOffline
              ? "Offline mode active"
              : "Live check temporarily paused"
          }
          message={noticeError.message}
          onRetry={handleRetry}
        />
      ) : null}

      <NerWaveDivider className="print-hidden my-1" />

      <div
        data-editorial-reveal="true"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
      >
        <div className="min-w-0 lg:sticky lg:top-24 lg:col-span-5">
          <LiveFeasibilityGauge
            report={constraintReport}
            isPlanning={isPlanning}
            tripContext={tripFixContext}
            onInspectRules={handleOpenRuleSheet}
            onApplyFix={handleApplyFix}
          />
        </div>

        <div className="min-w-0 lg:col-span-7">
          <section aria-label="Budget tier options" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-semibold text-[#132625]">
                Budget Tiers
              </h2>
              <span className="font-mono-num text-xs text-[#3B5250]">
                {displayedOptions.length > 0
                  ? `${displayedOptions.length} option${displayedOptions.length === 1 ? "" : "s"}`
                  : "Live"}
              </span>
            </div>

            {requestedFit && !requestedFit.fits ? (
              <EditorialCard tone="muga" padding="sm">
                <div className="space-y-2">
                  <p className="font-serif text-sm font-semibold text-[#132625]">
                    {requestedFit.destination_name} sits above your ceiling
                  </p>
                  <p className="text-xs leading-relaxed text-[#3B5250]">
                    {requestedFit.reason ??
                      `Shortfall of ${formatDisplayMoney(requestedFit.shortfall_total_inr, displayCurrency)} for this corridor.`}
                  </p>
                  {typeof requestedFit.min_viable_total_inr === "number" &&
                  requestedFit.min_viable_total_inr > 0 ? (
                    <ActionButton
                      variant="secondary"
                      onClick={() => {
                        void triggerLightTick();
                        setTripParams({
                          budgetInr: Math.round(
                            requestedFit.min_viable_total_inr ?? budgetInr
                          ),
                        });
                      }}
                    >
                      {`Match Minimum (${formatDisplayMoney(requestedFit.min_viable_total_inr, displayCurrency)})`}
                    </ActionButton>
                  ) : null}
                </div>
              </EditorialCard>
            ) : null}

            {isPlanning && !budgetResponse ? (
              <ShimmerSkeleton
                label="Loading budget options"
                variant="card"
              />
            ) : null}

            {displayedOptions.length > 0 ? (
              <div className="space-y-3">
                {displayedOptions.map((option, index) => {
                  const fits = Boolean(option.fits_budget || option.within_budget);
                  const { totalInr, perPersonInr } = resolveOptionTotals(
                    option,
                    travelers
                  );
                  const matchTarget =
                    option.min_viable_total_inr > 0
                      ? option.min_viable_total_inr
                      : totalInr;
                  const title =
                    option.destination_name ||
                    option.matched_tier_label ||
                    option.tier_label ||
                    `Tier Option ${index + 1}`;
                  const tierLabel =
                    option.matched_tier_label || option.tier_label || "Standard";

                  return (
                    <EditorialCard
                      key={`${option.destination_id ?? title}-${index}`}
                      as="article"
                      tone={fits ? "canvas" : "parchment"}
                      padding="sm"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate font-serif text-base font-semibold text-[#132625]">
                              {title}
                            </h3>
                            <p className="text-xs text-[#3B5250]">{tierLabel}</p>
                          </div>
                          <StatusBadge
                            tone={fits ? "verified" : "advisory"}
                            size="sm"
                          >
                            {fits ? "Fits Budget" : "Shortfall"}
                          </StatusBadge>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <MonoMetric
                            label="Per Person"
                            value={formatDisplayMoney(
                              perPersonInr,
                              displayCurrency
                            )}
                            tone={fits ? "verified" : "default"}
                            size="sm"
                          />
                          <MonoMetric
                            label="Total Group"
                            value={formatDisplayMoney(totalInr, displayCurrency)}
                            size="sm"
                          />
                        </div>

                        <p className="text-xs leading-relaxed text-[#3B5250]">
                          {[option.vehicle_recommendation, option.stay_style]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>

                        {!fits && option.shortfall_total_inr > 0 ? (
                          <p className="font-mono-num text-xs text-[#9A5B10]">
                            Shortfall:{" "}
                            {formatDisplayMoney(
                              option.shortfall_total_inr,
                              displayCurrency
                            )}
                          </p>
                        ) : null}

                        {!fits && matchTarget > 0 && matchTarget !== budgetInr ? (
                          <ActionButton
                            variant="secondary"
                            onClick={() => {
                              void triggerLightTick();
                              setTripParams({
                                budgetInr: Math.round(matchTarget),
                              });
                            }}
                          >
                            Match Tier Budget
                          </ActionButton>
                        ) : null}
                      </div>
                    </EditorialCard>
                  );
                })}
              </div>
            ) : budgetResponse ? (
              <EditorialCard tone="parchment" padding="sm">
                <p className="text-xs leading-relaxed text-[#3B5250]">
                  {budgetResponse.budget_fit.advisory ||
                    "Raise the budget ceiling slightly or adjust days to compare regional tiers."}
                </p>
              </EditorialCard>
            ) : null}
          </section>
        </div>
      </div>

      <NerWaveDivider className="print-hidden my-1" />

      <section
        aria-label="Regional Corridor Intelligence"
        data-editorial-reveal="true"
        className="space-y-4"
      >
        <SectionHeader
          as="h2"
          eyebrow="Regional Intelligence"
          title="Syndicate Fares & Altitude Safety"
          subtitle="Transparent INR cab benchmarks and acclimatization guards checked directly against regional ground rules."
        />
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <div className="min-w-0">
            <FareBenchmarkCard
              data={fareBenchmark}
              loading={fareLoading}
              displayCurrency={displayCurrency}
              onSelectFareBudget={
                recommendedFareMaxInr !== null && recommendedFareMaxInr > budgetInr
                  ? (suggestedInr) => {
                      void triggerLightTick();
                      setTripParams({ budgetInr: suggestedInr });
                    }
                  : undefined
              }
            />
          </div>
          <div className="min-w-0">
            <AltitudeAmsChart
              data={amsAssessment}
              loading={amsLoading}
              onAddAcclimatizationNight={handleAddAcclimatizationNight}
            />
          </div>
        </div>
      </section>

      <NerWaveDivider className="print-hidden my-1" />

      <div data-editorial-reveal="true" className="space-y-5">
        <ItineraryTimeline
          days={activeItineraryDays}
          lockedDays={lockedDays}
          onToggleLockDay={toggleLockedDay}
          onTriggerReplan={(reason) => void handleTriggerReplan(reason)}
          isReplanning={isReplanning}
          replanNotice={replanNotice}
          totalInr={costBreakdown.totalInr}
          displayCurrency={displayCurrency}
          onOpenCostBreakdown={handleOpenCostSheet}
        />

        <div className="print-hidden overflow-hidden rounded-2xl border border-[#132625] bg-[#132625] pt-3">
          <HeritagePanoramaSvg className="mt-0" />
        </div>
      </div>

      <NerWaveDivider className="print-hidden my-1" />

      <div data-editorial-reveal="true" className="flex flex-col gap-6">
        <HotPicksStrip />

        <ExploreGallery
          activeDestination={destination}
          onSelectDestination={handleSelectGalleryDestination}
        />
      </div>

      {sheetMounted ? (
        <Suspense fallback={null}>
          <LazyExplainableRuleSheet
            open={sheetOpen}
            onOpenChange={setSheetOpen}
            report={constraintReport}
            tripContext={tripFixContext}
            onApplyFix={handleApplyFix}
          />
        </Suspense>
      ) : null}

      {costSheetMounted ? (
        <Suspense fallback={null}>
          <LazyCostBreakdownSheet
            open={costSheetOpen}
            onOpenChange={setCostSheetOpen}
            breakdown={costBreakdown}
            displayCurrency={displayCurrency}
          />
        </Suspense>
      ) : null}

      {shareModalOpen ? (
        <Suspense fallback={null}>
          <LazySharePreviewModal
            open={shareModalOpen}
            onClose={() => setShareModalOpen(false)}
            mode="trip"
            title={`${shareOrigin} to ${shareDestination} · ${days} ${days === 1 ? "Day" : "Days"}`}
            subtitle={`${travelers} ${travelers === 1 ? "traveler" : "travelers"} · ${profile} pace · ${formattedShareBudget} (${formattedSharePerPerson}/pax) · ${activeMonthLabel}`}
            destination={shareDestination}
            shareUrl={planShareUrl}
            shareText={planShareText}
            badgeLabel="Corridor Plan"
            metaItems={planShareMetaItems}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
