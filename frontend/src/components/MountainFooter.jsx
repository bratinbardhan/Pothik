import React from "react";
import { motion } from "framer-motion";
import {
  ArrowUp,
  ChevronRight,
  Compass,
  Eye,
  MapPin,
  Phone,
  ShieldAlert,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

function ToyTrainEmblem() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M3 21.5H25" stroke="#C87D1E" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M5 17.5H22V12.5H15.5V9.5H9.5V12.5H5V17.5Z" stroke="#FAF8F3" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M18.5 12.5V8.5H20.8V12.5" stroke="#C87D1E" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M19.5 6.8C20.5 5.4 22.3 5.2 23.4 5.9" stroke="#FAF8F3" strokeOpacity="0.65" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="8.5" cy="19.3" r="1.7" stroke="#C87D1E" strokeWidth="1.3" />
      <circle cx="14" cy="19.3" r="1.7" stroke="#C87D1E" strokeWidth="1.3" />
      <circle cx="19.5" cy="19.3" r="1.7" stroke="#C87D1E" strokeWidth="1.3" />
    </svg>
  );
}

function BengalTigerEmblem() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path
        d="M6.5 9.5L4.5 6.5L8.8 7.5C10.3 6.6 12.1 6.2 14 6.2C15.9 6.2 17.7 6.6 19.2 7.5L23.5 6.5L21.5 9.5C22.4 11 22.8 12.8 22.5 14.8C22 18.2 18.6 21.6 14 22.5C9.4 21.6 6 18.2 5.5 14.8C5.2 12.8 5.6 11 6.5 9.5Z"
        stroke="#FAF8F3"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path d="M14 6.5V9.5M10.5 7.5L11.5 10M17.5 7.5L16.5 10" stroke="#C87D1E" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M7 13.5H9.6M18.4 13.5H21" stroke="#C87D1E" strokeWidth="1.25" strokeLinecap="round" />
      <circle cx="10.8" cy="13.8" r="0.9" fill="#FAF8F3" />
      <circle cx="17.2" cy="13.8" r="0.9" fill="#FAF8F3" />
      <path d="M12.5 16.5L14 17.8L15.5 16.5M14 17.8V19.6" stroke="#C87D1E" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TeaSprigEmblem() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M14 23V9.5" stroke="#C87D1E" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M14 10C14 7 15.6 5.2 17 4.2C17.4 6.5 16.5 8.8 14 10Z" stroke="#C87D1E" strokeWidth="1.3" fill="#C87D1E" fillOpacity="0.2" />
      <path d="M14 17.5C9.5 17 6.2 14.4 5.5 10.5C9.4 10.2 12.6 12.6 14 17.5Z" stroke="#FAF8F3" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M14 15.5C18.5 15 21.8 12.4 22.5 8.5C18.6 8.2 15.4 10.6 14 15.5Z" stroke="#FAF8F3" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M7.5 22.2C10.5 21.4 17.5 21.4 20.5 22.2" stroke="#1F5E3B" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function CoronationBridgeEmblem() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M3 10.5H25" stroke="#FAF8F3" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M6.5 19.5C7.6 13.8 10.4 11 14 11C17.6 11 20.4 13.8 21.5 19.5" stroke="#C87D1E" strokeWidth="1.45" strokeLinecap="round" />
      <path d="M5.5 10.5V19.5M22.5 10.5V19.5M10.5 10.5V13.4M17.5 10.5V13.4M14 10.5V11.2" stroke="#FAF8F3" strokeWidth="1.25" strokeLinecap="round" />
      <path d="M3 21.8C6 20.6 9 23 12 21.8C15 20.6 18 23 21 21.8C22.6 21.2 24 21.4 25 21.8" stroke="#1F5E3B" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function MonasteryEmblem() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M14 4.5V7.5" stroke="#C87D1E" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M8.5 10.8C10.5 9.8 12.2 8.7 14 7.4C15.8 8.7 17.5 9.8 19.5 10.8H8.5Z" stroke="#C87D1E" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M5.5 15.2C8.4 14.3 11.2 13.2 14 12.2C16.8 13.2 19.6 14.3 22.5 15.2H5.5Z" stroke="#FAF8F3" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M7.5 15.2V21.5H20.5V15.2" stroke="#FAF8F3" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M12.2 21.5V17.8H15.8V21.5M4.5 21.5H23.5" stroke="#C87D1E" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TerracottaCraftEmblem() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M6.5 22V12.5C6.5 8.5 9.8 5.5 14 5.5C18.2 5.5 21.5 8.5 21.5 12.5V22H6.5Z" stroke="#FAF8F3" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M9.8 22V13.8C9.8 11.4 11.7 9.5 14 9.5C16.3 9.5 18.2 11.4 18.2 13.8V22" stroke="#C87D1E" strokeWidth="1.3" />
      <path d="M14 5.5V9.5M14 13.5L16.2 15.7L14 17.9L11.8 15.7L14 13.5Z" stroke="#C87D1E" strokeWidth="1.25" strokeLinejoin="round" />
      <path d="M4.5 22H23.5" stroke="#FAF8F3" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  );
}

