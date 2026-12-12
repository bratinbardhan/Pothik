import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { RefreshCw, AlertTriangle, ArrowRight } from "lucide-react";
import { getTrendingPicks, recordTrendingPick } from "../api";
import { usePreferences } from "../context/PreferencesContext";
import { getPlacePhotoMeta } from "../data/placePhotos";
import { RushBadge } from "./SemanticBadges";
import { TeaLeafCorner, FieldCoordStamp, getRegionalFieldNote } from "./NatureAccents";

const FILTER_TABS = [
  { id: "ALL", label: "All" },
  { id: "Nearby Quick", label: "Nearby" },
  { id: "Weekend Hot", label: "Weekend" },
  { id: "Calm Pick", label: "Quiet" },
];

const REGIONAL_TAGS = {
  darjeeling: "Darjeeling Tea Estates",
  kurseong: "Kurseong Tea Slopes",
  mirik: "Mirik Lake & Pines",
  kalimpong: "Kalimpong Ridge",
  gangtok: "Sikkim Ridge",
  pelling: "Kanchenjunga View",
  lataguri: "Dooars Forest",
  dooars: "Dooars Forest",
  lava: "Neora Pine Mist",
  siliguri: "Teesta Foothills",
  bagdogra: "Foothill Tea Estates",
};

const LOCAL_SPOT_BLURBS = {
  darjeeling: "Tea slopes, Tiger Hill dawn views, and lively Chowrasta walks.",
  kurseong: "Misty Makaibari tea lanes and quiet toy-train bends above Siliguri.",
  mirik: "Sumendu Lake pines, cardamom valleys, and easy weekend drives.",
  kalimpong: "Deolo ridge breezes, orchid nurseries, and old monastery lanes.",
  gangtok: "Crisp hillside streets, Rumtek views, and lively MG Marg evenings.",
  pelling: "Close Kanchenjunga mornings, skywalks, and quiet West Sikkim villages.",
  lataguri: "Sal forest tracks, early jeep safaris, and quiet Murti riverbanks.",
  dooars: "Sal forest tracks, early jeep safaris, and quiet Murti riverbanks.",
  lava: "Cool pine mist, peaceful monastery courtyards, and Neora forest trails.",
  siliguri: "Foothill gateway connecting NJP, Bagdogra, and every mountain climb.",
};

function getSpotTheme(pick) {
  const meta = getPlacePhotoMeta(pick?.destination_name || "");
  const nameLower = String(pick?.destination_name || "").toLowerCase();
  const key = `${nameLower} ${pick?.region || ""}`.toLowerCase();

  let regionTag = meta.motif;
  for (const [token, label] of Object.entries(REGIONAL_TAGS)) {
    if (nameLower.includes(token)) {
      regionTag = label;
      break;
    }
  }

  const isDooars =
    meta.theme === "forest" ||
    key.includes("lataguri") ||
    key.includes("dooars") ||
    key.includes("gorumara") ||
    key.includes("chapramari") ||
    key.includes("murti");

  if (isDooars) {
    return {
      themeId: "dooars",
      coverUrl: meta.url,
      imagePos: "object-center",
      backdropClass: "from-[#132625] via-[#173A2B] to-[#1B5E3F]",
      regionTag,
      isForest: true,
    };
  }

  if (meta.theme === "tea") {
    return {
      themeId: key.includes("mirik") ? "mirik-tea" : "tea-country",
      coverUrl: meta.url,
      imagePos: key.includes("mirik") ? "object-center" : "object-[center_40%]",
      backdropClass: "from-[#132625] via-[#183E2E] to-[#1B5E3F]",
      regionTag,
      isForest: false,
    };
  }

  return {
    themeId: key.includes("pelling") ? "pelling" : "hill",
    coverUrl: meta.url,
    imagePos: key.includes("pelling") ? "object-[center_35%]" : "object-center",
    backdropClass: "from-[#0E1D1C] via-[#132625] to-[#1F3A38]",
    regionTag,
    isForest: false,
  };
}

function getConciseNote(pick) {
  const nameLower = String(pick?.destination_name || "").toLowerCase();
  for (const [token, line] of Object.entries(LOCAL_SPOT_BLURBS)) {
    if (nameLower.includes(token)) {
      return line;
    }
  }
  const raw = String(pick?.why_trending || "")
    .replace(/;\s*\d+\s*active plans in Pothik\.?/i, ".")
    .replace(/with \d+\s*active plans in Pothik\.?/i, "")
    .trim();
  if (!raw) {
    return "Popular hill getaway with homestays and shared cab access.";
  }
  const words = raw.split(/\s+/).slice(0, 14);
  const text = words.join(" ").replace(/[;,\s]+$/, "");
  return text.endsWith(".") ? text : `${text}.`;
}

