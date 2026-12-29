import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Compass,
  HelpCircle,
  MapPin,
  Mountain,
  Phone,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";

export interface InfoNavItem {
  readonly to: string;
  readonly label: string;
}

export interface InfoSectionAnchor {
  readonly id: string;
  readonly label: string;
}

export interface InfoPageShellProps {
  readonly testId: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly readTime: string;
  readonly sections?: readonly InfoSectionAnchor[];
  readonly heroSlot?: ReactNode;
  readonly children: ReactNode;
}

interface HillHelpline {
  readonly label: string;
  readonly number: string;
}

interface TrailPrinciple {
  readonly index: string;
  readonly title: string;
  readonly detail: string;
}

interface CharterPledge {
  readonly num: string;
  readonly title: string;
  readonly body: string;
}

interface FaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

interface FaqGroup {
  readonly groupId: string;
  readonly groupTitle: string;
  readonly items: readonly FaqItem[];
}

interface PermitChecklistRow {
  readonly corridor: string;
  readonly status: string;
  readonly documents: string;
}

const INFO_NAV_ITEMS: readonly InfoNavItem[] = [
  { to: "/about", label: "About" },
  { to: "/help", label: "Help" },
  { to: "/status", label: "Status" },
  { to: "/disclaimer", label: "Safety" },
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
  { to: "/cookies", label: "Storage" },
];

export const HILL_HELPLINES: readonly HillHelpline[] = [
  { label: "National Emergency", number: "112" },
  { label: "West Bengal Tourism", number: "1363" },
  { label: "Ambulance & Medical", number: "108" },
  { label: "Sikkim Hill Control", number: "03592-202637" },
];

const TRAIL_PRINCIPLES: readonly TrailPrinciple[] = [
  {
    index: "01",
    title: "Honest Budget Ceilings",
    detail:
      "Pothik evaluates shared Sumo or sedan fares, stay tiers, and meals against your real rupee cap. When a budget falls short for a steeper corridor or longer stay, Pothik reports the exact gap instead of hiding costs.",
  },
  {
    index: "02",
    title: "Route Feasibility & Monsoon Bypasses",
    detail:
      "Mountain travel across Teesta, Kurseong, and Kalimpong bends shifts quickly with rain and winter dusk. Every corridor plan checks daylight arrival windows and pairs primary highways with open bypass roads.",
  },
  {
    index: "03",
    title: "Zero-Account Rooms & Dead-Zone Readiness",
    detail:
      "Signal often fades past Sevoke, Lava, and North Sikkim valleys. Crew rooms open directly by room code without mandatory sign-in, while the Offline Vault keeps your printable field dossier and helpline dialer ready without cellular data.",
  },
];

const CHARTER_PLEDGES: readonly CharterPledge[] = [
  {
    num: "01",
    title: "Carry back plastics",
    body: "Pack out water bottles, snack wrappers, and pouches from Tiger Hill, Tsomgo, and Dooars forest edges down to municipal collection points.",
  },
  {
    num: "02",
    title: "Keep monastery courtyards quiet",
    body: "Step softly around prayer wheels at Ghoom, Rumtek, and Pemayangtse, lower voices inside sacred halls, and follow photography notices.",
  },
  {
    num: "03",
    title: "Support family-run homestays",
    body: "Favor locally hosted tea-garden cottages, village homestays, and seasonal kitchens that return visitor income to mountain households.",
  },
  {
    num: "04",
    title: "Depart early on monsoon slopes",
    body: "Climb before midday mist thickens along narrow hairpins, and yield patiently to uphill shared jeeps and local supply trucks.",
  },
];

