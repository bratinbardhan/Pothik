import React, { useEffect, useRef, useState } from "react";
import {
  Compass,
  Sparkles,
  MapPin,
  SlidersHorizontal,
  CheckCircle2,
  AlertTriangle,
  Navigation,
  RefreshCw,
  ChevronRight,
  ArrowRight,
  Leaf,
  Mountain,
  Flame,
  Scale,
  Trees,
} from "lucide-react";
import { planByVibe, planByBudget } from "../api";
import HotPicksStrip from "./HotPicksStrip";
import { DietBadge, RushBadge } from "./SemanticBadges";
import { usePreferences } from "../context/PreferencesContext";
import { getPlacePhotoMeta } from "../data/placePhotos";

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
          <stop offset="0%" stopColor={isForest ? "#0F3423" : "#1C3242"} />
          <stop offset="55%" stopColor={isForest ? "#1E5538" : "#28573B"} />
          <stop offset="100%" stopColor={isForest ? "#2E6F40" : "#375B4B"} />
        </linearGradient>
      </defs>
      <rect width="220" height="180" fill={`url(#${gradientId})`} />
      <circle cx="176" cy="40" r="18" fill="#D48822" fillOpacity="0.24" />
      <path d="M0,125 L52,66 L104,108 L158,54 L220,98 L220,180 L0,180 Z" fill="#172A38" fillOpacity="0.68" />
      <path d="M0,136 Q60,112 120,132 T220,122 L220,180 L0,180 Z" fill="#2E6F40" fillOpacity="0.78" />
      <path d="M0,152 Q85,134 165,154 T220,144 L220,180 L0,180 Z" fill="#1B462A" />
    </svg>
  );
}

function TeaCompassMotif({ className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={className}>
      {/* Compass ring */}
      <circle cx="14" cy="14" r="11" fill="none" stroke="#2A4356" strokeWidth="1.6" strokeOpacity="0.35" />
      {/* Compass needle */}
      <path d="M14,5 L16.5,12.5 L14,15 L11.5,12.5 Z" fill="#D48822" />
      <path d="M14,23 L16.5,15.5 L14,13 L11.5,15.5 Z" fill="#2A4356" fillOpacity="0.6" />
      {/* Darjeeling tea leaf sprig */}
      <path d="M6,22 C8,15 13,12 19,14 C15,19 10,22 6,22 Z" fill="#2E6F40" />
      <path d="M8,21 C11,17 14,15 17.5,14.5" stroke="#FDFBF7" strokeWidth="1.1" fill="none" />
    </svg>
  );
}

const STARTER_PROMPTS = [
  "I want to go somewhere nearby with my 2 friends for 3 days under 12000",
  "Calm 2-day hill escape from Siliguri for seniors under 10000",
  "4-day scenic Sikkim and Kalimpong trip for 4 friends under 24000",
  "Weekend Dooars forest and tea garden trip for 3 people under 9000",
];

const ORIGINS = ["Siliguri", "Bagdogra", "NJP", "Darjeeling", "Kalimpong", "Gangtok"];
const AGE_GROUPS = ["Youth", "Family", "Seniors", "Mixed"];
const FOOD_PREFS = ["All", "Veg", "Non-Veg", "Local"];
const VIBE_OPTIONS = [
  {
    value: "Balanced",
    label: "Balanced",
    icon: Scale,
    activeClass: "border-[#2A4356] bg-[#2A4356] text-white",
    pillClass: "border-slate-200 bg-slate-50 text-[#2A4356] hover:border-[#2A4356]/40",
  },
  {
    value: "Relaxed Local",
    label: "Calm",
    icon: Leaf,
    activeClass: "border-[#2E6F40] bg-[#2E6F40] text-white",
    pillClass: "border-emerald-200 bg-emerald-50 text-[#2E6F40] hover:border-[#2E6F40]/45",
  },
  {
    value: "Scenic",
    label: "Scenic",
    icon: Mountain,
    activeClass: "border-sky-700 bg-sky-700 text-white",
    pillClass: "border-sky-200 bg-sky-50 text-sky-800 hover:border-sky-400",
  },
  {
    value: "Adventure",
    label: "Adventure",
    icon: Flame,
    activeClass: "border-[#C0392B] bg-[#C0392B] text-white",
    pillClass: "border-rose-200 bg-rose-50 text-[#C0392B] hover:border-[#C0392B]/45",
  },
  {
    value: "Nature & Wildlife",
    label: "Wildlife",
    icon: Trees,
    activeClass: "border-teal-700 bg-teal-700 text-white",
    pillClass: "border-teal-200 bg-teal-50 text-teal-800 hover:border-teal-400",
  },
  {
    value: "Offbeat",
    label: "Offbeat",
    icon: Sparkles,
    activeClass: "border-[#D48822] bg-[#D48822] text-white",
    pillClass: "border-amber-200 bg-amber-50 text-[#9A5B0E] hover:border-[#D48822]/50",
  },
];
const VIBES = VIBE_OPTIONS.map((v) => v.value);

