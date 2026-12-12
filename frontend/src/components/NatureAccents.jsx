import React from "react";
import { motion } from "framer-motion";
import { usePreferences } from "../context/PreferencesContext";

const REGIONAL_FIELD_NOTES = {
  darjeeling: "First-flush mist clears clearest before 8:30 AM along Chowrasta ridge.",
  kurseong: "Quiet pine slopes and Makaibari tea walks without Mall Road crowds.",
  mirik: "Cedar-fringed Sumendu Lake strolls and gentle orange-orchard roads.",
  kalimpong: "Orchid nurseries, Deolo ridge air, and heritage Dr. Graham's trails.",
  gangtok: "High mountain passes, monastery prayer wheels, and crisp MG Marg evenings.",
  pelling: "Direct western Kanchenjunga dawn face and serene Pemayangtse trails.",
  lataguri: "Sal-forest corridors, Murti riverside tea, and Gorumara wildlife drives.",
  dooars: "Misty riverbeds, emerald tea estates, and protected elephant & rhino corridors.",
  lava: "Cloud-wrapped oak and pine woods beside Kagyu Thekchen Ling Monastery.",
  siliguri: "Foothill transit hub linking Teesta valleys, Dooars plains, and Darjeeling climbs.",
  bagdogra: "Quick foothill tea-garden loop minutes from the tarmac and Asian Highway.",
};

export function getRegionalFieldNote(placeName = "", fallback = "") {
  const key = String(placeName || "").trim().toLowerCase();
  if (REGIONAL_FIELD_NOTES[key]) return REGIONAL_FIELD_NOTES[key];
  for (const [hub, note] of Object.entries(REGIONAL_FIELD_NOTES)) {
    if (key.includes(hub) || hub.includes(key)) {
      return note;
    }
  }
  return fallback || "Start before 8:00 AM for clear hill bends and lighter valley traffic.";
}

export function TeaLeafCorner({ className = "", position = "top-right" }) {
  const { highContrast } = usePreferences();
  if (highContrast) return null;

  const posClass =
    position === "bottom-right"
      ? "bottom-0 right-0"
      : position === "bottom-left"
      ? "bottom-0 left-0 -scale-x-100"
      : position === "top-left"
      ? "top-0 left-0 -scale-x-100"
      : "top-0 right-0";

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      aria-hidden="true"
    >
      <svg
        width="92"
        height="74"
        viewBox="0 0 92 74"
        fill="none"
        className={`absolute opacity-[0.14] transition-all duration-500 ease-out group-hover:opacity-[0.28] group-hover:translate-x-0.5 ${posClass} ${className}`}
      >
        <path
          d="M90,4 C70,12 54,28 38,56"
          stroke="#1B5E3F"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          d="M66,20 C54,12 42,16 38,26 C49,29 60,27 66,20 Z"
          stroke="#1B5E3F"
          strokeWidth="1.1"
          fill="#1B5E3F"
          fillOpacity="0.16"
        />
        <path
          d="M54,34 C66,30 78,36 74,47 C64,46 57,41 54,34 Z"
          stroke="#1B5E3F"
          strokeWidth="1.1"
          fill="#1B5E3F"
          fillOpacity="0.12"
        />
        <path
          d="M78,10 C82,22 76,30 68,28 C69,20 73,14 78,10 Z"
          stroke="#C97A1B"
          strokeWidth="1.05"
          fill="#C97A1B"
          fillOpacity="0.18"
        />
        <circle cx="38" cy="56" r="2" fill="#C97A1B" fillOpacity="0.55" />
      </svg>
    </div>
  );
}

export function TopoContourCorner({ className = "", tone = "ink" }) {
  const { highContrast } = usePreferences();
  if (highContrast) return null;

  const strokeColor = tone === "light" ? "#FBF9F4" : "#132625";
  const accentColor = "#C97A1B";

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      aria-hidden="true"
    >
      <svg
        width="128"
        height="86"
        viewBox="0 0 128 86"
        fill="none"
        className={`absolute right-0 bottom-0 opacity-[0.1] transition-opacity duration-500 ease-out group-hover:opacity-[0.22] ${className}`}
      >
        <path
          d="M20,86 C32,62 56,50 82,46 C100,43 114,32 128,18"
          stroke={strokeColor}
          strokeWidth="1.1"
        />
        <path
          d="M42,86 C52,68 72,58 94,55 C108,53 119,44 128,34"
          stroke={strokeColor}
          strokeWidth="1.0"
        />
        <path
          d="M66,86 C74,73 88,67 106,64 C116,62 122,57 128,50"
          stroke={accentColor}
          strokeWidth="1.15"
        />
        <path
          d="M92,86 C98,78 108,74 128,70"
          stroke={strokeColor}
          strokeWidth="0.95"
        />
      </svg>
    </div>
  );
}

export function BotanicalDivider({ label = "", className = "" }) {
  const { highContrast } = usePreferences();

  return (
    <div className={`my-1 flex items-center gap-3 ${className}`} aria-hidden={!label}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#132625]/14 to-[#132625]/20" />
      {(!highContrast || label) && (
        <span className="inline-flex items-center gap-2 text-[11px] font-medium text-[#3B5250]">
          {!highContrast && (
            <svg width="16" height="10" viewBox="0 0 16 10" fill="none" aria-hidden="true">
              <path d="M1,5 C4,2 7,2 8,5 C7,8 4,8 1,5 Z" fill="#1B5E3F" fillOpacity="0.65" />
              <path d="M15,5 C12,2 9,2 8,5 C9,8 12,8 15,5 Z" fill="#C97A1B" fillOpacity="0.7" />
            </svg>
          )}
          {label ? <span className="font-display-italic text-xs">{label}</span> : null}
        </span>
      )}
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#132625]/14 to-[#132625]/20" />
    </div>
  );
}