const FAQ_GROUPS: readonly FaqGroup[] = [
  {
    groupId: "planning",
    groupTitle: "Corridor Planning & Feasibility Alerts",
    items: [
      {
        id: "feasibility-alerts",
        question: "What do Pothik Feasibility alerts and winter dusk guardrails mean?",
        answer:
          "Before locking a hill corridor, Pothik checks realistic driving hours, elevation jumps, closed days, and winter sunset cutoffs (around 17:00 IST on upper ridges). When an alert appears, it explains the exact hill risk and suggests an earlier departure or staging hub such as Siliguri, Kalimpong, or Gangtok.",
      },
      {
        id: "budget-ceiling",
        question: "How does the strict rupee budget ceiling work?",
        answer:
          "Your INR ceiling acts as a hard cap across transport, stays, meals, and local sightseeing across Backpacker, Comfort, and Boutique tiers. Whenever a destination exceeds your cap for the chosen days and group size, Pothik shows the exact shortfall so you can adjust duration, group size, or hub.",
      },
      {
        id: "monsoon-bypass",
        question: "How do monsoon bypass alerts work along NH10 and Teesta bends?",
        answer:
          "During heavy rain or landslide disruptions along NH10, the Live Map flags affected stretches and presents open ridge detours such as Rohini, Pankhabari, or Kalimpong-Lava-Algarah alongside updated drive durations. Always confirm final road clearance with District Police and local taxi unions.",
      },
    ],
  },
  {
    groupId: "offline",
    groupTitle: "Dead-Zone Capsule & Offline Vault",
    items: [
      {
        id: "dead-zone-capsule",
        question: "How do I prepare the Dead-Zone Capsule before losing mobile signal?",
        answer:
          "Open Offline Vault while you still have signal in Siliguri, NJP, or Gangtok. Walk through the five readiness steps to save your active trip summary to device offline storage, download corridor maps, export your printable field dossier PDF, and verify your helpline contacts before climbing.",
      },
      {
        id: "trail-mode",
        question: "What changes when I switch on Battery-Saver Trail Mode?",
        answer:
          "Trail Mode removes decorative shadows, washes, and motion transitions so your phone battery lasts longer during long hill drives or valley delays. All routes, permits, expense logs, and emergency contacts remain fully usable.",
      },
    ],
  },
  {
    groupId: "crew",
    groupTitle: "Zero-Account Crew Rooms",
    items: [
      {
        id: "guest-rooms",
        question: "Can friends join a Crew Room without creating an account?",
        answer:
          "Yes. Anyone with your room code can open the Crew Hub as a guest without registering an email or password. Companions can join the packing checklist, vote on midway stops, and log shared expenses; changes made offline save on the device and sync when signal returns.",
      },
      {
        id: "fair-meetup",
        question: "How does Fair Meet-Up pick a midway stop for scattered friends?",
        answer:
          "Add each traveler's starting town — such as Siliguri, Bagdogra, Jalpaiguri, or Kalimpong — and Fair Meet-Up compares road drive times to recommend a balanced midway tea halt or hill hub so no single traveler carries an unfair detour.",
      },
    ],
  },
  {
    groupId: "permits",
    groupTitle: "Sikkim PAP / ILP Permits & ID Rules",
    items: [
      {
        id: "permit-lead-time",
        question: "How far ahead should I arrange Sikkim PAP or ILP permits?",
        answer:
          "Apply at least 1 to 2 working days ahead through Sikkim Tourism desks or registered local tour operators for Tsomgo Lake, Nathula Pass, Lachung, Yumthang, Lachen, Gurudongmar, and Zuluk. Note that Nathula Pass is closed on Mondays and Tuesdays and subject to weather clearance.",
      },
      {
        id: "non-aadhaar-id",
        question: "Which physical photo IDs are accepted at Sikkim checkposts?",
        answer:
          "Carry original non-Aadhaar government photo ID such as a Voter ID, Passport, or Driving Licence, because PAN cards are not accepted and several high-altitude Sikkim counters also ask for ID beyond Aadhaar. Bring 2 to 4 recent passport photographs per traveler.",
      },
    ],
  },
  {
    groupId: "sos",
    groupTitle: "Emergency SOS & Offline Helplines",
    items: [
      {
        id: "emergency-sos",
        question: "How do Emergency SOS and 112 / 108 helplines work with no internet?",
        answer:
          "Tap-to-call helpline buttons inside Offline Vault and Help pages dial 112 (National Emergency), 108 (Ambulance & Medical), 1363 (West Bengal Tourism), and 03592-202637 (Sikkim Hill Control) through your phone's cellular dialer even when mobile data is unavailable. Offline Vault also keeps nearby medical references and an SOS ping ready for when signal returns.",
      },
    ],
  },
];

