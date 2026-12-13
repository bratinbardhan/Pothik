import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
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
import EditorialPageShell from "../components/EditorialPageShell";
import HoloExpeditionCard from "../components/HoloExpeditionCard";
import { usePreferences } from "../context/PreferencesContext";

const HILL_HELPLINES = [
  { label: "National Emergency", number: "112" },
  { label: "West Bengal Tourism", number: "1363" },
  { label: "Ambulance & Medical", number: "108" },
  { label: "Sikkim Hill Control", number: "03592-202637" },
];

const TRAIL_PRINCIPLES = [
  {
    index: "01",
    title: "Budget Honesty Over Marketing Fluff",
    detail:
      "Pothik never quotes an artificially low estimate to win a click. Each route evaluates shared Sumo or sedan fares, stay tiers, and meals against your real cap — surfacing honest shortfalls whenever a tighter budget needs fewer days or a closer hill ridge.",
  },
  {
    index: "02",
    title: "Multi-Corridor Resilience When Hills Shift",
    detail:
      "Mountain travel across Teesta, Kurseong, and Kalimpong bends depends on slope conditions. Every corridor view pairs primary highways with landslide bypasses, roadside tea halts, and instant mid-trip replanning when rain arrives.",
  },
  {
    index: "03",
    title: "Offline Dignity When Bars Disappear",
    detail:
      "Signal routinely drops past Sevoke, Lava, and North Sikkim valleys. Every plan exports into a portable offline PDF dossier while the app shell keeps your hill-signal emergency guide and helpline dialer ready without cellular data.",
  },
];

const CHARTER_PLEDGES = [
  {
    num: "01",
    title: "Carry back plastics",
    body: "Pack out every water bottle, foil snack wrapper, and pouch from Tiger Hill, Tsomgo, and Dooars forest edges down to Siliguri municipal collection points.",
  },
  {
    num: "02",
    title: "Keep monastery courtyards quiet",
    body: "Step softly around prayer wheels at Ghoom, Rumtek, and Pemayangtse, lower voices inside sacred halls, and follow photography notices strictly.",
  },
  {
    num: "03",
    title: "Support family-run homestays",
    body: "Choose locally hosted tea-garden cottages, village homestays, and seasonal eateries that return visitor income directly to mountain households.",
  },
  {
    num: "04",
    title: "Depart early on monsoon slopes",
    body: "Climb before midday fog thickens along narrow hairpins, and yield right-of-way patiently to uphill shared jeeps and local supply trucks.",
  },
];