function humanizeWhyChosen(opt, formatMoney) {
  const raw = String(opt?.why_chosen || "").trim();
  const lower = raw.toLowerCase();
  if (!raw || lower.includes("matched to your budget, duration")) {
    return "Sized well for your budget, days, and hill route.";
  }
  if (lower.includes("matched for ") && lower.includes("economics")) {
    const perPerson = Number(opt?.per_person_inr || 0);
    const fitText = opt?.within_budget ? "comfortably inside budget" : "slightly above target budget";
    return perPerson > 0
      ? `Good group fit — about ${formatMoney(perPerson)} per person, ${fitText}.`
      : `Good group fit, ${fitText}.`;
  }
  return raw;
}

function normalizeOption(raw, idx) {
  const lat = Number(raw?.lat ?? raw?.latitude ?? raw?.coordinates?.lat ?? raw?.coords?.[0]);
  const lng = Number(raw?.lng ?? raw?.lon ?? raw?.longitude ?? raw?.coordinates?.lng ?? raw?.coords?.[1]);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);

  const totalCost = Number(
    raw?.estimated_total_inr ?? raw?.total_cost_inr ?? raw?.total_trip_inr ?? raw?.estimated_cost_inr ?? 0
  );
  const perPerson = Number(
    raw?.per_person_inr ?? raw?.estimated_per_person_inr ?? raw?.cost_per_person_inr ?? 0
  );

  const whyRaw = raw?.why_chosen ?? raw?.reason ?? raw?.rationale ?? raw?.fit_summary ?? "";
  const whyText = Array.isArray(whyRaw) ? whyRaw.join(" ") : String(whyRaw);
  const costInputs = raw?.cost_inputs || {};

  return {
    ...raw,
    _key: raw?.option_id || raw?.id || raw?.destination_id || `${raw?.destination_name || raw?.name || "opt"}-${idx}`,
    destination_name: raw?.destination_name || raw?.name || raw?.destination || `Option ${idx + 1}`,
    region: raw?.region || raw?.corridor || "North Bengal / Sikkim",
    elevation_m: raw?.elevation_m ?? raw?.elevation ?? null,
    rush_level: raw?.rush_level || raw?.rush_summary || raw?.crowd_level || "Moderate",
    fit_badge:
      raw?.fit_label ||
      raw?.budget_status ||
      raw?.budget_fit ||
      raw?.badge ||
      (raw?.within_budget === false ? "Stretch Fit" : "Budget Fit"),
    within_budget: raw?.within_budget !== false,
    estimated_total_inr: Number.isFinite(totalCost) ? totalCost : 0,
    per_person_inr: Number.isFinite(perPerson) ? perPerson : 0,
    why_chosen: whyText || "Sized well for your budget, days, and hill route.",
    permit_note:
      raw?.permit_note ||
      raw?.border_note ||
      (raw?.permit_required ? raw?.permit_notes || "Inner Line / regional permit required." : ""),
    lat: hasCoords ? lat : null,
    lng: hasCoords ? lng : null,
    base_daily_stay_inr: Number(costInputs?.base_daily_stay_inr ?? raw?.base_daily_stay_inr ?? raw?.avg_stay_inr ?? 1800),
    base_daily_food_per_person_inr: Number(
      costInputs?.base_daily_food_per_person_inr ?? raw?.base_daily_food_per_person_inr ?? raw?.avg_food_inr ?? 600
    ),
    base_daily_transport_inr: Number(
      costInputs?.base_daily_transport_inr ?? raw?.base_daily_transport_inr ?? raw?.avg_transport_inr ?? 2400
    ),
    base_activities_per_person_inr: Number(
      costInputs?.base_activities_per_person_inr ?? raw?.base_activities_per_person_inr ?? raw?.avg_activities_inr ?? 350
    ),
  };
}

