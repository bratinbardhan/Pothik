import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  MapPin,
  LocateFixed,
  ChevronDown,
  Search,
  Loader2,
  Check,
  AlertCircle,
  X,
} from "lucide-react";
import { reverseGeocodeLocation, searchLocations } from "../api";
import { usePreferences } from "../context/PreferencesContext";
import { LivePulseBeacon } from "./MotionPrimitives";

const QUICK_AREAS = [
  { label: "Siliguri, West Bengal", locality: "Siliguri", city: "Siliguri", state: "West Bengal", lat: 26.7271, lng: 88.3953 },
  { label: "Bagdogra, West Bengal", locality: "Bagdogra", city: "Bagdogra", state: "West Bengal", lat: 26.6812, lng: 88.3286 },
  { label: "NJP Railway Station, Siliguri", locality: "NJP", city: "NJP", state: "West Bengal", lat: 26.6833, lng: 88.4437 },
  { label: "Darjeeling, West Bengal", locality: "Darjeeling", city: "Darjeeling", state: "West Bengal", lat: 27.041, lng: 88.2663 },
  { label: "Kalimpong, West Bengal", locality: "Kalimpong", city: "Kalimpong", state: "West Bengal", lat: 27.0594, lng: 88.4695 },
  { label: "Gangtok, Sikkim", locality: "Gangtok", city: "Gangtok", state: "Sikkim", lat: 27.3389, lng: 88.6065 },
];

