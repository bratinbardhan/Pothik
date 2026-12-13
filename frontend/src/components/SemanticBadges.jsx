import React from "react";
import { UtensilsCrossed, Utensils } from "lucide-react";

export function VegMark({ className = "h-3.5 w-3.5" }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <rect
        x="1.2"
        y="1.2"
        width="13.6"
        height="13.6"
        rx="2"
        fill="#FFFFFF"
        stroke="#1B5E3F"
        strokeWidth="1.6"
      />
      <circle cx="8" cy="8" r="3.5" fill="#1B5E3F" />
    </svg>
  );
}

export function NonVegMark({ className = "h-3.5 w-3.5" }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <rect
        x="1.2"
        y="1.2"
        width="13.6"
        height="13.6"
        rx="2"
        fill="#FFFFFF"
        stroke="#B83227"
        strokeWidth="1.6"
      />
      <path d="M8 4L12 11.4H4L8 4Z" fill="#B83227" />
    </svg>
  );
}

export function DietBadge({ tag = "All", active = false }) {
  const key = String(tag || "").trim().toLowerCase();

  if (key === "veg" || key === "vegetarian") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors duration-200 ${
          active
            ? "border-[#1B5E3F] bg-[#1B5E3F]/8 font-semibold text-[#1B5E3F]"
            : "border-[#132625]/15 bg-[#F7F3EA]/75 font-medium text-[#132625] hover:border-[#1B5E3F]/50 hover:text-[#1B5E3F]"
        }`}
      >
        <VegMark className="h-3.5 w-3.5 shrink-0" />
        <span>Veg</span>
      </span>
    );
  }

  if (key === "non-veg" || key === "nonveg") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors duration-200 ${
          active
            ? "border-[#B83227] bg-[#B83227]/8 font-semibold text-[#B83227]"
            : "border-[#132625]/15 bg-[#F7F3EA]/75 font-medium text-[#132625] hover:border-[#B83227]/50 hover:text-[#B83227]"
        }`}
      >
        <NonVegMark className="h-3.5 w-3.5 shrink-0" />
        <span>Non-Veg</span>
      </span>
    );
  }

  if (key === "local") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors duration-200 ${
          active
            ? "border-[#9A5B0E] bg-[#C97A1B]/10 font-semibold text-[#9A5B0E]"
            : "border-[#132625]/15 bg-[#F7F3EA]/75 font-medium text-[#132625] hover:border-[#C97A1B]/60 hover:text-[#9A5B0E]"
        }`}
      >
        <UtensilsCrossed className="h-3.5 w-3.5 shrink-0 text-[#9A5B0E]" />
        <span>Local</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors duration-200 ${
        active
          ? "border-[#132625] bg-[#132625] font-semibold text-[#FBF9F4]"
          : "border-[#132625]/15 bg-white font-medium text-[#132625]/85 hover:border-[#132625]/30"
      }`}
    >
      <Utensils className="h-3.5 w-3.5 shrink-0" />
      <span>{tag || "All"}</span>
    </span>
  );
}

export function RushBadge({ level = "Moderate" }) {
  const key = String(level || "").toLowerCase();
  if (key.includes("low")) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1B5E3F]" aria-hidden="true" />
        <span>Low Rush</span>
      </span>
    );
  }
  if (key.includes("peak") || key.includes("high")) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B83227]" aria-hidden="true" />
        <span>Peak Rush</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C97A1B]" aria-hidden="true" />
      <span>Moderate Rush</span>
    </span>
  );
}

export function RiskBadge({ level = "Moderate" }) {
  const key = String(level || "").toLowerCase();
  if (key.includes("low")) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1B5E3F]" aria-hidden="true" />
        <span>Low Risk</span>
      </span>
    );
  }
  if (key.includes("high")) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B83227]" aria-hidden="true" />
        <span>High Risk</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C97A1B]" aria-hidden="true" />
      <span>Moderate Risk</span>
    </span>
  );
}