const HERITAGE_PLATES = [
  {
    id: "dhr",
    title: "Darjeeling Himalayan Railway",
    meta: "UNESCO · Est. 1881",
    region: "New Jalpaiguri to Ghoom (2,258 m)",
    note: "Two-foot narrow-gauge steam trail winding through Batasia Loop and misty pine switchbacks.",
    Icon: ToyTrainEmblem,
  },
  {
    id: "dooars",
    title: "Royal Bengal Tiger & Dooars",
    meta: "Gorumara · Jaldapara · Sundarbans",
    region: "Foothill Sal Forests & Delta",
    note: "Protected alluvial grasslands, one-horned rhino corridors, and Bengal's iconic tiger habitats.",
    Icon: BengalTigerEmblem,
  },
  {
    id: "tea",
    title: "Darjeeling First-Flush Tea",
    meta: "GI Heritage · Since 1841",
    region: "Makaibari · Kurseong · Happy Valley",
    note: "High-elevation spring leaves hand-plucked across terraced Himalayan slopes above the clouds.",
    Icon: TeaSprigEmblem,
  },
  {
    id: "coronation",
    title: "Coronation Bridge & Teesta",
    meta: "Sevoke Gorge · Built 1941",
    region: "Gateway to Kalimpong & Sikkim",
    note: "Iconic reinforced concrete arch spanning the emerald Teesta where plains meet mountain valleys.",
    Icon: CoronationBridgeEmblem,
  },
  {
    id: "monasteries",
    title: "Eastern Himalayan Monasteries",
    meta: "Ghoom · Rumtek · Pemayangtse",
    region: "Living Buddhist Ridge Craft",
    note: "Centuries-old hillside gumphas, brass prayer wheels, butter lamps, and quiet cedar courtyards.",
    Icon: MonasteryEmblem,
  },
  {
    id: "craft",
    title: "Bengal Terracotta, Silk & Letters",
    meta: "Bishnupur · Baluchari · Shantiniketan",
    region: "Timeless Cultural Lineage",
    note: "From terracotta temple arches and woven silks to the timeless Bengali spirit of wandering.",
    Icon: TerracottaCraftEmblem,
  },
];

const REGIONAL_CIRCUITS = [
  { name: "Darjeeling", region: "Darjeeling Hills", elevation_m: 2042, lat: 27.041, lng: 88.2663 },
  { name: "Kurseong", region: "Darjeeling Hills", elevation_m: 1458, lat: 26.8821, lng: 88.2789 },
  { name: "Mirik", region: "Darjeeling Hills", elevation_m: 1495, lat: 26.8855, lng: 88.1862 },
  { name: "Kalimpong", region: "Kalimpong Hills", elevation_m: 1247, lat: 27.0594, lng: 88.4695 },
  { name: "Lataguri", region: "Dooars Forest", elevation_m: 110, lat: 26.7069, lng: 88.7681 },
  { name: "Gangtok", region: "East Sikkim", elevation_m: 1650, lat: 27.3389, lng: 88.6065 },
];

