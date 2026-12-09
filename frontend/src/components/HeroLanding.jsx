import React, { useEffect, useRef, useState } from "react";
import {
  Mountain,
  Car,
  Compass,
  ArrowUpRight,
  LogIn,
  LogOut,
  User,
  Sparkles,
  Globe,
  Eye,
  ShieldAlert,
  Route,
  Clock,
  Wallet,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1800&q=85";

const ORIGINS = ["Siliguri", "Bagdogra", "NJP", "Darjeeling", "Kalimpong", "Gangtok"];

export default function HeroLanding({
  origin = "Siliguri",
  destination = "Darjeeling",
  days = 3,
  budgetPerPerson = 5000,
  travelers = 2,
  routePlan = null,
  activeRouteId = "",
  selectedOption = null,
  authUser = null,
  onOpenAuth,
  onLogout,
  onBuildTrip,
  onQuickVibe,
  onNavigateTab,
  onOpenAccessibility,
  activeSos = null,
  onOpenSos,
}) {
  const {
    currency,
    setCurrency,
    currencyOptions,
    reduceMotion,
    formatMoney,
    convertInrToDisplay,
    convertFromDisplayToInr,
  } = usePreferences();

  const [formOrigin, setFormOrigin] = useState(origin);
  const [formDest, setFormDest] = useState(destination);
  const [formDays, setFormDays] = useState(days);
  const [formBudget, setFormBudget] = useState(() => convertInrToDisplay(budgetPerPerson));
  const [vibeText, setVibeText] = useState("");
  const [busy, setBusy] = useState(false);

  const budgetInrRef = useRef(Number(budgetPerPerson) || 5000);
  const prevCurrencyRef = useRef(currency);
  const prevPropBudgetRef = useRef(budgetPerPerson);

  useEffect(() => {
    setFormOrigin(origin);
  }, [origin]);

  useEffect(() => {
    if (destination) setFormDest(destination);
  }, [destination]);

  useEffect(() => {
    if (days) setFormDays(days);
  }, [days]);

  useEffect(() => {
    const propChanged = prevPropBudgetRef.current !== budgetPerPerson;
    const currencyChanged = prevCurrencyRef.current !== currency;
    if (propChanged) {
      prevPropBudgetRef.current = budgetPerPerson;
      if (budgetPerPerson) {
        budgetInrRef.current = Number(budgetPerPerson) || 5000;
        setFormBudget(convertInrToDisplay(budgetInrRef.current));
      }
    } else if (currencyChanged) {
      prevCurrencyRef.current = currency;
      setFormBudget(convertInrToDisplay(budgetInrRef.current));
    }
  }, [budgetPerPerson, currency, convertInrToDisplay]);

  const activeRoute =
    (routePlan?.routes || []).find((r) => r.id === activeRouteId && !r.blocked) ||
    (routePlan?.routes || []).find((r) => r.is_recommended) ||
    (routePlan?.routes || [])[0] ||
    null;

  const enteredDisplay = Number(formBudget);
  const enteredInr =
    Number.isFinite(enteredDisplay) && enteredDisplay > 0
      ? convertFromDisplayToInr(enteredDisplay)
      : 5000;
  const estPerPerson = selectedOption?.per_person_inr || enteredInr;

  async function handleSubmitTrip(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const displayVal = Number(formBudget);
      const budgetInr =
        Number.isFinite(displayVal) && displayVal > 0
          ? Math.max(500, convertFromDisplayToInr(displayVal))
          : Math.max(500, Number(budgetPerPerson) || 5000);
      await onBuildTrip?.({
        origin: formOrigin,
        destination: formDest.trim() || "Darjeeling",
        days: Math.max(1, Number(formDays) || 2),
        budgetPerPerson: budgetInr,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleVibeSubmit(e) {
    e.preventDefault();
    if (!vibeText.trim()) return;
    setBusy(true);
    try {
      await onQuickVibe?.(vibeText.trim());
    } finally {
      setBusy(false);
    }
  }

  function handleNavClick(tabId) {
    onNavigateTab?.(tabId);
    setTimeout(() => {
      document.getElementById("planner-section")?.scrollIntoView({ behavior: "smooth" });
    }, 40);
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <a href="#top" className="group flex items-center gap-2.5 text-[#2A4356]">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2A4356]/15 bg-[#F4EFE4] shadow-xs transition group-hover:border-[#D48822]/50">
            <svg width="26" height="24" viewBox="0 0 34 30" aria-hidden="true">
              {/* Hand-drawn Himalayan mountain crest */}
              <path
                d="M3,22 L11.5,8.5 L17.5,17 L22,11.5 L30,22"
                fill="none"
                stroke="#2A4356"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8,22 L12.5,14.5 L16.5,19.5"
                fill="none"
                stroke="#D48822"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Subtle hand-drawn Darjeeling tea leaf accent */}
              <path
                d="M20,25 C23,20 28,18.5 31,20.5 C28.5,24.5 24,26.5 20,25 Z"
                fill="#2E6F40"
              />
              <path
                d="M21,25 C19,21 15.5,20 13.5,22 C15.5,24.5 18.5,26 21,25 Z"
                fill="#2E6F40"
                fillOpacity="0.72"
              />
            </svg>
          </span>
          <span className="font-display text-2xl font-bold tracking-tight text-[#2A4356]">
            pothik<span className="text-[#D48822]">.</span>
          </span>
        </a>

        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <button
            type="button"
            onClick={() => handleNavClick("explore")}
            className="hidden sm:inline-block px-2 py-1.5 text-xs font-semibold text-[#2A4356]/75 transition hover:text-[#2A4356] underline-offset-4 hover:underline cursor-pointer"
          >
            Discover
          </button>
          <button
            type="button"
            onClick={() => handleNavClick("route")}
            className="hidden sm:inline-block px-2 py-1.5 text-xs font-semibold text-[#2A4356]/75 transition hover:text-[#2A4356] underline-offset-4 hover:underline cursor-pointer"
          >
            Plan
          </button>

          {/* Segmented Parchment Capsule: Currency + Accessibility */}
          <div className="inline-flex items-center rounded-full border border-[#2A4356]/15 bg-[#F4EFE4] px-1.5 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
            <label className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-[#2A4356] transition hover:bg-white/75 cursor-pointer">
              <Globe className="h-3.5 w-3.5 text-[#2E6F40]" />
              <span className="sr-only">Currency</span>
              <select
                aria-label="Select currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#2A4356] focus:outline-none cursor-pointer"
              >
                {currencyOptions.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <span className="mx-1 h-4 w-px bg-[#2A4356]/15" aria-hidden="true" />
            <button
              type="button"
              onClick={() => onOpenAccessibility?.()}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-[#2A4356] transition hover:bg-white/75 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-[#D48822]" />
              <span>Accessibility</span>
            </button>
          </div>

          {authUser ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2A4356]/15 bg-[#F4EFE4] px-3 py-1.5 text-xs font-semibold text-[#2A4356]">
                <User className="h-3.5 w-3.5 text-[#D48822]" />
                {authUser.name}
                {authUser.home_city ? (
                  <span className="hidden sm:inline text-[#2A4356]/60">({authUser.home_city})</span>
                ) : null}
              </span>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-[#2A4356]/80 transition hover:text-[#C0392B] underline-offset-4 hover:underline cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth?.("login")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2A4356] px-4 py-1.5 text-xs font-semibold text-[#FDFBF7] transition-all duration-200 hover:bg-[#1e3242] hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 text-[#D48822]" />
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSos}
            className={`inline-flex items-center gap-1.5 rounded-full bg-[#C0392B] px-3.5 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:bg-[#a33024] hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
              activeSos ? "pothik-sos-active" : ""
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            {activeSos ? "SOS Active" : "SOS"}
          </button>
        </div>
      </header>

      <section
        id="top"
        className="group relative flex min-h-[340px] flex-col justify-center overflow-hidden rounded-[28px] bg-[#2A4356] p-7 text-[#FDFBF7] shadow-md sm:p-11"
      >
        <div
          className={`pointer-events-none absolute inset-0 bg-cover bg-[center_46%] ${
            reduceMotion
              ? ""
              : "transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          }`}
          style={{ backgroundImage: `url('${HERO_IMAGE}')` }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(95deg, rgba(16,36,44,0.88) 0%, rgba(16,36,44,0.56) 54%, rgba(16,36,44,0.22) 100%)",
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-2xl pb-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FDFBF7]/80">
            YOUR LOCAL TRAVEL COMPANION
          </p>
          <h1 className="mt-3 text-3xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-5xl">
            The hills are calling.
            <br />
            Let&apos;s plan your escape.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#FDFBF7]/85 sm:text-base">
            Build a budget-aware, landslide-resilient trip from Siliguri to the tea gardens, valleys, and Himalayan viewpoints of North Bengal, Dooars, and Sikkim.
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
              <Mountain className="h-3.5 w-3.5 text-[#D48822]" />
              Himalayan getaway
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
              <Car className="h-3.5 w-3.5 text-[#D48822]" />
              Scenic road journey
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
              <Compass className="h-3.5 w-3.5 text-[#D48822]" />
              Flexible group plan
            </span>
          </div>
        </div>
      </section>

      <div className="relative z-20 -mt-9 mx-2 sm:mx-6 overflow-hidden rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 shadow-[0_14px_34px_rgba(42,67,86,0.10)]">
        {/* Subtle Translucent Darjeeling Tea Steam / Himalayan Pine Motif Watermark */}
        <svg
          width="170"
          height="130"
          viewBox="0 0 170 130"
          aria-hidden="true"
          className="pointer-events-none absolute -right-3 -top-2 opacity-[0.08]"
        >
          {/* Himalayan pine ridge silhouettes */}
          <path d="M98,118 L114,56 L130,118 Z" fill="#2E6F40" />
          <path d="M122,122 L140,42 L158,122 Z" fill="#2A4356" />
          <path d="M74,122 L88,74 L102,122 Z" fill="#2E6F40" fillOpacity="0.7" />
          {/* Rising Darjeeling tea steam curves */}
          <path
            d="M44,82 C36,68 54,54 44,38 C36,24 48,14 54,6"
            fill="none"
            stroke="#D48822"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M64,86 C56,72 72,58 64,44 C58,32 66,20 72,14"
            fill="none"
            stroke="#2E6F40"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Tea leaf contour */}
          <path d="M24,104 C34,88 52,82 68,88 C56,102 40,108 24,104 Z" fill="#2E6F40" />
        </svg>

        <form
          onSubmit={handleSubmitTrip}
          className="relative z-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
        >
          <label className="lg:col-span-3">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/65">
              Starting Point
            </span>
            <select
              value={formOrigin}
              onChange={(e) => setFormOrigin(e.target.value)}
              className="w-full rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-3 py-2.5 text-sm font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
            >
              {ORIGINS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </label>

          <label className="lg:col-span-3">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/65">
              Destination
            </span>
            <input
              type="text"
              value={formDest}
              onChange={(e) => setFormDest(e.target.value)}
              placeholder="Darjeeling, Gangtok, Mirik..."
              className="w-full rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-3 py-2.5 text-sm font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
            />
          </label>

          <label className="lg:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/65">
              Trip Duration
            </span>
            <select
              value={formDays}
              onChange={(e) => setFormDays(Number(e.target.value))}
              className="w-full rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-3 py-2.5 text-sm font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
            >
              <option value={1}>1 day</option>
              <option value={2}>2 days / 1 night</option>
              <option value={3}>3 days / 2 nights</option>
              <option value={4}>4 days / 3 nights</option>
              <option value={5}>5 days / 4 nights</option>
            </select>
          </label>

          <label className="lg:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/65">
              Budget / Person ({currency})
            </span>
            <input
              type="number"
              min={currency === "INR" || currency === "JPY" ? 500 : 1}
              step={1}
              value={formBudget}
              onChange={(e) => {
                const val = e.target.value;
                setFormBudget(val);
                const parsed = Number(val);
                if (Number.isFinite(parsed) && parsed > 0) {
                  budgetInrRef.current = convertFromDisplayToInr(parsed);
                }
              }}
              className="w-full rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-3 py-2.5 text-sm font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
            />
          </label>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="pothik-btn-crafted inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#235631] disabled:opacity-60 cursor-pointer"
            >
              {busy ? "Building..." : "Build my trip"}
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        <form
          onSubmit={handleVibeSubmit}
          className="relative z-10 mt-3.5 flex flex-col gap-2 border-t border-[#2A4356]/10 pt-3.5 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Sparkles className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#D48822]" />
            <input
              type="text"
              value={vibeText}
              onChange={(e) => setVibeText(e.target.value)}
              placeholder='Or describe your trip: "3 friends, 3 days under 12000 for calm hill views near Siliguri"'
              className="w-full rounded-xl border border-[#2A4356]/12 bg-[#FDFBF7] py-2 pl-9 pr-3 text-xs text-[#2A4356] placeholder:text-[#2A4356]/45 focus:border-[#D48822] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !vibeText.trim()}
            className="pothik-btn-crafted rounded-xl bg-[#D48822] px-4 py-2 text-xs font-bold text-[#FDFBF7] hover:bg-[#b97319] disabled:opacity-50 cursor-pointer"
          >
            Match My Vibe
          </button>
        </form>
      </div>

      {/* Borderless Editorial KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="pothik-kpi-card group rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#2A4356]/60">Route distance</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2E6F40]/10 text-[#2E6F40] transition-transform duration-300 group-hover:scale-110">
              <Route className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display mt-2.5 text-xl font-bold text-[#2A4356] sm:text-2xl">
            {activeRoute ? `${activeRoute.distance_km} km` : "65–75 km"}
          </p>
          <p className="mt-1 text-xs font-medium text-[#2E6F40]">
            {routePlan?.routes?.length
              ? `${routePlan.routes.length} hill corridors mapped`
              : "Scenic mountain ascent"}
          </p>
        </div>

        <div className="pothik-kpi-card group rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#2A4356]/60">Road journey</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D48822]/12 text-[#D48822] transition-transform duration-300 group-hover:scale-110">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display mt-2.5 text-xl font-bold text-[#2A4356] sm:text-2xl">
            {activeRoute
              ? `${(activeRoute.duration_min / 60).toFixed(1)} hrs`
              : "2.5–4 hrs"}
          </p>
          <p className="mt-1 truncate text-xs font-medium text-[#2E6F40]">
            {activeRoute ? activeRoute.name.split(" via ")[0] : "Traffic and mist vary"}
          </p>
        </div>

        <div className="pothik-kpi-card group rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#2A4356]/60">Estimated budget</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2A4356]/10 text-[#2A4356] transition-transform duration-300 group-hover:scale-110">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display mt-2.5 text-xl font-bold text-[#2A4356] sm:text-2xl">
            {formatMoney(estPerPerson)}
            <span className="font-sans text-xs font-semibold text-[#2A4356]/55"> / pax</span>
          </p>
          <p className="mt-1 text-xs font-medium text-[#2E6F40]">
            {days} {Number(days) === 1 ? "day" : "days"} · editable split
          </p>
        </div>

        <div className="pothik-kpi-card group rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#2A4356]/60">Active escape</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2E6F40]/10 text-[#2E6F40] transition-transform duration-300 group-hover:scale-110">
              <Compass className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display mt-2.5 truncate text-xl font-bold text-[#2A4356] sm:text-2xl">
            {selectedOption?.destination_name || formDest || "Darjeeling"}
          </p>
          <p className="mt-1 text-xs font-medium text-[#2E6F40]">
            {travelers} {travelers === 1 ? "traveler" : "travelers"} · hill-safe pacing
          </p>
        </div>
      </div>
    </div>
  );
}
