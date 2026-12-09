import React, { useEffect, useState } from "react";
import {
  Mountain,
  Car,
  Compass,
  ArrowUpRight,
  LogOut,
  User,
  Sparkles,
  Globe,
  Eye,
  ShieldAlert,
  Route,
  Clock,
  Wallet,
  UserCircle2,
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
  activeSos = null,
  onOpenAuth,
  onLogout,
  onOpenAccessibility,
  onOpenSos,
  onBuildTrip,
  onQuickVibe,
}) {
  const {
    currency,
    setCurrency,
    currencyOptions,
    formatMoney,
    convertInrToDisplay,
    convertFromDisplayToInr,
  } = usePreferences();

  const [formOrigin, setFormOrigin] = useState(origin);
  const [formDest, setFormDest] = useState(destination);
  const [formDays, setFormDays] = useState(days);
  const [formBudgetDisplay, setFormBudgetDisplay] = useState(() =>
    convertInrToDisplay(budgetPerPerson)
  );
  const [vibeText, setVibeText] = useState("");
  const [busy, setBusy] = useState(false);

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
    setFormBudgetDisplay(convertInrToDisplay(budgetPerPerson));
  }, [currency, budgetPerPerson, convertInrToDisplay]);

  const activeRoute =
    (routePlan?.routes || []).find((r) => r.id === activeRouteId && !r.blocked) ||
    (routePlan?.routes || []).find((r) => r.is_recommended) ||
    (routePlan?.routes || [])[0] ||
    null;

  const estPerPersonInr =
    selectedOption?.per_person_inr ||
    convertFromDisplayToInr(formBudgetDisplay) ||
    5000;

  async function handleSubmitTrip(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const budgetInr = Math.max(500, convertFromDisplayToInr(formBudgetDisplay) || 5000);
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

  return (
    <div className="mx-auto max-w-7xl px-4 pt-4 pb-6 sm:px-6 lg:px-8">
      {/* Clean Open Top Navigation Bar (Restored from 3703abc — no boxy card background) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <a href="#top" className="group flex items-center gap-2.5 text-[#2A4356]">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2A4356]/12 bg-[#F4EFE4] shadow-sm transition-transform duration-300 group-hover:scale-105">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M3 17L9.5 7.5L14 13.5L16.8 10L21 17H3Z"
                stroke="#2A4356"
                strokeWidth="1.8"
                strokeLinejoin="round"
                fill="#2E6F40"
                fillOpacity="0.16"
              />
              <path
                d="M9.5 7.5L11.6 10.6L9.5 11.4L7.4 10.6L9.5 7.5Z"
                fill="#D48822"
              />
            </svg>
          </span>
          <span className="font-display text-2xl font-bold tracking-tight text-[#2A4356]">
            pothik<span className="text-[#D48822]">.</span>
          </span>
        </a>

        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <a
            href="#planner-section"
            className="hidden md:inline-block px-2 py-1 text-xs font-semibold text-[#2A4356]/75 transition hover:text-[#2A4356]"
          >
            Discover
          </a>
          <a
            href="#planner-section"
            className="hidden md:inline-block px-2 py-1 text-xs font-semibold text-[#2A4356]/75 transition hover:text-[#2A4356]"
          >
            Plan
          </a>

          {/* Sleek Currency + Accessibility Capsule */}
          <div className="inline-flex items-center rounded-full border border-[#2A4356]/12 bg-[#F4EFE4]/90 px-1.5 py-1">
            <label className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-[#2A4356] transition hover:bg-white/75">
              <Globe className="h-3.5 w-3.5 text-[#2E6F40]" />
              <select
                aria-label="Display currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="cursor-pointer bg-transparent text-xs font-bold text-[#2A4356] focus:outline-none"
              >
                {currencyOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <span className="mx-0.5 h-3.5 w-px bg-[#2A4356]/15" aria-hidden="true" />

            <button
              type="button"
              onClick={onOpenAccessibility}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-[#2A4356] transition hover:bg-white hover:text-[#2E6F40]"
            >
              <Eye className="h-3.5 w-3.5 text-[#D48822]" />
              <span className="hidden sm:inline">Accessibility</span>
            </button>
          </div>

          {/* Single Polished Sign In / Account Button */}
          {authUser ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#2A4356]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#2A4356] shadow-sm transition hover:border-[#D48822]/50">
              <User className="h-3.5 w-3.5 text-[#D48822]" />
              <span>{authUser.name}</span>
              <button
                type="button"
                onClick={onLogout}
                title="Sign Out"
                className="ml-1 inline-flex items-center gap-1 rounded-full bg-[#F4EFE4] px-2 py-0.5 text-[11px] font-semibold text-[#2A4356] transition hover:bg-[#C0392B]/15 hover:text-[#C0392B]"
              >
                <LogOut className="h-3 w-3" />
                <span className="hidden sm:inline">Exit</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth?.("login")}
              className="pothik-btn-primary group inline-flex items-center gap-1.5 rounded-full bg-[#2A4356] px-4 py-2 text-xs font-bold text-[#FDFBF7] hover:bg-[#1e3242]"
            >
              <UserCircle2 className="h-4 w-4 text-[#D48822] transition-transform duration-300 group-hover:scale-110" />
              <span>Sign In</span>
            </button>
          )}

          {/* Animated SOS Button */}
          <button
            type="button"
            onClick={onOpenSos}
            className={`pothik-sos-btn group inline-flex items-center gap-1.5 rounded-full bg-[#C0392B] px-4 py-2 text-xs font-bold text-white hover:bg-[#a33024] ${
              activeSos ? "pothik-sos-active" : ""
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />
            <span>{activeSos ? "SOS Active" : "SOS"}</span>
          </button>
        </div>
      </div>

      {/* Restored Himalayan Stupa & Snow Peaks Hero Banner */}
      <section
        id="top"
        className="relative overflow-hidden rounded-[28px] bg-[#2A4356] px-6 py-11 text-[#FDFBF7] shadow-[0_18px_45px_rgba(42,67,86,0.16)] sm:px-11 sm:py-16"
        style={{
          backgroundImage: `linear-gradient(95deg, rgba(16,36,44,0.88) 0%, rgba(16,36,44,0.58) 54%, rgba(16,36,44,0.22) 100%), url('${HERO_IMAGE}')`,
          backgroundSize: "cover",
          backgroundPosition: "center 46%",
        }}
      >
        <div className="relative z-10 max-w-2xl pb-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5EFE4]/85">
            Your Local Travel Companion
          </p>
          <h1 className="font-display mt-3 text-3xl font-bold leading-[1.05] tracking-tight text-white sm:text-5xl">
            The hills are calling.
            <br />
            Let&apos;s plan your escape.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#FDFBF7]/88 sm:text-base">
            Build a budget-aware, landslide-resilient trip from Siliguri to the tea gardens, valleys, and Himalayan viewpoints of North Bengal, Dooars, and Sikkim.
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/14 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/22">
              <Mountain className="h-3.5 w-3.5 text-[#D48822]" />
              Himalayan getaway
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/14 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/22">
              <Car className="h-3.5 w-3.5 text-[#D48822]" />
              Scenic road journey
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/14 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/22">
              <Compass className="h-3.5 w-3.5 text-[#D48822]" />
              Flexible group plan
            </span>
          </div>
        </div>
      </section>

      {/* Overlapping Floating Trip Builder Card */}
      <div className="relative z-20 mx-2 -mt-10 rounded-2xl border border-[#2A4356]/12 bg-white/98 p-4 shadow-[0_18px_42px_rgba(42,67,86,0.12)] backdrop-blur-sm sm:mx-6 sm:p-6">
        <form
          onSubmit={handleSubmitTrip}
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
        >
          <label className="lg:col-span-3">
            <span className="mb-1.5 block text-xs font-semibold text-[#2A4356]/75">
              Starting point
            </span>
            <select
              value={formOrigin}
              onChange={(e) => setFormOrigin(e.target.value)}
              className="w-full rounded-xl border border-[#2A4356]/15 bg-[#FAF7F0] px-3.5 py-2.5 text-sm font-medium text-[#2A4356] transition focus:border-[#D48822] focus:bg-white focus:outline-none"
            >
              {ORIGINS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </label>

          <label className="lg:col-span-3">
            <span className="mb-1.5 block text-xs font-semibold text-[#2A4356]/75">
              Destination
            </span>
            <input
              type="text"
              value={formDest}
              onChange={(e) => setFormDest(e.target.value)}
              placeholder="Darjeeling, Gangtok, Mirik..."
              className="w-full rounded-xl border border-[#2A4356]/15 bg-[#FAF7F0] px-3.5 py-2.5 text-sm font-medium text-[#2A4356] transition focus:border-[#D48822] focus:bg-white focus:outline-none"
            />
          </label>

          <label className="lg:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-[#2A4356]/75">
              Trip duration
            </span>
            <select
              value={formDays}
              onChange={(e) => setFormDays(Number(e.target.value))}
              className="w-full rounded-xl border border-[#2A4356]/15 bg-[#FAF7F0] px-3.5 py-2.5 text-sm font-medium text-[#2A4356] transition focus:border-[#D48822] focus:bg-white focus:outline-none"
            >
              <option value={1}>1 day</option>
              <option value={2}>2 days / 1 night</option>
              <option value={3}>3 days / 2 nights</option>
              <option value={4}>4 days / 3 nights</option>
              <option value={5}>5 days / 4 nights</option>
            </select>
          </label>

          <label className="lg:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-[#2A4356]/75">
              Budget / person ({currency})
            </span>
            <input
              type="number"
              min={1}
              value={formBudgetDisplay}
              onChange={(e) => setFormBudgetDisplay(e.target.value)}
              className="w-full rounded-xl border border-[#2A4356]/15 bg-[#FAF7F0] px-3.5 py-2.5 text-sm font-medium text-[#2A4356] transition focus:border-[#D48822] focus:bg-white focus:outline-none"
            />
          </label>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="pothik-btn-primary group inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#235631] disabled:opacity-60"
            >
              {busy ? "Building..." : "Build my trip"}
              <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </form>

        <form
          onSubmit={handleVibeSubmit}
          className="mt-3.5 flex flex-col gap-2 border-t border-[#2A4356]/10 pt-3.5 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Sparkles className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#D48822]" />
            <input
              type="text"
              value={vibeText}
              onChange={(e) => setVibeText(e.target.value)}
              placeholder='Or describe your trip: "3 friends, 3 days under 12000 for calm hill views near Siliguri"'
              className="w-full rounded-xl border border-[#2A4356]/12 bg-[#FAF7F0] py-2 pl-10 pr-3 text-xs text-[#2A4356] placeholder:text-[#2A4356]/45 transition focus:border-[#D48822] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !vibeText.trim()}
            className="pothik-btn-primary rounded-xl bg-[#D48822] px-4 py-2 text-xs font-bold text-[#FDFBF7] hover:bg-[#b97319] disabled:opacity-45"
          >
            Match My Vibe
          </button>
        </form>
      </div>

      {/* Keep the New Borderless Editorial KPI Cards */}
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
            {formatMoney(estPerPersonInr)}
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
