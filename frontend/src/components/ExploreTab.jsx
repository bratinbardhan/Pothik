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
  Brain,
  ChevronRight,
} from "lucide-react";
import { planByVibe, planByBudget } from "../api";
import HotPicksStrip from "./HotPicksStrip";
import { usePreferences } from "../context/PreferencesContext";

const STARTER_PROMPTS = [
  "I want to go somewhere nearby with my 2 friends for 3 days under 12000",
  "Calm 2-day hill escape from Siliguri for seniors under 10000",
  "4-day scenic Sikkim and Kalimpong trip for 4 friends under 24000",
  "Weekend Dooars forest and tea garden trip for 3 people under 9000",
];

const ORIGINS = ["Siliguri", "Bagdogra", "NJP", "Darjeeling", "Kalimpong", "Gangtok"];
const AGE_GROUPS = ["Youth", "Family", "Seniors", "Mixed"];
const FOOD_PREFS = ["All", "Veg", "Non-Veg", "Local"];
const VIBES = ["Balanced", "Relaxed Local", "Scenic", "Offbeat", "Nature & Wildlife", "Adventure"];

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
    why_chosen: whyText || "Matched to your budget, duration, and North Bengal/Sikkim corridor.",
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
      setError("Describe your trip idea first, or click one of the starter prompts.");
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
      if (intent.vibe && VIBES.includes(intent.vibe)) setVibe(intent.vibe);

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
      <div className="rounded-2xl border border-[#2A4356]/12 bg-white p-6 shadow-sm">
        <div className="mb-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#D48822]" />
            <h2 className="text-xl font-bold tracking-tight text-[#2A4356]">
              Natural-Language Vibe Planner
            </h2>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-[#2A4356]/70">
            Describe your ideal mountain escape, group size, and budget in plain English.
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
                className="rounded-full border border-[#2A4356]/15 bg-[#FDFBF7] px-3 py-1 text-xs text-[#2A4356] transition hover:border-[#D48822] hover:bg-[#D48822]/10 cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#2A4356]/70">
              Grounded in North Bengal, Dooars, and Sikkim corridors.
            </span>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2A4356] px-4 py-2 text-xs font-semibold text-[#FDFBF7] shadow-sm transition hover:bg-[#1f3342] disabled:opacity-60 cursor-pointer"
            >
              {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Compass className="h-3.5 w-3.5 text-[#D48822]" />}
              {loading ? "Planning..." : "Plan Trip"}
            </button>
          </div>
        </form>

        {parsedSummary && (
          <div className="mt-4 rounded-xl border border-[#2E6F40]/25 bg-[#2E6F40]/5 px-3.5 py-2.5 text-xs text-[#2A4356]">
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
        className="rounded-2xl border border-[#2A4356]/12 bg-white p-6 shadow-sm"
      >
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-[#D48822]" />
            <h3 className="text-xl font-bold tracking-tight text-[#2A4356]">
              Budget-First Trip Controls
            </h3>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-[#2A4356]/70">
            Tune headcount, days, origin, and dining preferences to compare tailored hill spots.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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

          <label className="text-xs font-medium text-[#2A4356]/80">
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

          <label className="text-xs font-medium text-[#2A4356]/80">
            Food Pref
            <select
              value={foodPref}
              onChange={(e) => setFoodPref(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-2 text-sm text-[#2A4356]"
            >
              {FOOD_PREFS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-[#2A4356]/80">
            Vibe
            <select
              value={vibe}
              onChange={(e) => setVibe(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-2 text-sm text-[#2A4356]"
            >
              {VIBES.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#D48822] px-3.5 py-2.5 text-xs font-semibold text-[#FDFBF7] shadow-sm transition hover:bg-[#b97319] disabled:opacity-60 cursor-pointer"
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
            <h3 className="text-xl font-bold tracking-tight text-[#2A4356]">
              Recommended Destinations ({normalizedOptions.length})
            </h3>
            <p className="mt-0.5 text-xs sm:text-sm text-[#2A4356]/70">
              Select a destination below to open routes, verified stays, and group cost splits.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedOption && (
              <span className="rounded-full bg-[#2E6F40]/12 px-3 py-1 text-xs font-semibold text-[#2E6F40]">
                Active: {selectedOption.destination_name || selectedOption.name}
              </span>
            )}
            <button
              type="button"
              onClick={onOpenExplain}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D48822]/40 bg-[#FDFBF7] px-3.5 py-2 text-xs font-bold text-[#2A4356] shadow-sm transition hover:border-[#D48822] hover:bg-white cursor-pointer"
            >
              <Brain className="h-4 w-4 text-[#D48822]" />
              Why This Plan?
              <ChevronRight className="h-3.5 w-3.5 text-[#2A4356]/55" />
            </button>
          </div>
        </div>

        {selectedOption && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#D48822]/25 bg-[#FDFBF7] px-3.5 py-2.5 text-xs shadow-sm">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Brain className="h-4 w-4 shrink-0 text-[#D48822]" />
              <p className="truncate text-[#2A4356]/85">
                <span className="font-bold text-[#2A4356]">
                  {selectedOption.destination_name || selectedOption.name || "Active Plan"}:
                </span>{" "}
                {selectedOption.why_chosen ||
                  "Matched to your budget, pacing, and North Bengal / Sikkim hill corridor."}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenExplain}
              className="inline-flex shrink-0 items-center gap-1 font-bold text-[#D48822] transition hover:text-[#b97319] cursor-pointer"
            >
              See full breakdown
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {normalizedOptions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2A4356]/20 bg-white p-8 text-center text-xs sm:text-sm text-[#2A4356]/70 shadow-sm">
            Enter a natural-language prompt or click Generate Options to compare at least 3 North Bengal, Dooars, or Sikkim destinations.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {normalizedOptions.map((opt) => {
              const isSelected =
                selectedOption &&
                (selectedOption.destination_name === opt.destination_name || selectedOption._key === opt._key);
              const isHighRush = String(opt.rush_level).toLowerCase().includes("high");

              return (
                <article
                  key={opt._key}
                  className={`pothik-card-lift rounded-2xl border bg-white p-5 sm:p-6 shadow-sm transition ${
                    isSelected
                      ? "border-[#D48822] ring-1 ring-[#D48822]"
                      : "border-[#2A4356]/12 hover:border-[#2A4356]/30"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-[#D48822]" />
                        <h4 className="text-lg font-bold tracking-tight text-[#2A4356]">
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
                      <p className="mt-1 text-xs sm:text-sm text-[#2A4356]/70">
                        {opt.region}
                        {opt.elevation_m ? ` · ${opt.elevation_m} m` : ""} · Rush:{" "}
                        <span className={isHighRush ? "font-semibold text-[#C0392B]" : "font-semibold text-[#2E6F40]"}>
                          {opt.rush_level}
                        </span>
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="text-base font-extrabold tracking-tight text-[#2A4356]">
                        {formatMoney(opt.estimated_total_inr)} total
                      </div>
                      {opt.per_person_inr > 0 && (
                        <div className="text-xs font-semibold text-[#2E6F40]">
                          {formatMoney(opt.per_person_inr)} / person
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="mt-3.5 rounded-xl border border-[#2A4356]/10 bg-[#FDFBF7] p-3.5 text-xs sm:text-sm leading-relaxed text-[#2A4356]/85">
                    <span className="font-semibold text-[#2A4356]">Why this spot fits: </span>
                    {opt.why_chosen}
                  </p>

                  {opt.permit_note && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#C0392B]/20 bg-[#C0392B]/8 px-3 py-2 text-xs text-[#C0392B]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>{opt.permit_note}</span>
                    </div>
                  )}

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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-xs font-bold text-[#FDFBF7] shadow-sm transition hover:bg-[#235631] cursor-pointer"
                    >
                      <Navigation className="h-3.5 w-3.5 text-[#FDFBF7]" />
                      Plan This Spot
                    </button>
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