export default function LiveLocationBar({ liveLocation, onLocationChange }) {
  const { reduceMotion } = usePreferences();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [notice, setNotice] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    const clean = query.trim();
    if (!open || clean.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchLocations(clean, liveLocation?.lat, liveLocation?.lng, 6);
        if (!cancelled) {
          setResults(Array.isArray(res?.results) ? res.results : []);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open, liveLocation?.lat, liveLocation?.lng]);

  function handleDetectGps() {
    setNotice("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setNotice("GPS is unavailable in this browser. Search your area manually.");
      setOpen(true);
      return;
    }
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        try {
          const rev = await reverseGeocodeLocation(lat, lng);
          onLocationChange?.({
            label: rev?.label || `${lat}, ${lng}`,
            locality: rev?.locality || rev?.city || "Current Location",
            city: rev?.city || rev?.locality || "Siliguri",
            state: rev?.state || "West Bengal",
            lat,
            lng,
            isGps: true,
          });
          setOpen(false);
          setQuery("");
        } catch {
          onLocationChange?.({
            label: `${lat.toFixed(3)}, ${lng.toFixed(3)}`,
            locality: "Current GPS",
            city: "Current GPS",
            state: "Live Coordinates",
            lat,
            lng,
            isGps: true,
          });
          setOpen(false);
        } finally {
          setDetecting(false);
        }
      },
      (err) => {
        setDetecting(false);
        if (err?.code === 1) {
          setNotice("Location permission blocked. Search your area below instead.");
        } else {
          setNotice("Could not lock GPS signal right now. Pick or search your area.");
        }
        setOpen(true);
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }
    );
  }

  function pickPlace(item) {
    setNotice("");
    onLocationChange?.({
      label: item.display_name || item.label || item.name,
      locality: item.locality || item.name || item.city,
      city: item.city || item.name || item.locality,
      state: item.state || "India",
      lat: Number(item.lat),
      lng: Number(item.lng),
      isGps: false,
    });
    setQuery("");
    setResults([]);
    setOpen(false);
  }

  const primaryLabel = liveLocation?.label || "Siliguri, West Bengal";
  const shortTag = liveLocation?.isGps
    ? `Live GPS · ${liveLocation?.state || "Active"}`
    : `${liveLocation?.state || "West Bengal"} · Starting point`;

  return (
    <div ref={containerRef} className="relative z-30 mb-3">
      <div className="flex items-center justify-between gap-1.5 sm:gap-2 rounded-full border border-[#132625]/10 bg-white/80 px-2.5 sm:px-3 py-1.5 shadow-xs backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="group flex min-h-[36px] min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
        >
          <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1B5E3F]/10 text-[#1B5E3F]">
            <MapPin className="h-3.5 w-3.5" />
            <span className="pointer-events-none absolute -right-0.5 -top-0.5 inline-flex">
              <LivePulseBeacon
                active={Boolean(liveLocation?.isGps)}
                tone={liveLocation?.isGps ? "forest" : "gold"}
                size="sm"
              />
            </span>
          </span>

          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-xs font-bold text-[#132625]">
              {primaryLabel}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-[#3B5250] transition-transform duration-150 ${
                open ? "rotate-180 text-[#C97A1B]" : "group-hover:text-[#132625]"
              }`}
            />
            <span className="hidden shrink-0 text-[#132625]/30 sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden truncate text-[11px] text-[#3B5250] sm:inline">
              {shortTag}
            </span>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleDetectGps}
            disabled={detecting}
            className="pothik-tactile-btn inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#1B5E3F]/25 bg-[#1B5E3F]/8 px-2.5 py-1 text-[11px] font-semibold text-[#1B5E3F] hover:bg-[#1B5E3F] hover:text-white disabled:opacity-60 cursor-pointer"
          >
            {detecting ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <LocateFixed className="h-3 w-3" />
            )}
            {detecting ? (
              <span>Locating...</span>
            ) : (
              <>
                <span className="min-[390px]:hidden">GPS</span>
                <span className="hidden min-[390px]:inline">Use GPS</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="pothik-tactile-btn inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#132625]/15 bg-[#F1ECE1] px-2.5 py-1 text-[11px] font-semibold text-[#132625] hover:border-[#C97A1B] hover:bg-white cursor-pointer"
          >
            <span>Change</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#C97A1B]/30 bg-[#FBF9F4] px-3.5 py-2 text-xs text-[#132625]">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notice"
            className="rounded p-0.5 text-[#3B5250] hover:text-[#132625] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            key="live-loc-popover"
            initial={{ opacity: 0, y: -4, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={{ duration: reduceMotion ? 0 : 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="absolute left-0 right-0 top-full mt-2 w-full max-w-[calc(100vw-1.5rem)] rounded-2xl border border-[#132625]/15 bg-[#FBF9F4] p-3.5 sm:p-4 shadow-[0_20px_48px_rgba(19,38,37,0.18)]"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3B5250]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search your neighborhood, station, town, or airport..."
                className="min-h-[44px] w-full rounded-xl border border-[#132625]/18 bg-white py-2 pl-10 pr-9 text-base sm:text-sm text-[#132625] placeholder:text-[#3B5250]/65 focus:border-[#C97A1B] focus:outline-none"
              />
              {searching && (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-[#C97A1B]" />
              )}
            </div>

            {query.trim().length >= 2 ? (
              <div className="mt-3 max-h-56 divide-y divide-[#132625]/10 overflow-y-auto rounded-xl border border-[#132625]/10 bg-white">
                {!searching && results.length === 0 ? (
                  <p className="px-3.5 py-3 text-xs text-[#3B5250]">
                    No matching locations found. Try a nearby town or landmark name.
                  </p>
                ) : (
                  results.map((item, idx) => (
                    <button
                      key={`${item.name}-${item.lat}-${idx}`}
                      type="button"
                      onClick={() => pickPlace(item)}
                      className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition hover:bg-[#F1ECE1] cursor-pointer"
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-[#132625]">{item.name}</div>
                        <div className="truncate text-[11px] text-[#3B5250]">
                          {item.display_name}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            ) : (
              <div className="mt-3">
                <p className="mb-2 text-[11px] font-semibold text-[#3B5250]">
                  Quick starting areas
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {QUICK_AREAS.map((area) => {
                    const selected =
                      liveLocation?.city?.toLowerCase() === area.city.toLowerCase() &&
                      !liveLocation?.isGps;
                    return (
                      <button
                        key={area.city}
                        type="button"
                        onClick={() => pickPlace(area)}
                        className={`flex min-h-[44px] items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                          selected
                            ? "border-[#1B5E3F] bg-[#1B5E3F]/10 text-[#1B5E3F]"
                            : "border-[#132625]/12 bg-white text-[#132625] hover:border-[#C97A1B]"
                        }`}
                      >
                        <span className="truncate">{area.city}</span>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
