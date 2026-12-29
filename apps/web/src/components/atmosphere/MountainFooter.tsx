import { Fragment } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUp,
  ArrowUpRight,
  Compass,
  MapPin,
  Phone,
} from "lucide-react";
import { PothikLogoMark } from "@/components/brand/PothikLogoMark";
import { useShouldDisableMotion } from "@/design-system/motion";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { HeritagePanoramaSvg } from "./HeritagePanoramaSvg";

interface HeritageRibbonItem {
  readonly title: string;
  readonly tag: string;
  readonly destination: string;
}

interface RegionalCircuit {
  readonly name: string;
  readonly elevationM: number;
}

interface FooterRouteLink {
  readonly to: string;
  readonly label: string;
}

interface HillHelpline {
  readonly label: string;
  readonly number: string;
}

interface TrustFooterLink {
  readonly to: string;
  readonly label: string;
  readonly desc: string;
}

const HERITAGE_RIBBON_ITEMS: readonly HeritageRibbonItem[] = [
  {
    title: "Darjeeling Himalayan Railway",
    tag: "UNESCO · 1881",
    destination: "Darjeeling",
  },
  {
    title: "Royal Bengal Tiger & Dooars",
    tag: "Gorumara · Sundarbans",
    destination: "Lataguri",
  },
  {
    title: "Cooch Behar & Bengal Royal Heritage",
    tag: "Palace & Terracotta",
    destination: "Cooch Behar",
  },
  {
    title: "Darjeeling First-Flush Tea Estates",
    tag: "Makaibari · Kurseong",
    destination: "Kurseong",
  },
  {
    title: "Sevoke Coronation Bridge & Teesta",
    tag: "Built 1941",
    destination: "Kalimpong",
  },
  {
    title: "Eastern Himalayan Monasteries",
    tag: "Ghoom · Rumtek",
    destination: "Gangtok",
  },
  {
    title: "One-Horned Rhino Corridors",
    tag: "Jaldapara · NER",
    destination: "Lataguri",
  },
];

const REGIONAL_CIRCUITS: readonly RegionalCircuit[] = [
  { name: "Darjeeling", elevationM: 2042 },
  { name: "Kurseong", elevationM: 1458 },
  { name: "Mirik", elevationM: 1495 },
  { name: "Kalimpong", elevationM: 1247 },
  { name: "Lataguri", elevationM: 110 },
  { name: "Gangtok", elevationM: 1650 },
];

/* Distinct accessible labels avoid colliding with header/dock nav link queries. */
const TRAVEL_OS_FOOTER_LINKS: readonly FooterRouteLink[] = [
  { to: "/plan", label: "Plan a Trip" },
  { to: "/live", label: "Live Corridor Map" },
  { to: "/crew", label: "Crew Workspace" },
  { to: "/permits", label: "Permit Checklist" },
  { to: "/vault", label: "Offline Safety Vault" },
];

const HILL_HELPLINES: readonly HillHelpline[] = [
  { label: "National Emergency", number: "112" },
  { label: "West Bengal Tourism", number: "1363" },
  { label: "Ambulance & Medical", number: "108" },
  { label: "Sikkim Hill Control", number: "03592-202637" },
];

const TRUST_FOOTER_LINKS: readonly TrustFooterLink[] = [
  {
    to: "/about",
    label: "About Pothik",
    desc: "Story and regional grounding for North Bengal, Dooars, and Sikkim.",
  },
  {
    to: "/help",
    label: "Help & Permits",
    desc: "Guides on Sikkim ILP/PAP permits, hill corridors, and offline packs.",
  },
  {
    to: "/disclaimer",
    label: "Hill Safety",
    desc: "Monsoon corridor advisories, local permits, and emergency helplines.",
  },
  {
    to: "/privacy",
    label: "Privacy",
    desc: "Zero ad trackers, transient GPS usage, and local-only payment QR.",
  },
  {
    to: "/terms",
    label: "Terms",
    desc: "Advisory estimates, shared trip rooms, and map attributions.",
  },
  {
    to: "/cookies",
    label: "Local Storage",
    desc: "Device preferences and offline capsule storage notice.",
  },
  {
    to: "/status",
    label: "Service Status",
    desc: "Connectivity status and regional corridor readiness.",
  },
];

/**
 * Faithfully ported OG Pothik V2.6 Himalayan mountain skyline footer.
 * Clears the fixed mobile bottom dock at 360px and hides cleanly in print output.
 */
