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

const IMAGE_PEAKS =
  "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=900&q=80";
const IMAGE_TEA_ESTATES =
  "https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?auto=format&fit=crop&w=900&q=80";
const IMAGE_MOUNTAIN_ROADS =
  "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80";
const IMAGE_DOOARS_FOREST =
  "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=900&q=80";

function getSpotTheme(pick) {
  const key = `${pick?.destination_name || ""} ${pick?.region || ""}`.toLowerCase();

  if (
    key.includes("lataguri") ||
    key.includes("dooars") ||
    key.includes("gorumara") ||
    key.includes("forest") ||
    key.includes("chapramari") ||
    key.includes("murti")
  ) {
    return {
      themeId: "dooars",
      coverUrl: IMAGE_DOOARS_FOREST,
      imagePos: "object-center",
      backdropClass: "from-[#0D2E1E] via-[#1B4B32] to-[#2E6F40]",
      washClass: "from-[#0B2619]/88 via-[#18482F]/45 to-[#2E6F40]/20",
      motifLabel: "Dooars Sanctuary",
      motifType: "tiger",
      motifBadgeClass: "border-[#2E6F40]/25 bg-[#E9F3EC] text-[#1D5130]",
    };
  }

  if (key.includes("kurseong") || key.includes("mirik") || key.includes("tea")) {
    const isMirik = key.includes("mirik");
    return {
      themeId: isMirik ? "mirik-tea" : "kurseong-tea",
      coverUrl: IMAGE_TEA_ESTATES,
      imagePos: isMirik ? "object-center" : "object-[center_35%]",
      backdropClass: "from-[#1A3828] via-[#254E39] to-[#2E6F40]",
      washClass: isMirik
        ? "from-[#152B36]/85 via-[#214D3D]/35 to-[#2E6F40]/15"
        : "from-[#172F23]/85 via-[#2E6F40]/32 to-[#D48822]/15",
      motifLabel: "Tea Country",
      motifType: "tea",
      motifBadgeClass: "border-[#2E6F40]/20 bg-[#F2F6F0] text-[#2E6F40]",
    };
  }

  if (key.includes("darjeeling")) {
    return {
      themeId: "darjeeling",
      coverUrl: IMAGE_PEAKS,
      imagePos: "object-center",
      backdropClass: "from-[#1A2D3D] via-[#2A4356] to-[#2E6F40]",
      washClass: "from-[#162736]/85 via-[#2A4356]/32 to-[#2E6F40]/18",
      motifLabel: "Tea Country",
      motifType: "tea",
      motifBadgeClass: "border-[#2E6F40]/20 bg-[#F2F6F0] text-[#2E6F40]",
    };
  }

  if (
    key.includes("gangtok") ||
    key.includes("pelling") ||
    key.includes("sikkim") ||
    key.includes("namchi") ||
    key.includes("lachung") ||
    key.includes("lachen") ||
    key.includes("ravangla")
  ) {
    const isPelling = key.includes("pelling");
    return {
      themeId: isPelling ? "pelling" : "gangtok",
      coverUrl: IMAGE_PEAKS,
      imagePos: isPelling ? "object-[center_30%]" : "object-[center_55%]",
      backdropClass: "from-[#18293A] via-[#2A4356] to-[#395064]",
      washClass: isPelling
        ? "from-[#18293A]/86 via-[#2A4356]/35 to-[#D48822]/18"
        : "from-[#152637]/86 via-[#213E56]/35 to-[#2E6F40]/16",
      motifLabel: "Sikkim Alpine",
      motifType: "alpine",
      motifBadgeClass: "border-[#2A4356]/20 bg-[#EEF2F5] text-[#2A4356]",
    };
  }

  const isFoothill = key.includes("siliguri") || key.includes("bagdogra") || key.includes("njp");
  const isPineForest = key.includes("lava") || key.includes("rishyap") || key.includes("rishop");

  return {
    themeId: isFoothill ? "foothill" : isPineForest ? "pine" : "kalimpong",
    coverUrl: IMAGE_MOUNTAIN_ROADS,
    imagePos: isPineForest ? "object-[center_35%]" : "object-center",
    backdropClass: "from-[#203342] via-[#2A4356] to-[#3B4E40]",
    washClass: isPineForest
      ? "from-[#14272E]/86 via-[#1F4039]/35 to-[#2E6F40]/18"
      : "from-[#1C2D3B]/85 via-[#2A4356]/32 to-[#D48822]/18",
    motifLabel: isFoothill ? "Foothill Gateway" : "Pine Ridge",
    motifType: "road",
    motifBadgeClass: "border-[#D48822]/25 bg-[#FAF3E6] text-[#8A5410]",
  };
}

