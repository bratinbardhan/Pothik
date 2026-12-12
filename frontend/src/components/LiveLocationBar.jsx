import React, { useEffect, useRef, useState } from "react";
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

const QUICK_AREAS = [
  { label: "Siliguri, West Bengal", locality: "Siliguri", city: "Siliguri", state: "West Bengal", lat: 26.7271, lng: 88.3953 },
  { label: "Bagdogra, West Bengal", locality: "Bagdogra", city: "Bagdogra", state: "West Bengal", lat: 26.6812, lng: 88.3286 },
  { label: "NJP Railway Station, Siliguri", locality: "NJP", city: "NJP", state: "West Bengal", lat: 26.6833, lng: 88.4437 },
  { label: "Darjeeling, West Bengal", locality: "Darjeeling", city: "Darjeeling", state: "West Bengal", lat: 27.041, lng: 88.2663 },
  { label: "Kalimpong, West Bengal", locality: "Kalimpong", city: "Kalimpong", state: "West Bengal", lat: 27.0594, lng: 88.4695 },
  { label: "Gangtok, Sikkim", locality: "Gangtok", city: "Gangtok", state: "Sikkim", lat: 27.3389, lng: 88.6065 },
];

export default function LiveLocationBar({ liveLocation, onLocationChange }) {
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
  const subLabel = liveLocation?.isGps
    ? `Live GPS · ${liveLocation?.state || "Active"} · Used for nearby trips & routes`
    : `${liveLocation?.state || "West Bengal"} · Used for starting point & nearby picks`;

  return (
    <div ref={containerRef} className="relative z-30 mb-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#2A4356]/12 bg-white/90 px-3.5 py-2.5 shadow-sm backdrop-blur-md">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="group flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2E6F40]/10 text-[#2E6F40]">
            <MapPin className="h-4 w-4" />
            <span
              className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                liveLocation?.isGps ? "bg-[#2E6F40] animate-pulse" : "bg-[#D48822]"
              }`}
            />
          </span>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-bold text-[#2A4356] sm:text-sm">
                {primaryLabel}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-[#2A4356]/60 transition-transform duration-200 ${
                  open ? "rotate-180 text-[#D48822]" : "group-hover:text-[#2A4356]"
                }`}
              />
            </div>
            <p className="truncate text-[11px] text-[#2A4356]/60">{subLabel}</p>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDetectGps}
            disabled={detecting}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2E6F40]/25 bg-[#2E6F40]/8 px-3 py-1.5 text-xs font-semibold text-[#2E6F40] transition hover:bg-[#2E6F40] hover:text-white disabled:opacity-60"
          >
            {detecting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5" />
            )}
            <span>{detecting ? "Locating..." : "Use GPS"}</span>
          </button>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-full border border-[#2A4356]/15 bg-[#F4EFE4] px-3 py-1.5 text-xs font-semibold text-[#2A4356] transition hover:border-[#D48822] hover:bg-white"
          >
            <span>Change</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#D48822]/30 bg-[#FDFBF7] px-3.5 py-2 text-xs text-[#2A4356]">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#D48822]" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notice"
            className="rounded p-0.5 text-[#2A4356]/60 hover:text-[#2A4356]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {open && (
        <div className="pothik-modal-enter absolute left-0 right-0 top-full mt-2 rounded-2xl border border-[#2A4356]/15 bg-[#FDFBF7] p-4 shadow-[0_20px_48px_rgba(24,38,50,0.18)]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#2A4356]/45" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your neighborhood, station, town, or airport..."
              className="w-full rounded-xl border border-[#2A4356]/18 bg-white py-2 pl-10 pr-9 text-sm text-[#2A4356] placeholder:text-[#2A4356]/45 focus:border-[#D48822] focus:outline-none"
            />
            {searching && (
              <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-[#D48822]" />
            )}
          </div>

          {query.trim().length >= 2 ? (
            <div className="mt-3 max-h-56 divide-y divide-[#2A4356]/10 overflow-y-auto rounded-xl border border-[#2A4356]/10 bg-white">
              {!searching && results.length === 0 ? (
                <p className="px-3.5 py-3 text-xs text-[#2A4356]/65">
                  No matching locations found. Try a nearby town or landmark name.
                </p>
              ) : (
                results.map((item, idx) => (
                  <button
                    key={`${item.name}-${item.lat}-${idx}`}
                    type="button"
                    onClick={() => pickPlace(item)}
                    className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition hover:bg-[#FAF6EE]"
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#2E6F40]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-[#2A4356]">{item.name}</div>
                      <div className="truncate text-[11px] text-[#2A4356]/60">
                        {item.display_name}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="mt-3">
              <p className="mb-2 text-[11px] font-semibold text-[#2A4356]/60">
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
                      className={`flex items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        selected
                          ? "border-[#2E6F40] bg-[#2E6F40]/10 text-[#2E6F40]"
                          : "border-[#2A4356]/12 bg-white text-[#2A4356] hover:border-[#D48822]"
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
        </div>
      )}
    </div>
  );
}
