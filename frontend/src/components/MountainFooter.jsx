import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUp,
  ArrowUpRight,
  Compass,
  Download,
  Eye,
  MapPin,
  Phone,
  ShieldAlert,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import HeritagePanoramaSvg from "./HeritagePanoramaSvg";
import { InstallGuideModal } from "./InstallAppPrompt";
import PothikLinkPreview from "./PothikLinkPreview";
import {
  getPwaSnapshot,
  subscribePwaState,
  triggerPwaInstall,
} from "../utils/pwa";

const HERITAGE_RIBBON_ITEMS = [
  {
    title: "Darjeeling Himalayan Railway",
    tag: "UNESCO · 1881",
    circuit: { destination_name: "Darjeeling", region: "Darjeeling Hills", elevation_m: 2042, lat: 27.041, lng: 88.2663 },
  },
  {
    title: "Royal Bengal Tiger & Dooars",
    tag: "Gorumara · Sundarbans",
    circuit: { destination_name: "Lataguri", region: "Dooars Forest", elevation_m: 110, lat: 26.7069, lng: 88.7681 },
  },
  {
    title: "Cooch Behar & Bengal Royal Heritage",
    tag: "Palace & Terracotta",
    circuit: { destination_name: "Cooch Behar", region: "North Bengal Plains", elevation_m: 43, lat: 26.3242, lng: 89.446 },
  },
  {
    title: "Darjeeling First-Flush Tea Estates",
    tag: "Makaibari · Kurseong",
    circuit: { destination_name: "Kurseong", region: "Darjeeling Hills", elevation_m: 1458, lat: 26.8821, lng: 88.2789 },
  },
  {
    title: "Sevoke Coronation Bridge & Teesta",
    tag: "Built 1941",
    circuit: { destination_name: "Kalimpong", region: "Kalimpong Hills", elevation_m: 1247, lat: 27.0594, lng: 88.4695 },
  },
  {
    title: "Eastern Himalayan Monasteries",
    tag: "Ghoom · Rumtek",
    circuit: { destination_name: "Gangtok", region: "East Sikkim", elevation_m: 1650, lat: 27.3389, lng: 88.6065 },
  },
  {
    title: "One-Horned Rhino Corridors",
    tag: "Jaldapara · NER",
    circuit: { destination_name: "Lataguri", region: "Dooars Forest", elevation_m: 110, lat: 26.7069, lng: 88.7681 },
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

const WORKSPACE_LINKS = [
  { id: "explore", num: "01", label: "Discover Spots" },
  { id: "route", num: "02", label: "2D / 3D Routes" },
  { id: "budget", num: "03", label: "Budget & Split" },
  { id: "crew", num: "04", label: "Crew & Trip Pass" },
];

const HILL_HELPLINES = [
  { label: "National Emergency", number: "112" },
  { label: "West Bengal Tourism", number: "1363" },
  { label: "Ambulance & Medical", number: "108" },
  { label: "Sikkim Hill Control", number: "03592-202637" },
];

const TRUST_FOOTER_LINKS = [
  {
    to: "/about",
    label: "About Pothik",
    eyebrow: "Wayfarer Chronicle",
    desc: "Why Pothik (পথিক) was crafted for North Bengal, Dooars & Sikkim.",
    badge: "3 min",
    imageSrc: "/previews/about.png",
    previewVariant: "heritage",
  },
  {
    to: "/help",
    label: "Help & Permits",
    eyebrow: "Trail & Permit Guide",
    desc: "Sikkim ILP/PAP permits, 3D maps, Fair Meet-Up & offline PDF FAQ.",
    badge: "FAQ",
    imageSrc: "/previews/help.png",
    previewVariant: "permits",
  },
  {
    to: "/disclaimer",
    label: "Hill Safety",
    eyebrow: "Himalayan Advisory",
    desc: "Monsoon landslide advisories, permits & offline readiness.",
    badge: "Safety",
    imageSrc: "/previews/safety.png",
    previewVariant: "safety",
  },
  {
    to: "/terms",
    label: "Terms",
    eyebrow: "Trail Charter",
    desc: "Advisory guidance, shared rooms & open map attributions.",
    badge: "Legal",
    imageSrc: "/previews/terms.png",
    previewVariant: "legal",
  },
  {
    to: "/privacy",
    label: "Privacy",
    eyebrow: "Privacy-First",
    desc: "Zero ad trackers, transient GPS usage & local preference control.",
    badge: "Privacy",
    imageSrc: "/previews/privacy.png",
    previewVariant: "privacy",
  },
  {
    to: "/cookies",
    label: "Cookies & Storage",
    eyebrow: "On-Device Storage",
    desc: "Transparent inventory of local keys with one-click reset.",
    badge: "Controls",
    imageSrc: "/previews/cookies.png",
    previewVariant: "privacy",
  },
];

function FooterNatureOrnament({ index = 0 }) {
  const kind = index % 5;

  if (kind === 0) {
    // Darjeeling first-flush tea sprig
    return (
      <svg width="20" height="14" viewBox="0 0 20 14" fill="none" aria-hidden="true" className="shrink-0 opacity-75">
        <path d="M10 12.5V4.5" stroke="#C97A1B" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M10 9.5C6.5 9.5 4.2 7.5 3.5 4.5C6.8 4.4 9.2 6.1 10 9.5Z" stroke="#1B5E3F" strokeWidth="1.15" strokeLinejoin="round" />
        <path d="M10 8.5C13.5 8.5 15.8 6.5 16.5 3.5C13.2 3.4 10.8 5.1 10 8.5Z" stroke="#C97A1B" strokeWidth="1.1" strokeLinejoin="round" />
        <circle cx="10" cy="2.6" r="1.2" fill="#C97A1B" />
      </svg>
    );
  }

  if (kind === 1) {
    // Miniature twin Himalayan summit crest & dawn sun
    return (
      <svg width="22" height="14" viewBox="0 0 22 14" fill="none" aria-hidden="true" className="shrink-0 opacity-75">
        <path d="M2 12L7.8 4.5L11.2 9L14.6 3.5L20 12" stroke="#FBF9F4" strokeOpacity="0.65" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="17.2" cy="3.2" r="1.4" fill="#C97A1B" />
      </svg>
    );
  }

  if (kind === 2) {
    // Expedition four-point brass compass star
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0 opacity-75">
        <path d="M8 1.5L9.5 6.5L14.5 8L9.5 9.5L8 14.5L6.5 9.5L1.5 8L6.5 6.5L8 1.5Z" stroke="#C97A1B" strokeWidth="1.05" strokeLinejoin="round" />
        <circle cx="8" cy="8" r="1.25" fill="#FBF9F4" fillOpacity="0.85" />
      </svg>
    );
  }

  if (kind === 3) {
    // Dooars pine silhouette
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0 opacity-75">
        <path d="M8 1.8L4.5 6.8H6.5L3.6 11.2H12.4L9.5 6.8H11.5L8 1.8Z" stroke="#1B5E3F" strokeWidth="1.15" strokeLinejoin="round" />
        <path d="M8 11.2V14.2" stroke="#C97A1B" strokeWidth="1.15" strokeLinecap="round" />
      </svg>
    );
  }

  // Teesta valley flowing river contour wave
  return (
    <svg width="24" height="12" viewBox="0 0 24 12" fill="none" aria-hidden="true" className="shrink-0 opacity-75">
      <path d="M1.5 6.5C4.5 3.2 7.5 3.2 10.5 6.5C13.5 9.8 16.5 9.8 22.5 5.2" stroke="#C97A1B" strokeWidth="1.15" strokeLinecap="round" />
      <path d="M4.5 9.2C7.2 7.2 9.8 7.2 12.5 9.2" stroke="#FBF9F4" strokeOpacity="0.45" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export default function MountainFooter({
  onNavigateTab,
  onSelectDestination,
  onOpenSos,
  onOpenAccessibility,
}) {
  const { highContrast, reduceMotion, currency } = usePreferences();
  const [pwa, setPwa] = useState(() => getPwaSnapshot());
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  useEffect(() => subscribePwaState(setPwa), []);

  function handleScrollTop() {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function handleTabJump(tabId) {
    if (onNavigateTab) {
      onNavigateTab(tabId);
    }
    const target = document.getElementById("planner-section");
    if (target) {
      target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    }
  }

  function handleCircuitClick(circuit) {
    if (onSelectDestination) {
      onSelectDestination({
        destination_name: circuit.destination_name || circuit.name,
        region: circuit.region,
        elevation_m: circuit.elevation_m,
        lat: circuit.lat,
        lng: circuit.lng,
      });
    } else {
      handleScrollTop();
    }
  }

  const staticRibbon = reduceMotion || highContrast;
  const ribbonLoop = staticRibbon
    ? HERITAGE_RIBBON_ITEMS
    : [...HERITAGE_RIBBON_ITEMS, ...HERITAGE_RIBBON_ITEMS];

  return (
    <>
    <footer className="relative mt-16 w-full overflow-hidden text-[#FBF9F4]">
      {/* Clean 3-Layer Himalayan Mountain Skyline Silhouette (Ivory -> Deep Pine-Slate) */}
      <div
        className="relative -mb-px w-full select-none bg-transparent leading-none"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 1440 154"
          preserveAspectRatio="none"
          className="block h-20 w-full sm:h-28 lg:h-36"
        >
          <defs>
            <linearGradient id="pothik-dawn-glow" x1="0.5" y1="0" x2="0.5" y2="1">
              <stop offset="0%" stopColor="#C97A1B" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#C97A1B" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="pothik-mid-ridge" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1B5E3F" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#132625" stopOpacity="0.98" />
            </linearGradient>
          </defs>

          {!highContrast && (
            <ellipse cx="780" cy="74" rx="340" ry="60" fill="url(#pothik-dawn-glow)" />
          )}

          {/* Far Snow-Haze Kanchenjunga Massif */}
          <path
            d="M0,126 L120,90 L245,110 L380,66 L510,96 L650,40 L760,20 L860,52 L995,84 L1130,50 L1275,90 L1440,70 L1440,154 L0,154 Z"
            fill="#C97A1B"
            fillOpacity={highContrast ? "0.2" : "0.26"}
          />

          {/* Mid First-Flush Darjeeling Tea Slopes */}
          <path
            d="M0,134 L145,102 L290,122 L455,82 L610,116 L775,72 L940,106 L1105,76 L1270,112 L1440,92 L1440,154 L0,154 Z"
            fill="url(#pothik-mid-ridge)"
          />

          {/* Morning Valley Mist Veil */}
          {!highContrast && (
            <path
              d="M0,136 Q360,112 720,130 T1440,122 L1440,154 L0,154 Z"
              fill="#FBF9F4"
              fillOpacity="0.075"
            />
          )}

          {/* Foreground Deep Pine-Slate Foothills */}
          <path
            d="M0,144 L180,116 L345,136 L535,104 L720,132 L915,102 L1115,132 L1295,110 L1440,130 L1440,154 L0,154 Z"
            fill="#132625"
          />
        </svg>
      </div>

      {/* Main Deep Pine-Slate Footer Canvas */}
      <div className="relative bg-[#132625] pb-20 pt-2 lg:pb-0">
        {!highContrast && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-56 opacity-35"
            style={{
              background:
                "radial-gradient(58% 100% at 50% 0%, rgba(27,94,63,0.44) 0%, rgba(19,38,37,0) 100%)",
            }}
            aria-hidden="true"
          />
        )}

        {/* Calm Horizontal Heritage Ribbon (Pauses on Hover, Halts on Reduced Motion) */}
        <div className="relative z-10 border-b border-white/10 py-3.5">
          <div
            className={
              staticRibbon
                ? "pothik-no-scrollbar mx-auto flex max-w-7xl items-center gap-3 overflow-x-auto px-4 sm:px-6 lg:px-8"
                : "pothik-heritage-marquee-wrap mx-auto max-w-[1600px]"
            }
          >
            <div
              className={
                staticRibbon
                  ? "flex shrink-0 items-center gap-4"
                  : "pothik-heritage-marquee-track items-center gap-4"
              }
            >
              {ribbonLoop.map((item, idx) => (
                <React.Fragment key={`${item.title}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => handleCircuitClick(item.circuit)}
                    className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-transparent px-3 py-1 text-left transition-all duration-200 hover:border-[#C97A1B]/40 hover:bg-white/[0.045]"
                  >
                    <span className="font-display-italic text-sm text-[#FBF9F4]/85 transition-colors group-hover:text-[#FBF9F4]">
                      {item.title}
                    </span>
                    <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#C97A1B]/90">
                      {item.tag}
                    </span>
                  </button>
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[#1B5E3F]"
                  />
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>

        {/* Airy 4-Column Expedition Directory (Zero Heavy Card Clutter) */}
        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-6 pt-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Col 1: Brand Identity & Wayfarer Story */}
            <div className="lg:col-span-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#C97A1B]/55 bg-[#1B5E3F]/30 shadow-inner">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M3 18L9.5 7.5L14 14L17 10L21 18H3Z"
                      stroke="#FBF9F4"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                    <circle cx="17.5" cy="6.5" r="2" fill="#C97A1B" />
                  </svg>
                </span>
                <div>
                  <span className="font-display block text-2xl font-bold leading-none text-white">
                    pothik<span className="text-[#C97A1B]">.</span>
                  </span>
                  <span className="font-mono-num mt-1 block text-[10px] uppercase tracking-[0.16em] text-[#FBF9F4]/60">
                    পথিক · Adaptive Hill Companion
                  </span>
                </div>
              </div>

              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#FBF9F4]/78">
                <span className="font-display-italic text-[#FBF9F4]">Pothik (পথিক)</span> means the wayfarer. Crafted for honest budgets, real hill corridors, and unhurried journeys across North Bengal, Dooars, and Sikkim.
              </p>

              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.035] px-3.5 py-1.5 text-xs text-[#FBF9F4]/80">
                <MapPin className="h-3.5 w-3.5 text-[#C97A1B]" />
                <span className="font-mono-num text-[11px]">
                  26.73°N · 88.40°E · Siliguri Gateway
                </span>
              </div>
            </div>

            {/* Col 2: Refined Regional Circuit Trail Rows */}
            <div className="lg:col-span-3">
              <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C97A1B]">
                Regional Circuits
              </h3>
              <ul className="mt-3 divide-y divide-white/[0.07]">
                {REGIONAL_CIRCUITS.map((c) => (
                  <li key={c.name}>
                    <button
                      type="button"
                      onClick={() => handleCircuitClick(c)}
                      className="pothik-footer-circuit-row group flex min-h-[44px] w-full items-center justify-between gap-2 px-2 text-left text-xs text-[#FBF9F4]/82 hover:bg-white/[0.04] hover:text-white"
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#1B5E3F] transition-colors duration-200 group-hover:bg-[#C97A1B]" />
                        <span>{c.name}</span>
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <span className="font-mono-num text-[10px] text-[#FBF9F4]/50 transition-colors group-hover:text-[#FBF9F4]/80">
                          {c.elevation_m.toLocaleString("en-IN")}m
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#C97A1B] opacity-65 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Col 3: Workspace Navigation & Tactile Action Pills */}
            <div className="lg:col-span-2">
              <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C97A1B]">
                Workspace
              </h3>
              <ul className="mt-3 space-y-1">
                {WORKSPACE_LINKS.map((link) => (
                  <li key={link.id}>
                    <button
                      type="button"
                      onClick={() => handleTabJump(link.id)}
                      className="group relative flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-2 text-left text-xs font-medium text-[#FBF9F4]/82 transition-colors duration-150 hover:bg-white/[0.045] hover:text-white"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 bottom-2 w-0.5 origin-center scale-y-0 rounded-full bg-[#C97A1B] transition-transform duration-200 group-hover:scale-y-100"
                      />
                      <span className="font-mono-num text-[10px] font-semibold text-[#C97A1B]/85">
                        {link.num}
                      </span>
                      <span>{link.label}</span>
                    </button>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-col gap-2">
                {onOpenAccessibility && (
                  <button
                    type="button"
                    onClick={onOpenAccessibility}
                    className="pothik-tactile-btn inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 text-xs font-semibold text-[#FBF9F4] hover:border-[#C97A1B]/70 hover:bg-white/[0.09]"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#C97A1B]" />
                    <span>Accessibility</span>
                  </button>
                )}
                {onOpenSos && (
                  <button
                    type="button"
                    onClick={onOpenSos}
                    className="pothik-tactile-btn inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#B83227]/60 bg-[#B83227]/18 px-3.5 text-xs font-semibold text-[#FBF9F4] hover:border-[#B83227] hover:bg-[#B83227]"
                  >
                    <ShieldAlert className="h-3.5 w-3.5 text-[#FBF9F4]" />
                    <span>Emergency SOS</span>
                  </button>
                )}
              </div>
            </div>

            {/* Col 4: Tap-to-Call Hill Helplines */}
            <div className="lg:col-span-3">
              <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C97A1B]">
                Hill Helplines
              </h3>
              <div className="mt-3 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] divide-y divide-white/[0.07]">
                {HILL_HELPLINES.map((item) => (
                  <a
                    key={item.label}
                    href={`tel:${item.number.replace(/[^0-9+]/g, "")}`}
                    className="group flex min-h-[44px] items-center justify-between gap-2 px-3.5 py-2 text-xs transition-colors duration-150 hover:bg-white/[0.055]"
                  >
                    <span className="inline-flex items-center gap-2 text-[#FBF9F4]/78 transition-colors group-hover:text-white">
                      <Phone className="h-3.5 w-3.5 text-[#C97A1B] transition-transform duration-200 group-hover:scale-110" />
                      <span>{item.label}</span>
                    </span>
                    <span className="font-mono-num font-semibold text-white transition-colors group-hover:text-[#C97A1B]">
                      {item.number}
                    </span>
                  </a>
                ))}
              </div>

              <p className="font-display-italic mt-3.5 text-xs leading-relaxed text-[#FBF9F4]/62">
                Carry back single-use plastics, keep monastery courtyards quiet, and depart early on monsoon hill climbs.
              </p>
            </div>
          </div>

          {/* Full-Width Trust, Safety & Regional Guide Row */}
          <div className="mt-8 border-t border-white/10 pt-5">
            <nav
              aria-label="Trust, safety and regional guide links"
              className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs md:flex-nowrap md:justify-between md:gap-x-0"
            >
              {TRUST_FOOTER_LINKS.map((item, idx) => (
                <React.Fragment key={item.to}>
                  <PothikLinkPreview
                    url={item.to}
                    eyebrow={item.eyebrow}
                    title={item.label}
                    description={item.desc}
                    metaBadge={item.badge}
                    imageSrc={item.imageSrc}
                    previewVariant={item.previewVariant}
                    className="shrink-0"
                  >
                    <Link
                      to={item.to}
                      className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-md px-1 font-medium text-[#FBF9F4]/80 transition-colors hover:text-[#C97A1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#132625] md:min-h-[40px]"
                    >
                      {item.label}
                    </Link>
                  </PothikLinkPreview>

                  {idx < TRUST_FOOTER_LINKS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="hidden min-w-0 flex-1 items-center justify-center gap-1.5 px-1.5 md:flex lg:gap-2.5 lg:px-3"
                    >
                      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#FBF9F4]/12 to-[#C97A1B]/30" />
                      <FooterNatureOrnament index={idx} />
                      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#FBF9F4]/12 to-[#C97A1B]/30" />
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          {/* Crisp Colophon & Tactile Back-to-Summit Button */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5 text-xs text-[#FBF9F4]/65">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
              <span className="font-semibold text-[#FBF9F4]/90">
                Pothik · Team CHRONEMICS&apos;
              </span>
              <span aria-hidden="true" className="hidden text-white/25 sm:inline">
                /
              </span>
              <span>Crafted in Siliguri, West Bengal</span>
              <span aria-hidden="true" className="hidden text-white/25 sm:inline">
                /
              </span>
              <span className="font-mono-num inline-flex items-center gap-1.5 text-[11px] text-[#FBF9F4]/75">
                <Compass className="h-3.5 w-3.5 text-[#C97A1B]" />
                Display: {currency || "INR"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!pwa.isInstalled && (pwa.canInstall || pwa.isIosSafari) && (
                <button
                  type="button"
                  disabled={pwa.installing}
                  onClick={() => {
                    if (pwa.canInstall) {
                      triggerPwaInstall();
                    } else {
                      setInstallGuideOpen(true);
                    }
                  }}
                  className="pothik-tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#C97A1B]/55 bg-[#1B5E3F]/35 px-4 text-xs font-semibold text-[#FBF9F4] hover:border-[#C97A1B] hover:bg-[#1B5E3F]"
                >
                  <Download className="h-3.5 w-3.5 text-[#C97A1B]" />
                  <span>{pwa.installing ? "Installing..." : "Install App"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleScrollTop}
                className="pothik-tactile-btn group inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/15 bg-white/[0.045] px-4 text-xs font-semibold text-[#FBF9F4] hover:border-[#C97A1B] hover:bg-white/[0.1]"
              >
                <ArrowUp className="h-3.5 w-3.5 text-[#C97A1B] transition-transform duration-200 group-hover:-translate-y-0.5" />
                <span>Back to summit</span>
              </button>
            </div>
          </div>
        </div>

        {/* Continuous Right-to-Left Fine-Line West Bengal & NER Heritage Panorama Anchored at Footer Bottom */}
        <HeritagePanoramaSvg />
      </div>
    </footer>
    <InstallGuideModal
      open={installGuideOpen}
      onClose={() => setInstallGuideOpen(false)}
    />
    </>
  );
}
