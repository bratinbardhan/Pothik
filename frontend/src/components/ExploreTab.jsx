import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Compass,
  Sparkles,
  SlidersHorizontal,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  Leaf,
  Mountain,
  Flame,
  Scale,
  Trees,
  MapPin,
  Users,
} from "lucide-react";
import { planByVibe, planByBudget } from "../api";
import HotPicksStrip from "./HotPicksStrip";
import PothikSelect from "./PothikSelect";
import { DietBadge, RushBadge, ConstraintStatusBadge } from "./SemanticBadges";
import { usePreferences } from "../context/PreferencesContext";
import { getPlacePhotoMeta } from "../data/placePhotos";
import {
  TopoContourCorner,
  FieldCoordStamp,
  BotanicalDivider,
  getRegionalFieldNote,
} from "./NatureAccents";

function OptionThumbBackdrop({ theme = "tea", gradientId }) {
  const isForest = theme === "forest";
  return (
    <svg
      viewBox="0 0 220 180"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isForest ? "#0F2B1E" : "#0E1D1C"} />
          <stop offset="55%" stopColor={isForest ? "#17422D" : "#132625"} />
          <stop offset="100%" stopColor={isForest ? "#1B5E3F" : "#214238"} />
        </linearGradient>
      </defs>
      <rect width="220" height="180" fill={`url(#${gradientId})`} />
      <circle cx="176" cy="40" r="18" fill="#C97A1B" fillOpacity="0.22" />
      <path d="M0,125 L52,66 L104,108 L158,54 L220,98 L220,180 L0,180 Z" fill="#0D1C1B" fillOpacity="0.65" />
      <path d="M0,152 Q85,134 165,154 T220,144 L220,180 L0,180 Z" fill="#1B5E3F" />
    </svg>
  );
}

const STARTER_PROMPTS = [
  "Somewhere nearby with 2 friends for 3 days under 12000",
  "Calm 2-day hill escape from Siliguri for seniors under 10000",
  "4-day scenic Sikkim and Kalimpong trip for 4 friends under 24000",
  "Weekend Dooars forest and tea garden trip for 3 people under 9000",
];

const ORIGINS = ["Siliguri", "Bagdogra", "NJP", "Darjeeling", "Kalimpong", "Gangtok"];
const AGE_GROUPS = ["Youth", "Family", "Seniors", "Mixed"];
const FOOD_PREFS = ["All", "Veg", "Non-Veg", "Local"];
const VIBE_OPTIONS = [
  { value: "Balanced", label: "Balanced", icon: Scale },
  { value: "Relaxed Local", label: "Calm", icon: Leaf },
  { value: "Scenic", label: "Scenic", icon: Mountain },
  { value: "Adventure", label: "Adventure", icon: Flame },
  { value: "Nature & Wildlife", label: "Wildlife", icon: Trees },
  { value: "Offbeat", label: "Offbeat", icon: Sparkles },
];
const VIBES = VIBE_OPTIONS.map((v) => v.value);

const REGIONAL_TAGS = {
  darjeeling: "Darjeeling Tea Estates",
  kurseong: "Kurseong Tea Slopes",
  mirik: "Mirik Lake & Pines",
  kalimpong: "Kalimpong Ridge",
  gangtok: "Sikkim Ridge",
  pelling: "Kanchenjunga View",
  lataguri: "Dooars Forest",
  dooars: "Dooars Forest",
  lava: "Neora Pine Mist",
  siliguri: "Teesta Foothills",
  bagdogra: "Foothill Tea Estates",
};

function getRegionalTag(name = "", fallback = "North Bengal") {
  const lower = String(name || "").toLowerCase();
  for (const [token, label] of Object.entries(REGIONAL_TAGS)) {
    if (lower.includes(token)) return label;
  }
  return fallback;
}

function formatInrPhrases(text, formatMoney) {
  return String(text || "").replace(/INR\s*([\d,]+)/gi, (_, numStr) => {
    const val = Number(numStr.replace(/,/g, ""));
    return Number.isFinite(val) ? formatMoney(val) : `INR ${numStr}`;
  });
}

function promptMentionsBudget(text = "") {
  const lower = String(text || "").toLowerCase();
  return (
    /\b\d+(?:\.\d+)?\s*k\b/.test(lower) ||
    /(?:rs\.?|inr|\u20b9|rupees|budget|under|within|around|below|max|upto|up\s+to)\s*[:\-]?\s*\d[\d,]{2,6}/.test(
      lower
    ) ||
    /\b\d[\d,]{2,6}\s*(?:rs\.?|inr|\u20b9|rupees|budget|total|per\s*(?:person|pax|head|traveler|traveller)|\/\s*(?:pax|person|head|pp)|\beach\b|\bpp\b)/.test(
      lower
    ) ||
    /\bfor\s+(?:around\s+|about\s+)?\d[\d,]{3,6}\b/.test(lower)
  );
}

function humanizeWhyChosen(opt, formatMoney) {
  const raw = formatInrPhrases(String(opt?.why_chosen || "").trim(), formatMoney);
  const lower = raw.toLowerCase();
  const perPerson = Number(opt?.per_person_inr || 0);
  const fitText = opt?.within_budget ? "comfortably inside budget" : "slightly above target budget";

  if (!raw || lower.includes("matched to your budget, duration") || lower.includes("grounded")) {
    return perPerson > 0
      ? `Works out to roughly ${formatMoney(perPerson)} per traveler, ${fitText}.`
      : "Fits your days, group size, and mountain road time cleanly.";
  }
  if (lower.includes("matched for ") || lower.includes("economics")) {
    return perPerson > 0
      ? `Good group fit — around ${formatMoney(perPerson)} per traveler, ${fitText}.`
      : `Good group fit, ${fitText}.`;
  }
  return raw;
}

function cleanAiNote(note) {
  const text = String(note || "").trim();
  if (!text) return "";
  const lower = text.toLowerCase();
  if (
    lower.includes("heuristics") ||
    lower.includes("natural-language") ||
    lower.includes("deterministic") ||
    lower.includes("parser")
  ) {
    return "";
  }
  return text;
}

