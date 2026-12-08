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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A4356]/55 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#2A4356]/20 bg-[#FDFBF7] p-5 text-[#2A4356] shadow-xl">
        <div className="flex items-center justify-between border-b border-[#2A4356]/15 pb-3">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-[#D48822]" />
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide">
                Multi-Origin Fair Meet-Up Solver
              </h2>
              <p className="text-[11px] text-[#2A4356]/70">
                Road-time midpoint optimization for hangouts or shared hill-trip rally pickups.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#2A4356]/70 hover:bg-[#2A4356]/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSolve} className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode("hangout")}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                mode === "hangout"
                  ? "bg-[#2A4356] text-[#FDFBF7]"
                  : "border border-[#2A4356]/20 bg-white text-[#2A4356]"
              }`}
            >
              Fair Hangout Cafes
            </button>
            <button
              type="button"
              onClick={() => setMode("rally")}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                mode === "rally"
                  ? "bg-[#2A4356] text-[#FDFBF7]"
                  : "border border-[#2A4356]/20 bg-white text-[#2A4356]"
              }`}
            >
              Trip Rally Pickup Hub
            </button>
          </div>

          <div className="space-y-2">
            {origins.map((row, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  value={row.name}
                  onChange={(e) => updateOrigin(idx, "name", e.target.value)}
                  placeholder="Friend name"
                  className="sm:col-span-5 rounded-lg border border-[#2A4356]/20 bg-white px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={row.location}
                  onChange={(e) => updateOrigin(idx, "location", e.target.value)}
                  placeholder="Starting town (e.g. Bagdogra, NJP, Kurseong)"
                  className="sm:col-span-6 rounded-lg border border-[#2A4356]/20 bg-white px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={origins.length <= 2}
                  onClick={() => removeFriendRow(idx)}
                  className="sm:col-span-1 flex items-center justify-center rounded-lg border border-[#C0392B]/25 bg-white py-1.5 text-[#C0392B] disabled:opacity-35"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={addFriendRow}
              className="inline-flex items-center gap-1 rounded-lg border border-[#2A4356]/20 bg-white px-3 py-1.5 text-xs font-semibold hover:border-[#D48822]"
            >
              <Plus className="h-3.5 w-3.5 text-[#D48822]" />
              Add Friend Origin
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D48822] px-4 py-2 text-xs font-semibold text-[#FDFBF7] hover:bg-[#b97319] disabled:opacity-60"
            >
              {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Navigation className="h-3.5 w-3.5" />}
              {loading ? "Calculating Road Times..." : "Find Fair Midpoint"}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#C0392B]/30 bg-[#C0392B]/10 p-3 text-xs text-[#C0392B]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#2E6F40]">
                Plotted on Map ({result.matrix_source})
              </span>
              <div className="flex items-center gap-3">
                <span className="text-[#2A4356]/70">Sorted by lowest travel-time disparity</span>
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    onClearMeetup?.();
                  }}
                  className="rounded border border-[#2A4356]/20 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#2A4356] hover:border-[#C0392B] hover:text-[#C0392B]"
                >
                  Clear Map Pins
                </button>
              </div>
            </div>

            {(result.candidates || []).map((cand, idx) => (
              <div
                key={cand.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  idx === 0
                    ? "border-[#2E6F40] bg-[#2E6F40]/5 ring-1 ring-[#2E6F40]"
                    : "border-[#2A4356]/15 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[#2A4356]">{cand.name}</h3>
                      {idx === 0 && (
                        <span className="rounded-full bg-[#2E6F40] px-2 py-0.5 text-[10px] font-semibold text-white">
                          Fairest Pick
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#2A4356]/70">{cand.area} — {cand.note}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#2A4356]">Avg {cand.avg_eta_min} min</div>
                    <div className="text-[11px] text-[#2E6F40]">Spread: {cand.eta_spread_min} min</div>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(cand.per_friend || []).map((pf, pIdx) => (
                    <span
                      key={pIdx}
                      className="inline-flex items-center gap-1 rounded-md border border-[#2A4356]/15 bg-[#FDFBF7] px-2 py-1 text-[11px]"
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
    if (!watching && !activeSos && Number.isFinite(Number(defaultCoords?.lat)) && Number.isFinite(Number(defaultCoords?.lng))) {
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
      // keep silent fallback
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
        setStatusMsg("Browser GPS denied or HTTP-restricted. Broadcasted active corridor coordinates instead.");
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A4356]/60 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-[#C0392B]/50 bg-[#FDFBF7] p-5 text-[#2A4356] shadow-xl">
        <div className="flex items-center justify-between border-b border-[#C0392B]/20 pb-3">
          <div className="flex items-center gap-2 text-[#C0392B]">
            <ShieldAlert className="h-5 w-5" />
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide">
                Auto-Broadcast Group SOS &amp; Safety Essentials
              </h2>
              <p className="text-[11px] text-[#2A4356]/75">
                Room: {roomCode} | Instant GPS broadcast + hospitals, police &amp; clean washrooms
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#2A4356]/70 hover:bg-[#2A4356]/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-[#C0392B]/30 bg-[#C0392B]/5 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {!activeSos && !watching ? (
              <>
                <button
                  type="button"
                  onClick={triggerLiveSos}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C0392B] px-4 py-2 text-xs font-bold text-white hover:bg-[#a33024]"
                >
                  <Radio className="h-4 w-4" />
                  Activate Live Auto-SOS
                </button>
                <button
                  type="button"
                  onClick={triggerDemoSos}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#C0392B]/40 bg-white px-3 py-2 text-xs font-semibold text-[#C0392B] hover:bg-[#C0392B]/10"
                >
                  Test Broadcast (Corridor GPS)
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleStopSos}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E6F40] px-4 py-2 text-xs font-bold text-white hover:bg-[#235631]"
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark Safe &amp; Clear SOS
              </button>
            )}

            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A4356]/25 bg-white px-3 py-2 text-xs font-semibold text-[#2A4356] hover:border-[#D48822]"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#2E6F40]" />
              Share GPS on WhatsApp
            </a>
            <a
              href={smsHref}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A4356]/25 bg-white px-3 py-2 text-xs font-semibold text-[#2A4356] hover:border-[#D48822]"
            >
              <PhoneCall className="h-3.5 w-3.5 text-[#D48822]" />
              SMS GPS
            </a>
          </div>

          {statusMsg && <p className="mt-2.5 text-xs font-medium text-[#C0392B]">{statusMsg}</p>}
          {activeSos && (
            <p className="mt-1 text-xs text-[#2A4356]">
              Active alert from <strong>{activeSos.member_name}</strong> at {activeSos.lat}, {activeSos.lng}.
            </p>
          )}
        </div>

        <div className="mt-4">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#2A4356]">
            Verified Emergency Numbers (Tap to Dial)
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {contacts.map((c) => (
              <a
                key={`${c.service}-${c.number}`}
                href={`tel:${c.number}`}
                className="flex items-center justify-between rounded-lg border border-[#2A4356]/15 bg-white px-3 py-2 text-xs transition hover:border-[#C0392B]"
              >
                <div>
                  <div className="font-semibold text-[#2A4356]">{c.service}</div>
                  <div className="text-[11px] text-[#2A4356]/65">{c.region}</div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#C0392B]/10 px-2 py-1 font-bold text-[#C0392B]">
                  <PhoneCall className="h-3 w-3" />
                  {c.number}
                </span>
              </a>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#2A4356]">
              Nearby Hospitals, Police &amp; Clean Washrooms
            </h3>
            {loadingPois ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#D48822]" />
            ) : (
              safetyPois?.source && (
                <span className="text-[11px] text-[#2A4356]/65">{safetyPois.source}</span>
              )
            )}
          </div>

          {safetyPois && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              {[
                { title: "Hospitals", list: safetyPois.hospitals || [] },
                { title: "Police Posts", list: safetyPois.police || [] },
                { title: "Clean Washrooms", list: safetyPois.toilets || [] },
              ].map((col) => (
                <div key={col.title} className="rounded-xl border border-[#2A4356]/15 bg-white p-3">
                  <div className="mb-2 font-bold text-[#2A4356]">{col.title}</div>
                  <div className="space-y-2">
                    {col.list.map((item, idx) => (
                      <div key={idx} className="rounded-md bg-[#FDFBF7] p-2 border border-[#2A4356]/10">
                        <div className="font-semibold">{item.name}</div>
                        <div className="text-[11px] text-[#2E6F40]">{item.distance_km} km away</div>
                        <a
                          href={`https://maps.google.com/?q=${item.lat},${item.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#D48822] hover:underline"
                        >
                          Open Directions <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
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