export default function ExploreTab({
  tripOptions = [],
  selectedOption = null,
  onOptionsGenerated,
  onSelectOption,
  onPlanSpot,
  initialDays = 3,
  initialTravelers = 2,
  initialOrigin = "Siliguri",
  roomCode = "LOCAL-DRAFT",
  onOpenExplain,
}) {
  const { currency, formatMoney, convertInrToDisplay, convertFromDisplayToInr } = usePreferences();

  const [prompt, setPrompt] = useState("");
  const [budgetInr, setBudgetInr] = useState(12000);
  const [displayBudget, setDisplayBudget] = useState(() => convertInrToDisplay(12000));
  const prevCurrencyRef = useRef(currency);
  const [days, setDays] = useState(initialDays);
  const [travelers, setTravelers] = useState(initialTravelers);
  const [origin, setOrigin] = useState(
    ORIGINS.find((o) => o.toLowerCase() === String(initialOrigin || "").toLowerCase()) || "Siliguri"
  );
  const [ageGroup, setAgeGroup] = useState("Youth");
  const [foodPref, setFoodPref] = useState("All");
  const [vibe, setVibe] = useState("Balanced");

  const [parsedSummary, setParsedSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [failedThumbs, setFailedThumbs] = useState({});

  useEffect(() => {
    if (prevCurrencyRef.current !== currency) {
      prevCurrencyRef.current = currency;
      setDisplayBudget(convertInrToDisplay(budgetInr));
    }
  }, [currency, budgetInr, convertInrToDisplay]);

  useEffect(() => {
    setDays(Math.max(1, Number(initialDays) || 1));
  }, [initialDays]);

  useEffect(() => {
    setTravelers(Math.max(1, Number(initialTravelers) || 1));
  }, [initialTravelers]);

  useEffect(() => {
    const matched = ORIGINS.find(
      (o) => o.toLowerCase() === String(initialOrigin || "").toLowerCase()
    );
    if (matched) setOrigin(matched);
  }, [initialOrigin]);

  async function handleVibeSubmit(e) {
    if (e) e.preventDefault();
    const cleaned = prompt.trim();
    if (!cleaned) {
      setError("Write a quick trip idea above, or pick one of the examples below.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await planByVibe(cleaned);
      const intent = data?.parsed_intent || {};
      if (intent.budget_inr) {
        const nextInr = Number(intent.budget_inr);
        setBudgetInr(nextInr);
        setDisplayBudget(convertInrToDisplay(nextInr));
      }
      if (intent.days) setDays(Number(intent.days));
      if (intent.travelers) setTravelers(Number(intent.travelers));
      if (intent.origin) {
        const matchedOrigin = ORIGINS.find((o) => o.toLowerCase() === String(intent.origin).toLowerCase());
        if (matchedOrigin) setOrigin(matchedOrigin);
      }
      if (intent.age_group && AGE_GROUPS.includes(intent.age_group)) setAgeGroup(intent.age_group);
      if (intent.food_pref && FOOD_PREFS.includes(intent.food_pref)) setFoodPref(intent.food_pref);
      if (intent.vibe) {
        if (String(intent.vibe).toLowerCase() === "calm") {
          setVibe("Relaxed Local");
        } else if (VIBES.includes(intent.vibe)) {
          setVibe(intent.vibe);
        }
      }

      setParsedSummary(intent);
      const normalized = (data?.options || []).map(normalizeOption);
      onOptionsGenerated?.(normalized, {
        days: Number(intent.days || days),
        travelers: Number(intent.travelers || travelers),
        origin: intent.origin || origin,
      });
      if (normalized.length > 0) {
        onSelectOption?.(normalized[0], {
          days: Number(intent.days || days),
          travelers: Number(intent.travelers || travelers),
          origin: intent.origin || origin,
        });
      }
    } catch (err) {
      setError(err.message || "Failed to generate trip options.");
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
          ? Math.max(1000, convertFromDisplayToInr(parsedDisplay))
          : Math.max(1000, Number(budgetInr) || 10000);
      const payload = {
        budget_inr: resolvedBudgetInr,
        travelers: Math.max(1, Number(travelers) || 1),
        days: Math.max(1, Number(days) || 1),
        age_group: ageGroup,
        origin,
        food_pref: foodPref,
        vibe,
      };
      const data = await planByBudget(payload);
      setParsedSummary(null);
      const normalized = (data?.options || []).map(normalizeOption);
      onOptionsGenerated?.(normalized, {
        days: payload.days,
        travelers: payload.travelers,
        origin: payload.origin,
      });
      if (normalized.length > 0) {
        onSelectOption?.(normalized[0], {
          days: payload.days,
          travelers: payload.travelers,
          origin: payload.origin,
        });
      }
    } catch (err) {
      setError(err.message || "Failed to generate budget-first options.");
    } finally {
      setLoading(false);
    }
  }

  const normalizedOptions = (tripOptions || []).map(normalizeOption);

  function handlePickHotSpot(pick) {
    const safeDays = Math.max(1, Number(days) || 1);
    const safeTravelers = Math.max(1, Number(travelers) || 1);
    const safeBudget = Math.max(1000, Number(budgetInr) || 12000);
    const ppDay = Number(pick.approx_per_person_day_inr || 1500);

    const pickedOption = {
      destination_id: pick.destination_id,
      destination_name: pick.destination_name,
      region: pick.region,
      elevation_m: pick.elevation_m,
      rush_level: pick.rush_level,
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
      `Plan a ${safeDays}-day trip to ${pick.destination_name} from ${origin} for ${safeTravelers} travelers under INR ${safeBudget}`
    );

    if (onPlanSpot) {
      onPlanSpot(pickedOption, {
        days: safeDays,
        travelers: safeTravelers,
        origin,
      });
      return;
    }

    onSelectOption?.(pickedOption, {
      days: safeDays,
      travelers: safeTravelers,
      origin,
    });
  }

  return (
    <div className="space-y-6 text-[#2A4356]">
      <HotPicksStrip
        origin={origin}
        roomCode={roomCode}
        selectedDestinationName={selectedOption?.destination_name || ""}
        onPlanSpot={handlePickHotSpot}
      />

      {/* Vibe Intake Panel */}
      <div className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
        <div className="mb-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#D48822]" />
            <h2 className="font-display text-xl font-bold tracking-tight text-[#2A4356]">
              Plan by Trip Vibe
            </h2>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-[#2A4356]/70">
            Type your trip in plain words — days, friends, budget, and mood.
          </p>
        </div>

        <form onSubmit={handleVibeSubmit} className="space-y-3">
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Example: I want to go somewhere nearby with my 2 friends for 3 days under 12000..."
            className="w-full rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-3.5 py-2.5 text-sm text-[#2A4356] placeholder-[#2A4356]/45 focus:border-[#D48822] focus:outline-none"
          />

          <div className="flex flex-wrap gap-1.5">
            {STARTER_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setPrompt(chip)}
                className="pothik-btn-soft rounded-full px-3 py-1.5 text-xs font-medium text-[#2A4356] cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#2A4356]/70">
              Covers Darjeeling, Dooars, Kalimpong, and Sikkim routes.
            </span>
            <button
              type="submit"
              disabled={loading}
              className="pothik-btn-primary inline-flex items-center gap-2 rounded-xl bg-[#2A4356] px-4 py-2 text-xs font-semibold text-[#FDFBF7] hover:bg-[#1f3342] disabled:opacity-60 cursor-pointer"
            >
              {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Compass className="h-3.5 w-3.5 text-[#D48822]" />}
              {loading ? "Planning..." : "Plan Trip"}
            </button>
          </div>
        </form>

        {parsedSummary && (
          <div className="mt-4 rounded-xl border border-[#2E6F40]/25 bg-[#F6F1E7] px-3.5 py-2.5 text-xs text-[#2A4356]">
            <span className="font-semibold text-[#2E6F40]">Trip Summary: </span>
            {parsedSummary.travelers} travelers, {parsedSummary.days} days from {parsedSummary.origin}, budget{" "}
            {formatMoney(parsedSummary.budget_inr || 0)}, vibe: {parsedSummary.vibe}.
            {parsedSummary.ai_note ? ` ${parsedSummary.ai_note}` : ""}
          </div>
        )}
      </div>

      {/* Budget-First Control Bar */}
      <form
        onSubmit={handleBudgetSubmit}
        className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]"
      >
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-[#D48822]" />
            <h3 className="font-display text-xl font-bold tracking-tight text-[#2A4356]">
              Tune Your Budget &amp; Group
            </h3>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-[#2A4356]/70">
            Adjust travelers, days, starting point, food, and vibe to compare spots.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <label className="text-xs font-medium text-[#2A4356]/80">
            Budget ({currency})
            <input
              type="number"
              min={currency === "INR" || currency === "JPY" ? 1000 : 1}
              step={1}
              value={displayBudget}
              onChange={(e) => {
                const val = e.target.value;
                setDisplayBudget(val);
                const num = Number(val);
                if (Number.isFinite(num) && num > 0) {
                  setBudgetInr(convertFromDisplayToInr(num));
                }
              }}
              className="mt-1 w-full rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-2 text-sm text-[#2A4356]"
            />
          </label>

          <label className="text-xs font-medium text-[#2A4356]/80">
            Days
            <input
              type="number"
              min={1}
              max={14}
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-2 text-sm text-[#2A4356]"
            />
          </label>

          <label className="text-xs font-medium text-[#2A4356]/80">
            Travelers
            <input
              type="number"
              min={1}
              max={20}
              value={travelers}
              onChange={(e) => setTravelers(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-2 text-sm text-[#2A4356]"
            />
          </label>

          <label className="text-xs font-medium text-[#2A4356]/80">
            Origin
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-2 text-sm text-[#2A4356]"
            >
              {ORIGINS.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </label>

          <label className="col-span-2 text-xs font-medium text-[#2A4356]/80 sm:col-span-1">
            Age Group
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-2 text-sm text-[#2A4356]"
            >
              {AGE_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#2A4356]/10 pt-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4">
            <span className="mb-1.5 block text-xs font-medium text-[#2A4356]/80">
              Food Preference
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Food preference">
              {FOOD_PREFS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFoodPref(f)}
                  aria-pressed={foodPref === f}
                  className="rounded-full transition-transform duration-150 hover:scale-[1.03] cursor-pointer focus:outline-none"
                >
                  <DietBadge tag={f} active={foodPref === f} />
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <span className="mb-1.5 block text-xs font-medium text-[#2A4356]/80">
              Travel Vibe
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
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      isActive ? vOpt.activeClass : vOpt.pillClass
                    }`}
                  >
                    <VibeIcon className="h-3 w-3 shrink-0" />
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
              className="pothik-btn-primary w-full rounded-xl bg-[#D48822] px-3.5 py-2.5 text-xs font-semibold text-[#FDFBF7] hover:bg-[#b97319] disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Loading..." : "Generate Options"}
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-[#C0392B]/30 bg-[#C0392B]/10 p-3.5 text-xs text-[#C0392B]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 3+ Destination Options */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-bold tracking-tight text-[#2A4356]">
              Recommended Destinations ({normalizedOptions.length})
            </h3>
            <p className="mt-0.5 text-xs sm:text-sm text-[#2A4356]/70">
              Pick a place below to check routes, stays, and cost splits.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedOption && (
              <span className="rounded-full border border-[#2E6F40]/20 bg-[#E9F3EC] px-3 py-1 text-xs font-semibold text-[#2E6F40]">
                Active: {selectedOption.destination_name || selectedOption.name}
              </span>
            )}
            <button
              type="button"
              onClick={onOpenExplain}
              className="pothik-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[#2A4356] cursor-pointer"
            >
              <TeaCompassMotif className="h-4 w-4 shrink-0" />
              Why This Plan?
              <ChevronRight className="h-3.5 w-3.5 text-[#2A4356]/55" />
            </button>
          </div>
        </div>

        {selectedOption && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D48822]/35 bg-[#FAF6EE] px-4 py-3 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D48822]/30 bg-white/85 shadow-2xs">
                <TeaCompassMotif className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold text-[#9A5E14]">
                  Why This Pick Fits
                </span>
                <p className="truncate text-[#2A4356]/90">
                  <span className="font-display font-bold text-[#2A4356]">
                    {selectedOption.destination_name || selectedOption.name || "Active Plan"}:
                  </span>{" "}
                  {humanizeWhyChosen(selectedOption, formatMoney)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenExplain}
              className="pothik-btn-soft inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-[#2A4356] cursor-pointer"
            >
              See full breakdown
              <ChevronRight className="h-3.5 w-3.5 text-[#D48822]" />
            </button>
          </div>
        )}

        {normalizedOptions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2A4356]/20 bg-[#F6F1E7]/70 p-8 text-center text-xs sm:text-sm text-[#2A4356]/70">
            Enter a trip idea above or hit Generate Options to compare three hill destinations.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {normalizedOptions.map((opt, idx) => {
              const isSelected =
                selectedOption &&
                (selectedOption.destination_name === opt.destination_name || selectedOption._key === opt._key);
              const photoMeta = getPlacePhotoMeta(opt.destination_name);
              const thumbFailed = Boolean(failedThumbs[opt._key]);

              return (
                <article
                  key={opt._key}
                  className={`pothik-editorial-card group/card overflow-hidden rounded-2xl ${
                    isSelected ? "border-[#D48822] ring-2 ring-[#D48822]/45" : ""
                  }`}
                >
                  <div className="flex flex-col sm:flex-row">
                    {/* Compact Regional Photo Thumbnail Strip */}
                    <div className="relative h-32 w-full shrink-0 overflow-hidden bg-[#1D3242] sm:h-auto sm:w-48">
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
                          className="relative z-10 h-full w-full object-cover transition-transform duration-700 ease-out group-hover/card:scale-105"
                        />
                      )}
                      <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#162736]/65 via-transparent to-transparent" />
                      <span className="absolute bottom-2.5 left-2.5 z-20 rounded-full border border-white/25 bg-[#182A38]/75 px-2.5 py-0.5 text-[10px] font-semibold text-[#FDFBF7] backdrop-blur-sm">
                        {photoMeta.motif}
                      </span>
                    </div>

                    {/* Card Editorial Details */}
                    <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <MapPin className="h-4 w-4 shrink-0 text-[#D48822]" />
                              <h4 className="font-display text-lg font-bold tracking-tight text-[#2A4356]">
                                {opt.destination_name}
                              </h4>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  opt.within_budget
                                    ? "bg-[#2E6F40]/12 text-[#2E6F40]"
                                    : "bg-[#C0392B]/12 text-[#C0392B]"
                                }`}
                              >
                                {opt.fit_badge}
                              </span>
                              {isSelected && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#D48822]/15 px-2.5 py-0.5 text-xs font-semibold text-[#2A4356]">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[#2E6F40]" />
                                  Selected
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#2A4356]/70">
                              <span>
                                {opt.region}
                                {opt.elevation_m ? ` · ${opt.elevation_m} m` : ""}
                              </span>
                              <RushBadge level={opt.rush_level} />
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="font-display text-lg font-bold tracking-tight text-[#2A4356]">
                              {formatMoney(opt.estimated_total_inr)} total
                            </div>
                            {opt.per_person_inr > 0 && (
                              <div className="font-display text-xs font-bold text-[#2E6F40]">
                                {formatMoney(opt.per_person_inr)} / person
                              </div>
                            )}
                          </div>
                        </div>

                        <p className="mt-3.5 rounded-xl border border-[#2A4356]/10 bg-[#FAF6EE] p-3.5 text-xs sm:text-sm leading-relaxed text-[#2A4356]/85">
                          {humanizeWhyChosen(opt, formatMoney)}
                        </p>

                        {opt.permit_note && (
                          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#C0392B]/20 bg-[#C0392B]/8 px-3 py-2 text-xs text-[#C0392B]">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>{opt.permit_note}</span>
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#2A4356]/10 pt-3.5">
                        <button
                          type="button"
                          onClick={() => {
                            const meta = {
                              days: Math.max(1, Number(days) || 1),
                              travelers: Math.max(1, Number(travelers) || 1),
                              origin,
                            };
                            if (onPlanSpot) {
                              onPlanSpot(opt, meta);
                            } else {
                              onSelectOption?.(opt, meta);
                            }
                          }}
                          className="pothik-btn-primary group inline-flex items-center gap-1.5 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#235631] cursor-pointer"
                        >
                          <Navigation className="h-3.5 w-3.5 text-white" />
                          <span>Plan This Spot</span>
                          <ArrowRight className="h-3.5 w-3.5 text-white transition-transform duration-200 group-hover:translate-x-0.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
