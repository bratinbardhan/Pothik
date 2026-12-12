import React, { useEffect, useRef, useState } from "react";
import {
  Mountain,
  Car,
  Compass,
  ArrowUpRight,
  LogIn,
  Sparkles,
  Globe,
  Eye,
  ShieldAlert,
  Route,
  Clock,
  Wallet,
  MapPin,
  Users,
  Minus,
  Plus,
  LocateFixed,
  Loader2,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import { searchLocations } from "../api";
import LiveLocationBar from "./LiveLocationBar";
import ProfileMenu from "./ProfileMenu";

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1800&q=85";

const POPULAR_DESTINATIONS = [
  { name: "Darjeeling", display_name: "Darjeeling, West Bengal", lat: 27.041, lng: 88.2663 },
  { name: "Gangtok", display_name: "Gangtok, Sikkim", lat: 27.3389, lng: 88.6065 },
  { name: "Kalimpong", display_name: "Kalimpong, West Bengal", lat: 27.0594, lng: 88.4695 },
  { name: "Mirik", display_name: "Mirik, Darjeeling Hills", lat: 26.8855, lng: 88.1862 },
  { name: "Pelling", display_name: "Pelling, West Sikkim", lat: 27.2997, lng: 88.2392 },
  { name: "Lataguri", display_name: "Lataguri, Dooars", lat: 26.7069, lng: 88.7681 },
];

function hasFiniteCoord(lat, lng) {
  return (
    lat !== null &&
    lat !== undefined &&
    lat !== "" &&
    lng !== null &&
    lng !== undefined &&
    lng !== "" &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng))
  );
}