export function MountainFooter() {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);
  const disableMotion = useShouldDisableMotion();

  const staticRibbon = disableMotion || reduceMotion || highContrast || trailMode;
  const ribbonLoop = staticRibbon
    ? HERITAGE_RIBBON_ITEMS
    : [...HERITAGE_RIBBON_ITEMS, ...HERITAGE_RIBBON_ITEMS];

  function handleScrollTop(): void {
    window.scrollTo({
      top: 0,
      behavior: staticRibbon ? "auto" : "smooth",
    });
  }

  return (
    <footer className="relative mt-auto w-full overflow-x-clip text-[#FBF9F4] print-hidden lg:mt-4">
      {/* 3-Layer Himalayan Mountain Skyline Silhouette (Cream -> Deep Pine-Slate) */}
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
            <ellipse
              cx="780"
              cy="74"
              rx="340"
              ry="60"
              fill="url(#pothik-dawn-glow)"
            />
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
      <div
        data-footer-canvas="true"
        className="relative bg-[#132625] pb-[calc(6rem+env(safe-area-inset-bottom,0px))] pt-2 lg:pb-0"
      >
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

        {/* Calm Horizontal Heritage Ribbon (Pauses on Hover, Halts on Reduced Motion / Trail Mode) */}
        <div className="relative z-10 border-b border-white/10 py-3.5">
          <div
            className={
              staticRibbon
                ? "mx-auto flex max-w-7xl items-center gap-3 overflow-x-auto px-4 [scrollbar-width:none] sm:px-6 lg:px-8 [&::-webkit-scrollbar]:hidden"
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
                <Fragment key={`${item.title}-${idx}`}>
                  <Link
                    to={`/plan?dest=${encodeURIComponent(item.destination)}`}
                    className="group inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border border-transparent px-3 py-1 text-left transition-[border-color,background-color] duration-200 hover:border-[#C97A1B]/45 hover:bg-white/[0.045] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C97A1B]"
                  >
                    <span className="font-display italic font-medium text-sm text-[#FBF9F4]/88 transition-colors group-hover:text-[#FBF9F4]">
                      {item.title}
                    </span>
                    <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#C97A1B]">
                      {item.tag}
                    </span>
                  </Link>
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[#1B5E3F]"
                  />
                </Fragment>
              ))}
            </div>
          </div>
        </div>

        {/* Airy 4-Column Expedition Directory */}
        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-6 pt-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Col 1: Brand Identity & Wayfarer Story */}
            <div className="min-w-0 lg:col-span-4">
              <div className="flex items-center gap-3">
                <PothikLogoMark size={36} variant="dark" />
                <div className="min-w-0">
                  <span className="font-display block text-2xl font-bold leading-none text-white">
                    pothik<span className="text-[#C97A1B]">.</span>
                  </span>
                  <span className="font-mono-num mt-1 block text-[10px] uppercase tracking-[0.16em] text-[#FBF9F4]/80">
                    পথিক · Adaptive Hill Companion
                  </span>
                </div>
              </div>

              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#FBF9F4]/80">
                <span className="font-display italic font-medium text-[#FBF9F4]">
                  Pothik (পথিক)
                </span>{" "}
                means the wayfarer. Built for honest budgets, real hill corridors, and unhurried journeys across North Bengal, Dooars, and Sikkim.
              </p>

              <div className="mt-5 inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-xs text-[#FBF9F4]/85">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
                <span className="font-mono-num text-[11px]">
                  26.73°N · 88.40°E · Siliguri Gateway
                </span>
              </div>
            </div>

            {/* Col 2: Regional Circuit Trail Rows */}
            <div className="min-w-0 lg:col-span-3">
              <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C97A1B]">
                Regional Circuits
              </h3>
              <ul className="mt-3 divide-y divide-white/[0.08]">
                {REGIONAL_CIRCUITS.map((circuit) => (
                  <li key={circuit.name}>
                    <Link
                      to={`/plan?dest=${encodeURIComponent(circuit.name)}`}
                      className="pothik-footer-circuit-row group flex min-h-[44px] w-full items-center justify-between gap-2 px-2 text-left text-xs text-[#FBF9F4]/85 hover:bg-white/[0.04] hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#C97A1B]"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2 font-medium">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1B5E3F] transition-colors duration-200 group-hover:bg-[#C97A1B]"
                        />
                        <span className="truncate">{circuit.name}</span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-2">
                        <span className="font-mono-num text-[10px] text-[#FBF9F4]/80 transition-colors group-hover:text-[#FBF9F4]">
                          {circuit.elevationM.toLocaleString("en-IN")}m
                        </span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 text-[#C97A1B] opacity-70 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 motion-reduce:transform-none"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Col 3: Travel OS Workspace Links */}
            <div className="min-w-0 lg:col-span-2">
              <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C97A1B]">
                Travel OS
              </h3>
              <ul className="mt-3 space-y-1">
                {TRAVEL_OS_FOOTER_LINKS.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="group relative flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[#FBF9F4]/85 transition-colors duration-150 hover:bg-white/[0.045] hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#C97A1B]"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2.5 bottom-2.5 w-0.5 origin-center scale-y-0 rounded-full bg-[#C97A1B] transition-transform duration-200 group-hover:scale-y-100 motion-reduce:transform-none"
                      />
                      <span>{link.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Col 4: Tap-to-Call Hill Helplines */}
            <div className="min-w-0 lg:col-span-3">
              <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C97A1B]">
                Hill Helplines
              </h3>
              <div className="mt-3 divide-y divide-white/[0.08] overflow-hidden rounded-2xl border border-white/12 bg-white/[0.03]">
                {HILL_HELPLINES.map((item) => (
                  <a
                    key={item.label}
                    href={`tel:${item.number.replace(/[^0-9+]/g, "")}`}
                    className="group flex min-h-[44px] items-center justify-between gap-2 px-3.5 py-2 text-xs transition-colors duration-150 hover:bg-white/[0.055] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#C97A1B]"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2 text-[#FBF9F4]/80 transition-colors group-hover:text-white">
                      <Phone
                        className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]"
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="font-mono-num shrink-0 font-semibold text-white transition-colors group-hover:text-[#C97A1B]">
                      {item.number}
                    </span>
                  </a>
                ))}
              </div>

              <p className="font-display italic font-medium mt-3.5 text-xs leading-relaxed text-[#FBF9F4]/85">
                Carry back single-use plastics, keep monastery courtyards quiet, and depart early on monsoon hill climbs.
              </p>
            </div>
          </div>

          {/* Centered Trust, Safety & Info Links Row */}
          <div className="mt-8 border-t border-white/10 pt-5">
            <nav
              aria-label="Footer information and safety links"
              className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 text-xs sm:gap-x-5"
            >
              {TRUST_FOOTER_LINKS.map((item, idx) => (
                <Fragment key={item.to}>
                  <Link
                    to={item.to}
                    title={item.desc}
                    className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-md px-1 font-medium text-[#FBF9F4]/82 transition-colors hover:text-[#C97A1B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C97A1B]"
                  >
                    {item.label}
                  </Link>

                  {idx < TRUST_FOOTER_LINKS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="hidden h-1 w-1 rounded-full bg-[#C97A1B]/55 sm:inline-block"
                    />
                  )}
                </Fragment>
              ))}
            </nav>
          </div>

          {/* Colophon & Back-to-Summit Button */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5 text-xs text-[#FBF9F4]/82">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
              <span className="font-semibold text-[#FBF9F4]/92">
                Pothik · Team CHRONEMICS&apos;
              </span>
              <span aria-hidden="true" className="hidden text-white/25 sm:inline">
                /
              </span>
              <span>Crafted in Siliguri, West Bengal</span>
              <span aria-hidden="true" className="hidden text-white/25 sm:inline">
                /
              </span>
              <span className="font-mono-num inline-flex items-center gap-1.5 text-[11px] text-[#FBF9F4]/80">
                <Compass className="h-3.5 w-3.5 text-[#C97A1B]" aria-hidden="true" />
                Display: {displayCurrency}
              </span>
            </div>

            <button
              type="button"
              onClick={handleScrollTop}
              className="group inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/15 bg-white/[0.045] px-4 text-xs font-semibold text-[#FBF9F4] transition-[transform,border-color,background-color] duration-150 hover:-translate-y-px hover:border-[#C97A1B] hover:bg-white/[0.1] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C97A1B] motion-reduce:transform-none"
            >
              <ArrowUp
                className="h-3.5 w-3.5 text-[#C97A1B] transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transform-none"
                aria-hidden="true"
              />
              <span>Back to summit</span>
            </button>
          </div>
        </div>

        {/* Right-to-Left Fine-Line West Bengal & Eastern Himalayas Panorama */}
        <HeritagePanoramaSvg />
      </div>
    </footer>
  );
}

export default MountainFooter;
