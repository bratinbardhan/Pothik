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

const FILTER_PILLS = [
  { id: "ALL", label: "All" },
  { id: "Nearby Quick", label: "Nearby Quick" },
  { id: "Weekend Hot", label: "Weekend Hot" },
  { id: "Calm Pick", label: "Calm Picks" },
];

export default function HotPicksStrip({
  origin = "Siliguri",
  roomCode = "LOCAL-DRAFT",
  selectedDestinationName = "",
  onPickDestination,
}) {
  const [picks, setPicks] = useState([]);
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recordingId, setRecordingId] = useState("");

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

  async function handlePlanSpot(pick) {
    setRecordingId(pick.destination_id || pick.destination_name);
    let updatedCount = Number(pick.active_plans_count || 0) + 1;
    try {
      const res = await recordTrendingPick({
        destination_id: pick.destination_id || "",
        destination_name: pick.destination_name,
        origin,
        room_code: roomCode || "LOCAL-DRAFT",
      });
      if (typeof res?.active_plans_count === "number") {
        updatedCount = res.active_plans_count;
      }
    } catch {
      // Proceed with local selection even if telemetry write fails transiently.
    } finally {
      setRecordingId("");
    }

    setPicks((prev) =>
      prev.map((item) =>
        item.destination_name === pick.destination_name
          ? { ...item, active_plans_count: updatedCount }
          : item
      )
    );
    onPickDestination?.({ ...pick, active_plans_count: updatedCount });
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
    <div className="rounded-xl border border-[#2A4356]/15 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-[#D48822]" />
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#2A4356]">
            Hot Picks &amp; Nearby Travel Pulse
          </h2>
        </div>
        <span className="rounded-full bg-[#FDFBF7] px-2.5 py-0.5 text-[11px] font-medium text-[#2A4356]/75 border border-[#2A4356]/15">
          Near {origin}
        </span>
      </div>

      <p className="mt-1 text-xs text-[#2A4356]/70">
        Ranked from active Pothik trip plans and regional hill-corridor rush windows.
      </p>

      {/* Filter Pills */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {FILTER_PILLS.map((pill) => {
          const isActive = activeFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setActiveFilter(pill.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                isActive
                  ? "bg-[#2A4356] text-[#FDFBF7]"
                  : "border border-[#2A4356]/15 bg-[#FDFBF7] text-[#2A4356] hover:border-[#D48822]"
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#FDFBF7] p-3 text-xs text-[#2A4356]/70">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#D48822]" />
          <span>Loading trending North Bengal and Sikkim spots...</span>
        </div>
      )}

      {!loading && error && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#C0392B]/25 bg-[#C0392B]/10 p-3 text-xs text-[#C0392B]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && filteredPicks.length === 0 && (
        <div className="mt-3 rounded-lg border border-dashed border-[#2A4356]/20 bg-[#FDFBF7] p-4 text-center text-xs text-[#2A4356]/70">
          No destinations matched this filter yet. Switch back to All to see every regional pick.
        </div>
      )}

      {!loading && !error && filteredPicks.length > 0 && (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filteredPicks.slice(0, 6).map((pick) => {
            const isSelected =
              selectedDestinationName &&
              selectedDestinationName.toLowerCase() === pick.destination_name.toLowerCase();
            const isCalmOrQuick = pick.pulse_tag === "Calm Pick" || pick.pulse_tag === "Nearby Quick";
            const isHighRush = String(pick.rush_level || "").toLowerCase().includes("high");
            const isBusy = recordingId === (pick.destination_id || pick.destination_name);

            return (
              <div
                key={pick.destination_id || pick.destination_name}
                className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                  isSelected
                    ? "border-[#D48822] bg-[#D48822]/5 ring-1 ring-[#D48822]"
                    : "border-[#2A4356]/15 bg-[#FDFBF7] hover:border-[#2A4356]/35"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D48822]" />
                      <h3 className="text-sm font-bold text-[#2A4356]">{pick.destination_name}</h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isCalmOrQuick
                          ? "bg-[#2E6F40]/15 text-[#2E6F40]"
                          : "bg-[#D48822]/20 text-[#2A4356]"
                      }`}
                    >
                      {pick.pulse_tag}
                    </span>
                  </div>

                  <p className="mt-0.5 text-[11px] text-[#2A4356]/70">
                    {pick.region}
                    {pick.elevation_m ? ` | ${pick.elevation_m} m` : ""}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#2A4356]">
                      <Users className="h-3 w-3 text-[#D48822]" />
                      {pick.active_plans_count} active plans in Pothik
                    </span>
                    <span className={isHighRush ? "font-semibold text-[#C0392B]" : "font-medium text-[#2E6F40]"}>
                      Rush: {pick.rush_level}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#2A4356]/80">
                    {pick.why_trending}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#2A4356]/10 pt-2.5">
                  <div className="text-[11px] font-semibold text-[#2A4356]">
                    ~INR {Number(pick.approx_per_person_day_inr || 0).toLocaleString("en-IN")} / pax / day
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handlePlanSpot(pick)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-60 ${
                      isSelected
                        ? "bg-[#2E6F40] text-[#FDFBF7]"
                        : "bg-[#2A4356] text-[#FDFBF7] hover:bg-[#1f3342]"
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" />
                        Active Spot
                      </>
                    ) : (
                      <>
                        <Navigation className="h-3 w-3 text-[#D48822]" />
                        {isBusy ? "Saving..." : "Plan This Spot"}
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
