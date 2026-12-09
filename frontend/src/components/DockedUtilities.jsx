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
  Mountain,
} from "lucide-react";
import { getEmergencyDirectory, getNearbySafety, solveFairMeetup } from "../api";

export function FairMeetupModal({ open, onClose, members = [], onMeetupComputed, onClearMeetup }) {
  const [mode, setMode] = useState("hangout");
  const [origins, setOrigins] = useState(() =>
    members.length >= 2
      ? members.map((m) => ({ name: m.name, location: m.origin || "Siliguri" }))
      : [
          { name: "Bratin", location: "Bagdogra" },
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2D3A]/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Multi-Origin Fair Meet-Up Solver"
    >
      <div className="pothik-modal-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-[#2A4356]/15 bg-[#FDFBF7] text-[#2A4356] shadow-[0_24px_60px_rgba(20,35,48,0.28)]">
        {/* Crafted Himalayan Midpoint Header */}
        <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-[#2A4356] via-[#22394A] to-[#1C382B] px-6 pt-5 pb-6 text-[#FDFBF7]">
          <svg
            viewBox="0 0 640 70"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-12 w-full opacity-20"
            aria-hidden="true"
          >
            <path
              d="M0,70 L90,32 L175,54 L275,18 L380,46 L485,20 L570,42 L640,26 L640,70 Z"
              fill="#FDFBF7"
            />
          </svg>

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/12">
                <Compass className="h-4 w-4 text-[#D48822]" />
              </span>
              <span className="text-xs font-semibold tracking-wide text-[#F5EFE4]/85">
                Crew Midpoint &amp; Rally Planner
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close fair meet-up dialog"
              className="rounded-full bg-white/10 p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h2 className="font-display relative z-10 mt-3 text-2xl font-bold leading-tight text-white">
            Multi-Origin Fair Meet-Up Solver
          </h2>
          <p className="relative z-10 mt-1 text-xs leading-relaxed text-[#FDFBF7]/75">
            Road-time midpoint optimization for hangouts or shared hill-trip rally pickups.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <form onSubmit={handleSolve} className="space-y-4">
            <div className="grid grid-cols-2 rounded-full border border-[#2A4356]/12 bg-[#F4EFE4] p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setMode("hangout")}
                className={`rounded-full py-2 transition-all duration-200 ${
                  mode === "hangout"
                    ? "bg-white text-[#2A4356] shadow-sm"
                    : "text-[#2A4356]/65 hover:text-[#2A4356]"
                }`}
              >
                Fair Hangout Cafes
              </button>
              <button
                type="button"
                onClick={() => setMode("rally")}
                className={`rounded-full py-2 transition-all duration-200 ${
                  mode === "rally"
                    ? "bg-white text-[#2A4356] shadow-sm"
                    : "text-[#2A4356]/65 hover:text-[#2A4356]"
                }`}
              >
                Trip Rally Pickup Hub
              </button>
            </div>

            <div className="space-y-2.5">
              {origins.map((row, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={row.name}
                    onChange={(e) => updateOrigin(idx, "name", e.target.value)}
                    placeholder="Friend name"
                    className="sm:col-span-5 rounded-xl border border-[#2A4356]/15 bg-[#FAF7F0] px-3 py-2 text-xs transition focus:border-[#D48822] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={row.location}
                    onChange={(e) => updateOrigin(idx, "location", e.target.value)}
                    placeholder="Starting town (e.g. Bagdogra, NJP, Kurseong)"
                    className="sm:col-span-6 rounded-xl border border-[#2A4356]/15 bg-[#FAF7F0] px-3 py-2 text-xs transition focus:border-[#D48822] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={origins.length <= 2}
                    onClick={() => removeFriendRow(idx)}
                    aria-label="Remove friend origin"
                    className="sm:col-span-1 flex items-center justify-center rounded-xl border border-[#C0392B]/20 bg-white py-2 text-[#C0392B] transition hover:bg-[#C0392B]/8 disabled:opacity-35"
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
                className="pothik-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#2A4356]"
              >
                <Plus className="h-3.5 w-3.5 text-[#D48822]" />
                Add Friend Origin
              </button>
              <button
                type="submit"
                disabled={loading}
                className="pothik-btn-primary inline-flex items-center gap-1.5 rounded-xl bg-[#2E6F40] px-4 py-2 text-xs font-bold text-white hover:bg-[#235631] disabled:opacity-60"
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
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#C0392B]/25 bg-[#C0392B]/10 p-3 text-xs font-medium text-[#C0392B]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="mt-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#2E6F40]">Plotted on Map</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#2E6F40]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#2E6F40]">
                    Road-time optimized
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[#2A4356]/70">Sorted by lowest travel-time disparity</span>
                  <button
                    type="button"
                    onClick={() => {
                      setResult(null);
                      onClearMeetup?.();
                    }}
                    className="pothik-btn-soft rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#2A4356] hover:text-[#C0392B]"
                  >
                    Clear Map Pins
                  </button>
                </div>
              </div>

              {(result.candidates || []).map((cand, idx) => (
                <div
                  key={cand.id}
                  className={`pothik-editorial-card rounded-2xl p-4 text-xs ${
                    idx === 0 ? "ring-1 ring-[#2E6F40]/60 border-[#2E6F40]/45" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-[#2A4356]">
                          {cand.name}
                        </h3>
                        {idx === 0 && (
                          <span className="rounded-full bg-[#2E6F40] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                            Fairest Pick
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#2A4356]/70">
                        {cand.area} — {cand.note}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[#2A4356]">Avg {cand.avg_eta_min} min</div>
                      <div className="text-[11px] font-semibold text-[#2E6F40]">
                        Spread: {cand.eta_spread_min} min
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {(cand.per_friend || []).map((pf, pIdx) => (
                      <span
                        key={pIdx}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A4356]/12 bg-[#FAF7F0] px-2.5 py-1 text-[11px]"
                      >
                        <Clock className="h-3 w-3 text-[#D48822]" />
                        <strong>{pf.name}</strong> ({pf.location}): {pf.eta_min} min ({pf.approx_km} km)
                      </span>
                    ))}
                  </div>
                </div>
              ))}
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
    setStatusMsg("Acquiring live GPS and broadcasting to room peers...");
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracy_m: Math.round(pos.coords.accuracy || 0),
        };
        setCoords(next);
        setStatusMsg(`Live GPS broadcasting to room ${roomCode} (${next.lat}, ${next.lng}).`);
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
          "Browser GPS unavailable or restricted. Broadcasted active corridor coordinates instead."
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
    setStatusMsg(`Broadcasted SOS pin (${lat}, ${lng}) to room ${roomCode}.`);
    onBroadcastSos?.({ member_name: memberName, lat, lng, accuracy_m: 25 });
    loadSafetyPois(lat, lng);
  }

  function handleStopSos() {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setWatching(false);
    setStatusMsg("SOS cleared for all connected room peers.");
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2D3A]/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Group SOS and Mountain Safety"
    >
      <div className="pothik-modal-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-[#2A4356]/15 bg-[#FDFBF7] text-[#2A4356] shadow-[0_24px_60px_rgba(20,35,48,0.28)]">
        {/* Himalayan Alpine Safety & Rescue Header */}
        <div className="relative shrink-0 overflow-hidden bg-gradient-to-r from-[#2A4356] via-[#5A2A2E] to-[#992D22] px-6 pt-5 pb-7 text-[#FDFBF7]">
          <svg
            viewBox="0 0 640 80"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 w-full opacity-20"
            aria-hidden="true"
          >
            <path
              d="M0,80 L85,34 L175,60 L285,18 L395,52 L505,22 L595,46 L640,30 L640,80 Z"
              fill="#FDFBF7"
            />
            <path
              d="M0,80 L125,48 L225,68 L345,34 L455,62 L560,38 L640,56 L640,80 Z"
              fill="#F5EFE4"
              opacity="0.55"
            />
          </svg>

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/12">
                <ShieldAlert className="h-4 w-4 text-[#F5EFE4]" />
              </span>
              <span className="text-xs font-semibold tracking-wide text-[#F5EFE4]/90">
                Alpine Safety &amp; Rescue Console
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#FDFBF7]">
                <Mountain className="h-3 w-3 text-[#D48822]" />
                Room {roomCode}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close safety console"
              className="rounded-full bg-white/10 p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h2 className="font-display relative z-10 mt-3.5 text-2xl font-bold leading-tight text-white">
            Group SOS &amp; Mountain Safety
          </h2>
          <p className="relative z-10 mt-1 text-xs leading-relaxed text-[#FDFBF7]/80">
            Instant live GPS broadcast to your group room, verified hill helplines, and nearby care stops.
          </p>
        </div>

        {/* Scrollable Safety Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Broadcast Action Strip */}
          <div className="rounded-2xl border border-[#2A4356]/12 bg-[#FAF7F0] p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2.5">
              {!isSosLive ? (
                <>
                  <button
                    type="button"
                    onClick={triggerLiveSos}
                    className="pothik-btn-primary inline-flex items-center gap-1.5 rounded-xl bg-[#992D22] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#7D231A]"
                  >
                    <Radio className="h-4 w-4" />
                    Activate Live Auto-SOS
                  </button>
                  <button
                    type="button"
                    onClick={triggerDemoSos}
                    className="pothik-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#992D22]"
                  >
                    Test Corridor Broadcast
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleStopSos}
                  className="pothik-btn-primary inline-flex items-center gap-1.5 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#235631]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Mark Safe &amp; Clear SOS
                </button>
              )}

              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="pothik-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#2A4356]"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#2E6F40]" />
                Share GPS on WhatsApp
              </a>
              <a
                href={smsHref}
                className="pothik-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#2A4356]"
              >
                <PhoneCall className="h-3.5 w-3.5 text-[#D48822]" />
                SMS GPS
              </a>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#2A4356]/10 pt-2.5 text-[11px] text-[#2A4356]/75">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#D48822]" />
                Coordinates: {displayLat}, {displayLng}
              </span>
              {isSosLive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#992D22]/10 px-2.5 py-0.5 font-semibold text-[#992D22]">
                  Live Broadcast Active
                </span>
              )}
            </div>

            {statusMsg && (
              <p className="mt-2 rounded-xl border border-[#2A4356]/10 bg-white px-3 py-2 text-xs font-medium text-[#2A4356]">
                {statusMsg}
              </p>
            )}
            {activeSos && (
              <p className="mt-2 rounded-xl border border-[#992D22]/20 bg-[#992D22]/8 px-3 py-2 text-xs text-[#2A4356]">
                Active alert from <strong>{activeSos.member_name}</strong> at {activeSos.lat},{" "}
                {activeSos.lng}.
              </p>
            )}
          </div>

          {/* Tap-to-Dial Helplines */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#2A4356]">
                Verified Emergency Numbers (Tap to Dial)
              </h3>
              <span className="text-[11px] text-[#2A4356]/65">
                Direct regional rescue &amp; police lines
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {contacts.map((c) => (
                <a
                  key={`${c.service}-${c.number}`}
                  href={`tel:${c.number}`}
                  className="pothik-editorial-card flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#2A4356]">{c.service}</div>
                    <div className="text-[11px] text-[#2A4356]/65">{c.region}</div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#992D22]/10 px-2.5 py-1 font-bold text-[#992D22]">
                    <PhoneCall className="h-3 w-3" />
                    {c.number}
                  </span>
                </a>
              ))}
            </div>
          </div>

          {/* Nearby Hospitals, Police & Clean Washrooms */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#2A4356]">
                Nearby Hospitals, Police &amp; Clean Washrooms
              </h3>
              <div className="flex items-center gap-2">
                {loadingPois && <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#D48822]" />}
                {safetyPois && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#2E6F40]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#2E6F40]">
                    Nearby Verified Care
                  </span>
                )}
              </div>
            </div>

            {safetyPois && (
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                {[
                  {
                    title: "Hospitals",
                    icon: HeartPulse,
                    iconColor: "text-[#992D22]",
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
                    <div
                      key={col.title}
                      className="rounded-2xl border border-[#2A4356]/12 bg-[#FAF7F0] p-3.5"
                    >
                      <div className="mb-2.5 flex items-center gap-1.5 font-bold text-[#2A4356]">
                        <ColIcon className={`h-3.5 w-3.5 ${col.iconColor}`} />
                        <span>{col.title}</span>
                      </div>
                      <div className="space-y-2">
                        {col.list.length === 0 ? (
                          <div className="rounded-xl border border-[#2A4356]/10 bg-white p-2.5 text-[11px] text-[#2A4356]/60">
                            No listings within range.
                          </div>
                        ) : (
                          col.list.map((item, idx) => (
                            <div
                              key={idx}
                              className="pothik-editorial-card rounded-xl p-2.5"
                            >
                              <div className="font-semibold text-[#2A4356]">{item.name}</div>
                              <div className="mt-1 inline-block rounded-full bg-[#2E6F40]/10 px-2 py-0.5 text-[10px] font-semibold text-[#2E6F40]">
                                {item.distance_km} km away
                              </div>
                              <div>
                                <a
                                  href={`https://maps.google.com/?q=${item.lat},${item.lng}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#D48822] transition hover:underline"
                                >
                                  Open Directions <ExternalLink className="h-2.5 w-2.5" />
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
