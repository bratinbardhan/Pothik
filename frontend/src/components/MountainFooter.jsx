import React from "react";
import { Mountain, PhoneCall, Compass, ShieldAlert, Eye } from "lucide-react";

const WB_HERITAGE_ITEMS = [
  {
    title: "Darjeeling Himalayan Railway",
    subtitle: "UNESCO Toy Train · Est. 1881",
    icon: (
      <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path
          d="M3 21.5H25"
          stroke="#FAF8F3"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M5 17.5V12H10.5V9.5H15V12H20.5L22.5 14.5V17.5H5Z"
          stroke="#FAF8F3"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M18.5 12V8.5M17 8.5H20"
          stroke="#C87D1E"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M19 6.2C20 4.8 21.8 4.8 23 3.8"
          stroke="#C87D1E"
          strokeOpacity="0.8"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="8.5" cy="19.5" r="1.8" stroke="#C87D1E" strokeWidth="1.5" />
        <circle cx="14.2" cy="19.5" r="1.8" stroke="#C87D1E" strokeWidth="1.5" />
        <circle cx="19.8" cy="19.8" r="1.4" stroke="#C87D1E" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    title: "Royal Bengal Tiger & Dooars",
    subtitle: "Gorumara, Jaldapara & Sundarbans",
    icon: (
      <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <circle
          cx="14"
          cy="14"
          r="10.5"
          stroke="#FAF8F3"
          strokeOpacity="0.28"
          strokeWidth="1.5"
        />
        <path
          d="M9.5 18.2C9.5 15.6 11.4 13.8 14 13.8C16.6 13.8 18.5 15.6 18.5 18.2C18.5 19.9 16.9 20.8 14 20.8C11.1 20.8 9.5 19.9 9.5 18.2Z"
          stroke="#FAF8F3"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <ellipse
          cx="8"
          cy="12.5"
          rx="1.2"
          ry="1.7"
          transform="rotate(-18 8 12.5)"
          stroke="#C87D1E"
          strokeWidth="1.5"
        />
        <ellipse
          cx="11.8"
          cy="9.8"
          rx="1.2"
          ry="1.8"
          transform="rotate(-6 11.8 9.8)"
          stroke="#C87D1E"
          strokeWidth="1.5"
        />
        <ellipse
          cx="16.2"
          cy="9.8"
          rx="1.2"
          ry="1.8"
          transform="rotate(6 16.2 9.8)"
          stroke="#C87D1E"
          strokeWidth="1.5"
        />
        <ellipse
          cx="20"
          cy="12.5"
          rx="1.2"
          ry="1.7"
          transform="rotate(18 20 12.5)"
          stroke="#C87D1E"
          strokeWidth="1.5"
        />
      </svg>
    ),
  },
  {
    title: "Darjeeling Tea Estates",
    subtitle: "First-Flush Hill Gardens",
    icon: (
      <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path
          d="M14 23C14 17 14 11 14 5.5"
          stroke="#C87D1E"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M14 5.5C12.3 7.8 12.3 10.2 14 11.8C15.7 10.2 15.7 7.8 14 5.5Z"
          stroke="#C87D1E"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M14 18.5C9.5 18 6 15 5.5 10.5C9.5 10.5 13 13.5 14 18.5Z"
          stroke="#FAF8F3"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M14 18.5L9 13.6"
          stroke="#FAF8F3"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M14 16C18.5 15.5 22 12.5 22.5 8C18.5 8 15 11 14 16Z"
          stroke="#FAF8F3"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M14 16L19 11.1"
          stroke="#FAF8F3"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    title: "Teesta Coronation Bridge",
    subtitle: "Sevoke Gateway · 1941",
    icon: (
      <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path
          d="M3 11.5H25"
          stroke="#FAF8F3"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M5.5 11.5V19.5M22.5 11.5V19.5"
          stroke="#FAF8F3"
          strokeOpacity="0.7"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M5.5 19.5Q14 6 22.5 19.5"
          stroke="#C87D1E"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M9.5 11.5V14.6M14 11.5V12.8M18.5 11.5V14.6"
          stroke="#FAF8F3"
          strokeOpacity="0.5"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M3 22C7 20.8 10.5 23.2 14 22C17.5 20.8 21 23.2 25 22"
          stroke="#C87D1E"
          strokeOpacity="0.75"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
];

export default function MountainFooter({
  onSelectTab,
  onOpenMeetup,
  onOpenSos,
  onOpenAccessibility,
}) {
  return (
    <footer className="relative mt-20 text-[#FAF8F3]">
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
              <stop offset="0%" stopColor="#C87D1E" stopOpacity="0.32" />
              <stop offset="50%" stopColor="#1F5E3B" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#162A2C" stopOpacity="0.35" />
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
            fill="#1F5E3B"
            fillOpacity="0.55"
          />

          {/* Foreground Pine-Slate Mountain Range */}
          <path
            d="M0,158 L140,118 L295,146 L480,96 L655,140 L840,90 L1025,136 L1215,102 L1370,134 L1440,120 L1440,180 L0,180 Z"
            fill="#162A2C"
          />

          {/* Subtle Golden Horizon Highlight */}
          <path
            d="M420,46 L465,62 L495,55"
            stroke="#C87D1E"
            strokeOpacity="0.6"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M760,34 L805,52 L835,44"
            stroke="#C87D1E"
            strokeOpacity="0.6"
            strokeWidth="2"
            fill="none"
          />
        </svg>
      </div>

      {/* Main Footer Body */}
      <div className="bg-[#162A2C]">
        {/* NER Geometric Weave Accent Bar */}
        <div className="ner-weave-strip opacity-85" aria-hidden="true" />

        {/* Editorial Heritage Strip */}
        <div className="border-y border-white/10">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
            <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-display text-sm font-semibold tracking-tight text-[#FAF8F3]">
                Heritage of West Bengal &amp; the Eastern Himalayas
              </span>
              <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#C87D1E]/90">
                Living Landmarks
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {WB_HERITAGE_ITEMS.map((item) => (
                <div
                  key={item.title}
                  className="flex items-center gap-3 rounded-xl border border-white/10 px-3.5 py-2.5 transition-colors duration-200 hover:border-[#C87D1E]/45"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.02]">
                    {item.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[#FAF8F3]">
                      {item.title}
                    </div>
                    <div className="truncate text-[11px] text-[#FAF8F3]/65">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            {/* Brand & Regional Heritage */}
            <div className="md:col-span-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 border border-white/15">
                  <Mountain className="h-5 w-5 text-[#C87D1E]" />
                </span>
                <div>
                  <div className="font-display text-xl font-bold tracking-tight text-white">
                    pothik<span className="text-[#C87D1E]">.</span>
                  </div>
                  <div className="text-xs text-[#FAF8F3]/70">
                    Adaptive Hill &amp; Local Travel Companion
                  </div>
                </div>
              </div>
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#FAF8F3]/80">
                Built for North Bengal, Dooars, Sikkim, and Northeast India corridors—combining landslide-aware hill routes, transparent group budgets, local care guides, and multi-device crew safety.
              </p>
            </div>

            {/* Quick Navigation */}
            <div className="md:col-span-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#C87D1E]">
                Explore Pothik
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[#FAF8F3]/85">
                <button
                  type="button"
                  onClick={() => onSelectTab?.("explore")}
                  className="text-left hover:text-[#C87D1E] transition cursor-pointer"
                >
                  Discover &amp; Hot Picks
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab?.("route")}
                  className="text-left hover:text-[#C87D1E] transition cursor-pointer"
                >
                  Routes &amp; Hill Map
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab?.("budget")}
                  className="text-left hover:text-[#C87D1E] transition cursor-pointer"
                >
                  Budget Calculator
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab?.("crew")}
                  className="text-left hover:text-[#C87D1E] transition cursor-pointer"
                >
                  Crew, Pack &amp; Care
                </button>
                <button
                  type="button"
                  onClick={onOpenMeetup}
                  className="inline-flex items-center gap-1 text-left hover:text-[#C87D1E] transition cursor-pointer"
                >
                  <Compass className="h-3.5 w-3.5 text-[#C87D1E]" />
                  Fair Meet-Up
                </button>
                <button
                  type="button"
                  onClick={onOpenAccessibility}
                  className="inline-flex items-center gap-1 text-left hover:text-[#C87D1E] transition cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5 text-[#C87D1E]" />
                  Accessibility
                </button>
              </div>
            </div>

            {/* Regional Emergency Quick Strip */}
            <div className="md:col-span-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#C87D1E]">
                Hill Safety &amp; Help
              </h3>
              <div className="mt-3 space-y-2 text-xs">
                <div className="flex flex-wrap gap-2">
                  <a
                    href="tel:112"
                    className="font-mono-num inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20"
                  >
                    <PhoneCall className="h-3 w-3 text-[#C87D1E]" />
                    Emergency 112
                  </a>
                  <a
                    href="tel:1363"
                    className="font-mono-num inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20"
                  >
                    <PhoneCall className="h-3 w-3 text-[#C87D1E]" />
                    Tourist 1363
                  </a>
                </div>
                <button
                  type="button"
                  onClick={onOpenSos}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#B83227] px-3 py-1.5 font-bold text-white hover:bg-[#98271E] transition cursor-pointer"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Open SOS &amp; Hospitals
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/15 pt-5 text-[11px] text-[#FAF8F3]/65 sm:flex-row">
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
