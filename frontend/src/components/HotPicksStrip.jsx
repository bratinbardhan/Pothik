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
      backdropClass: "from-[#123023] via-[#194730] to-[#1F5E3B]",
      regionTag,
      isForest: true,
    };
  }

  if (meta.theme === "tea") {
    return {
      themeId: key.includes("mirik") ? "mirik-tea" : "tea-country",
      coverUrl: meta.url,
      imagePos: key.includes("mirik") ? "object-center" : "object-[center_40%]",
      backdropClass: "from-[#142D23] via-[#1C4231] to-[#1F5E3B]",
      regionTag,
      isForest: false,
    };
  }

  return {
    themeId: key.includes("pelling") ? "pelling" : "hill",
    coverUrl: meta.url,
    imagePos: key.includes("pelling") ? "object-[center_35%]" : "object-center",
    backdropClass: "from-[#101F21] via-[#162A2C] to-[#233E41]",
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
          <stop offset="0%" stopColor={theme.isForest ? "#0F2F21" : "#122224"} />
          <stop offset="55%" stopColor={theme.isForest ? "#194830" : "#162A2C"} />
          <stop offset="100%" stopColor={theme.isForest ? "#1F5E3B" : "#24473B"} />
        </linearGradient>
      </defs>
      <rect width="360" height="160" fill={`url(#${gradientId})`} />
      <circle cx="290" cy="42" r="22" fill="#C87D1E" fillOpacity="0.2" />
      <path
        d="M0,115 L72,56 L138,104 L214,44 L292,98 L360,64 L360,160 L0,160 Z"
        fill="#101E20"
        fillOpacity="0.65"
      />
      <path
        d="M0,132 Q125,112 250,134 T360,124 L360,160 L0,160 Z"
        fill="#17482D"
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
    <section className="pothik-paper-panel rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#162A2C]/10 pb-0">
        <div className="pb-3.5">
          <h2 className="font-display text-xl font-bold tracking-tight text-[#162A2C]">
            Places Worth Heading To
          </h2>
          <p className="mt-0.5 text-xs text-[#162A2C]/65">
            Within driving reach of {areaLabel}
          </p>
        </div>

        {/* Clean Editorial Underline Tabs */}
        <div className="flex flex-wrap items-center gap-5" role="tablist" aria-label="Destination filters">
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveFilter(tab.id)}
                className={`-mb-px border-b-2 pb-3 text-xs transition-colors duration-200 cursor-pointer ${
                  isActive
                    ? "border-[#C87D1E] font-semibold text-[#162A2C]"
                    : "border-transparent font-medium text-[#162A2C]/60 hover:text-[#162A2C]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && (
        <div className="mt-5 flex items-center gap-2 rounded-lg border border-[#162A2C]/10 bg-[#F2EDE3] p-4 text-xs text-[#162A2C]/75">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#C87D1E]" />
          <span>Checking spots near {areaLabel}...</span>
        </div>
      )}

      {!loading && error && (
        <div className="mt-5 flex items-center gap-2 rounded-lg border border-[#B83227]/25 bg-[#B83227]/5 p-4 text-xs text-[#B83227]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && filteredPicks.length === 0 && (
        <div className="mt-5 rounded-lg border border-dashed border-[#162A2C]/20 bg-[#F2EDE3]/70 p-6 text-center text-xs text-[#162A2C]/70">
          No spots match this filter. Select All to see every destination.
        </div>
      )}

      {!loading && !error && filteredPicks.length > 0 && (
        <div
          key={activeFilter}
          className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3"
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
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: 0.22,
                  delay: Math.min(idx, 5) * 0.04,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="flex"
              >
                <article
                  className={`pothik-plate group flex w-full flex-col justify-between overflow-visible rounded-2xl ${
                    isSelected ? "border-[#C87D1E] ring-1 ring-[#C87D1E]/40" : ""
                  }`}
                >
                  <TeaLeafCorner position="bottom-right" />

                  <div className="relative z-10">
                    <div
                      className={`relative h-44 w-full overflow-hidden rounded-t-2xl bg-gradient-to-br ${theme.backdropClass}`}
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
                              : "transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                          }`}
                        />
                      )}

                      <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#101E20]/70 via-[#101E20]/10 to-transparent" />

                      <span className="absolute bottom-3 left-3 z-20 rounded-md bg-[#101E20]/75 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-[#FAF8F3] backdrop-blur-xs">
                        {theme.regionTag}
                      </span>
                    </div>

                    <div className="p-5">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="font-display text-xl font-bold leading-snug text-[#162A2C]">
                          {pick.destination_name}
                        </h3>
                        <div className="shrink-0 text-right">
                          <span className="font-mono-num text-sm font-bold text-[#162A2C]">
                            {formatMoney(pick.approx_per_person_day_inr || 0)}
                          </span>
                          <span className="ml-0.5 text-[11px] font-medium text-[#162A2C]/60">
                            /day
                          </span>
                        </div>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                        <FieldCoordStamp
                          lat={pick.lat}
                          lng={pick.lng}
                          elevationM={pick.elevation_m}
                        />
                        <span className="font-mono-num text-[11px] font-medium text-[#162A2C]/65">
                          {hasDist ? `${pick.distance_km} km away` : pick.region}
                        </span>
                      </div>

                      <p className="font-display-italic mt-3 text-xs leading-relaxed text-[#162A2C]/75">
                        {getRegionalFieldNote(
                          pick.destination_name || pick.name,
                          pick.tagline || getConciseNote(pick)
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center justify-between gap-2 rounded-b-2xl border-t border-[#162A2C]/10 bg-[#F2EDE3]/65 px-5 py-3">
                    <div className="flex items-center gap-2">
                      <RushBadge level={pick.rush_level} />
                      {isSelected && (
                        <span className="text-xs font-semibold text-[#C87D1E]">· Selected</span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleClickPlan(pick)}
                      className="pothik-btn-primary pothik-tactile-btn group/btn inline-flex items-center gap-1.5 rounded-lg bg-[#162A2C] px-3.5 py-1.5 text-xs font-semibold text-[#FAF8F3] hover:bg-[#0F1F21] cursor-pointer"
                    >
                      <span>Plan this trip</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#C87D1E] transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                    </button>
                  </div>
                </article>
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
}
