import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Plus,
  Trash2,
  MapPin,
  Clock,
  ShieldAlert,
  PhoneCall,
  Navigation,
  Radio,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Compass,
  HeartPulse,
  LocateFixed,
  Loader2,
} from "lucide-react";
import {
  getEmergencyDirectory,
  getNearbySafety,
  searchLocations,
  solveFairMeetup,
} from "../api";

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

function buildInitialMeetupOrigins(members, liveLocation) {
  if (Array.isArray(members) && members.length >= 2) {
    const liveCity = String(liveLocation?.city || "").trim().toLowerCase();
    const liveLocality = String(liveLocation?.locality || "").trim().toLowerCase();
    const hasLive = isCoord(liveLocation?.lat, liveLocation?.lng);
    return members.map((m, idx) => {
      const orig = String(m?.origin || liveLocation?.city || "Siliguri").trim() || "Siliguri";
      const origLow = orig.toLowerCase();
      const useLive =
        hasLive &&
        (idx === 0 || (liveCity && origLow === liveCity) || (liveLocality && origLow === liveLocality)) &&
        (!liveCity || origLow === liveCity || origLow === liveLocality);
      return {
        name: String(m?.name || `Friend ${idx + 1}`),
        location: useLive ? liveLocation?.label || orig : orig,
        lat: useLive ? Number(liveLocation.lat) : null,
        lng: useLive ? Number(liveLocation.lng) : null,
      };
    });
  }
  return [
    {
      name: "You",
      location: liveLocation?.label || liveLocation?.city || "Bagdogra",
      lat: isCoord(liveLocation?.lat, liveLocation?.lng) ? Number(liveLocation.lat) : null,
      lng: isCoord(liveLocation?.lat, liveLocation?.lng) ? Number(liveLocation.lng) : null,
    },
    { name: "Friend 1", location: "NJP", lat: null, lng: null },
    { name: "Friend 2", location: "Salugara", lat: null, lng: null },
  ];
}