export function FieldCoordStamp({ lat, lng, elevationM = null, className = "" }) {
  const la = Number(lat);
  const ln = Number(lng);
  const hasCoords = Number.isFinite(la) && Number.isFinite(ln);
  if (!hasCoords && !elevationM) return null;

  const coordText = hasCoords
    ? `${Math.abs(la).toFixed(2)}°${la >= 0 ? "N" : "S"} · ${Math.abs(ln).toFixed(2)}°${ln >= 0 ? "E" : "W"}`
    : "";

  return (
    <span
      className={`font-mono-num inline-flex items-center gap-1.5 text-[10px] tracking-tight text-[#3B5250] transition-colors duration-300 group-hover:text-[#1B5E3F] ${className}`}
    >
      {coordText}
      {coordText && elevationM ? <span aria-hidden="true">/</span> : null}
      {elevationM ? `${Number(elevationM).toLocaleString("en-IN")}m` : ""}
    </span>
  );
}

export function ElevationAscentStrip({
  originName = "Siliguri",
  originElevationM = 122,
  destinationName = "Darjeeling",
  destinationElevationM = 2042,
  distanceKm = null,
  className = "",
}) {
  const { highContrast, reduceMotion } = usePreferences();

  const oElev = Math.max(0, Number(originElevationM) || 122);
  const dElev = Math.max(0, Number(destinationElevationM) || 1650);
  const delta = dElev - oElev;

  const climateCue =
    dElev >= 2200
      ? "High alpine ridge · thermal layer & warm fleece advised"
      : dElev >= 1400
      ? "Cool hill mist · light fleece for early mornings & dusk"
      : dElev >= 700
      ? "Mid-hill breeze · pleasant days, crisp evening air"
      : "Foothill & sal forest belt · breathable cottons & sun protection";

  const ascentReadout =
    delta > 150
      ? `+${delta.toLocaleString("en-IN")} m climb`
      : delta < -150
      ? `${Math.abs(delta).toLocaleString("en-IN")} m descent`
      : "Foothill corridor";

  const distVal = Number(distanceKm);
  const hasDist = Number.isFinite(distVal) && distVal > 0;

  let pathD = "M6,17 C45,12 82,21 122,15 C146,12 162,17 174,16";
  let startCy = 17;
  let endCy = 16;

  if (delta > 150) {
    pathD = "M6,23 C44,22 72,19 102,14 C132,9 152,7 174,5";
    startCy = 23;
    endCy = 5;
  } else if (delta < -150) {
    pathD = "M6,5 C36,8 62,13 94,17 C128,21 154,23 174,23";
    startCy = 5;
    endCy = 23;
  }

  return (
    <div
      className={`rounded-2xl border border-[#132625]/10 bg-[#F1ECE1]/75 px-4 py-3 ${className}`}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-2 sm:min-w-[140px]">
          <span className="font-display text-sm font-bold text-[#132625]">{originName}</span>
          <span className="font-mono-num text-xs font-semibold text-[#3B5250]">
            {oElev.toLocaleString("en-IN")} m
          </span>
        </div>

        <div className="flex flex-1 flex-col items-center gap-1 px-1">
          {!highContrast && (
            <svg
              viewBox="0 0 180 28"
              className="h-7 w-full max-w-[220px]"
              fill="none"
              aria-hidden="true"
            >
              <line
                x1="6"
                y1="24"
                x2="174"
                y2="24"
                stroke="#132625"
                strokeOpacity="0.16"
                strokeWidth="1"
                strokeDasharray="2 3"
              />
              <motion.path
                d={pathD}
                stroke="#1B5E3F"
                strokeWidth="1.6"
                strokeLinecap="round"
                initial={reduceMotion ? false : { pathLength: 0, opacity: 0.35 }}
                whileInView={{ pathLength: 1, opacity: 1 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: reduceMotion ? 0 : 0.65,
                  ease: [0.22, 1, 0.36, 1],
                }}
              />
              <circle cx="6" cy={startCy} r="2.4" fill="#132625" />
              <motion.circle
                cx="174"
                cy={endCy}
                r="3"
                fill="#C97A1B"
                initial={reduceMotion ? false : { scale: 0.5, opacity: 0 }}
                whileInView={{ scale: 1, opacity: 1 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: reduceMotion ? 0 : 0.25,
                  delay: reduceMotion ? 0 : 0.45,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
              />
            </svg>
          )}
          <div className="font-mono-num text-[11px] font-semibold text-[#1B5E3F]">
            {ascentReadout}
            {hasDist ? (
              <span className="text-[#3B5250]"> · {distVal} km</span>
            ) : null}
          </div>
        </div>

        <div className="flex items-baseline justify-end gap-2 sm:min-w-[140px]">
          <span className="font-display text-sm font-bold text-[#132625]">{destinationName}</span>
          <span className="font-mono-num text-xs font-semibold text-[#C97A1B]">
            {dElev.toLocaleString("en-IN")} m
          </span>
        </div>
      </div>

      <p className="font-display-italic mt-1.5 border-t border-[#132625]/10 pt-1.5 text-center text-xs text-[#3B5250] sm:text-left">
        {climateCue}
      </p>
    </div>
  );
}