const PERMITS_CHECKLIST: readonly PermitChecklistRow[] = [
  {
    corridor: "Darjeeling, Kurseong, Mirik & Kalimpong",
    status: "Open Access",
    documents:
      "Standard government photo ID for stays. Sandakphu and Singalila ridge treks require park entry tickets at Manebhanjan.",
  },
  {
    corridor: "Gangtok Town & Rumtek",
    status: "Open (Indian Citizens)",
    documents:
      "Indian travelers enter freely. Foreign nationals obtain Restricted Area Permit endorsement at Rangpo or Melli checkposts.",
  },
  {
    corridor: "Tsomgo, Nathula, Lachung, Lachen & Zuluk",
    status: "PAP / ILP Required",
    documents:
      "Original Voter ID, Passport, or Driving Licence (avoid relying on PAN or Aadhaar alone) plus 2-4 passport photos. Verify current rules at official counters.",
  },
  {
    corridor: "Lataguri, Gorumara, Jaldapara & Buxa",
    status: "Forest Dept Ticket",
    documents:
      "Official West Bengal Forest Department safari or watchtower permit and original photo ID matching every visitor.",
  },
];

const QUICK_ROUTE_LINKS: readonly InfoNavItem[] = [
  { to: "/plan", label: "Trip Studio" },
  { to: "/live", label: "Live Map" },
  { to: "/permits", label: "Permit Desk" },
  { to: "/vault", label: "Offline Vault" },
  { to: "/status", label: "Service Status" },
];

function InfoSectionHeading({
  index,
  title,
  prefix = "Chapter",
}: {
  readonly index: string;
  readonly title: string;
  readonly prefix?: string;
}) {
  return (
    <div>
      <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9A5B10]">
        {prefix} {index}
      </p>
      <h2 className="font-display mt-1 text-2xl font-bold leading-snug text-[#132625] sm:text-3xl">
        {title}
      </h2>
    </div>
  );
}

/**
 * Shared light editorial framing for Pothik trust, legal, help, and status pages.
 * Automatically flattens shadows and motion in Trail Mode and High-Contrast Sunlight Mode.
 */
