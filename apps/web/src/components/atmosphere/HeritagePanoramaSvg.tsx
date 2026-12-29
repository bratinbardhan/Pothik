import { useState, type CSSProperties, type KeyboardEvent } from "react";
import * as m from "motion/react-m";
import { EDITORIAL_EASE, useShouldDisableMotion } from "@/design-system/motion";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";

type LandmarkId =
  | "royal-palace"
  | "royal-tiger"
  | "toy-train"
  | "coronation-bridge"
  | "monastery"
  | "tea-slopes"
  | "dooars-rhino";

interface HeritageLandmark {
  readonly id: LandmarkId;
  readonly label: string;
  readonly detail: string;
}

const LANDMARKS: readonly HeritageLandmark[] = [
  {
    id: "royal-palace",
    label: "Royal Bengal Palace & Bishnupur Terracotta",
    detail: "Cooch Behar Rajbari, Victoria Dome & Bengal Chala Arches",
  },
  {
    id: "royal-tiger",
    label: "Royal Bengal Tiger",
    detail: "Sundarbans Mangroves & Dooars Tall Grasslands",
  },
  {
    id: "toy-train",
    label: "Darjeeling Himalayan Railway",
    detail: "UNESCO Narrow-Gauge Steam Trail · Est. 1881",
  },
  {
    id: "coronation-bridge",
    label: "Sevoke Coronation Bridge & Teesta",
    detail: "Historic Arch Gateway to Kalimpong & Sikkim · 1941",
  },
  {
    id: "monastery",
    label: "Eastern Himalayan Monasteries",
    detail: "Ghoom, Rumtek & Pemayangtse Prayer Ridges",
  },
  {
    id: "tea-slopes",
    label: "Darjeeling First-Flush Tea Estates",
    detail: "Makaibari, Kurseong & Happy Valley Terraces",
  },
  {
    id: "dooars-rhino",
    label: "One-Horned Rhino & Dooars Sal Forests",
    detail: "Jaldapara, Gorumara & Northeast Wildlife Corridor",
  },
];

export interface HeritagePanoramaSvgProps {
  className?: string;
}

/**
 * Faithfully ported right-to-left West Bengal & Eastern Himalayas fine-line skyline.
 * Uses motion/react-m for LazyMotion strict compliance and disables motion in Trail Mode,
 * Reduced Motion, and High Contrast Mode.
 */