function resolveRushLevel(raw) {
  if (raw?.rush_level) return raw.rush_level;
  const summary = String(raw?.rush_summary || "");
  if (summary.includes("Weekend:")) {
    return summary.split("Weekend:")[1].trim();
  }
  return summary || raw?.crowd_level || "Moderate";
}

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

function normalizeOption(raw, idx) {
  const rawLat = raw?.lat ?? raw?.latitude ?? raw?.coordinates?.lat ?? raw?.coords?.[0];
  const rawLng = raw?.lng ?? raw?.lon ?? raw?.longitude ?? raw?.coordinates?.lng ?? raw?.coords?.[1];
  const hasCoords = isCoord(rawLat, rawLng);

  const totalCost = Number(
    raw?.estimated_total_inr ?? raw?.total_cost_inr ?? raw?.total_trip_inr ?? raw?.estimated_cost_inr ?? 0
  );
  const perPerson = Number(
    raw?.per_person_inr ?? raw?.estimated_per_person_inr ?? raw?.cost_per_person_inr ?? 0
  );

  const distRaw = raw?.distance_km ?? raw?.road_km;
  const timeRaw = raw?.travel_time_hr ?? raw?.drive_hours;

  const whyRaw = raw?.why_chosen ?? raw?.reason ?? raw?.rationale ?? raw?.fit_summary ?? "";
  const whyText = Array.isArray(whyRaw) ? whyRaw.join(" ") : String(whyRaw);
  const costInputs = raw?.cost_inputs || {};

  return {
    ...raw,
    _key: raw?.option_id || raw?.id || raw?.destination_id || `${raw?.destination_name || raw?.name || "opt"}-${idx}`,
    destination_name: raw?.destination_name || raw?.name || raw?.destination || `Option ${idx + 1}`,
    region: raw?.region || raw?.corridor || "North Bengal / Sikkim",
    elevation_m: raw?.elevation_m ?? raw?.elevation ?? null,
    distance_km:
      distRaw !== null && distRaw !== undefined && Number.isFinite(Number(distRaw))
        ? Number(distRaw)
        : null,
    travel_time_hr:
      timeRaw !== null && timeRaw !== undefined && Number.isFinite(Number(timeRaw))
        ? Number(timeRaw)
        : null,
    rush_level: resolveRushLevel(raw),
    fit_badge:
      raw?.fit_label ||
      raw?.budget_status ||
      raw?.matched_tier_label ||
      raw?.badge ||
      (raw?.fits_budget === false || raw?.within_budget === false ? "Above Budget" : "Within Budget"),
    within_budget: raw?.fits_budget !== false && raw?.within_budget !== false,
    matched_tier_label: raw?.matched_tier_label || raw?.fit_label || "Smart Comfort",
    vehicle_recommendation: raw?.vehicle_recommendation || raw?.recommended_vehicle || "",
    stay_style: raw?.stay_style || raw?.stay_highlight?.name || "",
    remaining_budget_inr: Number(raw?.remaining_budget_inr || 0),
    estimated_total_inr: Number.isFinite(totalCost) ? totalCost : 0,
    per_person_inr: Number.isFinite(perPerson) ? perPerson : 0,
    why_chosen: whyText || "Fits your days, group budget, and hill drive cleanly.",
    permit_note:
      raw?.permit_note ||
      raw?.border_note ||
      (raw?.permit_required ? raw?.permit_notes || "Inner Line / regional permit required." : ""),
    lat: hasCoords ? Number(rawLat) : null,
    lng: hasCoords ? Number(rawLng) : null,
    base_daily_stay_inr: Number(costInputs?.base_daily_stay_inr ?? raw?.base_daily_stay_inr ?? raw?.avg_stay_inr ?? 2200),
    base_daily_food_per_person_inr: Number(
      costInputs?.base_daily_food_per_person_inr ?? raw?.base_daily_food_per_person_inr ?? raw?.avg_food_inr ?? 750
    ),
    base_daily_transport_inr: Number(
      costInputs?.base_daily_transport_inr ?? raw?.base_daily_transport_inr ?? raw?.avg_transport_inr ?? 2400
    ),
    base_activities_per_person_inr: Number(
      costInputs?.base_activities_per_person_inr ?? raw?.base_activities_per_person_inr ?? raw?.avg_activities_inr ?? 300
    ),
  };
}