const FAQ_GROUPS = [
  {
    groupId: "budget",
    groupTitle: "Budget & Pricing",
    items: [
      {
        id: "budget-ceiling",
        question: "How does Pothik's strict budget ceiling work?",
        answer:
          "Your chosen INR ceiling acts as a hard guardrail across transport, stays, meals, and local sightseeing. Pothik compares three calibrated tiers — Backpacker (shared Sumo or buses with homestays), Comfort (private sedan or shared SUV with boutique stays), and Boutique (private Innova or SUV with heritage tea estates) — and ranks only itineraries that fit comfortably inside your cap.",
      },
      {
        id: "budget-shortfall",
        question: "Why did a destination show a shortfall instead of a low estimate?",
        answer:
          "Distance, climb fuel surcharges, and realistic minimum bed-and-meal costs in the hills cannot shrink below local syndicate rates. Whenever your cap falls short for the selected destination, days, and group size, Pothik displays the exact rupee gap so you can adjust trip length, add shared companions, or pick a closer foothills hub.",
      },
    ],
  },
  {
    groupId: "routes",
    groupTitle: "Routes, 2D/3D Maps & Re-Planner",
    items: [
      {
        id: "map-switcher",
        question: "How do I switch between 2D Street, 2D Topo, and 3D Mountain views?",
        answer:
          "Open Tab 02 (Routes & Map) and tap the mode toggle at the top of the map frame to move between 2D Street roads, 2D Topographic contours, and interactive 3D Mountain elevation. If you turn on High Contrast or Reduced Motion in Accessibility, Pothik prioritizes calm static readability.",
      },
      {
        id: "mid-trip-replanner",
        question: "What does the Mid-Trip Re-Planner change when rain or landslides hit?",
        answer:
          "Selecting a live disruption — such as a landslide block on NH10, sudden mountain rain, or a trimmed remaining budget — switches your active corridor to open detour roads (such as Rohini or Kalimpong ridges), replaces exposed viewpoints with sheltered tea houses or monasteries, and rebalances your remaining daily budget.",
      },
    ],
  },
  {
    groupId: "permits",
    groupTitle: "Permits & Hill Safety",
    items: [
      {
        id: "sikkim-dooars-permits",
        question: "Which Sikkim and Dooars destinations require advance permits?",
        answer:
          "Darjeeling, Kurseong, Mirik, Kalimpong, and Gangtok town are open access for Indian travelers. However, Tsomgo Lake, Nathula Pass, Lachung, Yumthang, Lachen, Gurudongmar, and Zuluk / Old Silk Route require official Sikkim Protected Area or Inner Line Permits, and Gorumara, Jaldapara, and Buxa safaris require West Bengal Forest Department entry tickets. Always verify current rules at official counters.",
      },
      {
        id: "packing-siliguri",
        question: "What should I carry before leaving Siliguri or NJP?",
        answer:
          "Carry original government photo ID (Voter ID, Passport, or Driving Licence — PAN cards are generally not accepted at Sikkim checkposts), 2 to 4 passport photographs for permit desks, your downloaded offline Trip Pass PDF, a compact rain shell, and smaller cash notes for village homestays where mobile payments lose signal.",
      },
    ],
  },
  {
    groupId: "offline",
    groupTitle: "Offline Trip Pass, Install & Crew Rooms",
    items: [
      {
        id: "install-pwa",
        question: "How do I install Pothik as an app on Android, desktop, or iPhone?",
        answer:
          "On Android Chrome or desktop Chrome and Edge, tap Install when the subtle install strip appears or open your browser menu and select Install App. On iPhone or iPad Safari, tap the Share button at the bottom bar and choose Add to Home Screen so Pothik launches full-screen and opens its offline signal guide when hill data drops.",
      },
      {
        id: "fair-meetup",
        question: "How does Fair Meet-Up balance drive times for friends starting across different towns?",
        answer:
          "Enter each traveler's starting town — for example Siliguri, Bagdogra, Jalpaiguri, or Kalimpong — and Fair Meet-Up compares road drive times across the network to recommend a balanced midway tea stop, viewpoint, or hill hub so nobody bears an unfair multi-hour detour alone.",
      },
    ],
  },
];

const PERMITS_CHECKLIST = [
  {
    corridor: "Darjeeling, Kurseong, Mirik & Kalimpong",
    status: "Open Access",
    documents: "Standard government photo ID for hotel check-in. Sandakphu / Singalila treks require park tickets at Manebhanjan.",
  },
  {
    corridor: "Gangtok Town & Rumtek",
    status: "Open Access (Indian Citizens)",
    documents: "Indian travelers enter freely. Foreign nationals obtain Restricted Area Permit (RAP) endorsement at Rangpo or Melli.",
  },
  {
    corridor: "Tsomgo, Nathula, Lachung, Lachen & Zuluk",
    status: "Protected / Inner Line Permit",
    documents: "Original Voter ID, Passport, or Driving Licence (PAN generally not accepted) plus 2–4 passport photos via Sikkim Tourism or authorized operators; verify current rules locally.",
  },
  {
    corridor: "Lataguri, Gorumara, Jaldapara & Buxa (Dooars)",
    status: "Forest Dept Safari Ticket",
    documents: "Official West Bengal Forest Department jeep/watchtower entry permit and original photo ID matching every visitor.",
  },
];

function SectionHeader({ index, title }) {
  return (
    <div>
      <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C97A1B]">
        Chapter {index}
      </p>
      <h2 className="font-display mt-1 text-2xl font-bold leading-snug text-[#132625] sm:text-3xl">
        {title}
      </h2>
    </div>
  );
}

/* =====================================================================
 * 1. ABOUT POTHIK (/about)
 * ===================================================================== */

const ABOUT_SECTIONS = [
  { id: "meaning", label: "Why Pothik (পথিক)" },
  { id: "principles", label: "Trail Principles" },
  { id: "responsible", label: "Responsible Charter" },
  { id: "team", label: "Team CHRONEMICS'" },
];