function NerMotifIcon({ type }) {
  if (type === "tiger") {
    return (
      <svg width="16" height="14" viewBox="0 0 28 22" aria-hidden="true" className="shrink-0">
        <path
          d="M3,16 C6,11 11,10 16,11 C19,11 22,9 25,10 C27,11 27,13 25,14 L24,19 L21,19 L21,15 C18,15 15,15 13,15 L12,19 L9,19 L10,15 C7,15 4,17 1,15 C0,14 0,12 2,11"
          fill="currentColor"
        />
        <path
          d="M11,11 L10,14 M15,11 L14,14 M19,11 L18,14"
          stroke="#D48822"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (type === "tea") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
        <path d="M5,19 C7,10 14,5 21,7 C17,14 11,19 5,19 Z" fill="#2E6F40" />
        <path d="M7,18 C3,12 2,7 6,4 C9,8 9,13 7,18 Z" fill="#2E6F40" fillOpacity="0.72" />
        <path d="M7,18 C11,13 15,10 19,8" stroke="#FDFBF7" strokeWidth="1.2" fill="none" />
      </svg>
    );
  }
  if (type === "alpine") {
    return (
      <svg width="15" height="14" viewBox="0 0 24 22" aria-hidden="true" className="shrink-0">
        <path
          d="M2,18 L9,6 L14,13 L18,8 L22,18 Z"
          fill="#2A4356"
          fillOpacity="0.16"
          stroke="#2A4356"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path d="M7,10 L9,6 L11,10" fill="none" stroke="#D48822" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="15" height="14" viewBox="0 0 24 22" aria-hidden="true" className="shrink-0">
      <path d="M2,18 L9,7 L15,18 Z" fill="#2E6F40" fillOpacity="0.22" stroke="#2E6F40" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M10,18 L16,5 L22,18 Z" fill="#D48822" fillOpacity="0.24" stroke="#8A5410" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

function SpotSvgFallbackHeader({ theme, gradientId }) {
  const isTiger = theme.motifType === "tiger";
  const isTea = theme.motifType === "tea";

  return (
    <svg
      viewBox="0 0 360 160"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isTiger ? "#0F3423" : "#1C3242"} />
          <stop offset="55%" stopColor={isTiger ? "#1E5538" : isTea ? "#28573B" : "#2A4356"} />
          <stop offset="100%" stopColor={isTiger ? "#2E6F40" : "#375B4B"} />
        </linearGradient>
      </defs>
      <rect width="360" height="160" fill={`url(#${gradientId})`} />
      <circle cx="290" cy="42" r="24" fill="#D48822" fillOpacity="0.22" />
      <circle cx="290" cy="42" r="14" fill="#FDFBF7" fillOpacity="0.16" />

      {isTiger ? (
        <>
          <path d="M0,124 Q85,96 175,118 T360,104 L360,160 L0,160 Z" fill="#133B27" fillOpacity="0.88" />
          <path d="M0,138 Q120,118 240,136 T360,126 L360,160 L0,160 Z" fill="#0B2418" />
          {/* Tall Dooars jungle tree silhouettes */}
          <path d="M36,125 L44,82 L52,125 Z M56,128 L66,72 L76,128 Z M312,124 L322,78 L332,124 Z" fill="#0F3020" />
          {/* Royal Bengal Tiger Sanctuary silhouette */}
          <g transform="translate(226, 96) scale(0.95)" opacity="0.86">
            <path
              d="M12,32 C18,24 28,22 39,23 C48,23 55,18 64,19 C70,20 74,23 79,23 C83,23 86,26 84,29 C81,31 76,30 73,32 L72,41 L66,41 L66,34 C59,34 52,35 46,34 L44,41 L38,41 L39,34 C32,34 26,33 21,34 L18,41 L12,41 L14,34 C7,35 2,38 -4,35 C-10,32 -12,26 -8,22 C-5,20 -3,23 -4,26 C-5,29 0,31 6,30 Z"
              fill="#D48822"
              fillOpacity="0.88"
            />
            <path d="M35,24 L33,31 M44,24 L42,32 M53,22 L51,31" stroke="#0B2418" strokeWidth="1.9" strokeLinecap="round" />
          </g>
        </>
      ) : (
        <>
          {/* Layered Himalayan mountain ridges */}
          <path d="M0,115 L72,56 L138,104 L214,44 L292,98 L360,64 L360,160 L0,160 Z" fill="#172A38" fillOpacity="0.68" />
          {/* Rolling tea-terrace hills */}
          <path d="M0,122 Q95,94 190,118 T360,108 L360,160 L0,160 Z" fill="#2E6F40" fillOpacity="0.72" />
          <path d="M0,136 Q125,116 250,138 T360,128 L360,160 L0,160 Z" fill="#1E4B2D" fillOpacity="0.9" />
          <path d="M18,132 Q105,112 192,130 T352,122" fill="none" stroke="#FDFBF7" strokeOpacity="0.22" strokeWidth="1.5" strokeDasharray="4 6" />
        </>
      )}
    </svg>
  );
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
    <section className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 sm:p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-[#D48822]" />
            <h2 className="font-display text-xl font-bold tracking-tight text-[#2A4356]">
              Places to Consider &amp; Hot Picks
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#2A4356]/70">
            Curated North Bengal, Dooars, and Sikkim getaways ranked by recent traveler demand and hill road conditions.
          </p>
        </div>
        <span className="rounded-full border border-[#2A4356]/15 bg-[#F6F1E7] px-3 py-1 text-xs font-semibold text-[#2A4356]/80">
          Near {origin}
        </span>
      </div>

      {/* Filter Pills */}
      <div className="mt-4 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#2A4356]/14 bg-[#F6F1E7] p-1">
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
                  : "text-[#2A4356]/80 hover:bg-white/80 hover:text-[#2A4356]"
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#F6F1E7] p-4 text-xs text-[#2A4356]/70">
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
        <div className="mt-4 rounded-xl border border-dashed border-[#2A4356]/20 bg-[#F6F1E7] p-6 text-center text-xs text-[#2A4356]/70">
          No destinations matched this filter yet. Switch back to All to see every regional pick.
        </div>
      )}

      {!loading && !error && filteredPicks.length > 0 && (
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {filteredPicks.slice(0, 6).map((pick, idx) => {
            const keyId = pick.destination_id || pick.destination_name;
            const isSelected =
              selectedDestinationName &&
              selectedDestinationName.toLowerCase() === pick.destination_name.toLowerCase();
            const isHighRush = String(pick.rush_level || "").toLowerCase().includes("high");
            const theme = getSpotTheme(pick);
            const imgFailed = Boolean(failedImages[keyId]);

            return (
              <article
                key={keyId}
                className={`pothik-editorial-card group flex flex-col justify-between overflow-hidden rounded-2xl ${
                  isSelected ? "border-[#D48822] ring-2 ring-[#D48822]/45" : ""
                }`}
              >
                <div>
                  <div
                    className={`relative h-40 w-full overflow-hidden bg-gradient-to-br ${theme.backdropClass}`}
                  >
                    <SpotSvgFallbackHeader theme={theme} gradientId={`hdr-${theme.themeId}-${idx}`} />

                    {!imgFailed && (
                      <img
                        src={theme.coverUrl}
                        alt={pick.destination_name}
                        loading="lazy"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [keyId]: true }))
                        }
                        className={`relative z-10 h-full w-full object-cover ${theme.imagePos} transition-transform duration-300 group-hover:scale-105`}
                      />
                    )}

                    <div
                      className={`pointer-events-none absolute inset-0 z-20 bg-gradient-to-t ${theme.washClass}`}
                    />

                    {/* Subtle emerald Royal Bengal Tiger sanctuary silhouette watermark for Dooars */}
                    {theme.themeId === "dooars" && (
                      <div
                        className="pointer-events-none absolute bottom-2.5 left-3 z-20 flex items-center gap-1.5 text-[#FDFBF7]/90"
                        aria-hidden="true"
                      >
                        <svg width="26" height="16" viewBox="0 0 88 44">
                          <path
                            d="M12,32 C18,24 28,22 39,23 C48,23 55,18 64,19 C70,20 74,23 79,23 C83,23 86,26 84,29 C81,31 76,30 73,32 L72,41 L66,41 L66,34 C59,34 52,35 46,34 L44,41 L38,41 L39,34 C32,34 26,33 21,34 L18,41 L12,41 L14,34 C7,35 2,38 -4,35 C-10,32 -12,26 -8,22 C-5,20 -3,23 -4,26 C-5,29 0,31 6,30 Z"
                            fill="#D48822"
                            fillOpacity="0.92"
                          />
                          <path
                            d="M35,24 L33,31 M44,24 L42,32 M53,22 L51,31"
                            stroke="#0D2E1E"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        </svg>
                      </div>
                    )}

                    {/* Single understated status tag on cover image */}
                    <span className="absolute right-3 top-3 z-20 rounded-full border border-white/20 bg-[#182A38]/75 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#FDFBF7] backdrop-blur-sm">
                      {pick.pulse_tag}
                    </span>
                  </div>

                  <div className="p-4 pb-3.5">
                    {/* NER Motif Tag Header */}
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${theme.motifBadgeClass}`}
                      >
                        <NerMotifIcon type={theme.motifType} />
                        <span>{theme.motifLabel}</span>
                      </span>

                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2E6F40]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Selected</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-start gap-1.5">
                      <MapPin className="mt-1 h-3.5 w-3.5 shrink-0 text-[#D48822]" />
                      <div>
                        <h3 className="font-display text-lg font-bold leading-snug text-[#2A4356]">
                          {pick.destination_name}
                        </h3>
                        <p className="mt-0.5 text-xs font-medium text-[#2A4356]/65">
                          {pick.region}
                          {pick.elevation_m ? ` · ${pick.elevation_m} m` : ""}
                        </p>
                      </div>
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
                          isHighRush
                            ? "font-semibold text-[#C0392B]"
                            : "font-semibold text-[#2E6F40]"
                        }
                      >
                        Rush: {pick.rush_level}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Warm Parchment Lower Action Band */}
                <div className="border-t border-[#2A4356]/12 bg-[#F6F1E7] px-4 py-3.5">
                  <div className="mb-2.5 flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2A4356]/60">
                      Est. Daily Pace
                    </span>
                    <div className="text-right">
                      <span className="font-display text-base font-bold text-[#2A4356]">
                        ~{formatMoney(pick.approx_per_person_day_inr || 0)}
                      </span>
                      <span className="ml-1 text-[11px] font-medium text-[#2A4356]/65">
                        / pax / day
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleClickPlan(pick)}
                    className="pothik-btn-crafted inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#235631] cursor-pointer"
                  >
                    <Navigation className="h-3.5 w-3.5 text-white" />
                    <span>Plan This Spot</span>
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
