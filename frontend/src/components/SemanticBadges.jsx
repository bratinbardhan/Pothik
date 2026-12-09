import React from "react";
import {
  UtensilsCrossed,
  Utensils,
  CheckCircle2,
  Clock,
  Flame,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
} from "lucide-react";

export function VegMark({ className = "h-3.5 w-3.5" }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <rect x="1.2" y="1.2" width="13.6" height="13.6" rx="2.5" fill="#FFFFFF" stroke="#2E6F40" strokeWidth="1.6" />
      <circle cx="8" cy="8" r="3.6" fill="#2E6F40" />
    </svg>
  );
}

export function NonVegMark({ className = "h-3.5 w-3.5" }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <rect x="1.2" y="1.2" width="13.6" height="13.6" rx="2.5" fill="#FFFFFF" stroke="#C0392B" strokeWidth="1.6" />
      <path d="M8 4L12 11.4H4L8 4Z" fill="#C0392B" />
    </svg>
  );
}

export function DietBadge({ tag = "All", active = false }) {
  const key = String(tag || "").trim().toLowerCase();

  if (key === "veg" || key === "vegetarian") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
          active
            ? "border-[#2E6F40] bg-[#2E6F40] text-white"
            : "border-emerald-200 bg-emerald-50 text-[#2E6F40]"
        }`}
      >
        <VegMark className="h-3 w-3 shrink-0" />
        Veg
      </span>
    );
  }

  if (key === "non-veg" || key === "nonveg") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
          active
            ? "border-[#C0392B] bg-[#C0392B] text-white"
            : "border-rose-200 bg-rose-50 text-[#C0392B]"
        }`}
      >
        <NonVegMark className="h-3 w-3 shrink-0" />
        Non-Veg
      </span>
    );
  }

  if (key === "local") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
          active
            ? "border-[#D48822] bg-[#D48822] text-white"
            : "border-amber-200 bg-amber-50 text-[#9A5B0E]"
        }`}
      >
        <UtensilsCrossed className="h-3 w-3 shrink-0" />
        Local
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
        active
          ? "border-[#2A4356] bg-[#2A4356] text-white"
          : "border-[#2A4356]/15 bg-[#F4EFE4] text-[#2A4356]"
      }`}
    >
      <Utensils className="h-3 w-3 shrink-0" />
      {tag || "All"}
    </span>
  );
}

export function RushBadge({ level = "Moderate" }) {
  const key = String(level || "").toLowerCase();
  if (key.includes("low")) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
        <CheckCircle2 className="h-3 w-3" />
        Low Rush
      </span>
    );
  }
  if (key.includes("peak") || key.includes("high")) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-[#C0392B]">
        <Flame className="h-3 w-3" />
        Peak Rush
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-[#9A5B0E]">
      <Clock className="h-3 w-3" />
      Moderate Rush
    </span>
  );
}

export function RiskBadge({ level = "Moderate" }) {
  const key = String(level || "").toLowerCase();
  if (key.includes("low")) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
        <ShieldCheck className="h-3 w-3" />
        Low Risk
      </span>
    );
  }
  if (key.includes("high")) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-[#C0392B]">
        <AlertTriangle className="h-3 w-3" />
        High Risk
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-[#9A5B0E]">
      <AlertCircle className="h-3 w-3" />
      Moderate Risk
    </span>
  );
}