export default function ExploreTab({
  initialOptions,
  tripOptions = [],
  selectedOption = null,
  budgetPerPersonInr = 5000,
  onBudgetPerPersonChange,
  budgetFitMeta = null,
  onBudgetFitMetaChange,
  onOptionsChange,
  onApplySuggestedBudget,
  onApplySuggestedDays,
  onOptionsGenerated,
  onSelectOption,
  onPlanSpot,
  origin: propOrigin,
  liveLocation = null,
  originCoords = null,
  travelers: propTravelers,
  days: propDays,
  onTravelersChange,
  onDaysChange,
  initialDays = 3,
  initialTravelers = 2,
  initialOrigin = "Siliguri",
  roomCode = "LOCAL-DRAFT",
  onOpenExplain,
}) {
  const { currency, formatMoney, convertInrToDisplay, convertFromDisplayToInr, reduceMotion } =
    usePreferences();

  const resolvedPropDays = Math.max(1, Number(propDays ?? initialDays) || 3);
  const resolvedPropTravelers = Math.max(1, Number(propTravelers ?? initialTravelers) || 2);
  const resolvedPropOrigin = String(
    propOrigin || liveLocation?.city || initialOrigin || "Siliguri"
  ).trim() || "Siliguri";
  const safePropPpInr = Math.max(500, Math.round(Number(budgetPerPersonInr) || 5000));

  const incomingOptions = initialOptions !== undefined ? initialOptions : tripOptions;
  const [options, setOptions] = useState(() =>
    Array.isArray(incomingOptions) ? incomingOptions : []
  );
  const [prompt, setPrompt] = useState("");
  const [budgetInr, setBudgetInr] = useState(() => safePropPpInr * resolvedPropTravelers);
  const [displayBudget, setDisplayBudget] = useState(() =>
    String(convertInrToDisplay(safePropPpInr * resolvedPropTravelers))
  );
  const prevCurrencyRef = useRef(currency);
  const prevPropGroupBudgetRef = useRef(safePropPpInr * resolvedPropTravelers);
  const lastEmittedPpRef = useRef(null);
  const [days, setDays] = useState(resolvedPropDays);
  const [travelers, setTravelers] = useState(resolvedPropTravelers);
  const [origin, setOrigin] = useState(resolvedPropOrigin);
  const [ageGroup, setAgeGroup] = useState("Youth");
  const [foodPref, setFoodPref] = useState("All");
  const [vibe, setVibe] = useState("Balanced");

  const [parsedSummary, setParsedSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [failedThumbs, setFailedThumbs] = useState({});

  const originChoices = React.useMemo(() => {
    const list = [...ORIGINS];
    const extras = [origin, liveLocation?.city].filter(Boolean);
    extras.forEach((item) => {
      const clean = String(item).trim();
      if (clean && !list.some((o) => o.toLowerCase() === clean.toLowerCase())) {
        list.unshift(clean);
      }
    });
    return list;
  }, [origin, liveLocation?.city]);

  useEffect(() => {
    if (Array.isArray(incomingOptions)) {
      setOptions(incomingOptions);
    }
  }, [incomingOptions]);

  useEffect(() => {
    const expectedGroupInr = safePropPpInr * Math.max(1, Number(travelers) || 1);
    const groupChanged = prevPropGroupBudgetRef.current !== expectedGroupInr;
    const currencyChanged = prevCurrencyRef.current !== currency;

    if (groupChanged) {
      prevPropGroupBudgetRef.current = expectedGroupInr;
      if (lastEmittedPpRef.current === safePropPpInr) {
        lastEmittedPpRef.current = null;
      } else {
        setBudgetInr(expectedGroupInr);
        setDisplayBudget(String(convertInrToDisplay(expectedGroupInr)));
      }
    }
    if (currencyChanged) {
      prevCurrencyRef.current = currency;
      const targetGroup = groupChanged ? expectedGroupInr : budgetInr;
      setDisplayBudget(String(convertInrToDisplay(targetGroup)));
    }
  }, [safePropPpInr, travelers, currency, budgetInr, convertInrToDisplay]);

  useEffect(() => {
    setDays(resolvedPropDays);
  }, [resolvedPropDays]);

  useEffect(() => {
    setTravelers(resolvedPropTravelers);
  }, [resolvedPropTravelers]);

  useEffect(() => {
    setOrigin(resolvedPropOrigin);
  }, [resolvedPropOrigin]);

  function getActiveOriginCoords(targetOriginName) {
    const cleanTarget = String(targetOriginName || "").trim().toLowerCase();
    const liveCity = String(liveLocation?.city || "").trim().toLowerCase();
    const liveLocality = String(liveLocation?.locality || "").trim().toLowerCase();
    const propOrigLow = String(propOrigin || "").trim().toLowerCase();
    const matchesLive =
      !cleanTarget ||
      cleanTarget === liveCity ||
      cleanTarget === liveLocality ||
      cleanTarget === propOrigLow;
    if (!matchesLive) return { lat: null, lng: null };
    const lat = originCoords?.lat ?? liveLocation?.lat ?? null;
    const lng = originCoords?.lng ?? liveLocation?.lng ?? null;
    return isCoord(lat, lng) ? { lat: Number(lat), lng: Number(lng) } : { lat: null, lng: null };
  }

  async function handleVibeSubmit(e) {
    if (e) e.preventDefault();
    const cleaned = prompt.trim();
    if (!cleaned) {
      setError("Write a quick trip idea above, or click one of the starter notes.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const currentOrigin = origin || liveLocation?.city || "Siliguri";
      const currentPax = Math.max(1, Number(travelers) || 2);
      const currentDays = Math.max(1, Number(days) || 3);
      const liveCoords = getActiveOriginCoords(currentOrigin);
      const hasPromptBudget = promptMentionsBudget(cleaned);

      const data = await planByVibe({
        prompt: cleaned,
        origin: currentOrigin,
        ...(isCoord(liveCoords.lat, liveCoords.lng)
          ? { origin_lat: liveCoords.lat, origin_lng: liveCoords.lng }
          : {}),
        travelers: currentPax,
        budget_per_person_inr: hasPromptBudget ? null : safePropPpInr,
        strict_budget: true,
      });
      const parsed = data?.parsed || data?.parsed_intent || {};
      const parsedPpInr = Number(parsed.budget_per_person_inr || 0);
      if (Number.isFinite(parsedPpInr) && parsedPpInr > 0) {
        const clampedPp = Math.max(500, Math.round(parsedPpInr));
        lastEmittedPpRef.current = clampedPp;
        onBudgetPerPersonChange?.(clampedPp);
      }
      if (parsed.budget_inr) {
        const nextInr = Number(parsed.budget_inr);
        setBudgetInr(nextInr);
        setDisplayBudget(String(convertInrToDisplay(nextInr)));
      }
      const nextDays = Number(parsed.days);
      if (Number.isFinite(nextDays) && nextDays >= 1 && nextDays <= 7) {
        setDays(nextDays);
        if (nextDays !== currentDays) {
          onDaysChange?.(nextDays);
        }
      }
      const nextPax = Number(parsed.travelers);
      if (Number.isFinite(nextPax) && nextPax >= 1 && nextPax <= 12) {
        setTravelers(nextPax);
        if (nextPax !== currentPax) {
          onTravelersChange?.(nextPax);
        }
      }
      if (parsed.origin) {
        setOrigin(String(parsed.origin).trim());
      }
      if (parsed.age_group && AGE_GROUPS.includes(parsed.age_group)) setAgeGroup(parsed.age_group);
      if (parsed.food_pref && FOOD_PREFS.includes(parsed.food_pref)) setFoodPref(parsed.food_pref);
      if (parsed.vibe) {
        if (String(parsed.vibe).toLowerCase() === "calm") {
          setVibe("Relaxed Local");
        } else if (VIBES.includes(parsed.vibe)) {
          setVibe(parsed.vibe);
        }
      }

      setParsedSummary(parsed);
      const resolvedDays = Number.isFinite(nextDays) && nextDays >= 1 ? nextDays : currentDays;
      const resolvedPax = Number.isFinite(nextPax) && nextPax >= 1 ? nextPax : currentPax;
      const resolvedOrigin = parsed.origin || currentOrigin;
      const normalized = (data?.options || []).map(normalizeOption);
      const nextFitMeta = {
        budget_fit: data?.budget_fit || null,
        requested_destination_fit: data?.requested_destination_fit || null,
      };
      setOptions(normalized);
      onOptionsChange?.(normalized);
      onBudgetFitMetaChange?.(nextFitMeta);
      onOptionsGenerated?.(normalized, {
        days: resolvedDays,
        travelers: resolvedPax,
        origin: resolvedOrigin,
        budgetPerPersonInr: parsedPpInr > 0 ? Math.max(500, Math.round(parsedPpInr)) : undefined,
        budgetFitMeta: nextFitMeta,
      });
      if (normalized.length > 0) {
        onSelectOption?.(normalized[0], {
          days: resolvedDays,
          travelers: resolvedPax,
          origin: resolvedOrigin,
          originLat: liveCoords.lat,
          originLng: liveCoords.lng,
        });
      }
    } catch (err) {
      setError(err.message || "Could not build trip options right now.");
    } finally {
      setLoading(false);
    }
  }

  async function handleBudgetSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const parsedDisplay = Number(displayBudget);
      const resolvedBudgetInr =
        Number.isFinite(parsedDisplay) && parsedDisplay > 0
          ? Math.max(500, currency === "INR" ? Math.round(parsedDisplay) : convertFromDisplayToInr(parsedDisplay))
          : Math.max(500, Number(budgetInr) || safePropPpInr * Math.max(1, Number(travelers) || 1));
      const activeOrig = origin || liveLocation?.city || "Siliguri";
      const liveCoords = getActiveOriginCoords(activeOrig);
      const safePax = Math.max(1, Math.min(12, Number(travelers) || 1));
      const safeDays = Math.max(1, Number(days) || 1);
      const resolvedPerPersonInr = Math.max(500, Math.round(resolvedBudgetInr / safePax));

      lastEmittedPpRef.current = resolvedPerPersonInr;
      onBudgetPerPersonChange?.(resolvedPerPersonInr);

      const payload = {
        budget_inr: resolvedBudgetInr,
        total_budget_inr: resolvedBudgetInr,
        budget_per_person_inr: resolvedPerPersonInr,
        strict_budget: true,
        travelers: safePax,
        days: safeDays,
        age_group: ageGroup,
        origin: activeOrig,
        ...(isCoord(liveCoords.lat, liveCoords.lng)
          ? { origin_lat: liveCoords.lat, origin_lng: liveCoords.lng }
          : {}),
        food_pref: foodPref,
        vibe,
      };
      const data = await planByBudget(payload);
      setParsedSummary(null);
      if (safePax !== resolvedPropTravelers) onTravelersChange?.(safePax);
      if (safeDays !== resolvedPropDays) onDaysChange?.(safeDays);
      const normalized = (data?.options || []).map(normalizeOption);
      const nextFitMeta = {
        budget_fit: data?.budget_fit || null,
        requested_destination_fit: data?.requested_destination_fit || null,
      };
      setOptions(normalized);
      onOptionsChange?.(normalized);
      onBudgetFitMetaChange?.(nextFitMeta);
      onOptionsGenerated?.(normalized, {
        days: payload.days,
        travelers: payload.travelers,
        origin: payload.origin,
        budgetPerPersonInr: resolvedPerPersonInr,
        budgetFitMeta: nextFitMeta,
      });
      if (normalized.length > 0) {
        onSelectOption?.(normalized[0], {
          days: payload.days,
          travelers: payload.travelers,
          origin: payload.origin,
          originLat: liveCoords.lat,
          originLng: liveCoords.lng,
        });
      }
    } catch (err) {
      setError(err.message || "Could not build options for this budget.");
    } finally {
      setLoading(false);
    }
  }

  const normalizedOptions = (options || []).map(normalizeOption);
  const perTravelerEstInr = Math.round(
    (Number(budgetInr) || safePropPpInr * Math.max(1, Number(travelers) || 1)) /
      Math.max(1, Number(travelers) || 1)
  );

  function handlePickHotSpot(pick) {
    const safeDays = Math.max(1, Number(days) || 1);
    const safeTravelers = Math.max(1, Number(travelers) || 1);
    const safeBudget = Math.max(1000, Number(budgetInr) || 12000);
    const ppDay = Number(pick.approx_per_person_day_inr || 1500);
    const activeOrig = liveLocation?.city || origin || "Siliguri";
    const liveCoords = getActiveOriginCoords(activeOrig);

    const pickedOption = {
      destination_id: pick.destination_id,
      destination_name: pick.destination_name,
      region: pick.region,
      elevation_m: pick.elevation_m,
      rush_level: pick.rush_level,
      distance_km: pick.distance_km ?? null,
      travel_time_hr: pick.drive_hours ?? null,
      lat: pick.lat,
      lng: pick.lng,
      permit_note: pick.permit_note,
      why_chosen: pick.why_trending,
      base_daily_stay_inr: pick.base_daily_stay_inr,
      base_daily_food_per_person_inr: pick.base_daily_food_per_person_inr,
      base_daily_transport_inr: pick.base_daily_transport_inr,
      base_activities_per_person_inr: pick.base_activities_per_person_inr,
      per_person_inr: Math.round(ppDay * safeDays),
      estimated_total_inr: Math.round(ppDay * safeDays * safeTravelers),
    };

    setPrompt(
      `Plan a ${safeDays}-day trip to ${pick.destination_name} from ${activeOrig} for ${safeTravelers} travelers under INR ${safeBudget}`
    );

    if (onPlanSpot) {
      onPlanSpot(pickedOption, {
        days: safeDays,
        travelers: safeTravelers,
        origin: activeOrig,
        originLat: liveCoords.lat,
        originLng: liveCoords.lng,
        destLat: pick.lat,
        destLng: pick.lng,
      });
      return;
    }

    onSelectOption?.(pickedOption, {
      days: safeDays,
      travelers: safeTravelers,
      origin: activeOrig,
      originLat: liveCoords.lat,
      originLng: liveCoords.lng,
      destLat: pick.lat,
      destLng: pick.lng,
    });
  }

  const cleanedSummaryNote = cleanAiNote(parsedSummary?.ai_note);

  return (
    <div className="space-y-7 text-[#132625]">
      <HotPicksStrip
        origin={origin}
        liveLocation={liveLocation}
        travelers={travelers}
        roomCode={roomCode}
        selectedDestination={selectedOption?.destination_name || ""}
        selectedDestinationName={selectedOption?.destination_name || ""}
        onPlanSpot={handlePickHotSpot}
      />

      {/* Handmade Paper Planning Sheet Divided by Subtle Hairlines (overflow-visible for PothikSelect) */}
      <div className="pothik-paper-panel divide-y divide-[#132625]/10 overflow-visible rounded-2xl">
        {/* Top Section: Describe Trip Vibe */}
        <div className="p-5 sm:p-6">
          <div className="mb-3.5">
            <p className="pothik-eyebrow">PLAN BY PACE &amp; INTENT</p>
            <div className="mt-1 flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#C97A1B]" />
              <h2 className="font-display text-xl font-bold tracking-tight text-[#132625]">
                Plan by Trip Vibe
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-[#3B5250]">
              Write your trip in plain words — days, friends, budget, and pace.
            </p>
          </div>

          <form onSubmit={handleVibeSubmit} className="space-y-3">
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Example: 3 friends from Siliguri for 3 days under 12000, quiet tea garden stay..."
              className="min-h-[76px] w-full rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3.5 py-2.5 text-base sm:text-sm text-[#132625] placeholder-[#3B5250]/65 transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {STARTER_PROMPTS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setPrompt(chip)}
                  className="min-h-[38px] rounded-md border border-[#132625]/12 bg-white/85 px-2.5 py-1.5 text-left text-xs font-medium text-[#132625]/85 transition-colors duration-200 hover:border-[#132625]/30 hover:bg-white cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 pt-1">
              <span className="text-xs text-[#3B5250]">
                Covers Darjeeling, Kurseong, Kalimpong, Dooars, and Sikkim roads.
              </span>
              <button
                type="submit"
                disabled={loading}
                className="pothik-btn-primary pothik-tactile-btn inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#1B5E3F] px-4 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#132625] disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Compass className="h-3.5 w-3.5" />
                )}
                <span>{loading ? "Planning..." : "Plan Trip"}</span>
              </button>
            </div>
          </form>

          {parsedSummary && (
            <div className="font-mono-num mt-4 rounded-lg border border-[#1B5E3F]/25 bg-white/80 px-3.5 py-2.5 text-xs text-[#132625]">
              <span className="font-sans font-semibold text-[#1B5E3F]">Matched for </span>
              {parsedSummary.travelers}{" "}
              {Number(parsedSummary.travelers) === 1 ? "traveler" : "travelers"} ·{" "}
              {parsedSummary.days} {Number(parsedSummary.days) === 1 ? "day" : "days"} from{" "}
              {parsedSummary.origin} · {formatMoney(parsedSummary.budget_inr || 0)} total ·{" "}
              {parsedSummary.vibe} pace
              {cleanedSummaryNote ? ` — ${cleanedSummaryNote}` : "."}
            </div>
          )}
        </div>

        {/* Bottom Section: Group Size, Budget & Preferences */}
        <form onSubmit={handleBudgetSubmit} className="p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="pothik-eyebrow">BUDGET &amp; GROUP CONTROLS</p>
              <div className="mt-1 flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#C97A1B]" />
                <h3 className="font-display text-xl font-bold tracking-tight text-[#132625]">
                  Set Budget &amp; Group Details
                </h3>
              </div>
              <p className="mt-0.5 text-xs sm:text-sm text-[#3B5250]">
                Fine-tune group size, starting town, food preference, and trip mood.
              </p>
            </div>
            <span className="text-xs font-medium text-[#3B5250]">
              Budget per traveler:{" "}
              <span className="font-mono-num font-semibold text-[#132625]">
                ~{formatMoney(perTravelerEstInr)}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-xs font-medium text-[#132625]/85">
              Group budget ({currency})
              <input
                type="number"
                min={currency === "INR" || currency === "JPY" ? 500 : 1}
                step={1}
                value={displayBudget}
                onChange={(e) => {
                  const val = e.target.value;
                  setDisplayBudget(val);
                  const num = Number(val);
                  if (Number.isFinite(num) && num > 0) {
                    const nextGroup =
                      currency === "INR"
                        ? Math.max(500, Math.round(num))
                        : Math.max(500, convertFromDisplayToInr(num));
                    setBudgetInr(nextGroup);
                    const nextPp = Math.max(
                      500,
                      Math.round(nextGroup / Math.max(1, Number(travelers) || 1))
                    );
                    lastEmittedPpRef.current = nextPp;
                    onBudgetPerPersonChange?.(nextPp);
                  }
                }}
                className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-[#132625]/15 bg-[#FBF9F4] px-3.5 py-2.5 text-base sm:text-sm text-[#132625] transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-3 sm:col-span-1 lg:col-span-2">
              <label className="text-xs font-medium text-[#132625]/85">
                Days
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                  className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-[#132625]/15 bg-[#FBF9F4] px-3.5 py-2.5 text-base sm:text-sm text-[#132625] transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="text-xs font-medium text-[#132625]/85">
                Travelers
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={travelers}
                  onChange={(e) => setTravelers(e.target.value)}
                  className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-[#132625]/15 bg-[#FBF9F4] px-3.5 py-2.5 text-base sm:text-sm text-[#132625] transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none"
                />
              </label>
            </div>

            <div className="text-xs font-medium text-[#132625]/85">
              <span className="mb-1 block">Starting town</span>
              <PothikSelect
                ariaLabel="Starting town"
                icon={MapPin}
                value={origin}
                onChange={(val) => setOrigin(val)}
                options={originChoices.map((o) => ({
                  value: o,
                  label: o,
                }))}
              />
            </div>

            <div className="text-xs font-medium text-[#132625]/85">
              <span className="mb-1 block">Group type</span>
              <PothikSelect
                ariaLabel="Group type"
                icon={Users}
                align="right"
                value={ageGroup}
                onChange={(val) => setAgeGroup(val)}
                options={[
                  { value: "Youth", label: "Youth", sublabel: "Active trails & shared cabs" },
                  { value: "Family", label: "Family", sublabel: "Balanced stops & stays" },
                  { value: "Seniors", label: "Seniors", sublabel: "Gentle pace, calm views" },
                  { value: "Mixed", label: "Mixed", sublabel: "Flexible for all ages" },
                ]}
                menuClassName="min-w-[205px]"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#132625]/10 pt-4 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-4">
              <span className="mb-1.5 block text-xs font-medium text-[#132625]/85">
                Food preference
              </span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Food preference">
                {FOOD_PREFS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFoodPref(f)}
                    aria-pressed={foodPref === f}
                    className="rounded-md cursor-pointer focus:outline-none"
                  >
                    <DietBadge tag={f} active={foodPref === f} />
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <span className="mb-1.5 block text-xs font-medium text-[#132625]/85">
                Trip mood
              </span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Travel vibe">
                {VIBE_OPTIONS.map((vOpt) => {
                  const VibeIcon = vOpt.icon;
                  const isActive = vibe === vOpt.value;
                  return (
                    <button
                      key={vOpt.value}
                      type="button"
                      onClick={() => setVibe(vOpt.value)}
                      aria-pressed={isActive}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors duration-200 cursor-pointer ${
                        isActive
                          ? "border-[#132625] bg-[#132625] font-semibold text-white"
                          : "border-[#132625]/15 bg-white font-medium text-[#132625]/85 hover:border-[#132625]/30 hover:bg-[#F1ECE1]"
                      }`}
                    >
                      <VibeIcon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? "text-[#C97A1B]" : "text-[#3B5250]"
                        }`}
                      />
                      <span>{vOpt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={loading}
                className="pothik-btn-primary pothik-tactile-btn min-h-[44px] w-full rounded-lg bg-[#C97A1B] px-3.5 py-2.5 text-xs font-semibold text-[#FBF9F4] hover:bg-[#A86515] disabled:opacity-60 cursor-pointer"
              >
                {loading ? "Finding..." : "Generate Options"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-[#B83227]/30 bg-[#B83227]/5 p-3.5 text-xs text-[#B83227]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <BotanicalDivider label="Matched Hill Destinations" />

      {/* Open-Canvas Header: Pick a Hill Town + Budget Cap Strip */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#132625]/10 pb-3.5">
          <div>
            <p className="pothik-eyebrow">MATCHED DESTINATIONS · BUDGET-VERIFIED</p>
            <h3 className="font-display mt-1 text-xl font-bold tracking-tight text-[#132625]">
              Pick a hill town (<span className="font-mono-num">{normalizedOptions.length}</span>)
            </h3>
            <p className="mt-0.5 text-xs sm:text-sm text-[#3B5250]">
              Select a town to inspect its road corridors, homestays, and per-person split.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3B5250]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1B5E3F]" aria-hidden="true" />
              <span>
                Within{" "}
                <span className="font-mono-num font-bold text-[#1B5E3F]">
                  {formatMoney(safePropPpInr)}/pax
                </span>{" "}
                · <span className="font-mono-num">{days}d</span> ·{" "}
                <span className="font-mono-num">{travelers}</span> pax
              </span>
            </div>
            {!selectedOption && (
              <button
                type="button"
                onClick={onOpenExplain}
                className="pothik-link-underline text-xs font-semibold text-[#132625] transition-colors duration-200 hover:text-[#C97A1B] cursor-pointer"
              >
                Why This Plan?
              </button>
            )}
          </div>
        </div>

        {/* Requested Destination Shortfall Recovery Banner */}
        <AnimatePresence>
          {budgetFitMeta?.requested_destination_fit?.fits === false && (() => {
            const reqFit = budgetFitMeta.requested_destination_fit;
            const minViablePp = Math.max(
              500,
              Math.round(Number(reqFit.min_viable_per_person_inr || 0))
            );
            const enteredPp = Math.max(
              500,
              Math.round(Number(reqFit.entered_budget_per_person_inr || safePropPpInr))
            );
            const shortfallPp = Math.max(
              0,
              Math.round(Number(reqFit.shortfall_per_person_inr || 0))
            );
            const suggestedDays = Number(reqFit.suggested_days || 0);
            const canShortenDays =
              Number.isFinite(suggestedDays) && suggestedDays >= 1 && suggestedDays < Number(days);

            return (
              <motion.div
                key={`shortfall-${reqFit.destination_name || "dest"}`}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.22,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="rounded-2xl border border-[#B83227]/30 bg-[#FBF9F4] p-4 sm:p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#B83227]/25 bg-[#B83227]/10 text-[#B83227]">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-display text-base sm:text-lg font-bold text-[#132625]">
                      {reqFit.destination_name} exceeds your{" "}
                      <span className="font-mono-num">{formatMoney(enteredPp)}</span>/person budget
                    </h4>
                    <p className="mt-1 text-xs sm:text-sm text-[#3B5250]">
                      Minimum realistic cost for{" "}
                      <span className="font-mono-num font-semibold text-[#132625]">
                        {days} {Number(days) === 1 ? "day" : "days"}
                      </span>{" "}
                      is{" "}
                      <span className="font-mono-num font-bold text-[#132625]">
                        {formatMoney(minViablePp)}/person
                      </span>{" "}
                      (shortfall of{" "}
                      <span className="font-mono-num font-semibold text-[#B83227]">
                        {formatMoney(shortfallPp)}/person
                      </span>
                      ).
                    </p>

                    <div className="mt-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          onApplySuggestedBudget?.(minViablePp, reqFit.destination_name)
                        }
                        className="pothik-btn-primary pothik-tactile-btn group/btn inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#1B5E3F] px-3.5 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#132625] cursor-pointer"
                      >
                        <span>Raise budget to {formatMoney(minViablePp)}/pax</span>
                        <ArrowRight
                          className={`h-3.5 w-3.5 ${
                            reduceMotion ? "" : "transition-transform duration-200 group-hover/btn:translate-x-1"
                          }`}
                        />
                      </button>

                      {canShortenDays && (
                        <button
                          type="button"
                          onClick={() =>
                            onApplySuggestedDays?.(suggestedDays, reqFit.destination_name)
                          }
                          className="pothik-btn-soft inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-[#132625] cursor-pointer"
                        >
                          <span>
                            Shorten to {suggestedDays}{" "}
                            {suggestedDays === 1 ? "day" : "days"}
                          </span>
                        </button>
                      )}
                    </div>

                    {normalizedOptions.length > 0 && (
                      <p className="mt-3 text-xs font-medium text-[#1B5E3F]">
                        Or choose one of the within-budget destinations below:
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })()}
        </AnimatePresence>

        {/* Field Note for "Why This Plan?" */}
        {selectedOption && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C97A1B]/30 bg-[#F1ECE1]/85 px-4 py-3 text-xs">
            <div className="min-w-0 flex-1 leading-relaxed text-[#132625]/85">
              <span className="font-display-italic text-sm font-medium text-[#8F5310]">
                Field Note —{" "}
              </span>
              <span className="font-display font-bold text-[#132625]">
                {selectedOption.destination_name || selectedOption.name || "Active town"}:
              </span>{" "}
              <span>{humanizeWhyChosen(selectedOption, formatMoney)}</span>
            </div>
            <button
              type="button"
              onClick={onOpenExplain}
              className="pothik-link-underline shrink-0 text-xs font-semibold text-[#132625] transition-colors duration-200 hover:text-[#C97A1B] cursor-pointer"
            >
              Inspect full breakdown
            </button>
          </div>
        )}

        {normalizedOptions.length === 0 ? (
          budgetFitMeta?.budget_fit?.fits_any === false ? (() => {
            const bFit = budgetFitMeta.budget_fit;
            const minRegional = Math.max(
              500,
              Math.round(
                Number(bFit.min_regional_per_person_inr || bFit.min_viable_per_person_inr || 0)
              )
            );
            const enteredPp = Math.max(
              500,
              Math.round(Number(bFit.entered_budget_per_person_inr || safePropPpInr))
            );
            const closest = Array.isArray(bFit.closest_options) ? bFit.closest_options : [];

            return (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#C97A1B]/35 bg-[#F1ECE1]/90 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="font-display text-lg font-bold text-[#132625]">
                        No regional trips fit{" "}
                        <span className="font-mono-num">{formatMoney(enteredPp)}</span>/person for{" "}
                        <span className="font-mono-num">{days}</span>{" "}
                        {Number(days) === 1 ? "day" : "days"}
                      </h4>
                      <p className="mt-1 text-xs sm:text-sm text-[#3B5250]">
                        Regional hill and foothill trips for this duration start around{" "}
                        <span className="font-mono-num font-bold text-[#132625]">
                          {formatMoney(minRegional)}/person
                        </span>
                        .
                      </p>
                    </div>
                    {minRegional > 0 && (
                      <button
                        type="button"
                        onClick={() => onApplySuggestedBudget?.(minRegional)}
                        className="pothik-btn-primary pothik-tactile-btn inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#1B5E3F] px-4 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#132625] cursor-pointer"
                      >
                        <span>Adjust budget to {formatMoney(minRegional)}/pax</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {closest.length > 0 && (
                  <div className="rounded-2xl border border-[#132625]/12 bg-white p-5">
                    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#132625]/10 pb-2.5">
                      <h5 className="font-display text-base font-bold text-[#132625]">
                        Closest options (above your current cap)
                      </h5>
                      <span className="text-[11px] font-medium text-[#3B5250]">
                        Raise your budget cap to unlock one of these routes
                      </span>
                    </div>
                    <div className="divide-y divide-[#132625]/10">
                      {closest.map((cOpt, cIdx) => {
                        const minPp = Math.max(
                          500,
                          Math.round(
                            Number(cOpt.min_viable_per_person_inr || cOpt.per_person_inr || 0)
                          )
                        );
                        const sfPp = Math.max(
                          1,
                          Math.round(Number(cOpt.shortfall_per_person_inr || minPp - enteredPp))
                        );
                        return (
                          <div
                            key={cOpt.destination_id || cOpt.destination_name || cIdx}
                            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-3 first:pt-1 last:pb-0"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-display text-sm font-bold text-[#132625]">
                                  {cOpt.destination_name}
                                </span>
                                <span className="rounded-full border border-[#B83227]/25 bg-[#B83227]/8 px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[#B83227]">
                                  +{formatMoney(sfPp)}/pax needed
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-[#3B5250]">
                                {cOpt.region} · Starts at{" "}
                                <span className="font-mono-num font-semibold text-[#132625]">
                                  {formatMoney(minPp)}/pax
                                </span>{" "}
                                ({cOpt.matched_tier_label || "Backpacker"})
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onApplySuggestedBudget?.(minPp, cOpt.destination_name)
                              }
                              className="pothik-btn-soft inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#1B5E3F] cursor-pointer"
                            >
                              <span>Raise budget &amp; plan</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })() : (
            <div className="rounded-xl border border-dashed border-[#132625]/20 bg-[#F1ECE1]/70 p-8 text-center text-xs sm:text-sm text-[#3B5250]">
              Write a trip note above or click Generate Options to compare hill towns from {origin}.
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {normalizedOptions.map((opt, idx) => {
              const isSelected =
                selectedOption &&
                (selectedOption.destination_name === opt.destination_name ||
                  selectedOption._key === opt._key);
              const photoMeta = getPlacePhotoMeta(opt.destination_name);
              const thumbFailed = Boolean(failedThumbs[opt._key]);
              const regionalTag = getRegionalTag(opt.destination_name, photoMeta.motif);

              return (
                <motion.article
                  key={opt._key}
                  initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={reduceMotion ? undefined : { y: -2 }}
                  transition={{
                    duration: reduceMotion ? 0 : 0.22,
                    delay: reduceMotion ? 0 : Math.min(idx * 0.045, 0.22),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className={`pothik-plate group overflow-visible rounded-2xl ${
                    isSelected ? "border-[#C97A1B] ring-1 ring-[#C97A1B]/40" : ""
                  }`}
                >
                  <TopoContourCorner />
                  <div className="relative z-10 flex flex-col sm:flex-row">
                    <div className="relative h-40 w-full shrink-0 overflow-hidden rounded-t-2xl bg-[#132625] sm:h-auto sm:w-52 sm:rounded-l-2xl sm:rounded-tr-none">
                      <OptionThumbBackdrop
                        theme={photoMeta.theme}
                        gradientId={`opt-thumb-${idx}`}
                      />
                      {!thumbFailed && (
                        <img
                          src={photoMeta.url}
                          alt={opt.destination_name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedThumbs((prev) => ({ ...prev, [opt._key]: true }))
                          }
                          className={`relative z-10 h-full w-full object-cover ${
                            reduceMotion
                              ? ""
                              : "transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                          }`}
                        />
                      )}
                      <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#132625]/75 via-[#132625]/15 to-transparent" />
                      <span className="absolute bottom-2.5 left-3 z-20 text-[11px] font-semibold tracking-wide text-[#FBF9F4]">
                        {regionalTag}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        {/* Tier 1: Title, Coordinates, Fitted Tier & Rush */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                              <h4 className="font-display text-xl font-bold tracking-tight text-[#132625]">
                                {opt.destination_name}
                              </h4>
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                  opt.within_budget ? "text-[#1B5E3F]" : "text-[#B83227]"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    opt.within_budget ? "bg-[#1B5E3F]" : "bg-[#B83227]"
                                  }`}
                                  aria-hidden="true"
                                />
                                {opt.matched_tier_label || opt.fit_badge}
                              </span>
                              {isSelected && (
                                <span className="text-xs font-semibold text-[#C97A1B]">
                                  · Active
                                </span>
                              )}
                              {opt.constraint_report && (
                                <ConstraintStatusBadge report={opt.constraint_report} compact />
                              )}
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#3B5250]">
                              <span>{opt.region}</span>
                              {(opt.lat !== null || opt.elevation_m) && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <FieldCoordStamp
                                    lat={opt.lat}
                                    lng={opt.lng}
                                    elevationM={opt.elevation_m}
                                  />
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <RushBadge level={opt.rush_level} />
                            </div>
                          </div>
                        </div>

                        {/* Tier 2: Clean 2-Column Monospace Stat Strip + Field Note */}
                        <div className="mt-3.5 grid grid-cols-1 gap-2 rounded-xl border border-[#132625]/10 bg-[#FBF9F4]/85 px-3.5 py-2.5 sm:grid-cols-2 sm:gap-4">
                          <div>
                            <span className="block font-mono-num text-[10px] uppercase tracking-wider text-[#3B5250]">
                              Road Distance &amp; Drive
                            </span>
                            <span className="font-mono-num mt-0.5 block text-xs font-semibold text-[#132625]">
                              {opt.distance_km ? `${opt.distance_km} km` : "Hill corridor"}
                              {opt.travel_time_hr ? ` · ~${opt.travel_time_hr} hrs` : ""}
                            </span>
                          </div>
                          <div className="sm:border-l sm:border-[#132625]/10 sm:pl-4">
                            <span className="block font-mono-num text-[10px] uppercase tracking-wider text-[#3B5250]">
                              Vehicle &amp; Stay Style
                            </span>
                            <span className="mt-0.5 block truncate text-xs font-semibold text-[#132625]">
                              {[opt.vehicle_recommendation, opt.stay_style]
                                .filter(Boolean)
                                .join(" · ") || "Hill cab & verified homestay"}
                            </span>
                          </div>
                        </div>

                        <p className="mt-3 text-xs sm:text-sm leading-relaxed text-[#132625]/85">
                          {humanizeWhyChosen(opt, formatMoney)}
                        </p>
                        <p className="font-display-italic mt-1 text-xs text-[#3B5250]">
                          {getRegionalFieldNote(opt.destination_name, "")}
                        </p>

                        {opt.permit_note && (
                          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#B83227]/25 bg-[#B83227]/[0.04] px-3 py-1.5 text-xs text-[#B83227]">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>{opt.permit_note}</span>
                          </div>
                        )}
                      </div>

                      {/* Tier 3: Hairline Footer with Price, Cushion & Primary CTA */}
                      <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#132625]/10 pt-3">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="font-mono-num text-base font-bold text-[#132625]">
                            {formatMoney(opt.per_person_inr || Math.round((opt.estimated_total_inr || 0) / Math.max(1, travelers)))}
                            <span className="font-sans text-xs font-medium text-[#3B5250]"> / pax</span>
                          </span>
                          <span className="font-mono-num text-xs text-[#3B5250]">
                            ({formatMoney(opt.estimated_total_inr)} total)
                          </span>
                          {Number(opt.remaining_budget_inr) > 0 && (
                            <span className="font-mono-num text-[11px] font-semibold text-[#1B5E3F]">
                              · Saves {formatMoney(opt.remaining_budget_inr)}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const liveCoords = getActiveOriginCoords(origin);
                            const meta = {
                              days: Math.max(1, Number(days) || 1),
                              travelers: Math.max(1, Number(travelers) || 1),
                              origin,
                              originLat: liveCoords.lat,
                              originLng: liveCoords.lng,
                              destLat: opt.lat,
                              destLng: opt.lng,
                            };
                            if (onPlanSpot) {
                              onPlanSpot(opt, meta);
                            } else {
                              onSelectOption?.(opt, meta);
                            }
                          }}
                          className="pothik-btn-primary pothik-tactile-btn group/btn inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#1B5E3F] px-4 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#132625] cursor-pointer"
                        >
                          <span>Open route &amp; stay</span>
                          <ArrowRight
                            className={`h-3.5 w-3.5 ${
                              reduceMotion
                                ? ""
                                : "transition-transform duration-200 group-hover/btn:translate-x-1 group-hover:translate-x-1"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
