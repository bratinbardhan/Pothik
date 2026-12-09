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
} from "lucide-react";
import { getEmergencyDirectory, getNearbySafety, solveFairMeetup } from "../api";

export function FairMeetupModal({ open, onClose, members = [], onMeetupComputed, onClearMeetup }) {
  const [mode, setMode] = useState("hangout");
  const [origins, setOrigins] = useState(() =>
    members.length >= 2
      ? members.map((m) => ({ name: m.name, location: m.origin || "Siliguri" }))
      : [
          { name: "You", location: "Bagdogra" },
          { name: "Friend 1", location: "NJP" },
          { name: "Friend 2", location: "Salugara" },
        ]
  );
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (Array.isArray(members) && members.length >= 2) {
      setOrigins(members.map((m) => ({ name: m.name, location: m.origin || "Siliguri" })));
    }
  }, [members]);

  if (!open) return null;

  function updateOrigin(idx, field, val) {
    setOrigins((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  }

  function addFriendRow() {
    setOrigins((prev) => [...prev, { name: `Friend ${prev.length + 1}`, location: "Siliguri" }]);
  }

  function removeFriendRow(idx) {
    if (origins.length <= 2) return;
    setOrigins((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSolve(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await solveFairMeetup({ origins, mode });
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
            <div className="space-y-2.5">
              <div className="hidden grid-cols-12 gap-2 px-1 text-[11px] font-semibold text-[#2A4356]/60 sm:grid">
                <span className="col-span-5">Traveler</span>
                <span className="col-span-6">Starting town</span>
                <span className="col-span-1" />
              </div>
              {origins.map((row, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={row.name}
                    onChange={(e) => updateOrigin(idx, "name", e.target.value)}
                    placeholder="Traveler name"
                    aria-label={`Traveler ${idx + 1} name`}
                    className="sm:col-span-5 rounded-xl border border-[#2A4356]/18 bg-white px-3 py-2 text-xs text-[#2A4356] transition-colors focus:border-[#2A4356] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={row.location}
                    onChange={(e) => updateOrigin(idx, "location", e.target.value)}
                    placeholder="Starting town (e.g. Bagdogra, NJP, Kurseong)"
                    aria-label={`Traveler ${idx + 1} starting town`}
                    className="sm:col-span-6 rounded-xl border border-[#2A4356]/18 bg-white px-3 py-2 text-xs text-[#2A4356] transition-colors focus:border-[#2A4356] focus:outline-none"
                  />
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
              ))}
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
                  <span className="text-[#2A4356]/60">Ranked by lowest travel-time spread</span>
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
  onBroadcastSos,
  onResolveSos,
  defaultCoords = { lat: 26.7271, lng: 88.3953 },
}) {
  const [contacts, setContacts] = useState([]);
  const [safetyPois, setSafetyPois] = useState(null);
  const [watching, setWatching] = useState(false);
  const [coords, setCoords] = useState(defaultCoords);
  const [statusMsg, setStatusMsg] = useState("");
  const [loadingPois, setLoadingPois] = useState(false);
  const watchIdRef = useRef(null);
  const lastPoiCoordsRef = useRef(null);

  useEffect(() => {
    if (
      !watching &&
      !activeSos &&
      Number.isFinite(Number(defaultCoords?.lat)) &&
      Number.isFinite(Number(defaultCoords?.lng))
    ) {
      setCoords({
        lat: Number(defaultCoords.lat),
        lng: Number(defaultCoords.lng),
      });
    }
  }, [defaultCoords?.lat, defaultCoords?.lng, watching, activeSos]);

  useEffect(() => {
    if (!activeSos && watching) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setWatching(false);
    }
  }, [activeSos, watching]);

  useEffect(() => {
    if (!open) return;
    getEmergencyDirectory()
      .then((res) => setContacts(res?.contacts || []))
      .catch(() => {});
    const targetLat = activeSos?.lat ?? defaultCoords?.lat ?? coords.lat;
    const targetLng = activeSos?.lng ?? defaultCoords?.lng ?? coords.lng;
    loadSafetyPois(targetLat, targetLng);
  }, [open, activeSos?.lat, activeSos?.lng, defaultCoords?.lat, defaultCoords?.lng]);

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
    const lat = Number(defaultCoords.lat || 26.7271);
    const lng = Number(defaultCoords.lng || 88.3953);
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
