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
        stroke="#2E6F40"
        strokeWidth="1.6"
      />
      <circle cx="8" cy="8" r="3.5" fill="#2E6F40" />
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
        stroke="#C0392B"
        strokeWidth="1.6"
      />
      <path d="M8 4L12 11.4H4L8 4Z" fill="#C0392B" />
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
            ? "border-[#2E6F40] bg-[#2E6F40]/8 font-semibold text-[#2E6F40]"
            : "border-[#2A4356]/15 bg-[#F7F3EA]/75 font-medium text-[#2A4356] hover:border-[#2E6F40]/50 hover:text-[#2E6F40]"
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
            ? "border-[#C0392B] bg-[#C0392B]/8 font-semibold text-[#C0392B]"
            : "border-[#2A4356]/15 bg-[#F7F3EA]/75 font-medium text-[#2A4356] hover:border-[#C0392B]/50 hover:text-[#C0392B]"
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
            ? "border-[#9A5B0E] bg-[#D48822]/10 font-semibold text-[#9A5B0E]"
            : "border-[#2A4356]/15 bg-[#F7F3EA]/75 font-medium text-[#2A4356] hover:border-[#D48822]/60 hover:text-[#9A5B0E]"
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
          ? "border-[#2A4356] bg-[#2A4356] font-semibold text-[#FDFBF7]"
          : "border-[#2A4356]/15 bg-white font-medium text-[#2A4356]/85 hover:border-[#2A4356]/30"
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
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A4356]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#2E6F40]" aria-hidden="true" />
        <span>Low Rush</span>
      </span>
    );
  }
  if (key.includes("peak") || key.includes("high")) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A4356]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C0392B]" aria-hidden="true" />
        <span>Peak Rush</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A4356]">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D48822]" aria-hidden="true" />
      <span>Moderate Rush</span>
    </span>
  );
}

export function RiskBadge({ level = "Moderate" }) {
  const key = String(level || "").toLowerCase();
  if (key.includes("low")) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A4356]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#2E6F40]" aria-hidden="true" />
        <span>Low Risk</span>
      </span>
    );
  }
  if (key.includes("high")) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A4356]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C0392B]" aria-hidden="true" />
        <span>High Risk</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A4356]">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D48822]" aria-hidden="true" />
      <span>Moderate Risk</span>
    </span>
  );
}
