import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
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
  SlidersHorizontal,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import { searchLocations } from "../api";
import LiveLocationBar from "./LiveLocationBar";
import ProfileMenu from "./ProfileMenu";
import PothikSelect from "./PothikSelect";
import { TopoContourCorner } from "./NatureAccents";
import { AnimatedNumber } from "./MotionPrimitives";

const CURRENCY_NAMES = {
  INR: "Indian Rupee",
  USD: "US Dollar",
  EUR: "Euro",
  GBP: "British Pound",
  AUD: "Australian Dollar",
  SGD: "Singapore Dollar",
  JPY: "Japanese Yen",
};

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
  budgetPerPersonInr = 5000,
  budgetPerPerson = 5000,
  onBudgetPerPersonChange,
  budgetSnapshot = null,
  requestedDestFit = null,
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
    currencyMeta,
    setCurrency,
    currencyOptions,
    reduceMotion,
    formatMoney,
    convertInrToDisplay,
    convertFromDisplayToInr,
  } = usePreferences();

  const propBudgetInr = Math.max(
    500,
    Math.round(Number(budgetPerPersonInr ?? budgetPerPerson) || 5000)
  );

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
  const [budgetInr, setBudgetInr] = useState(propBudgetInr);
  const [formBudget, setFormBudget] = useState(() =>
    String(
      currency === "INR" ? propBudgetInr : Math.round(convertInrToDisplay(propBudgetInr))
    )
  );
  const [vibeText, setVibeText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sliderActive, setSliderActive] = useState(false);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);

  const originRef = useRef(null);
  const destRef = useRef(null);
  const quickSettingsRef = useRef(null);
  const prevCurrencyRef = useRef(currency);
  const prevPropBudgetRef = useRef(propBudgetInr);
  const lastEmittedBudgetRef = useRef(null);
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
      } else {
        setDestCoords(null);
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
    const propChanged = prevPropBudgetRef.current !== propBudgetInr;
    const currencyChanged = prevCurrencyRef.current !== currency;

    if (propChanged) {
      prevPropBudgetRef.current = propBudgetInr;
      if (lastEmittedBudgetRef.current === propBudgetInr) {
        lastEmittedBudgetRef.current = null;
      } else {
        setBudgetInr(propBudgetInr);
        setFormBudget(
          String(
            currency === "INR"
              ? propBudgetInr
              : Math.round(convertInrToDisplay(propBudgetInr))
          )
        );
      }
    }
    if (currencyChanged) {
      prevCurrencyRef.current = currency;
      const targetInr = propChanged ? propBudgetInr : budgetInr;
      setFormBudget(
        String(
          currency === "INR"
            ? targetInr
            : Math.round(convertInrToDisplay(targetInr))
        )
      );
    }
  }, [propBudgetInr, currency, budgetInr, convertInrToDisplay]);

  useEffect(() => {
    function handleOutside(e) {
      if (originRef.current && !originRef.current.contains(e.target)) {
        setOriginOpen(false);
      }
      if (destRef.current && !destRef.current.contains(e.target)) {
        setDestOpen(false);
      }
      if (quickSettingsRef.current && !quickSettingsRef.current.contains(e.target)) {
        setQuickSettingsOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") {
        setOriginOpen(false);
        setDestOpen(false);
        setQuickSettingsOpen(false);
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

  const perDayBudgetInr = budgetInr / Math.max(1, Number(formDays) || 2);
  const dynamicTierMeta =
    perDayBudgetInr <= 1800
      ? {
          label: "Backpacker",
          badgeClass: "border-[#1B5E3F]/25 bg-[#1B5E3F]/10 text-[#1B5E3F]",
        }
      : perDayBudgetInr <= 4200
      ? {
          label: "Smart Comfort",
          badgeClass: "border-[#C97A1B]/35 bg-[#C97A1B]/12 text-[#8F5310]",
        }
      : {
          label: "Boutique Hills",
          badgeClass: "border-[#132625]/25 bg-[#132625]/8 text-[#132625]",
        };

  const estPerPerson =
    budgetSnapshot?.perPersonInr ?? selectedOption?.per_person_inr ?? budgetInr;
  const activeTierLabel =
    budgetSnapshot?.tierLabel ||
    selectedOption?.matched_tier_label ||
    dynamicTierMeta.label;
  const withinUserCap = estPerPerson <= budgetInr;

  const clampedSliderInr = Math.min(25000, Math.max(1000, budgetInr));
  const sliderPct = Math.max(
    0,
    Math.min(100, ((clampedSliderInr - 1000) / (25000 - 1000)) * 100)
  );
  const clampedBubblePct = Math.max(12, Math.min(88, sliderPct));
  const sliderTierShort =
    dynamicTierMeta.label === "Boutique Hills" ? "Boutique" : dynamicTierMeta.label;

  const formatRoundMoney = useCallback(
    (n) => formatMoney(Math.round(n)),
    [formatMoney]
  );
  const activeRouteDistIsInt = Number.isInteger(Number(activeRoute?.distance_km));
  const formatRouteKm = useCallback(
    (n) => `${activeRouteDistIsInt ? Math.round(n) : n.toFixed(1)} km`,
    [activeRouteDistIsInt]
  );
  const formatRouteHrs = useCallback((n) => `${n.toFixed(1)} hrs`, []);
  const formatInteger = useCallback((n) => String(Math.round(n)), []);

  function resolveSubmitOriginCoords(cleanOriginText) {
    if (hasFiniteCoord(originCoords?.lat, originCoords?.lng)) {
      return { lat: Number(originCoords.lat), lng: Number(originCoords.lng) };
    }
    const cleanLow = String(cleanOriginText || "").trim().toLowerCase();
    const liveCity = String(liveLocation?.city || "").trim().toLowerCase();
    const liveLabel = String(liveLocation?.label || "").trim().toLowerCase();
    const liveLocality = String(liveLocation?.locality || "").trim().toLowerCase();
    const matchesLive =
      Boolean(liveLocation) &&
      (cleanLow === liveCity ||
        cleanLow === liveLabel ||
        (liveLocality && cleanLow === liveLocality));
    if (matchesLive && hasFiniteCoord(liveLocation?.lat, liveLocation?.lng)) {
      return { lat: Number(liveLocation.lat), lng: Number(liveLocation.lng) };
    }
    return { lat: null, lng: null };
  }

  function handleBudgetInputChange(rawValue) {
    setFormBudget(rawValue);
    if (rawValue === "" || rawValue === null) return;
    const parsed = Number(rawValue);
    if (Number.isFinite(parsed) && parsed > 0) {
      const rawInr =
        currency === "INR"
          ? Math.round(parsed)
          : Math.round(convertFromDisplayToInr(parsed));
      const nextInr = Math.max(500, rawInr);
      setBudgetInr(nextInr);
      lastEmittedBudgetRef.current = nextInr;
      onBudgetPerPersonChange?.(nextInr);
    }
  }

  function handleBudgetInputBlur() {
    const parsed = Number(formBudget);
    const rawInr =
      Number.isFinite(parsed) && parsed > 0
        ? currency === "INR"
          ? Math.round(parsed)
          : Math.round(convertFromDisplayToInr(parsed))
        : budgetInr;
    const clampedInr = Math.max(500, rawInr || 5000);
    setBudgetInr(clampedInr);
    setFormBudget(
      String(
        currency === "INR"
          ? clampedInr
          : Math.round(convertInrToDisplay(clampedInr))
      )
    );
    if (clampedInr !== propBudgetInr) {
      lastEmittedBudgetRef.current = clampedInr;
      onBudgetPerPersonChange?.(clampedInr);
    }
  }

  function handleBudgetSliderChange(rawSliderInr) {
    const nextInr = Math.max(500, Math.round(Number(rawSliderInr) || 5000));
    setBudgetInr(nextInr);
    setFormBudget(
      String(
        currency === "INR"
          ? nextInr
          : Math.round(convertInrToDisplay(nextInr))
      )
    );
    lastEmittedBudgetRef.current = nextInr;
    onBudgetPerPersonChange?.(nextInr);
  }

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
      const cleanOrigin = formOrigin.trim() || liveLocation?.city || "Siliguri";
      const cleanDest = formDest.trim() || "Darjeeling";
      const origCoords = resolveSubmitOriginCoords(cleanOrigin);
      const displayVal = Number(formBudget);
      const submitBudgetInr =
        Number.isFinite(displayVal) && displayVal > 0
          ? Math.max(
              500,
              currency === "INR"
                ? Math.round(displayVal)
                : Math.round(convertFromDisplayToInr(displayVal))
            )
          : Math.max(500, Math.round(Number(budgetInr) || 5000));
      setBudgetInr(submitBudgetInr);
      setFormBudget(
        String(
          currency === "INR"
            ? submitBudgetInr
            : Math.round(convertInrToDisplay(submitBudgetInr))
        )
      );
      lastEmittedBudgetRef.current = submitBudgetInr;
      onBudgetPerPersonChange?.(submitBudgetInr);

      await onBuildTrip?.({
        origin: cleanOrigin,
        originLat: origCoords.lat,
        originLng: origCoords.lng,
        destination: cleanDest,
        destLat: hasFiniteCoord(destCoords?.lat, destCoords?.lng)
          ? Number(destCoords.lat)
          : null,
        destLng: hasFiniteCoord(destCoords?.lat, destCoords?.lng)
          ? Number(destCoords.lng)
          : null,
        days: Math.max(1, Number(formDays) || 2),
        travelers: formTravelers,
        budgetPerPerson: submitBudgetInr,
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
      const cleanOrigin = formOrigin.trim() || liveLocation?.city || "Siliguri";
      const origCoords = resolveSubmitOriginCoords(cleanOrigin);
      await onQuickVibe?.({
        prompt: vibeText.trim(),
        origin: cleanOrigin,
        originLat: origCoords.lat,
        originLng: origCoords.lng,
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
    <div className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-3 sm:pt-4 pb-6">
      <header className="relative z-40 flex items-center justify-between gap-2 pb-3.5 sm:pb-4">
        <a href="#top" className="group flex shrink-0 items-center gap-2 sm:gap-2.5 text-[#132625]">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#132625]/15 bg-[#F1ECE1] shadow-xs transition group-hover:border-[#C97A1B]/50">
            <svg width="26" height="24" viewBox="0 0 34 30" aria-hidden="true">
              {/* Hand-drawn Himalayan mountain crest */}
              <path
                d="M3,22 L11.5,8.5 L17.5,17 L22,11.5 L30,22"
                fill="none"
                stroke="#132625"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8,22 L12.5,14.5 L16.5,19.5"
                fill="none"
                stroke="#C97A1B"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Subtle hand-drawn Darjeeling tea leaf accent */}
              <path
                d="M20,25 C23,20 28,18.5 31,20.5 C28.5,24.5 24,26.5 20,25 Z"
                fill="#1B5E3F"
              />
              <path
                d="M21,25 C19,21 15.5,20 13.5,22 C15.5,24.5 18.5,26 21,25 Z"
                fill="#1B5E3F"
                fillOpacity="0.72"
              />
            </svg>
          </span>
          <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#132625]">
            pothik<span className="text-[#C97A1B]">.</span>
          </span>
        </a>

        {/* Uncluttered Mobile Header Controls (< 640px): SOS, Quick Settings, Profile/Sign In */}
        <div ref={quickSettingsRef} className="relative flex sm:hidden shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSos}
            className={`pothik-sos-btn inline-flex min-h-[40px] items-center gap-1 rounded-full bg-[#B83227] px-2.5 text-xs font-bold text-white hover:bg-[#96261D] cursor-pointer ${
              activeSos ? "pothik-sos-active" : ""
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>{activeSos ? "SOS!" : "SOS"}</span>
          </button>

          <button
            type="button"
            onClick={() => setQuickSettingsOpen((prev) => !prev)}
            aria-label="Currency and display settings"
            aria-expanded={quickSettingsOpen}
            className={`flex h-10 w-10 items-center justify-center rounded-full border transition cursor-pointer ${
              quickSettingsOpen
                ? "border-[#C97A1B] bg-[#F1ECE1] text-[#132625]"
                : "border-[#132625]/15 bg-[#FBF9F4] text-[#132625] hover:border-[#C97A1B]/50"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 text-[#C97A1B]" />
          </button>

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
              className="pothik-btn-primary pothik-tactile-btn inline-flex min-h-[40px] items-center gap-1 rounded-full bg-[#132625] px-3 text-xs font-semibold text-[#FBF9F4] hover:bg-[#0D1B1A] cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 text-[#C97A1B]" />
              <span>Sign In</span>
            </button>
          )}

          <AnimatePresence>
            {quickSettingsOpen && (
              <motion.div
                key="mobile-quick-settings"
                initial={reduceMotion ? false : { opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: reduceMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                role="dialog"
                aria-label="Currency and accessibility settings"
                className="absolute right-0 top-full z-50 mt-2 w-[min(18rem,calc(100vw-1.75rem))] rounded-2xl border border-[#132625]/15 bg-[#FBF9F4] p-3.5 shadow-xl"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[#3B5250]">
                    Display Currency
                  </span>
                  <span className="font-mono-num text-[11px] font-bold text-[#1B5E3F]">
                    {currencyMeta?.label || currency}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {currencyOptions.map((c) => {
                    const isActive = currency === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setCurrency(c.code)}
                        className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          isActive
                            ? "border-[#132625] bg-[#132625] text-[#FBF9F4]"
                            : "border-[#132625]/15 bg-white text-[#132625] hover:border-[#C97A1B]"
                        }`}
                      >
                        <span
                          className={`font-mono-num text-[11px] ${
                            isActive ? "text-[#C97A1B]" : "text-[#1B5E3F]"
                          }`}
                        >
                          {c.symbol}
                        </span>
                        <span>{c.code}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 border-t border-[#132625]/10 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickSettingsOpen(false);
                      onOpenAccessibility?.();
                    }}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#132625]/15 bg-[#F1ECE1] px-3.5 py-2 text-xs font-bold text-[#132625] transition hover:border-[#C97A1B] hover:bg-white cursor-pointer"
                  >
                    <Eye className="h-4 w-4 text-[#C97A1B]" />
                    <span>Accessibility &amp; Display</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Desktop Header Controls (>= 640px) */}
        <div className="hidden sm:flex flex-wrap items-center gap-2.5 text-sm">
          <button
            type="button"
            onClick={() => handleNavClick("explore")}
            className="hidden sm:inline-block px-2 py-1.5 text-xs font-semibold text-[#3B5250] transition hover:text-[#132625] underline-offset-4 hover:underline cursor-pointer"
          >
            Discover
          </button>
          <button
            type="button"
            onClick={() => handleNavClick("route")}
            className="hidden sm:inline-block px-2 py-1.5 text-xs font-semibold text-[#3B5250] transition hover:text-[#132625] underline-offset-4 hover:underline cursor-pointer"
          >
            Plan
          </button>

          {/* Segmented Parchment Capsule: Currency + Accessibility */}
          <div className="inline-flex items-center rounded-full border border-[#132625]/15 bg-[#F1ECE1] px-1.5 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
            <PothikSelect
              variant="ghost"
              size="sm"
              align="right"
              icon={Globe}
              ariaLabel="Display currency"
              value={currency}
              onChange={(val) => setCurrency(val)}
              options={currencyOptions.map((c) => ({
                value: c.code,
                label: c.code,
                badge: c.symbol,
                sublabel: CURRENCY_NAMES[c.code] || c.label,
              }))}
              menuClassName="min-w-[190px]"
            />
            <span className="mx-1 h-4 w-px bg-[#132625]/15" aria-hidden="true" />
            <button
              type="button"
              onClick={() => onOpenAccessibility?.()}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-[#132625] transition hover:bg-white/75 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-[#C97A1B]" />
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
              className="pothik-btn-primary pothik-tactile-btn inline-flex items-center gap-1.5 rounded-full bg-[#132625] px-4 py-1.5 text-xs font-semibold text-[#FBF9F4] hover:bg-[#0D1B1A] cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 text-[#C97A1B]" />
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSos}
            className={`pothik-sos-btn inline-flex items-center gap-1.5 rounded-full bg-[#B83227] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#96261D] cursor-pointer ${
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
        className="group relative flex min-h-[250px] sm:min-h-[340px] flex-col justify-center overflow-hidden rounded-[24px] sm:rounded-[28px] bg-[#132625] p-5 pb-11 text-[#FBF9F4] shadow-md sm:p-11"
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
              "linear-gradient(95deg, rgba(19,38,37,0.88) 0%, rgba(19,38,37,0.56) 54%, rgba(19,38,37,0.22) 100%)",
          }}
          aria-hidden="true"
        />

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 max-w-2xl pb-6"
        >
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FBF9F4]/85">
            পথিক · North Bengal &amp; Eastern Himalayas
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl">
            The hills are calling.
            <br />
            Let&apos;s plan{" "}
            <span className="font-display-italic font-medium text-[#FBF9F4]">your escape.</span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#FBF9F4]/85 sm:text-base">
            Build a budget-aware, landslide-resilient trip from your area to the tea gardens, valleys, and Himalayan viewpoints of North Bengal, Dooars, and Sikkim.
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
              <Mountain className="h-3.5 w-3.5 text-[#C97A1B]" />
              Himalayan getaway
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
              <Car className="h-3.5 w-3.5 text-[#C97A1B]" />
              Scenic road journey
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
              <Compass className="h-3.5 w-3.5 text-[#C97A1B]" />
              Flexible group plan
            </span>
          </div>
        </motion.div>
      </section>

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reduceMotion ? 0 : 0.32,
          delay: reduceMotion ? 0 : 0.06,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="relative z-20 -mt-7 sm:-mt-9 mx-1 sm:mx-6 overflow-visible rounded-2xl border border-[#132625]/12 bg-gradient-to-b from-white to-[#FBF9F4] p-4 sm:p-6 shadow-[0_14px_34px_rgba(19,38,37,0.09),inset_0_1px_0_rgba(255,255,255,0.9)]"
      >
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
            <path d="M98,118 L114,56 L130,118 Z" fill="#1B5E3F" />
            <path d="M122,122 L140,42 L158,122 Z" fill="#132625" />
            <path d="M74,122 L88,74 L102,122 Z" fill="#1B5E3F" fillOpacity="0.7" />
            {/* Rising Darjeeling tea steam curves */}
            <path
              d="M44,82 C36,68 54,54 44,38 C36,24 48,14 54,6"
              fill="none"
              stroke="#C97A1B"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M64,86 C56,72 72,58 64,44 C58,32 66,20 72,14"
              fill="none"
              stroke="#1B5E3F"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            {/* Tea leaf contour */}
            <path d="M24,104 C34,88 52,82 68,88 C56,102 40,108 24,104 Z" fill="#1B5E3F" />
          </svg>
        </div>

        <form
          onSubmit={handleSubmitTrip}
          className="relative z-20 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
        >
          {/* Starting Point with live search */}
          <div ref={originRef} className="relative lg:col-span-3">
            <label
              htmlFor="pothik-hero-origin"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#3B5250]"
            >
              Starting Point
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1B5E3F]" />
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
                className="min-h-[44px] w-full rounded-xl border border-[#132625]/18 bg-[#FBF9F4] py-2.5 pl-9 pr-8 text-base sm:text-sm font-medium text-[#132625] transition-colors focus:border-[#C97A1B] focus:bg-white focus:outline-none"
              />
              {originSearching && (
                <Loader2 className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#C97A1B]" />
              )}
            </div>

            {originOpen && (
              <div className="pothik-modal-enter absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-[#132625]/15 bg-[#FBF9F4] shadow-[0_18px_40px_rgba(19,38,37,0.18)]">
                <button
                  type="button"
                  onClick={handleUseLiveLocationInForm}
                  className="flex w-full items-center gap-2 border-b border-[#132625]/10 bg-[#1B5E3F]/8 px-3 py-2 text-left text-xs font-semibold text-[#1B5E3F] transition hover:bg-[#1B5E3F]/14 cursor-pointer"
                >
                  <LocateFixed className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Use live location: {liveLocation?.label || "Siliguri, West Bengal"}
                  </span>
                </button>

                {formOrigin.trim().length >= 2 && (
                  <div className="max-h-52 divide-y divide-[#132625]/10 overflow-y-auto bg-white">
                    {!originSearching && originResults.length === 0 ? (
                      <p className="px-3 py-2.5 text-xs text-[#3B5250]">
                        Keep typing or submit to resolve this starting area.
                      </p>
                    ) : (
                      originResults.map((item, idx) => (
                        <button
                          key={`${item.name}-${item.lat}-${idx}`}
                          type="button"
                          onClick={() => pickOriginItem(item)}
                          className="flex w-full items-start gap-2 px-3 py-2 text-left transition hover:bg-[#F1ECE1] cursor-pointer"
                        >
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-[#132625]">
                              {item.name}
                            </div>
                            <div className="truncate text-[11px] text-[#3B5250]">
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
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#3B5250]"
            >
              Destination
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C97A1B]" />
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
                className="min-h-[44px] w-full rounded-xl border border-[#132625]/18 bg-[#FBF9F4] py-2.5 pl-9 pr-8 text-base sm:text-sm font-medium text-[#132625] transition-colors focus:border-[#C97A1B] focus:bg-white focus:outline-none"
              />
              {destSearching && (
                <Loader2 className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#C97A1B]" />
              )}
            </div>

            {destOpen && (
              <div className="pothik-modal-enter absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-[#132625]/15 bg-[#FBF9F4] shadow-[0_18px_40px_rgba(19,38,37,0.18)]">
                {formDest.trim().length >= 2 ? (
                  <div className="max-h-56 divide-y divide-[#132625]/10 overflow-y-auto bg-white">
                    {!destSearching && destResults.length === 0 ? (
                      <p className="px-3 py-2.5 text-xs text-[#3B5250]">
                        No exact match yet. Submit to plan directly to {formDest.trim()}.
                      </p>
                    ) : (
                      destResults.map((item, idx) => (
                        <button
                          key={`${item.name}-${item.lat}-${idx}`}
                          type="button"
                          onClick={() => pickDestItem(item)}
                          className="flex w-full items-start gap-2 px-3 py-2 text-left transition hover:bg-[#F1ECE1] cursor-pointer"
                        >
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C97A1B]" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-[#132625]">
                              {item.name}
                            </div>
                            <div className="truncate text-[11px] text-[#3B5250]">
                              {item.display_name}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                ) : (
                  <div className="bg-white p-2.5">
                    <p className="mb-1.5 text-[11px] font-semibold text-[#3B5250]">
                      Popular hill and forest spots
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {POPULAR_DESTINATIONS.map((spot) => (
                        <button
                          key={spot.name}
                          type="button"
                          onClick={() => pickDestItem(spot)}
                          className="rounded-lg border border-[#132625]/12 bg-[#FBF9F4] px-2.5 py-1.5 text-left text-xs font-semibold text-[#132625] transition hover:border-[#C97A1B] cursor-pointer"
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

          {/* Travelers + Trip Duration paired 2-col sub-row on mobile */}
          <div className="grid grid-cols-2 gap-3 sm:col-span-2 lg:col-span-4 lg:gap-3.5">
            {/* Travelers Stepper */}
            <div>
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#3B5250]">
                Travelers
              </span>
              <div className="flex h-[44px] items-center justify-between rounded-xl border border-[#132625]/18 bg-[#FBF9F4] px-1">
                <button
                  type="button"
                  aria-label="Decrease travelers"
                  onClick={() => updateTravelers(-1)}
                  disabled={formTravelers <= 1}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#132625] transition hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#132625]">
                  <Users className="h-3.5 w-3.5 text-[#C97A1B]" />
                  <span className="font-mono-num">{formTravelers}</span>
                </span>
                <button
                  type="button"
                  aria-label="Increase travelers"
                  onClick={() => updateTravelers(1)}
                  disabled={formTravelers >= 12}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#132625] transition hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Trip Duration (1 to 7 days) */}
            <div>
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#3B5250]">
                Trip Duration
              </span>
              <PothikSelect
                ariaLabel="Trip duration"
                value={formDays}
                onChange={(val) => setFormDays(Number(val))}
                align="right"
                options={[
                  { value: 1, label: "1 day", sublabel: "Same-day hill run" },
                  { value: 2, label: "2 days / 1 night", sublabel: "Quick weekend" },
                  { value: 3, label: "3 days / 2 nights", sublabel: "Classic escape" },
                  { value: 4, label: "4 days / 3 nights", sublabel: "Unhurried hills" },
                  { value: 5, label: "5 days / 4 nights", sublabel: "Deep valley trail" },
                  { value: 6, label: "6 days / 5 nights", sublabel: "Multi-hub circuit" },
                  { value: 7, label: "7 days / 6 nights", sublabel: "Full Himalayan loop" },
                ]}
                menuClassName="min-w-[205px]"
              />
            </div>
          </div>

          {/* Budget / Person */}
          <label className="sm:col-span-2 lg:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#3B5250]">
              Budget / Person ({currency})
            </span>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono-num text-xs font-semibold text-[#3B5250]">
                {currencyMeta?.symbol || "₹"}
              </span>
              <input
                type="number"
                min={currency === "INR" || currency === "JPY" ? 500 : 1}
                step={1}
                value={formBudget}
                onChange={(e) => handleBudgetInputChange(e.target.value)}
                onBlur={handleBudgetInputBlur}
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#132625]/18 bg-[#FBF9F4] pl-8 pr-3 text-base sm:text-sm font-medium text-[#132625] transition-colors focus:border-[#C97A1B] focus:bg-white focus:outline-none"
              />
            </div>
          </label>

          {/* Synced Interactive Budget Cap Slider */}
          <div className="sm:col-span-2 lg:col-span-12 border-t border-[#132625]/10 pt-3.5 overflow-visible">
            <div className="overflow-visible rounded-xl border border-[#132625]/10 bg-[#F1ECE1]/75 px-3.5 py-2.5">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#3B5250]">
                    Per-Person Budget Cap
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${dynamicTierMeta.badgeClass}`}
                  >
                    {dynamicTierMeta.label}
                  </span>
                  <span className="font-mono-num text-xs font-bold text-[#132625]">
                    {formatMoney(budgetInr)} / pax
                  </span>
                </div>
                <div className="font-mono-num text-xs font-semibold text-[#132625]">
                  Total cap: {formatMoney(budgetInr * formTravelers)}{" "}
                  <span className="font-sans text-[11px] font-medium text-[#3B5250]">
                    (for {formTravelers} pax)
                  </span>
                </div>
              </div>

              <div className="relative overflow-visible pt-1">
                <AnimatePresence>
                  {sliderActive && (
                    <motion.div
                      key="hero-budget-bubble"
                      initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                      transition={{
                        duration: reduceMotion ? 0 : 0.14,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      style={{ left: `${clampedBubblePct}%` }}
                      className="pointer-events-none absolute -top-9 z-30 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[#C97A1B]/40 bg-[#132625] px-2.5 py-1 shadow-[0_8px_18px_rgba(19,38,37,0.22)]"
                    >
                      <span className="font-mono-num text-xs font-bold text-[#FBF9F4]">
                        {formatMoney(budgetInr)}
                      </span>
                      <span className="ml-1.5 text-[10px] font-semibold text-[#C97A1B]">
                        {sliderTierShort}
                      </span>
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-r border-[#C97A1B]/40 bg-[#132625]"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <input
                  type="range"
                  className="pothik-budget-slider w-full"
                  min={1000}
                  max={25000}
                  step={250}
                  value={clampedSliderInr}
                  onPointerDown={() => setSliderActive(true)}
                  onPointerUp={() => setSliderActive(false)}
                  onPointerCancel={() => setSliderActive(false)}
                  onFocus={() => setSliderActive(true)}
                  onBlur={() => setSliderActive(false)}
                  onChange={(e) => handleBudgetSliderChange(e.target.value)}
                  aria-label="Trip budget per person slider"
                />
              </div>

              <div className="font-mono-num mt-1 flex items-center justify-between text-[11px] text-[#3B5250]">
                {[
                  { val: 1500, label: formatMoney(1500) },
                  { val: 6000, label: formatMoney(6000) },
                  { val: 15000, label: formatMoney(15000) },
                  { val: 25000, label: `${formatMoney(25000)}+` },
                ].map((preset) => (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() => handleBudgetSliderChange(preset.val)}
                    className={`rounded px-1 py-0.5 transition-colors hover:text-[#C97A1B] cursor-pointer ${
                      Math.abs(budgetInr - preset.val) < 250 ? "font-bold text-[#1B5E3F]" : ""
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Submit Row */}
          <div className="sm:col-span-2 lg:col-span-12 flex flex-wrap items-end lg:items-center justify-between gap-3 pt-0.5">
            <p className="hidden lg:block text-xs text-[#3B5250]">
              Planning from{" "}
              <span className="font-semibold text-[#132625]">
                {formOrigin.trim() || liveLocation?.city || "Siliguri"}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-[#132625]">
                {formDest.trim() || "Darjeeling"}
              </span>{" "}
              ·{" "}
              <span className="font-mono-num font-semibold text-[#132625]">
                {formTravelers}
              </span>{" "}
              {formTravelers === 1 ? "traveler" : "travelers"} ·{" "}
              <span className="font-mono-num font-semibold text-[#132625]">
                {formDays}
              </span>{" "}
              {Number(formDays) === 1 ? "day" : "days"}
            </p>
            <button
              type="submit"
              disabled={busy}
              className="pothik-btn-crafted pothik-tactile-btn inline-flex min-h-[46px] w-full lg:w-auto lg:min-w-[205px] items-center justify-center gap-1.5 rounded-xl bg-[#1B5E3F] px-5 text-sm font-bold text-[#FBF9F4] hover:bg-[#132625] disabled:opacity-60 cursor-pointer"
            >
              {busy ? "Building..." : "Build my trip"}
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        <form
          onSubmit={handleVibeSubmit}
          className="relative z-10 mt-3.5 flex flex-col gap-2 border-t border-[#132625]/10 pt-3.5 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Sparkles className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C97A1B]" />
            <input
              type="text"
              value={vibeText}
              onChange={(e) => setVibeText(e.target.value)}
              placeholder='Or describe your trip: "3 friends, 3 days under 12000 for calm hill views near Siliguri"'
              className="min-h-[44px] w-full rounded-xl border border-[#132625]/12 bg-[#FBF9F4] py-2 pl-9 pr-3 text-base sm:text-sm text-[#132625] placeholder:text-[#3B5250]/65 focus:border-[#C97A1B] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !vibeText.trim()}
            className="pothik-btn-crafted pothik-tactile-btn min-h-[44px] w-full sm:w-auto rounded-xl bg-[#C97A1B] px-4 py-2 text-xs font-bold text-[#FBF9F4] hover:bg-[#A86515] disabled:opacity-50 cursor-pointer"
          >
            Match My Vibe
          </button>
        </form>
      </motion.div>

      {/* Borderless Editorial KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        <div className="pothik-kpi-card group rounded-2xl p-3.5 sm:p-5">
          <TopoContourCorner />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
                Route distance
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1B5E3F]/10 text-[#1B5E3F] transition-transform duration-300 group-hover:scale-110">
                <Route className="h-4 w-4" />
              </span>
            </div>
            <p className="font-mono-num mt-2.5 text-xl font-bold text-[#132625] sm:text-2xl">
              {activeRoute && Number.isFinite(Number(activeRoute.distance_km)) ? (
                <AnimatedNumber
                  value={Number(activeRoute.distance_km)}
                  format={formatRouteKm}
                  durationMs={320}
                />
              ) : (
                "65–75 km"
              )}
            </p>
            <p className="font-display-italic mt-1 text-xs text-[#1B5E3F]">
              {routePlan?.routes?.length ? (
                <>
                  <AnimatedNumber
                    value={routePlan.routes.length}
                    format={formatInteger}
                    durationMs={260}
                    className="not-italic font-semibold"
                  />{" "}
                  hill corridors mapped
                </>
              ) : (
                "Scenic mountain ascent"
              )}
            </p>
          </div>
        </div>

        <div className="pothik-kpi-card group rounded-2xl p-3.5 sm:p-5">
          <TopoContourCorner />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
                Road journey
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#C97A1B]/12 text-[#C97A1B] transition-transform duration-300 group-hover:scale-110">
                <Clock className="h-4 w-4" />
              </span>
            </div>
            <p className="font-mono-num mt-2.5 text-xl font-bold text-[#132625] sm:text-2xl">
              {activeRoute && Number.isFinite(Number(activeRoute.duration_min)) ? (
                <AnimatedNumber
                  value={Number(activeRoute.duration_min) / 60}
                  format={formatRouteHrs}
                  durationMs={320}
                />
              ) : (
                "2.5–4 hrs"
              )}
            </p>
            <p className="font-display-italic mt-1 truncate text-xs text-[#3B5250]">
              {activeRoute ? activeRoute.name.split(" via ")[0] : "Traffic and mist vary"}
            </p>
          </div>
        </div>

        <div className="pothik-kpi-card group rounded-2xl p-3.5 sm:p-5">
          <TopoContourCorner />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
                Estimated budget
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#132625]/10 text-[#132625] transition-transform duration-300 group-hover:scale-110">
                <Wallet className="h-4 w-4" />
              </span>
            </div>
            <p className="font-mono-num mt-2.5 text-xl font-bold text-[#132625] sm:text-2xl">
              <AnimatedNumber
                value={estPerPerson}
                format={formatRoundMoney}
                durationMs={320}
              />
              <span className="font-sans text-xs font-semibold text-[#3B5250]"> / pax</span>
            </p>
            <p className="font-display-italic mt-1 truncate text-xs text-[#1B5E3F]">
              {activeTierLabel}
            </p>
            <p
              className={`mt-0.5 text-[11px] font-semibold ${
                withinUserCap ? "text-[#1B5E3F]" : "text-[#B83227]"
              }`}
            >
              {withinUserCap ? "Within " : "Over "}
              <AnimatedNumber
                value={budgetInr}
                format={formatRoundMoney}
                durationMs={260}
              />{" "}
              cap
            </p>
            {requestedDestFit && requestedDestFit.fits === false && (
              <p className="mt-0.5 truncate text-[11px] font-medium text-[#8F5310]">
                {requestedDestFit.destination_name} starts at{" "}
                {formatMoney(requestedDestFit.min_viable_per_person_inr)}
              </p>
            )}
          </div>
        </div>

        <div className="pothik-kpi-card group rounded-2xl p-3.5 sm:p-5">
          <TopoContourCorner />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
                Selected town
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1B5E3F]/10 text-[#1B5E3F] transition-transform duration-300 group-hover:scale-110">
                <Compass className="h-4 w-4" />
              </span>
            </div>
            <p className="font-display mt-2.5 truncate text-xl font-bold text-[#132625] sm:text-2xl">
              {selectedOption?.destination_name || formDest || "Darjeeling"}
            </p>
            <p className="font-display-italic mt-1 text-xs text-[#3B5250]">
              <AnimatedNumber
                value={formTravelers}
                format={formatInteger}
                durationMs={240}
                className="not-italic font-semibold text-[#1B5E3F]"
              />{" "}
              {formTravelers === 1 ? "traveler" : "travelers"} ·{" "}
              <AnimatedNumber
                value={Math.max(1, Number(formDays) || 1)}
                format={formatInteger}
                durationMs={240}
                className="not-italic font-semibold text-[#132625]"
              />
              d ·{" "}
              <AnimatedNumber
                value={Math.round(estPerPerson * formTravelers)}
                format={formatRoundMoney}
                durationMs={320}
                className="not-italic font-semibold text-[#132625]"
              />{" "}
              group
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