export function InfoPageShell({
  testId,
  eyebrow,
  title,
  subtitle,
  readTime,
  sections,
  heroSlot,
  children,
}: InfoPageShellProps) {
  const { pathname } = useLocation();
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const normalizedPath = pathname.toLowerCase().replace(/\/+$/, "") || "/";

  const cardSurface = cn(
    "rounded-2xl border",
    highContrast
      ? "border-[#132625] bg-[#FFFFFF] shadow-none"
      : trailMode
        ? "border-[#E2DACB] bg-[#FFFFFF] shadow-none"
        : "border-[#E2DACB] bg-[#FFFFFF] shadow-[var(--pothik-shadow-editorial)]"
  );

  return (
    <article
      data-testid={testId}
      className="mx-auto w-full min-w-0 max-w-4xl space-y-5 pb-4"
    >
      {/* Top breadcrumb & cross-link pill bar */}
      <div className="flex min-w-0 max-w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between print-hidden">
        <Link
          to="/plan"
          className={cn(
            "inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start rounded-full border px-4 text-xs font-semibold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[#E2DACB] bg-[#F1ECE1] hover:border-[#132625]/35 hover:bg-[#FFFFFF]",
            !trailMode && !highContrast && "transition-colors duration-150"
          )}
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
          <span>Back to Trip Studio</span>
        </Link>

        <nav
          aria-label="Information pages"
          className="flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {INFO_NAV_ITEMS.map((item) => {
            const active = normalizedPath === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  active
                    ? highContrast
                      ? "border-[#132625] bg-[#132625] text-[#FFFFFF]"
                      : "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                    : highContrast
                      ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                      : "border-[#E2DACB] bg-[#F1ECE1] text-[#3B5250] hover:border-[#132625]/30 hover:text-[#132625]",
                  !trailMode && !highContrast && "transition-colors duration-150"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Header card */}
      <header className={cn(cardSurface, "min-w-0 p-5 sm:p-8")}>
        <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9A5B10]">
          {eyebrow}
        </p>
        <h1 className="font-display mt-1.5 text-3xl font-bold leading-tight tracking-tight text-[#132625] sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[#3B5250] sm:text-base">
          {subtitle}
        </p>

        <div
          className={cn(
            "mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-3.5 text-xs text-[#3B5250]",
            highContrast ? "border-[#132625]" : "border-[#E2DACB]"
          )}
        >
          <span className="font-mono-num font-medium text-[#132625]">
            {readTime}
          </span>
          <span aria-hidden="true" className="text-[#3B5250]/50">
            /
          </span>
          <span>North Bengal · Dooars · Sikkim</span>
          <span aria-hidden="true" className="text-[#3B5250]/50">
            /
          </span>
          <span className="font-mono-num">Updated Dec 2026</span>
        </div>

        {sections && sections.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2 print-hidden">
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className={cn(
                  "inline-flex min-h-[44px] items-center rounded-full border px-3.5 text-xs font-medium text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  highContrast
                    ? "border-[#132625] bg-[#FFFFFF]"
                    : "border-[#E2DACB] bg-[#FBF9F4] hover:border-[#1B5E3F] hover:text-[#1B5E3F]",
                  !trailMode && !highContrast && "transition-colors duration-150"
                )}
              >
                {section.label}
              </a>
            ))}
          </div>
        ) : null}
      </header>

      {heroSlot}

      {/* Main editorial reading surface */}
      <div className={cn(cardSurface, "min-w-0 space-y-8 p-5 sm:p-8")}>
        {children}
      </div>
    </article>
  );
}

const ABOUT_SECTIONS: readonly InfoSectionAnchor[] = [
  { id: "meaning", label: "Why Pothik" },
  { id: "principles", label: "How It Helps" },
  { id: "responsible", label: "Travel Charter" },
  { id: "explore", label: "Open Tools" },
];