export function AboutPage() {
  const heroCrest = (
    <HoloExpeditionCard
      surface="pine"
      tone="pine-gold"
      maxTilt={5}
      className="p-5 sm:p-7"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl min-w-0">
          <div className="flex items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#C97A1B]/70 bg-[#1B5E3F]/30">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M3 18L9.5 7.5L14 14L17 10L21 18H3Z"
                  stroke="#FBF9F4"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <circle cx="17.5" cy="6.5" r="2" fill="#C97A1B" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="font-mono-num text-[10px] uppercase tracking-[0.18em] text-[#C97A1B]">
                Expedition Crest · Team CHRONEMICS&apos;
              </p>
              <h2 className="font-display mt-0.5 text-2xl font-bold leading-tight text-[#FBF9F4] sm:text-3xl">
                পথিক · The Wayfarer
              </h2>
            </div>
          </div>

          <p className="font-display-italic mt-4 text-[15px] leading-relaxed text-[#FBF9F4]/90 sm:text-lg">
            &ldquo;Move lightly through steep slopes, pay honestly at local tables, and leave every mountain ridge calmer than you found it.&rdquo;
          </p>
        </div>

        <div className="inline-flex max-w-full shrink-0 items-center gap-2 self-start rounded-full border border-[#FFFFFF]/15 bg-[#FFFFFF]/[0.06] px-3.5 py-2 text-xs text-[#FBF9F4]/90 lg:self-center">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
          <span className="font-mono-num truncate text-[11px]">
            26.73°N · 88.40°E · Siliguri Gateway
          </span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#FFFFFF]/12 pt-5 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#FFFFFF]/12 bg-[#FFFFFF]/[0.04] p-4">
          <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.15em] text-[#C97A1B]">
            01 · Clarity
          </p>
          <p className="font-display mt-1.5 text-base font-bold leading-snug text-[#FBF9F4] sm:text-lg">
            Honest Budget Ceilings
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#FBF9F4]/78">
            Three transparent travel tiers matched strictly against your rupee cap.
          </p>
        </div>
        <div className="rounded-2xl border border-[#FFFFFF]/12 bg-[#FFFFFF]/[0.04] p-4">
          <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.15em] text-[#C97A1B]">
            02 · Adaptation
          </p>
          <p className="font-display mt-1.5 text-base font-bold leading-snug text-[#FBF9F4] sm:text-lg">
            Real Hill Corridors
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#FBF9F4]/78">
            Primary routes paired with monsoon detours and 3D ridge topography.
          </p>
        </div>
        <div className="rounded-2xl border border-[#FFFFFF]/12 bg-[#FFFFFF]/[0.04] p-4">
          <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.15em] text-[#C97A1B]">
            03 · Resilience
          </p>
          <p className="font-display mt-1.5 text-base font-bold leading-snug text-[#FBF9F4] sm:text-lg">
            Offline-First Safety
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#FBF9F4]/78">
            Portable PDF Trip Passes and instant hill helplines without data signal.
          </p>
        </div>
      </div>
    </HoloExpeditionCard>
  );

  return (
    <EditorialPageShell
      eyebrow="About Pothik"
      title="Built for the Climb from Terai to Snowline"
      subtitle="The story behind Pothik (পথিক): an adaptive travel and hill-safety companion rooted in Siliguri for North Bengal, Dooars, Sikkim, and Northeast India."
      metaTitle="About Pothik"
      metaDescription="Learn why Team CHRONEMICS' crafted Pothik in Siliguri for honest hill budgets, multi-corridor routes, and responsible Himalayan travel."
      path="/about"
      readTime="4 min read"
      sections={ABOUT_SECTIONS}
      heroSlot={heroCrest}
    >
      <section
        id="meaning"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="01" title='Why "Pothik" (পথিক)?' />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          In Bengali literary and regional tradition, <span className="font-display-italic text-[#132625]">Pothik (পথিক)</span> means the mindful wayfarer — someone who travels with curiosity and respect for the terrain rather than rushing from checklist to checklist.
        </p>
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Starting from the plains gateway of <strong className="text-[#132625]">Siliguri and New Jalpaiguri (122m)</strong>, journeys across our region climb swiftly past the Sevoke Coronation Bridge into <strong className="text-[#132625]">Darjeeling tea ridges (2,042m)</strong>, quiet <strong className="text-[#132625]">Kalimpong monastery lanes</strong>, emerald <strong className="text-[#132625]">Dooars sal forests</strong>, and high <strong className="text-[#132625]">Sikkim alpine valleys</strong>. Generic metropolitan travel apps rarely reflect how shared jeeps, border handoffs, monsoon detours, and off-grid passes work here — so we built a companion tailored to the hills.
        </p>
      </section>

      <section
        id="principles"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="02" title="Three Engineering & Travel Principles" />
        <div className="space-y-4">
          {TRAIL_PRINCIPLES.map((item, idx) => (
            <div
              key={item.index}
              className={`rounded-2xl border border-[#132625]/10 p-5 sm:p-6 ${
                idx % 2 === 1 ? "bg-[#F1ECE1]/55" : "bg-[#FFFFFF]"
              }`}
            >
              <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C97A1B]">
                Principle {item.index}
              </p>
              <h3 className="font-display mt-1 text-xl font-bold text-[#132625] sm:text-2xl">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#3B5250]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="responsible"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="03" title="Responsible Himalayan Travel Charter" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Fragile tea slopes, alpine lakes, and elephant corridors depend on thoughtful travelers. Every Pothik itinerary encourages four quiet commitments:
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {CHARTER_PLEDGES.map((pledge) => (
            <div
              key={pledge.num}
              className="rounded-2xl border border-[#132625]/10 bg-[#FFFFFF] p-5"
            >
              <span className="font-mono-num inline-flex h-7 items-center rounded-full border border-[#132625]/10 bg-[#F1ECE1] px-2.5 text-[11px] font-bold text-[#132625]">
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
        id="team"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="04" title="Crafted by Team CHRONEMICS'" />
        <div className="rounded-2xl border border-[#132625]/12 bg-[#F1ECE1]/55 p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#132625]/12 bg-[#FFFFFF] text-[#1B5E3F]">
              <Mountain className="h-4 w-4 text-[#C97A1B]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-xl font-bold text-[#132625]">
                Siliguri Craft Note · Vibe Code 1.0
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#3B5250]">
                Designed and engineered in Siliguri, West Bengal by Team CHRONEMICS&apos; so travelers visiting the Eastern Himalayas can pair calm print-editorial readability with real hill navigation, honest group cost splits, and emergency safety.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/help"
              className="pothik-tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1B5E3F] ps-4 pe-5 text-xs font-bold text-[#FBF9F4] transition-colors hover:bg-[#132625] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F1ECE1]"
            >
              <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>Help &amp; Permits Guide</span>
            </Link>
            <Link
              to="/disclaimer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#132625]/15 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#132625] transition-colors hover:border-[#C97A1B] hover:bg-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
              <span>Hill Safety Disclaimer</span>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#132625]/15 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#132625] transition-colors hover:border-[#C97A1B] hover:bg-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
            >
              <Compass className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>Open Trip Planner</span>
            </Link>
          </div>
        </div>
      </section>
    </EditorialPageShell>
  );
}

/* =====================================================================
 * 2. HELP, PERMITS & FAQ (/help)
 * ===================================================================== */

const HELP_SECTIONS = [
  { id: "faq", label: "Frequently Asked Questions" },
  { id: "permits-checklist", label: "Regional Permits Checklist" },
  { id: "helplines", label: "Helplines & Offline Support" },
];

export function HelpPage() {
  const prefs = usePreferences() || {};
  const reduceMotion = Boolean(prefs.reduceMotion);
  const [openIds, setOpenIds] = useState(["budget-ceiling"]);

  function toggleQuestion(id) {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  return (
    <EditorialPageShell
      eyebrow="Help & Permits"
      title="Traveler Guide, Permits & FAQ"
      subtitle="Clear answers on strict budget ceilings, 2D/3D mountain maps, mid-trip landslide replanning, Sikkim and Dooars permits, and offline Trip Passes."
      metaTitle="Help, Permits & FAQ"
      metaDescription="Frequently asked questions for Pothik travelers covering budget caps, 3D maps, Sikkim ILP/PAP permits, Dooars safaris, and offline app installation."
      path="/help"
      readTime="5 min read"
      sections={HELP_SECTIONS}
    >
      <section
        id="faq"
        className="scroll-mt-28 space-y-6 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="01" title="Frequently Asked Questions" />

        <div className="space-y-6">
          {FAQ_GROUPS.map((group) => (
            <div key={group.groupId} className="space-y-2.5">
              <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1B5E3F]">
                {group.groupTitle}
              </p>

              <div className="divide-y divide-[#132625]/10 overflow-hidden rounded-2xl border border-[#132625]/10 bg-[#FFFFFF]">
                {group.items.map((item) => {
                  const isOpen = openIds.includes(item.id);
                  const triggerId = `faq-trigger-${item.id}`;
                  const panelId = `faq-panel-${item.id}`;
                  return (
                    <div
                      key={item.id}
                      className={`border-s-2 transition-colors ${
                        isOpen ? "border-s-[#C97A1B]" : "border-s-transparent"
                      }`}
                    >
                      <button
                        type="button"
                        id={triggerId}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleQuestion(item.id)}
                        className={`flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C97A1B] sm:px-5 ${
                          isOpen ? "bg-[#FBF9F4]" : "bg-[#FFFFFF] hover:bg-[#FBF9F4]"
                        }`}
                      >
                        <span className="font-display text-base font-bold leading-snug text-[#132625] sm:text-lg">
                          {item.question}
                        </span>
                        <ChevronDown
                          aria-hidden="true"
                          className={`h-4 w-4 shrink-0 text-[#C97A1B] ${
                            reduceMotion
                              ? ""
                              : "transition-transform duration-200"
                          } ${isOpen ? "rotate-180" : "rotate-0"}`}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            key={panelId}
                            id={panelId}
                            role="region"
                            aria-labelledby={triggerId}
                            initial={
                              reduceMotion ? false : { opacity: 0, y: -4 }
                            }
                            animate={{ opacity: 1, y: 0 }}
                            exit={
                              reduceMotion
                                ? { opacity: 0 }
                                : { opacity: 0, y: -4 }
                            }
                            transition={{
                              duration: 0.18,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="border-t border-[#132625]/[0.08] bg-[#FBF9F4] px-4 py-4 sm:px-5"
                          >
                            <p className="text-sm leading-relaxed text-[#3B5250]">
                              {item.answer}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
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
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="02" title="Regional Permits & Entry Checklist" />
        <p className="text-sm leading-relaxed text-[#3B5250]">
          Quick field reference for travelers crossing between West Bengal plains, Darjeeling hills, Dooars wildlife parks, and Sikkim valleys:
        </p>

        {/* Mobile Stacked Cards (< 640px) */}
        <div className="space-y-3 sm:hidden">
          {PERMITS_CHECKLIST.map((row) => (
            <div
              key={row.corridor}
              className="rounded-2xl border border-[#132625]/10 bg-[#FFFFFF] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#132625]">
                  {row.corridor}
                </h3>
                <span className="font-mono-num shrink-0 rounded-full border border-[#132625]/12 bg-[#F1ECE1] px-2.5 py-0.5 text-[10px] font-semibold text-[#1B5E3F]">
                  {row.status}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#3B5250]">
                {row.documents}
              </p>
            </div>
          ))}
        </div>

        {/* Tablet & Desktop Table (sm:+) */}
        <div className="hidden overflow-x-auto rounded-2xl border border-[#132625]/12 bg-[#FFFFFF] sm:block">
          <table className="w-full border-collapse text-start text-xs">
            <thead className="border-b border-[#132625]/12 bg-[#F1ECE1]/70">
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
            <tbody className="divide-y divide-[#132625]/10">
              {PERMITS_CHECKLIST.map((row) => (
                <tr key={row.corridor} className="align-top transition-colors hover:bg-[#FBF9F4]">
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
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="03" title="Direct Hill Helplines & Offline Support" />
        <div className="rounded-2xl border border-[#132625]/12 bg-[#F1ECE1]/55 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#132625]/10 pb-4">
            <div>
              <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C97A1B]">
                Direct Dial Directory
              </p>
              <h3 className="font-display mt-1 text-2xl font-bold text-[#132625]">
                Emergency &amp; Tourist Assistance
              </h3>
            </div>
            <Link
              to="/offline"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#132625]/15 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#132625] transition-colors hover:border-[#C97A1B] hover:bg-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
            >
              <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>Open Offline Signal Guide</span>
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {HILL_HELPLINES.map((item) => (
              <a
                key={item.label}
                href={`tel:${item.number.replace(/[^0-9+]/g, "")}`}
                className="group flex min-h-[50px] items-center justify-between gap-3 rounded-2xl border border-[#132625]/10 bg-[#FFFFFF] px-4 py-2.5 text-xs transition-colors hover:border-[#C97A1B] hover:bg-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
              >
                <span className="inline-flex min-w-0 items-center gap-2.5 font-semibold text-[#132625]">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F1ECE1] text-[#1B5E3F] transition-colors group-hover:bg-[#1B5E3F] group-hover:text-[#FBF9F4]">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="font-mono-num shrink-0 text-sm font-bold text-[#1B5E3F] group-hover:text-[#132625]">
                  {item.number}
                </span>
              </a>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap gap-3 border-t border-[#132625]/10 pt-4">
            <Link
              to="/disclaimer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#132625]/15 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#132625] transition-colors hover:border-[#C97A1B] hover:bg-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
            >
              <span>Read Hill Safety Disclaimer</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
            </Link>
            <Link
              to="/cookies"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#132625]/15 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#132625] transition-colors hover:border-[#C97A1B] hover:bg-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
            >
              <span>Manage Storage &amp; Cache</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </EditorialPageShell>
  );
}
