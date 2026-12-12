import React from "react";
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
          stroke="#1F5E3B"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          d="M66,20 C54,12 42,16 38,26 C49,29 60,27 66,20 Z"
          stroke="#1F5E3B"
          strokeWidth="1.1"
          fill="#1F5E3B"
          fillOpacity="0.16"
        />
        <path
          d="M54,34 C66,30 78,36 74,47 C64,46 57,41 54,34 Z"
          stroke="#1F5E3B"
          strokeWidth="1.1"
          fill="#1F5E3B"
          fillOpacity="0.12"
        />
        <path
          d="M78,10 C82,22 76,30 68,28 C69,20 73,14 78,10 Z"
          stroke="#C87D1E"
          strokeWidth="1.05"
          fill="#C87D1E"
          fillOpacity="0.18"
        />
        <circle cx="38" cy="56" r="2" fill="#C87D1E" fillOpacity="0.55" />
      </svg>
    </div>
  );
}

export function TopoContourCorner({ className = "", tone = "ink" }) {
  const { highContrast } = usePreferences();
  if (highContrast) return null;

  const strokeColor = tone === "light" ? "#FAF8F3" : "#162A2C";
  const accentColor = "#C87D1E";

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
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#162A2C]/14 to-[#162A2C]/20" />
      {(!highContrast || label) && (
        <span className="inline-flex items-center gap-2 text-[11px] font-medium text-[#162A2C]/60">
          {!highContrast && (
            <svg width="16" height="10" viewBox="0 0 16 10" fill="none" aria-hidden="true">
              <path d="M1,5 C4,2 7,2 8,5 C7,8 4,8 1,5 Z" fill="#1F5E3B" fillOpacity="0.65" />
              <path d="M15,5 C12,2 9,2 8,5 C9,8 12,8 15,5 Z" fill="#C87D1E" fillOpacity="0.7" />
            </svg>
          )}
          {label ? <span className="font-display-italic text-xs">{label}</span> : null}
        </span>
      )}
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#162A2C]/14 to-[#162A2C]/20" />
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
      className={`font-mono-num inline-flex items-center gap-1.5 text-[10px] tracking-tight text-[#162A2C]/50 transition-colors duration-300 group-hover:text-[#1F5E3B] ${className}`}
    >
      {coordText}
      {coordText && elevationM ? <span aria-hidden="true">/</span> : null}
      {elevationM ? `${Number(elevationM).toLocaleString("en-IN")}m` : ""}
    </span>
  );
}