const HILL_HELPLINES = [
  { label: "National Emergency", number: "112" },
  { label: "West Bengal Tourism", number: "1363" },
  { label: "Ambulance & Medical", number: "108" },
  { label: "Sikkim Hill Control", number: "03592-202637" },
];

export default function MountainFooter({
  onNavigateTab,
  onSelectTab,
  onSelectDestination,
  onOpenSos,
  onOpenAccessibility,
}) {
  const { highContrast, reduceMotion, currency } = usePreferences();

  function handleScrollTop() {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function handleTabJump(tabId) {
    const navigate = onNavigateTab || onSelectTab;
    if (navigate) {
      navigate(tabId);
    }
    const target = document.getElementById("planner-section");
    if (target) {
      target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    }
  }

  function handleCircuitClick(circuit) {
    if (onSelectDestination) {
      onSelectDestination({
        destination_name: circuit.name,
        region: circuit.region,
        elevation_m: circuit.elevation_m,
        lat: circuit.lat,
        lng: circuit.lng,
      });
    } else {
      handleScrollTop();
    }
  }

  return (
    <footer className="relative mt-16 w-full overflow-hidden text-[#FAF8F3]">
      {/* Clean 3-Layer Himalayan Mountain Skyline Silhouette (Zero Cartoon Clipart) */}
      <div
        className="relative -mb-px w-full select-none bg-transparent leading-none"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 1440 156"
          preserveAspectRatio="none"
          className="block h-24 w-full sm:h-32 lg:h-36"
        >
          <defs>
            <linearGradient id="pothik-dawn-glow" x1="0.5" y1="0" x2="0.5" y2="1">
              <stop offset="0%" stopColor="#C87D1E" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#C87D1E" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="pothik-mid-ridge" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1F5E3B" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#162A2C" stopOpacity="0.96" />
            </linearGradient>
          </defs>

          {!highContrast && (
            <ellipse cx="760" cy="76" rx="340" ry="62" fill="url(#pothik-dawn-glow)" />
          )}

          {/* Far Snow-Haze Kanchenjunga Massif */}
          <path
            d="M0,128 L120,92 L245,112 L380,68 L510,98 L650,42 L760,22 L860,54 L995,86 L1130,52 L1275,92 L1440,72 L1440,156 L0,156 Z"
            fill="#C87D1E"
            fillOpacity={highContrast ? "0.2" : "0.26"}
          />

          {/* Mid First-Flush Darjeeling Tea Slopes */}
          <path
            d="M0,136 L145,104 L290,124 L455,84 L610,118 L775,74 L940,108 L1105,78 L1270,114 L1440,94 L1440,156 L0,156 Z"
            fill="url(#pothik-mid-ridge)"
          />

          {/* Subtle Morning Mist Veil Between Mid & Foreground Ridges */}
          {!highContrast && (
            <path
              d="M0,138 Q360,114 720,132 T1440,124 L1440,156 L0,156 Z"
              fill="#FAF8F3"
              fillOpacity="0.08"
            />
          )}

          {/* Foreground Deep Pine-Slate Foothills */}
          <path
            d="M0,146 L180,118 L345,138 L535,106 L720,134 L915,104 L1115,134 L1295,112 L1440,132 L1440,156 L0,156 Z"
            fill="#162A2C"
          />
        </svg>
      </div>

      {/* Main Deep Pine-Slate Footer Body */}
      <div className="relative bg-[#162A2C] pb-24 pt-10 lg:pb-12">
        {/* Subtle Ambient Topographic Glow (Disabled in High Contrast) */}
        {!highContrast && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-64 opacity-30"
            style={{
              background:
                "radial-gradient(60% 100% at 50% 0%, rgba(31,94,59,0.45) 0%, rgba(22,42,44,0) 100%)",
            }}
            aria-hidden="true"
          />
        )}

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Section 1: Museum-Editorial Heritage of West Bengal & North Bengal Gallery */}
          <div className="border-b border-white/10 pb-10">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono-num text-[11px] font-medium uppercase tracking-[0.2em] text-[#C87D1E]">
                  Cultural Atlas · 21.5°N to 27.9°N
                </p>
                <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Heritage of West Bengal &amp; the Eastern Himalayas
                </h2>
              </div>
              <p className="font-display-italic max-w-md text-sm text-[#FAF8F3]/75">
                Rooted in the hills, tea valleys, river bridges, and living craft traditions linking Siliguri, Darjeeling, Dooars, and Sikkim.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {HERITAGE_PLATES.map((plate, idx) => {
                const Emblem = plate.Icon;
                return (
                  <motion.article
                    key={plate.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: "some" }}
                    transition={{ duration: 0.24, delay: reduceMotion ? 0 : idx * 0.04 }}
                    className="group relative flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-colors duration-200 hover:border-[#C87D1E]/45 hover:bg-white/[0.055]"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#162A2C] transition-colors duration-200 group-hover:border-[#C87D1E]/60">
                        <Emblem />
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="font-mono-num block text-[10px] font-medium uppercase tracking-wider text-[#C87D1E]">
                          {plate.meta}
                        </span>
                        <h3 className="font-display mt-0.5 text-base font-bold leading-snug text-white">
                          {plate.title}
                        </h3>
                        <p className="mt-0.5 text-[11px] font-medium text-[#FAF8F3]/60">
                          {plate.region}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 border-t border-white/8 pt-2.5 text-xs leading-relaxed text-[#FAF8F3]/75">
                      {plate.note}
                    </p>
                  </motion.article>
                );
              })}
            </div>
          </div>

          {/* Section 2: Balanced 4-Column Expedition Directory */}
          <div className="grid grid-cols-1 gap-10 py-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Col 1: Brand Identity & Meaning of Pothik */}
            <div className="lg:col-span-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C87D1E]/50 bg-[#1F5E3B]/35">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M3 18L9.5 7.5L14 14L17 10L21 18H3Z" stroke="#FAF8F3" strokeWidth="1.6" strokeLinejoin="round" />
                    <circle cx="17.5" cy="6.5" r="2" fill="#C87D1E" />
                  </svg>
                </span>
                <div>
                  <span className="font-display block text-2xl font-bold leading-none text-white">
                    pothik<span className="text-[#C87D1E]">.</span>
                  </span>
                  <span className="font-mono-num mt-0.5 block text-[10px] uppercase tracking-[0.16em] text-[#FAF8F3]/60">
                    Adaptive Hill Companion
                  </span>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#FAF8F3]/80">
                <span className="font-display-italic text-[#FAF8F3]">Pothik (পথিক)</span> means the wayfarer. Built for real road conditions across North Bengal, Dooars, and Sikkim—where mountain weather, tea-estate climbs, and local timing shape every mile.
              </p>

              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs text-[#FAF8F3]/80">
                <MapPin className="h-3.5 w-3.5 text-[#C87D1E]" />
                <span className="font-mono-num text-[11px]">
                  26.73°N · 88.40°E · Siliguri Gateway
                </span>
              </div>
            </div>

            {/* Col 2: Quick Regional Circuits */}
            <div className="lg:col-span-3">
              <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C87D1E]">
                Regional Circuits
              </h3>
              <ul className="mt-4 space-y-2">
                {REGIONAL_CIRCUITS.map((c) => (
                  <li key={c.name}>
                    <button
                      type="button"
                      onClick={() => handleCircuitClick(c)}
                      className="group flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs text-[#FAF8F3]/80 transition-colors hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87D1E]"
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <ChevronRight className="h-3.5 w-3.5 text-[#C87D1E] transition-transform duration-150 group-hover:translate-x-0.5" />
                        {c.name}
                      </span>
                      <span className="font-mono-num text-[10px] text-[#FAF8F3]/50">
                        {c.elevation_m.toLocaleString("en-IN")}m
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Col 3: Companion Tools */}
            <div className="lg:col-span-2">
              <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C87D1E]">
                Workspace
              </h3>
              <ul className="mt-4 space-y-2.5 text-xs text-[#FAF8F3]/80">
                <li>
                  <button
                    type="button"
                    onClick={() => handleTabJump("explore")}
                    className="cursor-pointer rounded transition-colors hover:text-[#C87D1E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87D1E]"
                  >
                    01 · Discover Spots
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleTabJump("route")}
                    className="cursor-pointer rounded transition-colors hover:text-[#C87D1E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87D1E]"
                  >
                    02 · 2D / 3D Routes
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleTabJump("budget")}
                    className="cursor-pointer rounded transition-colors hover:text-[#C87D1E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87D1E]"
                  >
                    03 · Budget &amp; Split
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleTabJump("crew")}
                    className="cursor-pointer rounded transition-colors hover:text-[#C87D1E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87D1E]"
                  >
                    04 · Crew &amp; Trip Pass
                  </button>
                </li>
                {onOpenAccessibility && (
                  <li className="pt-1">
                    <button
                      type="button"
                      onClick={onOpenAccessibility}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded font-medium text-[#FAF8F3]/90 transition-colors hover:text-[#C87D1E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87D1E]"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#1F5E3B]" />
                      Accessibility &amp; Contrast
                    </button>
                  </li>
                )}
                {onOpenSos && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenSos}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded font-semibold text-[#F4A097] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87D1E]"
                    >
                      <ShieldAlert className="h-3.5 w-3.5 text-[#B83227]" />
                      Emergency SOS
                    </button>
                  </li>
                )}
              </ul>
            </div>

            {/* Col 4: Hill Emergency Helplines & Responsible Travel */}
            <div className="lg:col-span-3">
              <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C87D1E]">
                Hill Helplines
              </h3>
              <div className="mt-4 divide-y divide-white/10 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-1">
                {HILL_HELPLINES.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#FAF8F3]/75">
                      <Phone className="h-3 w-3 text-[#C87D1E]" />
                      {item.label}
                    </span>
                    <a
                      href={`tel:${item.number.replace(/[^0-9+]/g, "")}`}
                      className="font-mono-num rounded font-semibold text-white transition-colors hover:text-[#C87D1E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87D1E]"
                    >
                      {item.number}
                    </a>
                  </div>
                ))}
              </div>

              <p className="font-display-italic mt-3.5 text-xs leading-relaxed text-[#FAF8F3]/65">
                Carry back single-use plastics, respect monastery silence, and keep early departure buffers on monsoon hill roads.
              </p>
            </div>
          </div>

          {/* Section 3: Crisp Bottom Colophon & Back-to-Summit Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-[#FAF8F3]/65">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-semibold text-[#FAF8F3]/90">
                Pothik · Team CHRONEMICS&apos;
              </span>
              <span aria-hidden="true" className="hidden sm:inline">
                /
              </span>
              <span>Crafted in Siliguri, West Bengal</span>
              <span aria-hidden="true" className="hidden sm:inline">
                /
              </span>
              <span className="font-mono-num inline-flex items-center gap-1 text-[11px]">
                <Compass className="h-3 w-3 text-[#C87D1E]" />
                Active Display: {currency || "INR"}
              </span>
            </div>

            <button
              type="button"
              onClick={handleScrollTop}
              className="pothik-tactile-btn inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3.5 py-1.5 text-xs font-semibold text-[#FAF8F3] hover:border-[#C87D1E] hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87D1E]"
            >
              <ArrowUp className="h-3.5 w-3.5 text-[#C87D1E]" />
              Back to summit
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