export function AboutPage() {
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const heroCrest = (
    <section
      aria-label="Pothik wayfarer crest"
      className={cn(
        "min-w-0 rounded-2xl border p-5 sm:p-7",
        highContrast
          ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
          : "border-[#132625] bg-[#132625] text-[#FBF9F4]"
      )}
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 max-w-2xl">
          <div className="flex items-center gap-3.5">
            <span
              className={cn(
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#C97A1B]/70 bg-[#1B5E3F]/30"
              )}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M3 18L9.5 7.5L14 14L17 10L21 18H3Z"
                  stroke={highContrast ? "#132625" : "#FBF9F4"}
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <circle cx="17.5" cy="6.5" r="2" fill="#C97A1B" />
              </svg>
            </span>
            <div className="min-w-0">
              <p
                className={cn(
                  "font-mono-num text-[11px] uppercase tracking-[0.16em]",
                  highContrast ? "text-[#9A5B10]" : "text-[#C97A1B]"
                )}
              >
                Wayfarer Crest · Team CHRONEMICS&apos;
              </p>
              <h2
                className={cn(
                  "font-display mt-0.5 text-2xl font-bold leading-tight sm:text-3xl",
                  highContrast ? "text-[#132625]" : "text-[#FBF9F4]"
                )}
              >
                পথিক · The Wayfarer
              </h2>
            </div>
          </div>

          <p
            className={cn(
              "font-display mt-4 text-base italic leading-relaxed sm:text-lg",
              highContrast ? "text-[#132625]" : "text-[#FBF9F4]/90"
            )}
          >
            &ldquo;Move lightly through steep slopes, pay honestly at local tables, and leave every mountain ridge calmer than you found it.&rdquo;
          </p>
        </div>

        <div
          className={cn(
            "inline-flex max-w-full shrink-0 items-center gap-2 self-start rounded-full border px-3.5 py-2 text-xs lg:self-center",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
              : "border-[#FBF9F4]/20 bg-[#FBF9F4]/[0.06] text-[#FBF9F4]/90"
          )}
        >
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
          <span className="font-mono-num truncate text-[11px]">
            26.73°N · 88.40°E · Siliguri Gateway
          </span>
        </div>
      </div>

      <div
        className={cn(
          "mt-6 grid grid-cols-1 gap-3 border-t pt-5 sm:grid-cols-3",
          highContrast ? "border-[#132625]" : "border-[#FBF9F4]/15"
        )}
      >
        {[
          {
            num: "01",
            title: "Honest Ceilings",
            body: "Three travel tiers matched strictly against your real rupee cap.",
          },
          {
            num: "02",
            title: "Real Hill Corridors",
            body: "Daylight checks paired with monsoon detours and permit rules.",
          },
          {
            num: "03",
            title: "Offline Safety",
            body: "Printable field dossier and hill helplines ready without signal.",
          },
        ].map((pillar) => (
          <div
            key={pillar.num}
            className={cn(
              "rounded-2xl border p-4",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF]"
                : "border-[#FBF9F4]/15 bg-[#FBF9F4]/[0.04]"
            )}
          >
            <p
              className={cn(
                "font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em]",
                highContrast ? "text-[#9A5B10]" : "text-[#C97A1B]"
              )}
            >
              {pillar.num}
            </p>
            <p
              className={cn(
                "font-display mt-1 text-base font-bold leading-snug sm:text-lg",
                highContrast ? "text-[#132625]" : "text-[#FBF9F4]"
              )}
            >
              {pillar.title}
            </p>
            <p
              className={cn(
                "mt-1 text-xs leading-relaxed",
                highContrast ? "text-[#132625]" : "text-[#FBF9F4]/80"
              )}
            >
              {pillar.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <InfoPageShell
      testId="info-about-page"
      eyebrow="About Pothik"
      title="Built for the Climb from Terai to Snowline"
      subtitle="The story behind Pothik (পথিক): an adaptive travel and hill-safety companion rooted in Siliguri for Northern West Bengal, Dooars, and Sikkim."
      readTime="4 min read"
      sections={ABOUT_SECTIONS}
      heroSlot={heroCrest}
    >
      <section id="meaning" className="scroll-mt-24 space-y-4">
        <InfoSectionHeading index="01" title='Why "Pothik" (পথিক)?' />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          In Bengali tradition,{" "}
          <span className="font-display italic text-[#132625]">Pothik (পথিক)</span>{" "}
          means the mindful wayfarer — someone who travels with patience and respect for the terrain rather than rushing through a checklist.
        </p>
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Starting from the plains gateway of{" "}
          <strong className="font-semibold text-[#132625]">Siliguri and New Jalpaiguri</strong>{" "}
          (<span className="font-mono-num">122m</span>), hill journeys rise past the Sevoke Coronation Bridge into{" "}
          <strong className="font-semibold text-[#132625]">Darjeeling</strong>{" "}
          (<span className="font-mono-num">2,042m</span>),{" "}
          <strong className="font-semibold text-[#132625]">Kurseong</strong>,{" "}
          <strong className="font-semibold text-[#132625]">Mirik</strong>,{" "}
          <strong className="font-semibold text-[#132625]">Kalimpong</strong>,{" "}
          <strong className="font-semibold text-[#132625]">Lataguri</strong> in the Dooars, and high Sikkim hubs across{" "}
          <strong className="font-semibold text-[#132625]">Gangtok</strong>,{" "}
          <strong className="font-semibold text-[#132625]">Pelling</strong>, and{" "}
          <strong className="font-semibold text-[#132625]">Lachung</strong>. Generic city travel apps miss shared-jeep realities, border handoffs, monsoon detours, and signal dead zones — so we built a companion grounded in this region.
        </p>
      </section>

      <section
        id="principles"
        className={cn(
          "scroll-mt-24 space-y-4 border-t pt-7",
          highContrast ? "border-[#132625]" : "border-[#E2DACB]"
        )}
      >
        <InfoSectionHeading index="02" title="How Pothik Helps Travelers" />
        <div className="space-y-3.5">
          {TRAIL_PRINCIPLES.map((item, idx) => (
            <div
              key={item.index}
              className={cn(
                "rounded-2xl border p-5 sm:p-6",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : idx % 2 === 1
                    ? "border-[#E2DACB] bg-[#F1ECE1]"
                    : "border-[#E2DACB] bg-[#FBF9F4]"
              )}
            >
              <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9A5B10]">
                Principle {item.index}
              </p>
              <h3 className="font-display mt-1 text-xl font-bold text-[#132625] sm:text-2xl">
                {item.title}
              </h3>
              <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-[#3B5250]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="responsible"
        className={cn(
          "scroll-mt-24 space-y-4 border-t pt-7",
          highContrast ? "border-[#132625]" : "border-[#E2DACB]"
        )}
      >
        <InfoSectionHeading index="03" title="Responsible Himalayan Travel Charter" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Fragile tea slopes, alpine lakes, and elephant corridors depend on thoughtful visitors. Every Pothik journey encourages four quiet commitments:
        </p>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {CHARTER_PLEDGES.map((pledge) => (
            <div
              key={pledge.num}
              className={cn(
                "rounded-2xl border p-5",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#FBF9F4]"
              )}
            >
              <span
                className={cn(
                  "font-mono-num inline-flex h-7 items-center rounded-full border px-2.5 text-[11px] font-bold text-[#132625]",
                  highContrast
                    ? "border-[#132625] bg-[#FFFFFF]"
                    : "border-[#E2DACB] bg-[#F1ECE1]"
                )}
              >
                {pledge.num}
              </span>
              <h3 className="font-display mt-2.5 text-lg font-bold text-[#132625]">
                {pledge.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250] sm:text-sm">
                {pledge.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="explore"
        className={cn(
          "scroll-mt-24 space-y-4 border-t pt-7",
          highContrast ? "border-[#132625]" : "border-[#E2DACB]"
        )}
      >
        <InfoSectionHeading index="04" title="Crafted by Team CHRONEMICS'" />
        <div
          className={cn(
            "rounded-2xl border p-5 sm:p-6",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[#E2DACB] bg-[#F1ECE1]"
          )}
        >
          <div className="flex items-start gap-3.5">
            <span
              className={cn(
                "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#FFFFFF]"
              )}
            >
              <Mountain className="h-4 w-4 text-[#1B5E3F]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-xl font-bold text-[#132625]">
                Siliguri Craft Note
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#3B5250]">
                Designed in Siliguri, West Bengal so travelers across the Eastern Himalayas can pair calm editorial readability with practical hill navigation, permit verification, shared trip ledgers, and emergency readiness.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5 print-hidden">
            {QUICK_ROUTE_LINKS.map((link, idx) => (
              <Link
                key={link.to}
                to={link.to}
                className={cn(
                  "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  idx === 0
                    ? highContrast
                      ? "border-[#132625] bg-[#132625] text-[#FFFFFF]"
                      : "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4] hover:bg-[#132625]"
                    : highContrast
                      ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                      : "border-[#E2DACB] bg-[#FFFFFF] text-[#132625] hover:border-[#1B5E3F] hover:text-[#1B5E3F]"
                )}
              >
                {idx === 0 ? (
                  <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : null}
                <span>{link.label}</span>
              </Link>
            ))}
            <Link
              to="/help"
              className={cn(
                "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#FFFFFF] hover:border-[#1B5E3F] hover:text-[#1B5E3F]"
              )}
            >
              <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
              <span>Help &amp; FAQ</span>
            </Link>
            <Link
              to="/disclaimer"
              className={cn(
                "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#FFFFFF] hover:border-[#1B5E3F] hover:text-[#1B5E3F]"
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
              <span>Safety Disclaimer</span>
            </Link>
          </div>
        </div>
      </section>
    </InfoPageShell>
  );
}

const HELP_SECTIONS: readonly InfoSectionAnchor[] = [
  { id: "faq", label: "FAQ" },
  { id: "permits-checklist", label: "Permits Checklist" },
  { id: "helplines", label: "Helplines & SOS" },
];

export function HelpPage() {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const [openIds, setOpenIds] = useState<readonly string[]>(["feasibility-alerts"]);

  function toggleQuestion(id: string): void {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  return (
    <InfoPageShell
      testId="info-help-page"
      eyebrow="Help & Permits"
      title="Traveler Guide, Permits & FAQ"
      subtitle="Clear answers on hill corridor feasibility, dead-zone offline preparation, guest crew rooms, Sikkim permit ID rules, and emergency helplines."
      readTime="5 min read"
      sections={HELP_SECTIONS}
    >
      <section id="faq" className="scroll-mt-24 space-y-6">
        <InfoSectionHeading index="01" title="Frequently Asked Questions" />

        <div className="space-y-6">
          {FAQ_GROUPS.map((group) => (
            <div key={group.groupId} className="space-y-2.5">
              <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1B5E3F]">
                {group.groupTitle}
              </p>

              <div
                className={cn(
                  "divide-y overflow-hidden rounded-2xl border",
                  highContrast
                    ? "divide-[#132625] border-[#132625] bg-[#FFFFFF]"
                    : "divide-[#E2DACB] border-[#E2DACB] bg-[#FFFFFF]"
                )}
              >
                {group.items.map((item) => {
                  const isOpen = openIds.includes(item.id);
                  const triggerId = `faq-trigger-${item.id}`;
                  const panelId = `faq-panel-${item.id}`;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "border-s-[3px]",
                        isOpen
                          ? highContrast
                            ? "border-s-[#132625]"
                            : "border-s-[#C97A1B]"
                          : "border-s-transparent"
                      )}
                    >
                      <button
                        type="button"
                        id={triggerId}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleQuestion(item.id)}
                        className={cn(
                          "flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3.5 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1B5E3F] sm:px-5",
                          isOpen
                            ? highContrast
                              ? "bg-[#FFFFFF]"
                              : "bg-[#FBF9F4]"
                            : "bg-[#FFFFFF] hover:bg-[#FBF9F4]",
                          !trailMode && !highContrast && "transition-colors duration-150"
                        )}
                      >
                        <span className="font-display text-base font-bold leading-snug text-[#132625] sm:text-lg">
                          {item.question}
                        </span>
                        <ChevronDown
                          aria-hidden="true"
                          className={cn(
                            "h-4 w-4 shrink-0 text-[#9A5B10]",
                            isOpen ? "rotate-180" : "rotate-0",
                            !trailMode && !highContrast && "transition-transform duration-150"
                          )}
                        />
                      </button>

                      {isOpen ? (
                        <div
                          id={panelId}
                          role="region"
                          aria-labelledby={triggerId}
                          className={cn(
                            "border-t px-4 py-4 sm:px-5",
                            highContrast
                              ? "border-[#132625] bg-[#FFFFFF]"
                              : "border-[#E2DACB] bg-[#FBF9F4]"
                          )}
                        >
                          <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250]">
                            {item.answer}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section
        id="permits-checklist"
        className={cn(
          "scroll-mt-24 space-y-4 border-t pt-7",
          highContrast ? "border-[#132625]" : "border-[#E2DACB]"
        )}
      >
        <InfoSectionHeading index="02" title="Regional Permits & Entry Checklist" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250]">
          Quick reference for travelers crossing between West Bengal plains, Darjeeling hills, Dooars wildlife parks, and Sikkim valleys:
        </p>

        {/* Mobile stacked cards (< 640px) */}
        <div className="space-y-3 sm:hidden">
          {PERMITS_CHECKLIST.map((row) => (
            <div
              key={row.corridor}
              className={cn(
                "rounded-2xl border p-4",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#FBF9F4]"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#132625]">
                  {row.corridor}
                </h3>
                <span
                  className={cn(
                    "font-mono-num shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold text-[#1B5E3F]",
                    highContrast
                      ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                      : "border-[#E2DACB] bg-[#F1ECE1]"
                  )}
                >
                  {row.status}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#3B5250]">
                {row.documents}
              </p>
            </div>
          ))}
        </div>

        {/* Desktop & tablet table (sm:+) */}
        <div
          className={cn(
            "hidden overflow-x-auto rounded-2xl border sm:block",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[#E2DACB] bg-[#FFFFFF]"
          )}
        >
          <table className="w-full border-collapse text-start text-xs">
            <thead
              className={cn(
                "border-b",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#F1ECE1]"
              )}
            >
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-[#132625]">
                  Corridor / Zone
                </th>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-[#132625]">
                  Entry Requirement
                </th>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-[#132625]">
                  Documents &amp; Local Notes
                </th>
              </tr>
            </thead>
            <tbody
              className={cn(
                "divide-y",
                highContrast ? "divide-[#132625]" : "divide-[#E2DACB]"
              )}
            >
              {PERMITS_CHECKLIST.map((row) => (
                <tr key={row.corridor} className="align-top">
                  <td className="px-4 py-3.5 font-semibold text-[#132625]">
                    {row.corridor}
                  </td>
                  <td className="font-mono-num px-4 py-3.5 text-[11px] font-semibold text-[#1B5E3F]">
                    {row.status}
                  </td>
                  <td className="px-4 py-3.5 leading-relaxed text-[#3B5250]">
                    {row.documents}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        id="helplines"
        className={cn(
          "scroll-mt-24 space-y-4 border-t pt-7",
          highContrast ? "border-[#132625]" : "border-[#E2DACB]"
        )}
      >
        <InfoSectionHeading index="03" title="Emergency SOS & Offline Helplines" />
        <div
          className={cn(
            "rounded-2xl border p-5 sm:p-6",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[#E2DACB] bg-[#F1ECE1]"
          )}
        >
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-3 border-b pb-4",
              highContrast ? "border-[#132625]" : "border-[#E2DACB]"
            )}
          >
            <div>
              <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9A5B10]">
                Direct Dial Directory
              </p>
              <h3 className="font-display mt-1 text-2xl font-bold text-[#132625]">
                Emergency &amp; Tourist Assistance
              </h3>
            </div>
            <Link
              to="/vault"
              className={cn(
                "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#FFFFFF] hover:border-[#1B5E3F]"
              )}
            >
              <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
              <span>Open Offline Vault</span>
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {HILL_HELPLINES.map((item) => (
              <a
                key={item.label}
                href={`tel:${item.number.replace(/[^0-9+]/g, "")}`}
                className={cn(
                  "flex min-h-[48px] items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  highContrast
                    ? "border-[#132625] bg-[#FFFFFF]"
                    : "border-[#E2DACB] bg-[#FFFFFF] hover:border-[#1B5E3F]"
                )}
              >
                <span className="inline-flex min-w-0 items-center gap-2.5 font-semibold text-[#132625]">
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border",
                      highContrast
                        ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                        : "border-[#E2DACB] bg-[#F1ECE1] text-[#1B5E3F]"
                    )}
                  >
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="font-mono-num shrink-0 text-sm font-bold text-[#1B5E3F]">
                  {item.number}
                </span>
              </a>
            ))}
          </div>

          <div
            className={cn(
              "mt-5 flex flex-wrap gap-2.5 border-t pt-4 print-hidden",
              highContrast ? "border-[#132625]" : "border-[#E2DACB]"
            )}
          >
            <Link
              to="/permits"
              className={cn(
                "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#FFFFFF] hover:border-[#1B5E3F]"
              )}
            >
              <span>Check Permit Desk</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9A5B10]" aria-hidden="true" />
            </Link>
            <Link
              to="/disclaimer"
              className={cn(
                "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#FFFFFF] hover:border-[#1B5E3F]"
              )}
            >
              <span>Hill Safety Disclaimer</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9A5B10]" aria-hidden="true" />
            </Link>
            <Link
              to="/cookies"
              className={cn(
                "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#FFFFFF] hover:border-[#1B5E3F]"
              )}
            >
              <span>Device Storage Notice</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9A5B10]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </InfoPageShell>
  );
}
