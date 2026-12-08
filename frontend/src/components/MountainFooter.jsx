import React from "react";
import { Mountain, PhoneCall, Compass, ShieldAlert, Eye } from "lucide-react";

export default function MountainFooter({
  onSelectTab,
  onOpenMeetup,
  onOpenSos,
  onOpenAccessibility,
}) {
  return (
    <footer className="relative mt-20 text-[#FDFBF7]">
      {/* Layered Himalayan Mountain Silhouette */}
      <div className="pointer-events-none relative -mb-px w-full overflow-hidden leading-none">
        <svg
          viewBox="0 0 1440 180"
          preserveAspectRatio="none"
          className="block h-24 w-full sm:h-36"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="pothikDawnRidge" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#D48822" stopOpacity="0.32" />
              <stop offset="50%" stopColor="#2E6F40" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#2A4356" stopOpacity="0.35" />
            </linearGradient>
          </defs>

          {/* Far Snow / Mist Ridge */}
          <path
            d="M0,130 L120,76 L260,114 L420,46 L590,104 L760,34 L940,98 L1130,42 L1300,92 L1440,56 L1440,180 L0,180 Z"
            fill="url(#pothikDawnRidge)"
          />

          {/* Mid Tea-Garden & Pine Foothill Ridge */}
          <path
            d="M0,148 L170,96 L330,132 L510,72 L690,126 L880,68 L1080,118 L1260,78 L1440,115 L1440,180 L0,180 Z"
            fill="#2E6F40"
            fillOpacity="0.55"
          />

          {/* Foreground Brahmaputra Slate Mountain Range */}
          <path
            d="M0,158 L140,118 L295,146 L480,96 L655,140 L840,90 L1025,136 L1215,102 L1370,134 L1440,120 L1440,180 L0,180 Z"
            fill="#2A4356"
          />

          {/* Subtle Golden Horizon Highlight */}
          <path
            d="M420,46 L465,62 L495,55"
            stroke="#D48822"
            strokeOpacity="0.6"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M760,34 L805,52 L835,44"
            stroke="#D48822"
            strokeOpacity="0.6"
            strokeWidth="2"
            fill="none"
          />
        </svg>
      </div>

      {/* Main Footer Body */}
      <div className="bg-[#2A4356]">
        {/* NER Geometric Weave Accent Bar */}
        <div className="ner-weave-strip opacity-85" aria-hidden="true" />

        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            {/* Brand & Regional Heritage */}
            <div className="md:col-span-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 border border-white/15">
                  <Mountain className="h-5 w-5 text-[#D48822]" />
                </span>
                <div>
                  <div className="text-xl font-extrabold tracking-tight text-white">
                    pothik<span className="text-[#D48822]">.</span>
                  </div>
                  <div className="text-xs text-[#FDFBF7]/70">
                    Adaptive Hill &amp; Local Travel Companion
                  </div>
                </div>
              </div>
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#FDFBF7]/80">
                Crafted for North Bengal, Dooars, Sikkim, and Northeast India corridors—combining landslide-aware hill routes, transparent group budgets, local care guides, and multi-device crew safety.
              </p>
            </div>

            {/* Quick Navigation */}
            <div className="md:col-span-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#D48822]">
                Explore Pothik
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[#FDFBF7]/85">
                <button
                  type="button"
                  onClick={() => onSelectTab?.("explore")}
                  className="text-left hover:text-[#D48822] transition"
                >
                  Discover &amp; Hot Picks
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab?.("route")}
                  className="text-left hover:text-[#D48822] transition"
                >
                  Routes &amp; Hill Map
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab?.("budget")}
                  className="text-left hover:text-[#D48822] transition"
                >
                  Budget Calculator
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab?.("crew")}
                  className="text-left hover:text-[#D48822] transition"
                >
                  Crew, Pack &amp; Care
                </button>
                <button
                  type="button"
                  onClick={onOpenMeetup}
                  className="inline-flex items-center gap-1 text-left hover:text-[#D48822] transition"
                >
                  <Compass className="h-3.5 w-3.5 text-[#D48822]" />
                  Fair Meet-Up
                </button>
                <button
                  type="button"
                  onClick={onOpenAccessibility}
                  className="inline-flex items-center gap-1 text-left hover:text-[#D48822] transition"
                >
                  <Eye className="h-3.5 w-3.5 text-[#D48822]" />
                  Accessibility
                </button>
              </div>
            </div>

            {/* Regional Emergency Quick Strip */}
            <div className="md:col-span-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#D48822]">
                Hill Safety &amp; Help
              </h3>
              <div className="mt-3 space-y-2 text-xs">
                <div className="flex flex-wrap gap-2">
                  <a
                    href="tel:112"
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20"
                  >
                    <PhoneCall className="h-3 w-3 text-[#D48822]" />
                    Emergency 112
                  </a>
                  <a
                    href="tel:1363"
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20"
                  >
                    <PhoneCall className="h-3 w-3 text-[#D48822]" />
                    Tourist 1363
                  </a>
                </div>
                <button
                  type="button"
                  onClick={onOpenSos}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C0392B] px-3 py-1.5 font-bold text-white hover:bg-[#a33024] transition"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Open SOS &amp; Hospitals
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/15 pt-5 text-[11px] text-[#FDFBF7]/65 sm:flex-row">
            <span>
              Pothik · Built by Team CHRONEMICS&apos; for North Bengal, Dooars, Sikkim &amp; NER travelers
            </span>
            <span>
              Indicative fares &amp; converted currencies are estimates; confirm live hill road conditions before departure.
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
