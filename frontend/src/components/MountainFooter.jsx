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
      {/* Panoramic West Bengal Heritage Mountain Skyline (Tea Gardens + Toy Train + Teesta Arch + Royal Bengal Tiger) */}
      <div className="pointer-events-none relative -mb-px w-full overflow-hidden leading-none">
        <svg
          viewBox="0 0 1440 210"
          preserveAspectRatio="none"
          className="block h-32 w-full sm:h-44"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="wbDawnSky" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#D48822" stopOpacity="0.28" />
              <stop offset="50%" stopColor="#2E6F40" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#2A4356" stopOpacity="0.34" />
            </linearGradient>
          </defs>

          {/* Far Kanchenjunga Snow Range */}
          <path
            d="M0,150 L130,88 L260,126 L430,42 L590,114 L745,28 L915,104 L1115,48 L1295,106 L1440,66 L1440,210 L0,210 Z"
            fill="url(#wbDawnSky)"
          />

          {/* Golden Sunrise Rim on Kanchenjunga Peaks */}
          <path
            d="M430,42 L475,62 L512,56 M745,28 L792,50 L828,43"
            stroke="#D48822"
            strokeOpacity="0.65"
            strokeWidth="2.2"
            fill="none"
          />

          {/* Mid Darjeeling Tea-Garden Terraced Foothills */}
          <path
            d="M0,164 C160,118 320,148 490,110 C670,70 840,144 1040,112 C1210,84 1340,126 1440,114 L1440,210 L0,210 Z"
            fill="#2E6F40"
            fillOpacity="0.6"
          />

          {/* Curved Tea-Terrace Contour Lines on Left Slope */}
          <path
            d="M28,176 C135,146 250,162 365,140 M14,192 C145,164 265,178 395,156"
            stroke="#FDFBF7"
            strokeOpacity="0.24"
            strokeWidth="1.6"
            fill="none"
          />

          {/* Darjeeling Himalayan Toy Train Climbing Along the Mid Ridge */}
          <g transform="translate(525, 92) rotate(-5)">
            {/* Steam Puffs */}
            <circle cx="112" cy="-6" r="5" fill="#FDFBF7" fillOpacity="0.55" />
            <circle cx="101" cy="-12" r="7" fill="#FDFBF7" fillOpacity="0.4" />
            <circle cx="88" cy="-16" r="8.5" fill="#FDFBF7" fillOpacity="0.26" />
            {/* Narrow-Gauge Rail Line */}
            <path d="M-24,25 L155,25" stroke="#D48822" strokeOpacity="0.7" strokeWidth="2" />
            {/* Heritage Blue Coaches */}
            <rect x="0" y="7" width="38" height="15" rx="2.5" fill="#2A4356" stroke="#D48822" strokeWidth="1.2" />
            <rect x="5" y="10" width="7" height="5" rx="1" fill="#FDFBF7" fillOpacity="0.85" />
            <rect x="15.5" y="10" width="7" height="5" rx="1" fill="#FDFBF7" fillOpacity="0.85" />
            <rect x="26" y="10" width="7" height="5" rx="1" fill="#FDFBF7" fillOpacity="0.85" />
            <rect x="43" y="7" width="38" height="15" rx="2.5" fill="#2A4356" stroke="#D48822" strokeWidth="1.2" />
            <rect x="48" y="10" width="7" height="5" rx="1" fill="#FDFBF7" fillOpacity="0.85" />
            <rect x="58.5" y="10" width="7" height="5" rx="1" fill="#FDFBF7" fillOpacity="0.85" />
            <rect x="69" y="10" width="7" height="5" rx="1" fill="#FDFBF7" fillOpacity="0.85" />
            {/* Steam Locomotive */}
            <rect x="86" y="8" width="32" height="14" rx="2" fill="#1B3040" stroke="#D48822" strokeWidth="1.2" />
            <rect x="88" y="3" width="12" height="8" rx="1.5" fill="#2A4356" />
            <rect x="108" y="1" width="5" height="8" rx="1" fill="#D48822" />
            <circle cx="93" cy="23" r="3" fill="#D48822" />
            <circle cx="104" cy="23" r="3" fill="#D48822" />
            <circle cx="114" cy="23" r="3" fill="#D48822" />
          </g>

          {/* Coronation / Teesta Arch Bridge Silhouette in Valley */}
          <g transform="translate(830, 134)" opacity="0.72">
            <path d="M0,18 L120,18" stroke="#FDFBF7" strokeWidth="2.4" />
            <path d="M12,42 Q60,-6 108,42" stroke="#D48822" strokeWidth="2.6" fill="none" />
            <path d="M32,18 L32,30 M48,18 L48,22 M72,18 L72,22 M88,18 L88,30" stroke="#FDFBF7" strokeWidth="1.4" />
          </g>

          {/* Foreground Brahmaputra Slate Mountain Range */}
          <path
            d="M0,178 L155,134 L315,164 L495,120 L670,158 L860,118 L1045,152 L1225,118 L1375,146 L1440,136 L1440,210 L0,210 Z"
            fill="#2A4356"
          />

          {/* Royal Bengal Tiger Prowling on Dooars Forest Ridge (Right) */}
          <g transform="translate(1155, 86) scale(1.05)">
            <path
              d="M12,32 C18,24 28,22 39,23 C48,23 55,18 64,19 C70,20 74,23 79,23 C83,23 86,26 84,29 C81,31 76,30 73,32 L72,42 L66,42 L66,34 C59,34 52,35 46,34 L44,42 L38,42 L39,34 C32,34 26,33 21,34 L18,42 L12,42 L14,34 C7,35 2,38 -4,35 C-10,32 -12,26 -8,22 C-5,20 -3,23 -4,26 C-5,29 0,31 6,30 Z"
              fill="#D48822"
              fillOpacity="0.92"
            />
            <path
              d="M32,24 L30,32 M41,23 L39,33 M50,22 L48,32 M59,21 L58,29"
              stroke="#2A4356"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </g>
        </svg>
      </div>

      {/* Main Footer Body */}
      <div className="bg-[#2A4356]">
        {/* West Bengal Heritage Strip */}
        <div className="border-y border-white/10 bg-[#223747]/80">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs sm:px-6">
            <span className="font-display text-sm font-bold text-[#D48822]">
              Heritage of West Bengal &amp; the Eastern Himalayas
            </span>
            <div className="flex flex-wrap items-center gap-4 text-[11px] font-medium text-[#FDFBF7]/85">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#D48822]" />
                Darjeeling Himalayan Toy Train
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#D48822]" />
                Royal Bengal Tiger &amp; Dooars
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#2E6F40]" />
                Darjeeling Tea Gardens
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#FDFBF7]/75" />
                Teesta Coronation Bridge
              </span>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            {/* Brand & Story */}
            <div className="md:col-span-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10">
                  <Mountain className="h-5 w-5 text-[#D48822]" />
                </span>
                <div>
                  <div className="font-display text-xl font-bold tracking-tight text-white">
                    pothik<span className="text-[#D48822]">.</span>
                  </div>
                  <div className="text-xs text-[#FDFBF7]/70">
                    Local Hill &amp; Regional Travel Companion
                  </div>
                </div>
              </div>
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#FDFBF7]/78">
                Built from Siliguri for travelers exploring Darjeeling tea hills, Dooars forests, Kalimpong ridges, and Sikkim passes—with transparent group budgets, alternate hill routes, and live safety tools.
              </p>
            </div>

            {/* Quick Navigation */}
            <div className="md:col-span-4">
              <h3 className="font-display text-sm font-bold text-[#D48822]">
                Explore Pothik
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs text-[#FDFBF7]/85">
                <button
                  type="button"
                  onClick={() => onSelectTab?.("explore")}
                  className="text-left transition hover:text-[#D48822]"
                >
                  Discover &amp; Hot Picks
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab?.("route")}
                  className="text-left transition hover:text-[#D48822]"
                >
                  Routes &amp; Hill Map
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab?.("budget")}
                  className="text-left transition hover:text-[#D48822]"
                >
                  Budget Calculator
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab?.("crew")}
                  className="text-left transition hover:text-[#D48822]"
                >
                  Crew, Pack &amp; Care
                </button>
                <button
                  type="button"
                  onClick={onOpenMeetup}
                  className="inline-flex items-center gap-1 text-left transition hover:text-[#D48822]"
                >
                  <Compass className="h-3.5 w-3.5 text-[#D48822]" />
                  Fair Meet-Up
                </button>
                <button
                  type="button"
                  onClick={onOpenAccessibility}
                  className="inline-flex items-center gap-1 text-left transition hover:text-[#D48822]"
                >
                  <Eye className="h-3.5 w-3.5 text-[#D48822]" />
                  Accessibility
                </button>
              </div>
            </div>

            {/* Emergency Help */}
            <div className="md:col-span-3">
              <h3 className="font-display text-sm font-bold text-[#D48822]">
                Hill Safety &amp; Help
              </h3>
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex flex-wrap gap-2">
                  <a
                    href="tel:112"
                    className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 font-semibold text-white transition hover:bg-white/20"
                  >
                    <PhoneCall className="h-3 w-3 text-[#D48822]" />
                    Emergency 112
                  </a>
                  <a
                    href="tel:1363"
                    className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 font-semibold text-white transition hover:bg-white/20"
                  >
                    <PhoneCall className="h-3 w-3 text-[#D48822]" />
                    Tourist 1363
                  </a>
                </div>
                <button
                  type="button"
                  onClick={onOpenSos}
                  className="pothik-sos-btn inline-flex items-center gap-1.5 rounded-full bg-[#C0392B] px-3.5 py-1.5 font-bold text-white hover:bg-[#a33024]"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Open SOS &amp; Hospitals
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/12 pt-5 text-[11px] text-[#FDFBF7]/65 sm:flex-row">
            <span>
              Pothik · Crafted by Team CHRONEMICS&apos; in Siliguri, West Bengal
            </span>
            <span>
              Fares and converted rates are planning estimates; confirm live hill road status before departure.
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