export function FairMeetupModal({
  open,
  onClose,
  members = [],
  liveLocation = null,
  originCoords = null,
  onMeetupComputed,
  onClearMeetup,
}) {
  const [mode, setMode] = useState("hangout");
  const [origins, setOrigins] = useState(() => buildInitialMeetupOrigins(members, liveLocation));
  const [activeRowIdx, setActiveRowIdx] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [searchingRow, setSearchingRow] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const rowsContainerRef = useRef(null);
  const latestMembersRef = useRef(members);
  latestMembersRef.current = members;

  const membersKey = Array.isArray(members)
    ? members.map((m) => `${String(m?.name || "")}:${String(m?.origin || "")}`).join("|")
    : "";

  useEffect(() => {
    if (Array.isArray(latestMembersRef.current) && latestMembersRef.current.length >= 2) {
      setOrigins(buildInitialMeetupOrigins(latestMembersRef.current, liveLocation));
    }
  }, [membersKey, liveLocation?.lat, liveLocation?.lng, liveLocation?.city, liveLocation?.label]);

  useEffect(() => {
    if (!open) {
      setActiveRowIdx(null);
      setSuggestions([]);
      return undefined;
    }
    function handleOutside(e) {
      if (rowsContainerRef.current && !rowsContainerRef.current.contains(e.target)) {
        setActiveRowIdx(null);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") {
        setActiveRowIdx(null);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const activeRowQuery =
    activeRowIdx !== null && origins[activeRowIdx]
      ? String(origins[activeRowIdx].location || "").trim()
      : "";
  const nearLat = liveLocation?.lat ?? originCoords?.lat ?? null;
  const nearLng = liveLocation?.lng ?? originCoords?.lng ?? null;

  useEffect(() => {
    if (!open || activeRowIdx === null || activeRowQuery.length < 2) {
      setSuggestions([]);
      setSearchingRow(false);
      return undefined;
    }
    let cancelled = false;
    setSearchingRow(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchLocations(activeRowQuery, nearLat, nearLng, 5);
        if (!cancelled) {
          setSuggestions(Array.isArray(res?.results) ? res.results : []);
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setSearchingRow(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, activeRowIdx, activeRowQuery, nearLat, nearLng]);

  if (!open) return null;

  const hasLiveGps = isCoord(liveLocation?.lat, liveLocation?.lng);

  function updateOrigin(idx, field, val) {
    setOrigins((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (field === "location") {
          return { ...row, location: val, lat: null, lng: null };
        }
        return { ...row, [field]: val };
      })
    );
    if (field === "location") {
      setActiveRowIdx(idx);
    }
  }

  function applyLiveGpsToRow(idx) {
    if (!hasLiveGps) return;
    setOrigins((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              location: liveLocation.label || liveLocation.city || "Current Location",
              lat: Number(liveLocation.lat),
              lng: Number(liveLocation.lng),
            }
          : row
      )
    );
    setActiveRowIdx(null);
    setSuggestions([]);
  }

  function pickSuggestionForRow(idx, item) {
    setOrigins((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              location: item.display_name || item.name,
              lat: isCoord(item.lat, item.lng) ? Number(item.lat) : null,
              lng: isCoord(item.lat, item.lng) ? Number(item.lng) : null,
            }
          : row
      )
    );
    setActiveRowIdx(null);
    setSuggestions([]);
  }

  function addFriendRow() {
    setOrigins((prev) => [
      ...prev,
      { name: `Friend ${prev.length + 1}`, location: "", lat: null, lng: null },
    ]);
  }

  function removeFriendRow(idx) {
    if (origins.length <= 2) return;
    setOrigins((prev) => prev.filter((_, i) => i !== idx));
    if (activeRowIdx === idx) {
      setActiveRowIdx(null);
      setSuggestions([]);
    }
  }

  async function handleSolve(e) {
    e.preventDefault();
    setActiveRowIdx(null);
    setLoading(true);
    setError("");
    try {
      const cleanedOrigins = origins.map((row, idx) => ({
        name: String(row.name || `Friend ${idx + 1}`).trim() || `Friend ${idx + 1}`,
        location: String(row.location || liveLocation?.city || "Siliguri").trim() || "Siliguri",
        lat: isCoord(row.lat, row.lng) ? Number(row.lat) : null,
        lng: isCoord(row.lat, row.lng) ? Number(row.lng) : null,
      }));
      const res = await solveFairMeetup({ origins: cleanedOrigins, mode });
      setResult(res);
      onMeetupComputed?.(res);
    } catch (err) {
      setError(err.message || "Could not compute fair meetup midpoint.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#182632]/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Multi-Origin Fair Meet-Up Solver"
    >
      <div className="pothik-modal-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#2A4356]/15 bg-[#FDFBF7] text-[#2A4356] shadow-[0_24px_54px_rgba(24,38,50,0.24)]">
        <div className="h-[3px] w-full shrink-0 bg-[#D48822]" aria-hidden="true" />

        {/* Uncluttered Editorial Header */}
        <div className="shrink-0 border-b border-[#2A4356]/10 px-6 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D48822]/25 bg-[#D48822]/10 text-[#D48822]">
                <Compass className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold leading-tight text-[#2A4356]">
                  Fair Meet-Up Solver
                </h2>
                <p className="mt-0.5 text-xs text-[#2A4356]/65">
                  Find the fairest midpoint by road time across every traveler&apos;s starting town.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close fair meet-up dialog"
              className="rounded-lg p-1.5 text-[#2A4356]/55 transition-colors hover:bg-[#2A4356]/8 hover:text-[#2A4356] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <form onSubmit={handleSolve} className="space-y-4">
            {/* Segmented Mode Toggle */}
            <div className="grid grid-cols-2 rounded-xl border border-[#2A4356]/15 bg-white p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMode("hangout")}
                className={`rounded-lg py-2 transition-colors duration-150 cursor-pointer ${
                  mode === "hangout"
                    ? "bg-[#2A4356] text-[#FDFBF7]"
                    : "text-[#2A4356]/65 hover:text-[#2A4356]"
                }`}
              >
                Hangout Cafes
              </button>
              <button
                type="button"
                onClick={() => setMode("rally")}
                className={`rounded-lg py-2 transition-colors duration-150 cursor-pointer ${
                  mode === "rally"
                    ? "bg-[#2A4356] text-[#FDFBF7]"
                    : "text-[#2A4356]/65 hover:text-[#2A4356]"
                }`}
              >
                Trip Rally Hub
              </button>
            </div>

            {/* Origin Rows */}
            <div ref={rowsContainerRef} className="space-y-2.5">
              <div className="hidden grid-cols-12 gap-2 px-1 text-[11px] font-semibold text-[#2A4356]/60 sm:grid">
                <span className="col-span-4">Traveler</span>
                <span className="col-span-7">Starting town or area</span>
                <span className="col-span-1" />
              </div>
              {origins.map((row, idx) => {
                const showGpsBtn =
                  hasLiveGps && (idx === 0 || !String(row.location || "").trim());
                const showDropdown =
                  idx === activeRowIdx && String(row.location || "").trim().length >= 2;

                return (
                  <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => updateOrigin(idx, "name", e.target.value)}
                      placeholder="Traveler name"
                      aria-label={`Traveler ${idx + 1} name`}
                      className="sm:col-span-4 rounded-xl border border-[#2A4356]/18 bg-white px-3 py-2 text-xs text-[#2A4356] transition-colors focus:border-[#2A4356] focus:outline-none"
                    />
                    <div className="relative sm:col-span-7">
                      <div className="flex items-center gap-1.5">
                        <div className="relative flex-1">
                          <input
                            type="text"
                            value={row.location}
                            onFocus={() => setActiveRowIdx(idx)}
                            onChange={(e) => updateOrigin(idx, "location", e.target.value)}
                            placeholder="Search town or neighborhood..."
                            aria-label={`Traveler ${idx + 1} starting town`}
                            autoComplete="off"
                            className="w-full rounded-xl border border-[#2A4356]/18 bg-white px-3 py-2 pr-7 text-xs text-[#2A4356] transition-colors focus:border-[#2A4356] focus:outline-none"
                          />
                          {idx === activeRowIdx && searchingRow && (
                            <Loader2 className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#D48822]" />
                          )}
                        </div>
                        {showGpsBtn && (
                          <button
                            type="button"
                            onClick={() => applyLiveGpsToRow(idx)}
                            title="Use my current live location"
                            aria-label={`Use GPS for traveler ${idx + 1}`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#2E6F40]/25 bg-[#2E6F40]/8 px-2.5 py-2 text-[11px] font-semibold text-[#2E6F40] transition-colors hover:bg-[#2E6F40] hover:text-white cursor-pointer"
                          >
                            <LocateFixed className="h-3.5 w-3.5" />
                            <span className="hidden md:inline">Use GPS</span>
                          </button>
                        )}
                      </div>

                      {showDropdown && (
                        <div className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-[#2A4356]/15 bg-white shadow-[0_14px_34px_rgba(24,38,50,0.18)]">
                          <div className="max-h-44 divide-y divide-[#2A4356]/10 overflow-y-auto">
                            {!searchingRow && suggestions.length === 0 ? (
                              <p className="px-3 py-2 text-[11px] text-[#2A4356]/65">
                                No matching places yet.
                              </p>
                            ) : (
                              suggestions.map((item, sIdx) => (
                                <button
                                  key={`${item.name}-${item.lat}-${sIdx}`}
                                  type="button"
                                  onClick={() => pickSuggestionForRow(idx, item)}
                                  className="flex w-full items-start gap-2 px-3 py-2 text-left transition-colors hover:bg-[#FAF6EE] cursor-pointer"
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
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={origins.length <= 2}
                      onClick={() => removeFriendRow(idx)}
                      aria-label="Remove origin"
                      className="sm:col-span-1 flex items-center justify-center rounded-xl border border-[#2A4356]/15 bg-white py-2 text-[#2A4356]/55 transition-colors hover:border-[#C0392B]/40 hover:text-[#C0392B] disabled:opacity-35 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <button
                type="button"
                onClick={addFriendRow}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A4356]/18 bg-white px-3.5 py-2 text-xs font-semibold text-[#2A4356] transition-colors hover:border-[#2A4356]/35 hover:bg-[#FAF7F0] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#D48822]" />
                Add Origin
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A4356] px-4 py-2 text-xs font-semibold text-[#FDFBF7] transition-colors duration-200 hover:bg-[#1e3242] disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Navigation className="h-3.5 w-3.5" />
                )}
                {loading ? "Calculating Road Times..." : "Find Fair Midpoint"}
              </button>
            </div>
          </form>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#C0392B]/25 bg-[#C0392B]/8 px-3.5 py-2.5 text-xs font-medium text-[#C0392B]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="mt-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#2E6F40]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#2E6F40]" />
                    Plotted on map
                  </span>
                  <span className="text-[#2A4356]/60">
                    Road-time balanced · Ranked by lowest travel-time spread
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    onClearMeetup?.();
                  }}
                  className="text-xs font-semibold text-[#2A4356]/70 underline underline-offset-2 transition-colors hover:text-[#C0392B] cursor-pointer"
                >
                  Clear Map Pins
                </button>
              </div>

              <div className="divide-y divide-[#2A4356]/10 overflow-hidden rounded-xl border border-[#2A4356]/12 bg-white">
                {(result.candidates || []).map((cand, idx) => (
                  <div
                    key={cand.id}
                    className={`p-4 text-xs ${idx === 0 ? "bg-[#FAF7F0]/75" : "bg-white"}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base font-bold text-[#2A4356]">
                            {cand.name}
                          </h3>
                          {idx === 0 && (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2E6F40]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#2E6F40]" />
                              Fairest Pick
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#2A4356]/70">
                          {cand.area} — {cand.note}
                        </p>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="font-bold text-[#2A4356]">Avg {cand.avg_eta_min} min</div>
                        <div className="text-[11px] font-semibold text-[#2E6F40]">
                          Spread: {cand.eta_spread_min} min
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[#2A4356]/8 pt-2.5 text-[11px] text-[#2A4356]/80">
                      {(cand.per_friend || []).map((pf, pIdx) => (
                        <span
                          key={pIdx}
                          className="inline-flex items-center gap-1.5 tabular-nums"
                        >
                          <Clock className="h-3 w-3 shrink-0 text-[#D48822]" />
                          <strong className="font-semibold text-[#2A4356]">{pf.name}</strong>
                          <span className="text-[#2A4356]/60">({pf.location}):</span>
                          <span className="font-semibold text-[#2A4356]">{pf.eta_min} min</span>
                          <span className="text-[#2A4356]/60">({pf.approx_km} km)</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SosEmergencyModal({
  open,
  onClose,
  roomCode = "LOCAL-DRAFT",
  memberName = "You",
  activeSos = null,
  liveLocation = null,
  originCoords = null,
  selectedOption = null,
  onBroadcastSos,
  onResolveSos,
  defaultCoords = { lat: 26.7271, lng: 88.3953 },
}) {
  const priorityLat = isCoord(activeSos?.lat, activeSos?.lng)
    ? Number(activeSos.lat)
    : isCoord(liveLocation?.lat, liveLocation?.lng)
    ? Number(liveLocation.lat)
    : isCoord(originCoords?.lat, originCoords?.lng)
    ? Number(originCoords.lat)
    : isCoord(selectedOption?.lat, selectedOption?.lng)
    ? Number(selectedOption.lat)
    : isCoord(defaultCoords?.lat, defaultCoords?.lng)
    ? Number(defaultCoords.lat)
    : 26.7271;

  const priorityLng = isCoord(activeSos?.lat, activeSos?.lng)
    ? Number(activeSos.lng)
    : isCoord(liveLocation?.lat, liveLocation?.lng)
    ? Number(liveLocation.lng)
    : isCoord(originCoords?.lat, originCoords?.lng)
    ? Number(originCoords.lng)
    : isCoord(selectedOption?.lat, selectedOption?.lng)
    ? Number(selectedOption.lng)
    : isCoord(defaultCoords?.lat, defaultCoords?.lng)
    ? Number(defaultCoords.lng)
    : 88.3953;

  const [contacts, setContacts] = useState([]);
  const [safetyPois, setSafetyPois] = useState(null);
  const [watching, setWatching] = useState(false);
  const [coords, setCoords] = useState({ lat: priorityLat, lng: priorityLng });
  const [statusMsg, setStatusMsg] = useState("");
  const [loadingPois, setLoadingPois] = useState(false);
  const watchIdRef = useRef(null);
  const lastPoiCoordsRef = useRef(null);
  const hasActiveSos = Boolean(activeSos);

  useEffect(() => {
    if (!watching && !hasActiveSos) {
      setCoords({ lat: priorityLat, lng: priorityLng });
    }
  }, [priorityLat, priorityLng, watching, hasActiveSos]);

  useEffect(() => {
    if (!hasActiveSos && watching) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setWatching(false);
    }
  }, [hasActiveSos, watching]);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;

    getEmergencyDirectory()
      .then((res) => {
        if (!cancelled) setContacts(res?.contacts || []);
      })
      .catch(() => {});

    lastPoiCoordsRef.current = { lat: priorityLat, lng: priorityLng };
    setLoadingPois(true);
    getNearbySafety(priorityLat, priorityLng)
      .then((res) => {
        if (!cancelled) setSafetyPois(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingPois(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, priorityLat, priorityLng]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  if (!open) return null;

  async function loadSafetyPois(lat, lng) {
    lastPoiCoordsRef.current = { lat, lng };
    setLoadingPois(true);
    try {
      const res = await getNearbySafety(lat, lng);
      setSafetyPois(res);
    } catch {
      // keep silent recovery
    } finally {
      setLoadingPois(false);
    }
  }

  function triggerLiveSos() {
    if (!navigator.geolocation) {
      triggerDemoSos();
      return;
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setWatching(true);
    setStatusMsg("Acquiring live GPS and sharing with group peers...");
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracy_m: Math.round(pos.coords.accuracy || 0),
        };
        setCoords(next);
        setStatusMsg(`Live GPS active in room ${roomCode} (${next.lat}, ${next.lng}).`);
        onBroadcastSos?.({
          member_name: memberName,
          lat: next.lat,
          lng: next.lng,
          accuracy_m: next.accuracy_m,
        });
        const prev = lastPoiCoordsRef.current;
        const movedSignificantly =
          !prev ||
          Math.abs(prev.lat - next.lat) > 0.004 ||
          Math.abs(prev.lng - next.lng) > 0.004;
        if (movedSignificantly) {
          loadSafetyPois(next.lat, next.lng);
        }
      },
      () => {
        setStatusMsg(
          "Device GPS unavailable or blocked. Shared active corridor coordinates instead."
        );
        triggerDemoSos();
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 8000 }
    );
  }

  function triggerDemoSos() {
    setWatching(true);
    const lat = priorityLat;
    const lng = priorityLng;
    setCoords({ lat, lng });
    setStatusMsg(`Shared corridor pin (${lat}, ${lng}) with room ${roomCode}.`);
    onBroadcastSos?.({ member_name: memberName, lat, lng, accuracy_m: 25 });
    loadSafetyPois(lat, lng);
  }

  function handleStopSos() {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setWatching(false);
    setStatusMsg("Marked safe and cleared SOS alert for group peers.");
    onResolveSos?.();
  }

  const displayLat = activeSos?.lat ?? coords.lat;
  const displayLng = activeSos?.lng ?? coords.lng;
  const sosText = `SOS from ${memberName} (Pothik Room ${roomCode}): Need assistance at https://maps.google.com/?q=${displayLat},${displayLng}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(sosText)}`;
  const smsHref = `sms:?body=${encodeURIComponent(sosText)}`;
  const isSosLive = Boolean(activeSos || watching);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#182632]/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Emergency and Group SOS"
    >
      <div className="pothik-modal-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#2A4356]/15 bg-[#FDFBF7] text-[#2A4356] shadow-[0_24px_54px_rgba(24,38,50,0.24)]">
        <div className="h-[3px] w-full shrink-0 bg-[#C0392B]" aria-hidden="true" />

        {/* Calm High-Clarity Header */}
        <div className="shrink-0 border-b border-[#2A4356]/10 px-6 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C0392B]/20 bg-[#C0392B]/8 text-[#C0392B]">
                <ShieldAlert className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold leading-tight text-[#2A4356]">
                  Emergency &amp; Group SOS
                </h2>
                <p className="mt-0.5 text-xs text-[#2A4356]/65">
                  Room:{" "}
                  <span className="font-semibold tabular-nums text-[#2A4356]">{roomCode}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close emergency and SOS dialog"
              className="rounded-lg p-1.5 text-[#2A4356]/55 transition-colors hover:bg-[#2A4356]/8 hover:text-[#2A4356] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Safety Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Primary Action Row */}
          <div className="rounded-xl border border-[#C0392B]/25 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              {!isSosLive ? (
                <>
                  <button
                    type="button"
                    onClick={triggerLiveSos}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#C0392B] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#A93226] cursor-pointer"
                  >
                    <Radio className="h-3.5 w-3.5" />
                    Share Live GPS with Group
                  </button>
                  <button
                    type="button"
                    onClick={triggerDemoSos}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A4356]/20 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#2A4356] transition-colors hover:border-[#2A4356]/40 hover:bg-[#FAF7F0] cursor-pointer"
                  >
                    Use Corridor GPS
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleStopSos}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#235631] cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Safe
                </button>
              )}

              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A4356]/18 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#2A4356] transition-colors hover:border-[#2A4356]/38 hover:bg-[#FAF7F0]"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#2E6F40]" />
                WhatsApp Location
              </a>
              <a
                href={smsHref}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A4356]/18 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#2A4356] transition-colors hover:border-[#2A4356]/38 hover:bg-[#FAF7F0]"
              >
                <PhoneCall className="h-3.5 w-3.5 text-[#D48822]" />
                SMS Location
              </a>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#2A4356]/10 pt-2.5 text-[11px] text-[#2A4356]/70">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <MapPin className="h-3.5 w-3.5 text-[#D48822]" />
                Coordinates: {displayLat}, {displayLng}
              </span>
              {isSosLive && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#C0392B]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C0392B]" />
                  Live Broadcast Active
                </span>
              )}
            </div>

            {statusMsg && (
              <p className="mt-2.5 rounded-lg border border-[#2A4356]/10 bg-[#FDFBF7] px-3 py-2 text-xs text-[#2A4356]">
                {statusMsg}
              </p>
            )}
            {activeSos && (
              <p className="mt-2 rounded-lg border border-[#C0392B]/20 bg-[#C0392B]/6 px-3 py-2 text-xs text-[#2A4356]">
                Active alert from <strong>{activeSos.member_name}</strong> at{" "}
                <span className="tabular-nums">
                  {activeSos.lat}, {activeSos.lng}
                </span>
                .
              </p>
            )}
          </div>

          {/* Helplines List */}
          <div>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#2A4356]">
                Emergency Helplines
              </h3>
              <span className="text-[11px] text-[#2A4356]/60">Tap any number to dial</span>
            </div>

            <div className="grid grid-cols-1 divide-y divide-[#2A4356]/10 overflow-hidden rounded-xl border border-[#2A4356]/12 bg-white sm:grid-cols-2 sm:divide-y-0">
              {contacts.map((c, idx) => (
                <a
                  key={`${c.service}-${c.number}`}
                  href={`tel:${c.number}`}
                  className={`flex items-center justify-between gap-3 px-4 py-3 text-xs transition-colors hover:bg-[#FAF7F0] ${
                    idx % 2 === 0 ? "sm:border-r sm:border-[#2A4356]/10" : ""
                  } ${idx >= 2 ? "sm:border-t sm:border-[#2A4356]/10" : ""}`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#2A4356]">{c.service}</div>
                    <div className="mt-0.5 text-[11px] text-[#2A4356]/60">{c.region}</div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 font-bold tabular-nums text-[#C0392B]">
                    <PhoneCall className="h-3.5 w-3.5" />
                    {c.number}
                  </span>
                </a>
              ))}
            </div>
          </div>

          {/* Nearby Hospitals, Police & Washrooms */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#2A4356]">
                Nearby Hospitals, Police &amp; Washrooms
              </h3>
              {loadingPois && <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#D48822]" />}
            </div>

            {safetyPois ? (
              <div className="grid grid-cols-1 divide-y divide-[#2A4356]/10 overflow-hidden rounded-xl border border-[#2A4356]/12 bg-white text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {[
                  {
                    title: "Hospitals",
                    icon: HeartPulse,
                    iconColor: "text-[#C0392B]",
                    list: safetyPois.hospitals || [],
                  },
                  {
                    title: "Police Posts",
                    icon: ShieldAlert,
                    iconColor: "text-[#2A4356]",
                    list: safetyPois.police || [],
                  },
                  {
                    title: "Clean Washrooms",
                    icon: MapPin,
                    iconColor: "text-[#2E6F40]",
                    list: safetyPois.toilets || [],
                  },
                ].map((col) => {
                  const ColIcon = col.icon;
                  return (
                    <div key={col.title} className="p-3.5">
                      <div className="mb-2.5 flex items-center gap-1.5 border-b border-[#2A4356]/10 pb-2 text-xs font-bold text-[#2A4356]">
                        <ColIcon className={`h-3.5 w-3.5 shrink-0 ${col.iconColor}`} />
                        <span>{col.title}</span>
                      </div>
                      <div className="divide-y divide-[#2A4356]/8">
                        {col.list.length === 0 ? (
                          <p className="py-2 text-[11px] text-[#2A4356]/55">
                            No listings within range.
                          </p>
                        ) : (
                          col.list.map((item, idx) => (
                            <div key={idx} className="py-2.5 first:pt-0 last:pb-0">
                              <div className="font-semibold leading-snug text-[#2A4356]">
                                {item.name}
                              </div>
                              <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-medium tabular-nums text-[#2A4356]/70">
                                  {item.distance_km} km
                                </span>
                                <a
                                  href={`https://maps.google.com/?q=${item.lat},${item.lng}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-semibold text-[#2A4356] underline underline-offset-2 transition-colors hover:text-[#D48822]"
                                >
                                  Directions
                                </a>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-[#2A4356]/12 bg-white px-4 py-4 text-xs text-[#2A4356]/60">
                Checking nearby hospitals, police posts, and washrooms...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