export default function HeroLanding({
  origin = "Siliguri",
  destination = "Darjeeling",
  days = 3,
  budgetPerPerson = 5000,
  travelers = 2,
  liveLocation = null,
  onLiveLocationChange,
  onTravelersChange,
  activeRoomCode = "LOCAL-DRAFT",
  onGoToCrew,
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

  const [formOrigin, setFormOrigin] = useState(
    () => liveLocation?.label || origin || "Siliguri"
  );
  const [originCoords, setOriginCoords] = useState(() =>
    hasFiniteCoord(liveLocation?.lat, liveLocation?.lng)
      ? { lat: Number(liveLocation.lat), lng: Number(liveLocation.lng) }
      : null
  );
  const [originOpen, setOriginOpen] = useState(false);
  const [originResults, setOriginResults] = useState([]);
  const [originSearching, setOriginSearching] = useState(false);

  const [formDest, setFormDest] = useState(destination);
  const [destCoords, setDestCoords] = useState(() =>
    hasFiniteCoord(selectedOption?.lat, selectedOption?.lng)
      ? { lat: Number(selectedOption.lat), lng: Number(selectedOption.lng) }
      : null
  );
  const [destOpen, setDestOpen] = useState(false);
  const [destResults, setDestResults] = useState([]);
  const [destSearching, setDestSearching] = useState(false);

  const [formTravelers, setFormTravelers] = useState(() =>
    Math.max(1, Math.min(12, Number(travelers) || 2))
  );
  const [formDays, setFormDays] = useState(days);
  const [formBudget, setFormBudget] = useState(() => convertInrToDisplay(budgetPerPerson));
  const [vibeText, setVibeText] = useState("");
  const [busy, setBusy] = useState(false);

  const originRef = useRef(null);
  const destRef = useRef(null);
  const budgetInrRef = useRef(Number(budgetPerPerson) || 5000);
  const prevCurrencyRef = useRef(currency);
  const prevPropBudgetRef = useRef(budgetPerPerson);
  const prevOriginPropRef = useRef(origin);
  const prevLiveLocKeyRef = useRef(
    liveLocation ? `${liveLocation.lat},${liveLocation.lng},${liveLocation.label}` : ""
  );

  useEffect(() => {
    const nextKey = liveLocation
      ? `${liveLocation.lat},${liveLocation.lng},${liveLocation.label}`
      : "";
    if (nextKey && nextKey !== prevLiveLocKeyRef.current) {
      prevLiveLocKeyRef.current = nextKey;
      setFormOrigin(liveLocation.label || liveLocation.city || origin || "Siliguri");
      if (hasFiniteCoord(liveLocation.lat, liveLocation.lng)) {
        setOriginCoords({
          lat: Number(liveLocation.lat),
          lng: Number(liveLocation.lng),
        });
      }
      setOriginOpen(false);
    }
  }, [liveLocation, origin]);

  useEffect(() => {
    if (origin && origin !== prevOriginPropRef.current) {
      prevOriginPropRef.current = origin;
      const liveCity = String(liveLocation?.city || "").trim().toLowerCase();
      const liveLabel = String(liveLocation?.label || "").trim().toLowerCase();
      const origLow = origin.trim().toLowerCase();
      if (origLow !== liveCity && origLow !== liveLabel) {
        setFormOrigin(origin);
      }
    }
  }, [origin, liveLocation?.city, liveLocation?.label]);

  useEffect(() => {
    if (destination) {
      setFormDest(destination);
      if (
        selectedOption &&
        String(selectedOption.destination_name || "").toLowerCase() ===
          String(destination).toLowerCase() &&
        hasFiniteCoord(selectedOption.lat, selectedOption.lng)
      ) {
        setDestCoords({
          lat: Number(selectedOption.lat),
          lng: Number(selectedOption.lng),
        });
      }
    }
  }, [destination, selectedOption?.destination_name, selectedOption?.lat, selectedOption?.lng]);

  useEffect(() => {
    if (days) setFormDays(days);
  }, [days]);

  useEffect(() => {
    const clamped = Math.max(1, Math.min(12, Number(travelers) || 2));
    setFormTravelers(clamped);
  }, [travelers]);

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

  useEffect(() => {
    function handleOutside(e) {
      if (originRef.current && !originRef.current.contains(e.target)) {
        setOriginOpen(false);
      }
      if (destRef.current && !destRef.current.contains(e.target)) {
        setDestOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") {
        setOriginOpen(false);
        setDestOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    const clean = formOrigin.trim();
    if (!originOpen || clean.length < 2) {
      setOriginResults([]);
      setOriginSearching(false);
      return;
    }
    let cancelled = false;
    setOriginSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchLocations(clean, liveLocation?.lat, liveLocation?.lng, 6);
        if (!cancelled) {
          setOriginResults(Array.isArray(res?.results) ? res.results : []);
        }
      } catch {
        if (!cancelled) setOriginResults([]);
      } finally {
        if (!cancelled) setOriginSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [formOrigin, originOpen, liveLocation?.lat, liveLocation?.lng]);

  useEffect(() => {
    const clean = formDest.trim();
    if (!destOpen || clean.length < 2) {
      setDestResults([]);
      setDestSearching(false);
      return;
    }
    let cancelled = false;
    setDestSearching(true);
    const nearLat = originCoords?.lat ?? liveLocation?.lat ?? null;
    const nearLng = originCoords?.lng ?? liveLocation?.lng ?? null;
    const timer = setTimeout(async () => {
      try {
        const res = await searchLocations(clean, nearLat, nearLng, 6);
        if (!cancelled) {
          setDestResults(Array.isArray(res?.results) ? res.results : []);
        }
      } catch {
        if (!cancelled) setDestResults([]);
      } finally {
        if (!cancelled) setDestSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [formDest, destOpen, originCoords?.lat, originCoords?.lng, liveLocation?.lat, liveLocation?.lng]);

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

  function updateTravelers(delta) {
    const nextCount = Math.max(1, Math.min(12, formTravelers + delta));
    if (nextCount === formTravelers) return;
    setFormTravelers(nextCount);
    onTravelersChange?.(nextCount);
  }

  function handleUseLiveLocationInForm() {
    const nextLabel = liveLocation?.label || liveLocation?.city || "Siliguri";
    setFormOrigin(nextLabel);
    if (hasFiniteCoord(liveLocation?.lat, liveLocation?.lng)) {
      setOriginCoords({
        lat: Number(liveLocation.lat),
        lng: Number(liveLocation.lng),
      });
    }
    setOriginOpen(false);
  }

  function pickOriginItem(item) {
    setFormOrigin(item.display_name || item.name);
    if (hasFiniteCoord(item.lat, item.lng)) {
      setOriginCoords({ lat: Number(item.lat), lng: Number(item.lng) });
    }
    setOriginOpen(false);
  }

  function pickDestItem(item) {
    setFormDest(item.name || item.display_name);
    if (hasFiniteCoord(item.lat, item.lng)) {
      setDestCoords({ lat: Number(item.lat), lng: Number(item.lng) });
    }
    setDestOpen(false);
  }

  async function handleSubmitTrip(e) {
    e.preventDefault();
    setOriginOpen(false);
    setDestOpen(false);
    setBusy(true);
    try {
      const displayVal = Number(formBudget);
      const budgetInr =
        Number.isFinite(displayVal) && displayVal > 0
          ? Math.max(500, convertFromDisplayToInr(displayVal))
          : Math.max(500, Number(budgetPerPerson) || 5000);
      await onBuildTrip?.({
        origin: formOrigin.trim() || liveLocation?.city || "Siliguri",
        originLat: originCoords?.lat ?? liveLocation?.lat ?? null,
        originLng: originCoords?.lng ?? liveLocation?.lng ?? null,
        destination: formDest.trim() || "Darjeeling",
        destLat: destCoords?.lat ?? null,
        destLng: destCoords?.lng ?? null,
        days: Math.max(1, Number(formDays) || 2),
        travelers: formTravelers,
        budgetPerPerson: budgetInr,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleVibeSubmit(e) {
    e.preventDefault();
    if (!vibeText.trim()) return;
    setOriginOpen(false);
    setDestOpen(false);
    setBusy(true);
    try {
      await onQuickVibe?.({
        prompt: vibeText.trim(),
        origin: formOrigin.trim() || liveLocation?.city || "Siliguri",
        originLat: originCoords?.lat ?? liveLocation?.lat ?? null,
        originLng: originCoords?.lng ?? liveLocation?.lng ?? null,
        travelers: formTravelers,
      });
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
            <ProfileMenu
              user={authUser}
              liveLocation={liveLocation}
              activeRoomCode={activeRoomCode}
              travelers={formTravelers}
              onOpenAccessibility={onOpenAccessibility}
              onGoToCrew={onGoToCrew}
              onLogout={onLogout}
            />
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

      <LiveLocationBar
        liveLocation={liveLocation}
        onLocationChange={onLiveLocationChange}
      />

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
            Build a budget-aware, landslide-resilient trip from your area to the tea gardens, valleys, and Himalayan viewpoints of North Bengal, Dooars, and Sikkim.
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

      <div className="relative z-20 -mt-9 mx-2 sm:mx-6 rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 shadow-[0_14px_34px_rgba(42,67,86,0.10)]">
        {/* Subtle Translucent Darjeeling Tea Steam / Himalayan Pine Motif Watermark */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
          aria-hidden="true"
        >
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
        </div>

        <form
          onSubmit={handleSubmitTrip}
          className="relative z-20 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
        >
          {/* Starting Point with live search */}
          <div ref={originRef} className="relative lg:col-span-3">
            <label
              htmlFor="pothik-hero-origin"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/65"
            >
              Starting Point
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2E6F40]" />
              <input
                id="pothik-hero-origin"
                type="text"
                value={formOrigin}
                onFocus={() => setOriginOpen(true)}
                onChange={(e) => {
                  setFormOrigin(e.target.value);
                  setOriginCoords(null);
                  setOriginOpen(true);
                }}
                placeholder="Siliguri, Bagdogra, any town..."
                autoComplete="off"
                className="w-full rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] py-2.5 pl-9 pr-8 text-sm font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
              />
              {originSearching && (
                <Loader2 className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#D48822]" />
              )}
            </div>

            {originOpen && (
              <div className="pothik-modal-enter absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-[#2A4356]/15 bg-[#FDFBF7] shadow-[0_18px_40px_rgba(24,38,50,0.18)]">
                <button
                  type="button"
                  onClick={handleUseLiveLocationInForm}
                  className="flex w-full items-center gap-2 border-b border-[#2A4356]/10 bg-[#2E6F40]/8 px-3 py-2 text-left text-xs font-semibold text-[#2E6F40] transition hover:bg-[#2E6F40]/14 cursor-pointer"
                >
                  <LocateFixed className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Use live location: {liveLocation?.label || "Siliguri, West Bengal"}
                  </span>
                </button>

                {formOrigin.trim().length >= 2 && (
                  <div className="max-h-52 divide-y divide-[#2A4356]/10 overflow-y-auto bg-white">
                    {!originSearching && originResults.length === 0 ? (
                      <p className="px-3 py-2.5 text-xs text-[#2A4356]/65">
                        Keep typing or submit to resolve this starting area.
                      </p>
                    ) : (
                      originResults.map((item, idx) => (
                        <button
                          key={`${item.name}-${item.lat}-${idx}`}
                          type="button"
                          onClick={() => pickOriginItem(item)}
                          className="flex w-full items-start gap-2 px-3 py-2 text-left transition hover:bg-[#FAF6EE] cursor-pointer"
                        >
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2E6F40]" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-[#2A4356]">
                              {item.name}
                            </div>
                            <div className="truncate text-[11px] text-[#2A4356]/60">
                              {item.display_name}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Destination with live search */}
          <div ref={destRef} className="relative lg:col-span-3">
            <label
              htmlFor="pothik-hero-dest"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/65"
            >
              Destination
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D48822]" />
              <input
                id="pothik-hero-dest"
                type="text"
                value={formDest}
                onFocus={() => setDestOpen(true)}
                onChange={(e) => {
                  setFormDest(e.target.value);
                  setDestCoords(null);
                  setDestOpen(true);
                }}
                placeholder="Darjeeling, Gangtok, Mirik..."
                autoComplete="off"
                className="w-full rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] py-2.5 pl-9 pr-8 text-sm font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
              />
              {destSearching && (
                <Loader2 className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#D48822]" />
              )}
            </div>

            {destOpen && (
              <div className="pothik-modal-enter absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-[#2A4356]/15 bg-[#FDFBF7] shadow-[0_18px_40px_rgba(24,38,50,0.18)]">
                {formDest.trim().length >= 2 ? (
                  <div className="max-h-56 divide-y divide-[#2A4356]/10 overflow-y-auto bg-white">
                    {!destSearching && destResults.length === 0 ? (
                      <p className="px-3 py-2.5 text-xs text-[#2A4356]/65">
                        No exact match yet. Submit to plan directly to {formDest.trim()}.
                      </p>
                    ) : (
                      destResults.map((item, idx) => (
                        <button
                          key={`${item.name}-${item.lat}-${idx}`}
                          type="button"
                          onClick={() => pickDestItem(item)}
                          className="flex w-full items-start gap-2 px-3 py-2 text-left transition hover:bg-[#FAF6EE] cursor-pointer"
                        >
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D48822]" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-[#2A4356]">
                              {item.name}
                            </div>
                            <div className="truncate text-[11px] text-[#2A4356]/60">
                              {item.display_name}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                ) : (
                  <div className="p-2.5 bg-white">
                    <p className="mb-1.5 text-[11px] font-semibold text-[#2A4356]/60">
                      Popular hill and forest spots
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {POPULAR_DESTINATIONS.map((spot) => (
                        <button
                          key={spot.name}
                          type="button"
                          onClick={() => pickDestItem(spot)}
                          className="rounded-lg border border-[#2A4356]/12 bg-[#FDFBF7] px-2.5 py-1.5 text-left text-xs font-semibold text-[#2A4356] transition hover:border-[#D48822] cursor-pointer"
                        >
                          {spot.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Travelers Stepper */}
          <div className="lg:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/65">
              Travelers
            </span>
            <div className="flex h-[42px] items-center justify-between rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-1.5">
              <button
                type="button"
                aria-label="Decrease travelers"
                onClick={() => updateTravelers(-1)}
                disabled={formTravelers <= 1}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#2A4356] transition hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2A4356]">
                <Users className="h-3.5 w-3.5 text-[#D48822]" />
                <span className="font-mono tabular-nums">{formTravelers}</span>
              </span>
              <button
                type="button"
                aria-label="Increase travelers"
                onClick={() => updateTravelers(1)}
                disabled={formTravelers >= 12}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#2A4356] transition hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Trip Duration (1 to 7 days) */}
          <label className="lg:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/65">
              Trip Duration
            </span>
            <select
              value={formDays}
              onChange={(e) => setFormDays(Number(e.target.value))}
              className="h-[42px] w-full rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-3 text-sm font-medium text-[#2A4356] focus:border-[#D48822] focus:outline-none"
            >
              <option value={1}>1 day</option>
              <option value={2}>2 days / 1 night</option>
              <option value={3}>3 days / 2 nights</option>
              <option value={4}>4 days / 3 nights</option>
              <option value={5}>5 days / 4 nights</option>
              <option value={6}>6 days / 5 nights</option>
              <option value={7}>7 days / 6 nights</option>
            </select>
          </label>

          {/* Budget / Person */}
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
              className="font-mono h-[42px] w-full rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-3 text-sm font-medium tabular-nums text-[#2A4356] focus:border-[#D48822] focus:outline-none"
            />
          </label>

          {/* Submit Row */}
          <div className="sm:col-span-1 lg:col-span-12 flex flex-wrap items-end lg:items-center justify-between gap-3 pt-0.5">
            <p className="hidden lg:block text-xs text-[#2A4356]/65">
              Planning from{" "}
              <span className="font-semibold text-[#2A4356]">
                {formOrigin.trim() || liveLocation?.city || "Siliguri"}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-[#2A4356]">
                {formDest.trim() || "Darjeeling"}
              </span>{" "}
              ·{" "}
              <span className="font-mono tabular-nums font-semibold text-[#2A4356]">
                {formTravelers}
              </span>{" "}
              {formTravelers === 1 ? "traveler" : "travelers"} ·{" "}
              <span className="font-mono tabular-nums font-semibold text-[#2A4356]">
                {formDays}
              </span>{" "}
              {Number(formDays) === 1 ? "day" : "days"}
            </p>
            <button
              type="submit"
              disabled={busy}
              className="pothik-btn-crafted inline-flex h-[42px] w-full lg:w-auto lg:min-w-[200px] items-center justify-center gap-1.5 rounded-xl bg-[#2E6F40] px-5 text-sm font-bold text-white hover:bg-[#235631] disabled:opacity-60 cursor-pointer"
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
            {formTravelers} {formTravelers === 1 ? "traveler" : "travelers"} · hill-safe pacing
          </p>
        </div>
      </div>
    </div>
  );
}
