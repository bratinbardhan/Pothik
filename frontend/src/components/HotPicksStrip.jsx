import React, { useEffect, useState } from "react";
import {
  TrendingUp,
  MapPin,
  Users,
  Navigation,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { getTrendingPicks, recordTrendingPick } from "../api";
import { usePreferences } from "../context/PreferencesContext";

const FILTER_PILLS = [
  { id: "ALL", label: "All" },
  { id: "Nearby Quick", label: "Nearby Quick" },
  { id: "Weekend Hot", label: "Weekend Hot" },
  { id: "Calm Pick", label: "Calm Picks" },
];

function getSpotCoverPhoto(pick) {
  const key = `${pick?.destination_name || ""} ${pick?.region || ""}`.toLowerCase();
  if (key.includes("darjeeling")) {
    return "https://images.unsplash.com/photo-1582650625119-3a31f8fa2699?auto=format&fit=crop&w=900&q=80";
  }
  if (key.includes("kurseong") || key.includes("tea")) {
    return "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=900&q=80";
  }
  if (key.includes("gangtok")) {
    return "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=900&q=80";
  }
  if (key.includes("pelling") || key.includes("sikkim") || key.includes("namchi")) {
    return "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=900&q=80";
  }
  if (key.includes("mirik") || key.includes("lake")) {
    return "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80";
  }
  if (key.includes("lataguri") || key.includes("dooars") || key.includes("forest")) {
    return "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=900&q=80";
  }
  if (key.includes("kalimpong")) {
    return "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80";
  }
  if (key.includes("lava") || key.includes("rishyap") || key.includes("rishop")) {
    return "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=80";
  }
  return "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=80";
}

export default function HotPicksStrip({
  origin = "Siliguri",
  roomCode = "LOCAL-DRAFT",
  selectedDestinationName = "",
  onPlanSpot,
  onPickDestination,
}) {
  const { formatMoney } = usePreferences();
  const [picks, setPicks] = useState([]);
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [failedImages, setFailedImages] = useState({});

  useEffect(() => {
    let active = true;
    async function loadPicks() {
      setLoading(true);
      setError("");
      try {
        const res = await getTrendingPicks(origin);
        if (active) setPicks(res?.picks || []);
      } catch (err) {
        if (active) setError(err.message || "Could not load nearby hot picks.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadPicks();
    return () => {
      active = false;
    };
  }, [origin]);

  function handleClickPlan(pick) {
    const updatedCount = Number(pick.active_plans_count || 0) + 1;
    const updatedPick = { ...pick, active_plans_count: updatedCount };

    setPicks((prev) =>
      prev.map((item) =>
        item.destination_name === pick.destination_name
          ? { ...item, active_plans_count: updatedCount }
          : item
      )
    );

    if (onPlanSpot) {
      onPlanSpot(updatedPick);
      return;
    }

    try {
      Promise.resolve(
        recordTrendingPick({
          destination_id: pick.destination_id || "",
          destination_name: pick.destination_name,
          origin,
          room_code: roomCode || "LOCAL-DRAFT",
        })
      ).catch(() => {});
    } catch {
      // Keep selection functional when offline
    }
    onPickDestination?.(updatedPick);
  }

  const filteredPicks =
    activeFilter === "ALL"
      ? picks
      : picks.filter(
          (p) =>
            p.pulse_tag === activeFilter ||
            (Array.isArray(p.tags) && p.tags.includes(activeFilter))
        );

  return (
    <section className="rounded-2xl border border-[#2A4356]/15 bg-white p-5 sm:p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-[#D48822]" />
            <h2 className="text-lg font-bold tracking-tight text-[#2A4356]">
              Places to Consider &amp; Hot Picks
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#2A4356]/70">
            Curated North Bengal, Dooars, and Sikkim getaways ranked by recent traveler demand and hill road conditions.
          </p>
        </div>
        <span className="rounded-full border border-[#2A4356]/15 bg-[#FDFBF7] px-3 py-1 text-xs font-semibold text-[#2A4356]/80">
          Near {origin}
        </span>
      </div>

      {/* Filter Pills */}
      <div className="mt-4 flex flex-wrap gap-2">
        {FILTER_PILLS.map((pill) => {
          const isActive = activeFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setActiveFilter(pill.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? "bg-[#2A4356] text-[#FDFBF7] shadow-sm"
                  : "border border-[#2A4356]/15 bg-[#FDFBF7] text-[#2A4356] hover:border-[#D48822]"
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#FDFBF7] p-4 text-xs text-[#2A4356]/70">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#D48822]" />
          <span>Loading trending North Bengal and Sikkim spots...</span>
        </div>
      )}

      {!loading && error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#C0392B]/25 bg-[#C0392B]/10 p-4 text-xs text-[#C0392B]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && filteredPicks.length === 0 && (
        <div className="mt-4 rounded-xl border border-dashed border-[#2A4356]/20 bg-[#FDFBF7] p-6 text-center text-xs text-[#2A4356]/70">
          No destinations matched this filter yet. Switch back to All to see every regional pick.
        </div>
      )}

      {!loading && !error && filteredPicks.length > 0 && (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5">
          {filteredPicks.slice(0, 6).map((pick) => {
            const keyId = pick.destination_id || pick.destination_name;
            const isSelected =
              selectedDestinationName &&
              selectedDestinationName.toLowerCase() === pick.destination_name.toLowerCase();
            const isCalmOrQuick =
              pick.pulse_tag === "Calm Pick" || pick.pulse_tag === "Nearby Quick";
            const isHighRush = String(pick.rush_level || "").toLowerCase().includes("high");
            const coverUrl = getSpotCoverPhoto(pick);
            const imgFailed = Boolean(failedImages[keyId]);

            return (
              <article
                key={keyId}
                className={`pothik-card-lift group flex flex-col justify-between overflow-hidden rounded-2xl border transition ${
                  isSelected
                    ? "border-[#D48822] bg-[#FDFBF7] ring-1 ring-[#D48822] shadow-sm"
                    : "border-[#2A4356]/15 bg-[#FDFBF7] hover:border-[#2A4356]/35 hover:shadow-md"
                }`}
              >
                <div>
                  <div className="relative h-36 w-full overflow-hidden bg-gradient-to-br from-[#2A4356] via-[#223849] to-[#172633]">
                    {!imgFailed && (
                      <img
                        src={coverUrl}
                        alt={pick.destination_name}
                        loading="lazy"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [keyId]: true }))
                        }
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#182A38]/75 via-[#182A38]/20 to-transparent" />
                    <span
                      className={`absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-[#FDFBF7] shadow-sm ${
                        isCalmOrQuick ? "bg-[#2E6F40]" : "bg-[#D48822]"
                      }`}
                    >
                      {pick.pulse_tag}
                    </span>
                    {isSelected && (
                      <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#2E6F40] shadow-sm">
                        <CheckCircle2 className="h-3 w-3" />
                        Selected
                      </span>
                    )}
                  </div>

                  <div className="p-4 pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D48822]" />
                          <h3 className="text-base font-bold tracking-tight text-[#2A4356]">
                            {pick.destination_name}
                          </h3>
                        </div>
                        <p className="mt-0.5 text-xs font-medium text-[#2A4356]/65">
                          {pick.region}
                          {pick.elevation_m ? ` · ${pick.elevation_m} m` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-[#2A4356]">
                        ~{formatMoney(pick.approx_per_person_day_inr || 0)}
                        <span className="block text-right text-[10px] font-normal text-[#2A4356]/60">
                          / pax / day
                        </span>
                      </span>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-[#2A4356]/80">
                      {pick.why_trending}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#2A4356]">
                        <Users className="h-3.5 w-3.5 text-[#D48822]" />
                        {pick.active_plans_count} active plans
                      </span>
                      <span
                        className={
                          isHighRush ? "font-semibold text-[#C0392B]" : "font-semibold text-[#2E6F40]"
                        }
                      >
                        Rush: {pick.rush_level}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-1">
                  <button
                    type="button"
                    onClick={() => handleClickPlan(pick)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-xs font-bold text-[#FDFBF7] shadow-sm transition hover:bg-[#235631] cursor-pointer"
                  >
                    <Navigation className="h-3.5 w-3.5 text-[#FDFBF7]" />
                    Plan This Spot
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