function SpotSvgFallbackHeader({ theme, gradientId }) {
  return (
    <svg
      viewBox="0 0 360 160"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={theme.isForest ? "#0F2B1E" : "#0E1D1C"} />
          <stop offset="55%" stopColor={theme.isForest ? "#17422D" : "#132625"} />
          <stop offset="100%" stopColor={theme.isForest ? "#1B5E3F" : "#214238"} />
        </linearGradient>
      </defs>
      <rect width="360" height="160" fill={`url(#${gradientId})`} />
      <circle cx="290" cy="42" r="22" fill="#C97A1B" fillOpacity="0.22" />
      <path
        d="M0,115 L72,56 L138,104 L214,44 L292,98 L360,64 L360,160 L0,160 Z"
        fill="#0D1C1B"
        fillOpacity="0.65"
      />
      <path
        d="M0,132 Q125,112 250,134 T360,124 L360,160 L0,160 Z"
        fill="#1B5E3F"
        fillOpacity="0.88"
      />
    </svg>
  );
}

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

export default function HotPicksStrip({
  origin = "Siliguri",
  liveLocation = null,
  travelers = 2,
  roomCode = "LOCAL-DRAFT",
  selectedDestination = "",
  selectedDestinationName = "",
  onPlanSpot,
  onPickDestination,
}) {
  const { formatMoney, reduceMotion } = usePreferences();
  const [picks, setPicks] = useState([]);
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [failedImages, setFailedImages] = useState({});

  const originQuery = liveLocation?.city || origin || "Siliguri";
  const areaLabel = liveLocation?.locality || liveLocation?.city || origin || "Siliguri";
  const originLat = isCoord(liveLocation?.lat, liveLocation?.lng) ? Number(liveLocation.lat) : null;
  const originLng = isCoord(liveLocation?.lat, liveLocation?.lng) ? Number(liveLocation.lng) : null;
  const activeSelectedDest = selectedDestination || selectedDestinationName || "";

  useEffect(() => {
    let cancelled = false;
    async function loadPicks() {
      setLoading(true);
      setError("");
      try {
        const res = await getTrendingPicks(originQuery, originLat, originLng);
        if (!cancelled) setPicks(res?.picks || []);
      } catch (err) {
        if (!cancelled) setError(err.message || "Could not load nearby hot picks.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadPicks();
    return () => {
      cancelled = true;
    };
  }, [originQuery, originLat, originLng]);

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
      onPlanSpot(updatedPick, {
        travelers: Math.max(1, Number(travelers) || 2),
        origin: originQuery,
        originLat,
        originLng,
      });
      return;
    }

    try {
      Promise.resolve(
        recordTrendingPick({
          destination_id: pick.destination_id || "",
          destination_name: pick.destination_name,
          origin: originQuery,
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
    <section className="space-y-5">
      {/* Open-Canvas Editorial Header */}
      <div className="flex flex-col gap-2 border-b border-[#132625]/12 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-4">
        <div className="pb-2 sm:pb-3.5">
          <p className="pothik-eyebrow">
            NEAR {String(areaLabel || "Siliguri").toUpperCase()} · HANDPICKED TRAILS
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-[#132625]">
            Where North Bengal &amp; Sikkim are heading
          </h2>
          <p className="mt-0.5 text-xs text-[#3B5250]">
            Curated hill towns, tea gardens, and forest corridors within driving reach of {areaLabel}.
          </p>
        </div>

        {/* Crisp Underline Filter Tabs */}
        <div
          className="pothik-no-scrollbar flex w-full items-center gap-5 overflow-x-auto whitespace-nowrap sm:w-auto"
          role="tablist"
          aria-label="Destination filters"
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveFilter(tab.id)}
                className={`relative inline-flex min-h-[40px] shrink-0 items-center pb-2.5 pt-1 text-xs transition-colors duration-200 cursor-pointer ${
                  isActive
                    ? "font-semibold text-[#132625]"
                    : "font-medium text-[#3B5250] hover:text-[#132625]"
                }`}
              >
                {tab.label}
                {isActive && (
                  <motion.span
                    layoutId="pothik-hotpicks-underline"
                    aria-hidden="true"
                    transition={{
                      duration: reduceMotion ? 0 : 0.2,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[#C97A1B]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {loading && (
        <div className="flex items-center gap-2 rounded-xl border border-[#132625]/10 bg-[#F1ECE1] p-4 text-xs text-[#3B5250]">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#C97A1B]" />
          <span>Checking spots near {areaLabel}...</span>
        </div>
      )}

      {!loading && error && (
        <div className="flex items-center gap-2 rounded-xl border border-[#B83227]/25 bg-[#B83227]/5 p-4 text-xs text-[#B83227]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && filteredPicks.length === 0 && (
        <div className="rounded-xl border border-dashed border-[#132625]/20 bg-[#F1ECE1]/70 p-6 text-center text-xs text-[#3B5250]">
          No spots match this filter. Select All to see every destination.
        </div>
      )}

      {!loading && !error && filteredPicks.length > 0 && (
        <div className="space-y-2">
          <p className="font-mono-num text-[10px] uppercase tracking-wider text-[#3B5250] sm:hidden">
            Swipe to explore nearby hills -&gt;
          </p>
          <div
            key={activeFilter}
            className="pothik-no-scrollbar -mx-3.5 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-3.5 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3"
          >
            {filteredPicks.slice(0, 6).map((pick, idx) => {
              const keyId = pick.destination_id || pick.destination_name;
              const isSelected =
                activeSelectedDest &&
                activeSelectedDest.toLowerCase() === pick.destination_name.toLowerCase();
              const theme = getSpotTheme(pick);
              const imgFailed = Boolean(failedImages[keyId]);
              const hasDist = Number.isFinite(Number(pick.distance_km)) && Number(pick.distance_km) > 0;

              return (
                <motion.div
                  key={keyId}
                  initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{
                    duration: reduceMotion ? 0 : 0.22,
                    delay: reduceMotion ? 0 : Math.min(idx, 5) * 0.04,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="flex w-[84vw] max-w-[320px] shrink-0 snap-start sm:w-auto sm:max-w-none sm:shrink"
                >
                <article
                  className={`pothik-plate group flex w-full flex-col justify-between overflow-visible rounded-2xl ${
                    isSelected ? "border-[#C97A1B] ring-1 ring-[#C97A1B]/40" : ""
                  }`}
                >
                  <TeaLeafCorner position="bottom-right" />

                  <div className="relative z-10">
                    <div
                      className={`relative aspect-[16/10] w-full overflow-hidden rounded-t-2xl bg-gradient-to-br ${theme.backdropClass}`}
                    >
                      <SpotSvgFallbackHeader theme={theme} gradientId={`hdr-${theme.themeId}-${idx}`} />

                      {!imgFailed && (
                        <img
                          src={theme.coverUrl}
                          alt={pick.destination_name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [keyId]: true }))
                          }
                          className={`relative z-10 h-full w-full object-cover ${theme.imagePos} ${
                            reduceMotion
                              ? ""
                              : "transition-transform duration-700 ease-out group-hover:scale-[1.045]"
                          }`}
                        />
                      )}

                      <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#132625]/75 via-[#132625]/15 to-transparent" />

                      <span className="absolute bottom-3 left-3.5 z-20 text-[11px] font-semibold tracking-wide text-[#FBF9F4] drop-shadow-xs">
                        {theme.regionTag}
                      </span>
                    </div>

                    <div className="p-5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-xl font-bold leading-snug text-[#132625]">
                          {pick.destination_name}
                        </h3>
                        <div className="flex shrink-0 items-center gap-2">
                          <RushBadge level={pick.rush_level} />
                          {isSelected && (
                            <span className="text-[11px] font-semibold text-[#C97A1B]">
                              Active
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                        <FieldCoordStamp
                          lat={pick.lat}
                          lng={pick.lng}
                          elevationM={pick.elevation_m}
                        />
                        <span className="font-mono-num text-[11px] font-medium text-[#3B5250]">
                          {hasDist ? `${pick.distance_km} km away` : pick.region}
                        </span>
                      </div>

                      <p className="font-display-italic mt-3 text-xs leading-relaxed text-[#3B5250]">
                        {getRegionalFieldNote(
                          pick.destination_name || pick.name,
                          pick.tagline || getConciseNote(pick)
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center justify-between gap-2 rounded-b-2xl border-t border-[#132625]/10 bg-[#F1ECE1]/55 px-5 py-3">
                    <div>
                      <span className="font-mono-num text-sm font-bold text-[#132625]">
                        {formatMoney(pick.approx_per_person_day_inr || 0)}
                      </span>
                      <span className="ml-1 text-[11px] font-medium text-[#3B5250]">
                        / pax / day
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleClickPlan(pick)}
                      className="pothik-btn-primary pothik-tactile-btn group/btn inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#1B5E3F] px-3.5 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#132625] cursor-pointer"
                    >
                      <span>Plan this spot</span>
                      <ArrowRight
                        className={`h-3.5 w-3.5 ${
                          reduceMotion
                            ? ""
                            : "transition-transform duration-200 group-hover/btn:translate-x-1 group-hover:translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                </article>
              </motion.div>
            );
          })}
          </div>
        </div>
      )}
    </section>
  );
}
