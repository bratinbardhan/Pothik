import React, { useEffect, useState } from "react";
import {
  Mountain,
  Car,
  Compass,
  ArrowUpRight,
  LogIn,
  UserPlus,
  LogOut,
  User,
  Sparkles,
} from "lucide-react";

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
}) {
  const [formOrigin, setFormOrigin] = useState(origin);
  const [formDest, setFormDest] = useState(destination);
  const [formDays, setFormDays] = useState(days);
  const [formBudget, setFormBudget] = useState(budgetPerPerson);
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

  const activeRoute =
    (routePlan?.routes || []).find((r) => r.id === activeRouteId && !r.blocked) ||
    (routePlan?.routes || []).find((r) => r.is_recommended) ||
    (routePlan?.routes || [])[0] ||
    null;

  const estPerPerson = selectedOption?.per_person_inr || Math.round(Number(formBudget) || 5000);

  async function handleSubmitTrip(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await onBuildTrip?.({
        origin: formOrigin,
        destination: formDest.trim() || "Darjeeling",
        days: Math.max(1, Number(formDays) || 2),
        budgetPerPerson: Math.max(500, Number(formBudget) || 5000),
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
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <a href="#top" className="flex items-center gap-2.5 text-[#2A4356]">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2A4356] text-[#FDFBF7] shadow-xs">
            <Mountain className="h-5 w-5 text-[#D48822]" />
          </span>
          <span className="text-xl font-extrabold tracking-tight">
            pothik<span className="text-[#D48822]">.</span>
          </span>
        </a>

        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <a
            href="#workspace"
            className="hidden sm:inline-block px-2.5 py-1.5 text-xs font-medium text-[#2A4356]/75 hover:text-[#2A4356]"
          >
            Discover
          </a>
          <span className="hidden md:inline-flex items-center rounded-full bg-[#2E6F40]/10 px-3 py-1 text-xs font-semibold text-[#2E6F40]">
            North Bengal &amp; Sikkim · INR
          </span>

          {authUser ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2A4356]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#2A4356]">
                <User className="h-3.5 w-3.5 text-[#D48822]" />
                {authUser.name}
                {authUser.home_city ? (
                  <span className="hidden sm:inline text-[#2A4356]/60">({authUser.home_city})</span>
                ) : null}
              </span>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1 rounded-xl border border-[#2A4356]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#2A4356] transition hover:border-[#C0392B] hover:text-[#C0392B]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAuth?.("login")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A4356]/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2A4356] transition hover:border-[#2A4356]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Log In
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth?.("signup")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A4356] px-3.5 py-1.5 text-xs font-semibold text-[#FDFBF7] transition hover:bg-[#1f3342]"
              >
                <UserPlus className="h-3.5 w-3.5 text-[#D48822]" />
                Sign Up
              </button>
            </div>
          )}
        </div>
      </div>

      <section
        id="top"
        className="relative overflow-hidden rounded-[28px] bg-[#2A4356] px-6 py-10 text-[#FDFBF7] shadow-md sm:px-10 sm:py-14"
        style={{
          backgroundImage: `linear-gradient(95deg, rgba(24,42,56,0.90) 0%, rgba(24,42,56,0.62) 55%, rgba(24,42,56,0.28) 100%), url('${HERO_IMAGE}')`,
          backgroundSize: "cover",
          backgroundPosition: "center 45%",
        }}
      >
        <div className="relative z-10 max-w-2xl pb-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FDFBF7]/80">
            Your Local Hill Travel Companion
          </p>
          <h1 className="mt-3 text-3xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-5xl">
            The hills are calling.
            <br />
            Let&apos;s plan your escape.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#FDFBF7]/85 sm:text-base">
            Build a budget-aware, landslide-resilient trip from the plains of Siliguri to the tea gardens, valleys, and Himalayan viewpoints of North Bengal, Dooars, and Sikkim.
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/12 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-xs">
              <Mountain className="h-3.5 w-3.5 text-[#D48822]" />
              Himalayan getaways
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/12 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-xs">
              <Car className="h-3.5 w-3.5 text-[#D48822]" />
              3 vetted hill corridors
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/12 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-xs">
              <Compass className="h-3.5 w-3.5 text-[#D48822]" />
              Live group sync &amp; safety
            </span>
          </div>
        </div>
      </section>

      <div className="relative z-20 mx-2 -mt-10 rounded-2xl border border-[#2A4356]/12 bg-white p-4 shadow-xl sm:mx-6 sm:p-5">
        <form
          onSubmit={handleSubmitTrip}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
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
              Budget / Person (INR)
            </span>
            <input
              type="number"
              min={500}
              step={500}
              value={formBudget}
              onChange={(e) => setFormBudget(e.target.value)}
              className="w-full rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-3 py-2.5 text-sm font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
            />
          </label>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#235631] disabled:opacity-60"
            >
              {busy ? "Building..." : "Build my trip"}
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        <form
          onSubmit={handleVibeSubmit}
          className="mt-3 flex flex-col gap-2 border-t border-[#2A4356]/10 pt-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Sparkles className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#D48822]" />
            <input
              type="text"
              value={vibeText}
              onChange={(e) => setVibeText(e.target.value)}
              placeholder='Or ask naturally: "3 friends, 3 days under 12000 for calm hill views near Siliguri"'
              className="w-full rounded-xl border border-[#2A4356]/12 bg-[#FDFBF7] py-2 pl-9 pr-3 text-xs text-[#2A4356] placeholder:text-[#2A4356]/45 focus:border-[#D48822] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !vibeText.trim()}
            className="rounded-xl bg-[#D48822] px-4 py-2 text-xs font-bold text-[#FDFBF7] transition hover:bg-[#b97319] disabled:opacity-50"
          >
            Match My Vibe
          </button>
        </form>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#2A4356]/12 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/55">
            Route Distance
          </p>
          <p className="mt-1.5 text-lg font-extrabold text-[#2A4356]">
            {activeRoute ? `${activeRoute.distance_km} km` : "Approx. 65-75 km"}
          </p>
          <p className="mt-0.5 text-xs font-medium text-[#2E6F40]">
            {routePlan?.routes?.length
              ? `${routePlan.routes.length} hill corridors mapped`
              : "Depends on corridor"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#2A4356]/12 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/55">
            Road Journey
          </p>
          <p className="mt-1.5 text-lg font-extrabold text-[#2A4356]">
            {activeRoute
              ? `${(activeRoute.duration_min / 60).toFixed(1)} hrs`
              : "Approx. 2.5-4 hrs"}
          </p>
          <p className="mt-0.5 text-xs font-medium text-[#2E6F40]">
            {activeRoute ? activeRoute.name.split(" via ")[0] : "Traffic and weather vary"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#2A4356]/12 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/55">
            Estimated Budget
          </p>
          <p className="mt-1.5 text-lg font-extrabold text-[#2A4356]">
            INR {Number(estPerPerson || 0).toLocaleString("en-IN")} / pax
          </p>
          <p className="mt-0.5 text-xs font-medium text-[#2E6F40]">
            {days} {Number(days) === 1 ? "day" : "days"} · editable split
          </p>
        </div>

        <div className="rounded-2xl border border-[#2A4356]/12 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/55">
            Trip Style
          </p>
          <p className="mt-1.5 text-lg font-extrabold text-[#2A4356]">
            {selectedOption?.destination_name || formDest || "Darjeeling"}
          </p>
          <p className="mt-0.5 text-xs font-medium text-[#2E6F40]">
            {travelers} {travelers === 1 ? "traveler" : "travelers"} · hill-safe pacing
          </p>
        </div>
      </div>
    </div>
  );
}