export function HeritagePanoramaSvg({ className }: HeritagePanoramaSvgProps) {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const disableMotion = useShouldDisableMotion();
  const [activeId, setActiveId] = useState<LandmarkId | null>(null);

  const canObserveViewport = typeof IntersectionObserver !== "undefined";
  const staticMode =
    !canObserveViewport || disableMotion || reduceMotion || highContrast;
  const activeLandmark =
    LANDMARKS.find((item) => item.id === activeId) ?? null;

  function groupStyle(id: LandmarkId): CSSProperties {
    const isActive = activeId === id;
    const isDimmed = activeId !== null && !isActive;
    const stroke = isActive ? "#C97A1B" : highContrast ? "#FFFFFF" : "#FBF9F4";
    const opacity = isActive ? 1 : isDimmed ? 0.24 : highContrast ? 0.92 : 0.62;
    return {
      stroke,
      opacity,
      transition: staticMode
        ? "none"
        : "stroke 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)",
      filter:
        isActive && !highContrast
          ? "drop-shadow(0 0 8px rgba(201, 122, 27, 0.45))"
          : "none",
      cursor: "pointer",
    };
  }

  function accentStroke(id: LandmarkId): string {
    return activeId === id ? "#FBF9F4" : "#C97A1B";
  }

  function toggleLandmark(id: LandmarkId): void {
    setActiveId((prev) => (prev === id ? null : id));
  }

  function handleKeyDown(
    event: KeyboardEvent<SVGGElement>,
    id: LandmarkId
  ): void {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleLandmark(id);
    }
  }

  const svgPanorama = (
    <>
      {!highContrast && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32"
          style={{
            background:
              "linear-gradient(270deg, rgba(201,122,27,0.16) 0%, rgba(27,94,63,0.14) 55%, rgba(19,38,37,0) 100%)",
          }}
        />
      )}

      <svg
        viewBox="0 0 1440 198"
        preserveAspectRatio="xMaxYMax slice"
        role="img"
        aria-label="Fine-line heritage skyline extending right to left across West Bengal and Northeast India: Royal Bengal Palace, Royal Bengal Tiger, Darjeeling Toy Train, Coronation Bridge, Himalayan Monastery, Darjeeling Tea Slopes, and One-Horned Rhino"
        className="block h-[118px] w-full sm:h-[152px] lg:h-[184px]"
      >
        <defs>
          <linearGradient id="pothik-horizon-rule" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0%" stopColor="#C97A1B" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#1B5E3F" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#FBF9F4" stopOpacity="0.28" />
          </linearGradient>
        </defs>

        {/* Subtle Distant Contour Whisper Extending Right to Left */}
        <path
          d="M1440,162 C1320,148 1220,154 1110,136 C990,116 890,138 770,124 C650,110 550,136 430,122 C310,108 180,146 0,166"
          fill="none"
          stroke="#1B5E3F"
          strokeWidth="1"
          strokeOpacity={highContrast ? "0.3" : "0.42"}
        />

        {/* 7. FAR LEFT (x=18..205): One-Horned Rhino & Dooars Sal Canopy (NER Gateway) */}
        <g
          tabIndex={0}
          role="button"
          aria-label="One-Horned Rhino and Dooars Sal Forests"
          onMouseEnter={() => setActiveId("dooars-rhino")}
          onFocus={() => setActiveId("dooars-rhino")}
          onClick={() => toggleLandmark("dooars-rhino")}
          onKeyDown={(e) => handleKeyDown(e, "dooars-rhino")}
          style={groupStyle("dooars-rhino")}
          fill="none"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="18" y="88" width="188" height="106" fill="transparent" stroke="none" />
          {/* Sal forest canopy silhouette */}
          <path d="M44,186 V128 M44,142 L32,130 M44,138 L58,126" strokeOpacity="0.72" />
          <path
            d="M22,126 C22,110 38,100 54,106 C64,98 84,104 82,120 C90,126 84,138 72,138 H32 C22,138 18,132 22,126 Z"
            strokeOpacity="0.65"
          />
          {/* Tall elephant grass reeds */}
          <path
            d="M158,186 C161,164 166,150 174,136 M168,186 C172,168 178,156 186,144 M179,186 C181,170 186,158 194,148"
            stroke={accentStroke("dooars-rhino")}
            strokeWidth="1.15"
          />
          {/* Great Indian One-Horned Rhino profile facing right toward the hills */}
          <path d="M74,186 V164 C74,151 84,142 98,140 C112,138 126,141 138,147 L148,144 L156,152 L164,144 C165,152 166,158 162,165 L154,168 L145,166 L142,186 M128,167 L127,186 M92,167 L91,186" />
          {/* Characteristic armor fold lines */}
          <path
            d="M104,142 C102,154 103,162 106,168 M126,144 C124,154 125,162 128,167"
            stroke={accentStroke("dooars-rhino")}
            strokeWidth="1.1"
          />
        </g>

        {/* 6. MID-LEFT (x=215..395): Darjeeling First-Flush Terraced Tea Slopes */}
        <g
          tabIndex={0}
          role="button"
          aria-label="Darjeeling First-Flush Tea Estates"
          onMouseEnter={() => setActiveId("tea-slopes")}
          onFocus={() => setActiveId("tea-slopes")}
          onClick={() => toggleLandmark("tea-slopes")}
          onKeyDown={(e) => handleKeyDown(e, "tea-slopes")}
          style={groupStyle("tea-slopes")}
          fill="none"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="215" y="102" width="182" height="90" fill="transparent" stroke="none" />
          {/* Terraced hillside contour rows */}
          <path d="M216,186 C255,156 298,142 342,148 C365,151 382,164 396,186" />
          <path d="M234,186 C268,164 306,156 346,162 C364,165 378,174 388,186" strokeOpacity="0.82" />
          <path d="M254,186 C284,173 314,169 348,174 C362,176 372,180 378,186" strokeOpacity="0.65" />
          {/* Fine-line tea sprig crest rising above the terrace */}
          <path d="M306,144 V116" stroke={accentStroke("tea-slopes")} />
          <path d="M306,133 C292,131 284,122 284,112 C296,112 304,120 306,133 Z" />
          <path d="M306,128 C320,126 328,117 328,107 C316,107 308,115 306,128 Z" />
          <path d="M306,116 C306,108 310,103 315,100 C316,107 312,113 306,116 Z" stroke={accentStroke("tea-slopes")} />
          {/* Distant pine silhouettes on ridge */}
          <path d="M258,154 L264,136 L270,154 M276,149 L281,134 L286,149 M348,152 L354,134 L360,152" strokeOpacity="0.7" />
        </g>

        {/* 5. LEFT-CENTER (x=405..565): Eastern Himalayan Monastery & Prayer Flags */}
        <g
          tabIndex={0}
          role="button"
          aria-label="Eastern Himalayan Monasteries"
          onMouseEnter={() => setActiveId("monastery")}
          onFocus={() => setActiveId("monastery")}
          onClick={() => toggleLandmark("monastery")}
          onKeyDown={(e) => handleKeyDown(e, "monastery")}
          style={groupStyle("monastery")}
          fill="none"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="405" y="72" width="160" height="120" fill="transparent" stroke="none" />
          {/* Prayer flag line fluttering to the left */}
          <path d="M408,144 Q434,156 462,126" stroke={accentStroke("monastery")} strokeWidth="1.05" strokeDasharray="3 3" />
          <path d="M418,148 V155 M428,149 V156 M438,146 V153 M448,140 V147" stroke={accentStroke("monastery")} strokeWidth="1" />
          {/* Golden finial spire */}
          <path d="M492,84 V98 M487,94 H497" stroke={accentStroke("monastery")} />
          {/* Upper curved gompa roof */}
          <path d="M460,114 C474,108 484,102 492,96 C500,102 510,108 524,114 H460 Z" stroke={accentStroke("monastery")} />
          {/* Mid curved roof */}
          <path d="M446,138 C464,132 478,125 492,118 C506,125 520,132 538,138 H446 Z" />
          {/* Monastery walls, arched doorway & windows */}
          <path d="M456,138 V186 H528 V138" />
          <path d="M468,114 V128 M516,114 V128" />
          <path d="M483,186 V160 C483,154 501,154 501,160 V186" stroke={accentStroke("monastery")} />
          <rect x="464" y="150" width="10" height="12" rx="1" />
          <rect x="510" y="150" width="10" height="12" rx="1" />
          <path d="M442,186 H542" />
        </g>

        {/* 4. CENTER (x=575..780): Sevoke Coronation Bridge & Teesta River */}
        <g
          tabIndex={0}
          role="button"
          aria-label="Sevoke Coronation Bridge and River Teesta"
          onMouseEnter={() => setActiveId("coronation-bridge")}
          onFocus={() => setActiveId("coronation-bridge")}
          onClick={() => toggleLandmark("coronation-bridge")}
          onKeyDown={(e) => handleKeyDown(e, "coronation-bridge")}
          style={groupStyle("coronation-bridge")}
          fill="none"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="575" y="92" width="206" height="100" fill="transparent" stroke="none" />
          {/* Bridge deck & parapet */}
          <path d="M578,116 H778" strokeWidth="1.5" />
          <path d="M578,110 H778" strokeOpacity="0.65" strokeWidth="1.05" />
          {/* Twin stone abutments */}
          <path d="M594,116 V184 M606,116 V184 M750,116 V184 M762,116 V184" />
          {/* Iconic grand reinforced concrete parabolic arch */}
          <path d="M606,178 C624,132 652,119 678,119 C704,119 732,132 750,178" stroke={accentStroke("coronation-bridge")} strokeWidth="1.7" />
          <path d="M614,180 C630,138 655,126 678,126 C701,126 726,138 742,180" strokeOpacity="0.7" strokeWidth="1.1" />
          {/* Vertical spandrel columns */}
          <path d="M626,116 V148 M642,116 V132 M660,116 V122 M696,116 V122 M714,116 V132 M730,116 V148" strokeWidth="1.15" />
          {/* Emerald Teesta river ripples below */}
          <path d="M598,186 Q620,180 642,186 T686,186 T730,186 T768,186" stroke={accentStroke("coronation-bridge")} strokeWidth="1.2" />
        </g>

        {/* 3. RIGHT-CENTER (x=790..995): Darjeeling Himalayan Railway Toy Train */}
        <g
          tabIndex={0}
          role="button"
          aria-label="Darjeeling Himalayan Railway Toy Train"
          onMouseEnter={() => setActiveId("toy-train")}
          onFocus={() => setActiveId("toy-train")}
          onClick={() => toggleLandmark("toy-train")}
          onKeyDown={(e) => handleKeyDown(e, "toy-train")}
          style={groupStyle("toy-train")}
          fill="none"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="790" y="76" width="206" height="116" fill="transparent" stroke="none" />
          {/* Curled steam plumes drifting gently leftward */}
          <path
            d="M842,108 C836,97 822,94 812,99 C804,92 794,95 790,102"
            stroke={accentStroke("toy-train")}
            strokeWidth="1.2"
          />
          <path d="M846,101 C844,92 835,88 827,91" strokeOpacity="0.65" strokeWidth="1.05" />
          {/* B-Class Steam Locomotive facing left (moving right-to-left) */}
          <path d="M836,126 H850 V108 H840 V126" stroke={accentStroke("toy-train")} />
          <path d="M824,164 H894 V126 H864 V116 H854 V126 H828 L824,136 V164 Z" />
          {/* Cab roof & window */}
          <path d="M862,126 H898 L895,120 H864" />
          <rect x="872" y="132" width="14" height="12" rx="1.5" stroke={accentStroke("toy-train")} />
          {/* Cowcatcher front */}
          <path d="M824,164 L812,174 H824" />
          {/* Heritage passenger carriage coupled behind */}
          <path d="M894,158 H906" stroke={accentStroke("toy-train")} />
          <rect x="906" y="128" width="84" height="36" rx="2.5" />
          <path d="M902,128 H994" />
          <rect x="914" y="136" width="14" height="12" rx="1" />
          <rect x="935" y="136" width="14" height="12" rx="1" />
          <rect x="956" y="136" width="14" height="12" rx="1" />
          <rect x="975" y="136" width="10" height="12" rx="1" />
          {/* Spoked narrow-gauge wheels */}
          <circle cx="838" cy="171" r="6.5" stroke={accentStroke("toy-train")} />
          <circle cx="860" cy="171" r="6.5" stroke={accentStroke("toy-train")} />
          <circle cx="882" cy="171" r="6.5" stroke={accentStroke("toy-train")} />
          <circle cx="924" cy="171" r="5.5" />
          <circle cx="972" cy="171" r="5.5" />
          {/* Narrow-gauge track & sleepers */}
          <path d="M798,179 H996" strokeWidth="1.4" />
          <path d="M808,179 V184 M826,179 V184 M844,179 V184 M862,179 V184 M880,179 V184 M898,179 V184 M916,179 V184 M934,179 V184 M952,179 V184 M970,179 V184 M988,179 V184" strokeOpacity="0.6" />
        </g>

        {/* 2. MID-RIGHT (x=1010..1185): Royal Bengal Tiger in Sundarbans & Dooars Reeds */}
        <g
          tabIndex={0}
          role="button"
          aria-label="Royal Bengal Tiger of Sundarbans and Dooars"
          onMouseEnter={() => setActiveId("royal-tiger")}
          onFocus={() => setActiveId("royal-tiger")}
          onClick={() => toggleLandmark("royal-tiger")}
          onKeyDown={(e) => handleKeyDown(e, "royal-tiger")}
          style={groupStyle("royal-tiger")}
          fill="none"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="1010" y="96" width="176" height="96" fill="transparent" stroke="none" />
          {/* Swaying mangrove & Dooars reeds */}
          <path
            d="M1018,186 C1021,162 1028,146 1036,132 M1158,186 C1162,160 1168,144 1178,128 M1168,186 C1172,166 1178,154 1184,142"
            stroke={accentStroke("royal-tiger")}
            strokeWidth="1.15"
          />
          {/* Striding Royal Bengal Tiger facing left (flowing right-to-left) */}
          <path d="M1044,154 L1035,158 L1038,166 L1049,166 L1056,186 M1044,154 L1047,144 L1055,148 C1068,140 1090,136 1114,140 C1130,142 1142,150 1146,162 L1150,186 M1134,166 L1128,186 M1076,164 L1072,186 M1064,166 C1084,164 1106,165 1126,166" />
          {/* Graceful curled tiger tail */}
          <path d="M1142,148 C1158,142 1168,126 1158,118 C1151,113 1144,119 1148,125" stroke={accentStroke("royal-tiger")} />
          {/* Characteristic Bengal tiger stripes */}
          <path
            d="M1076,142 L1074,154 M1088,140 L1085,156 M1100,139 L1098,155 M1112,141 L1110,155 M1124,144 L1122,156"
            stroke={accentStroke("royal-tiger")}
            strokeWidth="1.2"
          />
        </g>

        {/* 1. FAR RIGHT ANCHOR (x=1195..1435): Royal Bengal Palace Dome & Bishnupur Terracotta Arch */}
        <g
          tabIndex={0}
          role="button"
          aria-label="Royal Bengal Palace and Bishnupur Terracotta Architecture"
          onMouseEnter={() => setActiveId("royal-palace")}
          onFocus={() => setActiveId("royal-palace")}
          onClick={() => toggleLandmark("royal-palace")}
          onKeyDown={(e) => handleKeyDown(e, "royal-palace")}
          style={groupStyle("royal-palace")}
          fill="none"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="1195" y="42" width="240" height="150" fill="transparent" stroke="none" />
          {/* Bishnupur curved Bengali chala terracotta temple arch */}
          <path d="M1200,186 V142 C1214,132 1236,132 1250,142 V186" />
          <path d="M1208,136 C1218,122 1232,122 1242,136" stroke={accentStroke("royal-palace")} />
          <path d="M1225,118 V126 M1212,186 V160 C1212,152 1238,152 1238,160 V186" stroke={accentStroke("royal-palace")} />
          {/* Grand Royal Bengal Palace / Cooch Behar Rajbari central dome */}
          <path d="M1344,50 V66" stroke={accentStroke("royal-palace")} strokeWidth="1.5" />
          <circle cx="1344" cy="68" r="2.2" fill="#C97A1B" stroke="none" />
          <path d="M1312,104 C1312,80 1326,68 1344,68 C1362,68 1376,80 1376,104" strokeWidth="1.5" />
          <path d="M1326,104 C1326,84 1334,72 1344,68 C1354,72 1362,84 1362,104" strokeOpacity="0.6" strokeWidth="1.05" />
          {/* Drum & corner chhatri cupolas */}
          <path d="M1304,104 H1384 M1308,104 V120 M1380,104 V120" />
          <path d="M1274,122 C1274,112 1286,112 1286,122 M1402,122 C1402,112 1414,112 1414,122" stroke={accentStroke("royal-palace")} />
          {/* Palace grand facade, colonnades & central royal portal */}
          <path d="M1262,122 H1426 V186 H1262 Z" />
          <path d="M1262,134 H1426" strokeOpacity="0.7" />
          {/* Symmetrical colonnade arches */}
          <path d="M1276,186 V148 C1276,142 1290,142 1290,148 V186" />
          <path d="M1300,186 V148 C1300,142 1314,142 1314,148 V186" />
          <path d="M1328,186 V144 C1328,134 1360,134 1360,144 V186" stroke={accentStroke("royal-palace")} strokeWidth="1.5" />
          <path d="M1374,186 V148 C1374,142 1388,142 1388,148 V186" />
          <path d="M1398,186 V148 C1398,142 1412,142 1412,148 V186" />
          {/* Royal plinth steps */}
          <path d="M1254,186 H1434" strokeWidth="1.6" />
        </g>

        {/* Continuous Right-to-Left Ground Baseline */}
        <line
          x1="0"
          y1="187"
          x2="1440"
          y2="187"
          stroke="url(#pothik-horizon-rule)"
          strokeWidth="1.5"
        />
      </svg>
    </>
  );

  return (
    <div className={cn("relative mt-4 w-full select-none", className)}>
      {/* Quiet Single-Line Caption Whisper */}
      <div className="mx-auto flex min-h-[26px] max-w-7xl items-center justify-between gap-3 px-4 pb-1 sm:px-6 lg:px-8">
        <span className="font-mono-num shrink-0 text-[10px] uppercase tracking-[0.18em] text-[#FBF9F4]/55">
          West Bengal &amp; Eastern Himalayas · Line Atlas
        </span>
        <span
          className="min-w-0 truncate text-right text-[11px] transition-colors duration-200"
          aria-live="polite"
        >
          {activeLandmark ? (
            <>
              <span className="font-semibold text-[#C97A1B]">
                {activeLandmark.label}
              </span>
              <span className="hidden text-[#FBF9F4]/65 sm:inline">
                {" · "}
                {activeLandmark.detail}
              </span>
            </>
          ) : (
            <span className="font-display italic font-medium text-[#FBF9F4]/60">
              Hover or tap a silhouette along the horizon
            </span>
          )}
        </span>
      </div>

      {staticMode ? (
        <div
          className="relative w-full overflow-hidden"
          onMouseLeave={() => setActiveId(null)}
        >
          {svgPanorama}
        </div>
      ) : (
        <m.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.48, ease: EDITORIAL_EASE }}
          className="relative w-full overflow-hidden"
          onMouseLeave={() => setActiveId(null)}
        >
          {svgPanorama}
        </m.div>
      )}
    </div>
  );
}

export default HeritagePanoramaSvg;
