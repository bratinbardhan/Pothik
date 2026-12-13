import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Lock,
  MapPin,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import EditorialPageShell from "../components/EditorialPageShell";
import { STORAGE_NOTICE_KEY } from "../components/StorageNoticeBanner";
import { usePreferences } from "../context/PreferencesContext";
import { resetPwaDismissal } from "../utils/pwa";

const HILL_HELPLINES = [
  { label: "National Emergency", number: "112", note: "Police, Fire & Hill Rescue" },
  { label: "West Bengal Tourism", number: "1363", note: "24x7 Tourist Assistance" },
  { label: "Ambulance & Medical", number: "108", note: "Emergency Medical Dispatch" },
  { label: "Sikkim Hill Control", number: "03592-202637", note: "Gangtok State Control Room" },
];

const STORAGE_INVENTORY = [
  {
    name: "Display & Accessibility Preferences",
    keyName: "pothik_prefs_v1",
    kind: "Browser local storage",
    retention: "Until reset",
    purpose:
      "Stores your chosen display currency, readable text scale, high-contrast toggle, reduced-motion preference, and voice narration speed.",
  },
  {
    name: "Traveler Session Token",
    keyName: "pothik_auth_v1",
    kind: "Browser local storage",
    retention: "Until sign-out",
    purpose:
      "Keeps you signed in across browser refreshes when you log in to save trips or sync shared crew rooms.",
  },
  {
    name: "Active Starting Hub",
    keyName: "pothik_live_loc_v1",
    kind: "Browser local storage",
    retention: "Until changed",
    purpose:
      "Remembers your selected origin town or coordinates (such as Siliguri) so routes and nearby picks open immediately.",
  },
  {
    name: "Offline Trip Brief",
    keyName: "pothik_offline_pass_v1",
    kind: "Browser local storage",
    retention: "Until updated",
    purpose:
      "Holds a compact local snapshot of your active trip brief so key notes remain readable when mobile signal drops.",
  },
  {
    name: "Install Prompt Snooze",
    keyName: "pothik_pwa_install_dismissed_at",
    kind: "Browser local storage",
    retention: "7 days",
    purpose:
      "Records the timestamp when you dismiss the app install prompt so it stays tucked away for seven days.",
  },
  {
    name: "Storage Notice Acknowledgement",
    keyName: STORAGE_NOTICE_KEY,
    kind: "Browser local storage",
    retention: "Until reset",
    purpose:
      "Remembers that you dismissed the first-visit storage transparency banner.",
  },
  {
    name: "Offline App Shell Cache",
    keyName: "pothik-shell-*",
    kind: "Browser cache storage",
    retention: "Managed by browser",
    purpose:
      "Keeps Pothik's app shell, icons, and offline hill-signal helpline screen ready when cellular data disappears.",
  },
];

function SectionHeader({ index, title }) {
  return (
    <div>
      <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C97A1B]">
        Section {index}
      </p>
      <h2 className="font-display mt-1 text-2xl font-bold leading-snug text-[#132625] sm:text-3xl">
        {title}
      </h2>
    </div>
  );
}

/* =====================================================================
 * 1. TERMS OF USE (/terms)
 * ===================================================================== */

const TERMS_SECTIONS = [
  { id: "scope", label: "Acceptance & Scope" },
  { id: "estimates", label: "Pricing & Corridor Estimates" },
  { id: "rooms", label: "Shared Trip Rooms" },
  { id: "acceptable-use", label: "Fair Use & Etiquette" },
  { id: "ip", label: "Brand & Map Attribution" },
  { id: "updates", label: "Updates & Contact" },
];

export function TermsPage() {
  return (
    <EditorialPageShell
      eyebrow="Terms of Use"
      title="Trail Terms & Wayfarer Charter"
      subtitle="Clear ground rules for planning hill itineraries, shared cab budgets, and crew rooms across North Bengal, Dooars, Sikkim, and Northeast India."
      metaTitle="Terms of Use"
      metaDescription="Terms governing Pothik's adaptive hill travel planning, budget estimates, shared crew rooms, and open community map attribution."
      path="/terms"
      readTime="4 min read"
      sections={TERMS_SECTIONS}
    >
      <section
        id="scope"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="01" title="Acceptance & Regional Scope" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Pothik is an adaptive hill and local travel companion created by Team CHRONEMICS&apos; in Siliguri, West Bengal. By browsing destinations, plotting routes, checking budget ceilings, joining a shared trip room, or downloading an offline PDF dossier, you agree to these Terms of Use.
        </p>
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Pothik acts strictly as an informational planning and emergency-reference companion. It does not operate taxi syndicates, hotels, homestays, or forest safaris, nor does it issue government travel permits or act as a booking intermediary.
        </p>
      </section>

      <section
        id="estimates"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="02" title="Advisory Nature of Pricing & Corridors" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Every itinerary budget across our Backpacker, Comfort, and Boutique tiers — alongside driving distances, travel hours, shared Sumo or sedan splits, and stay benchmarks — is calibrated to typical regional norms. When a chosen trip cap cannot realistically cover transport and lodging, Pothik surfaces the honest shortfall instead of masking expenses.
        </p>
        <div className="rounded-2xl border border-[#132625]/10 bg-[#F1ECE1]/55 p-5">
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.15em] text-[#1B5E3F]">
            Local Tariff Reality Check
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#132625]">
            Actual local taxi union fares, Siliguri-to-Sikkim border vehicle transfers at Rangpo or Melli, peak Durga Puja or spring season lodging rates, and monsoon road timings vary on the ground. Always confirm final pricing directly with your driver or homestay host before departure.
          </p>
        </div>
      </section>

      <section
        id="rooms"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="03" title="Shared Trip Rooms & Crew Conduct" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Shared Trip Rooms and Fair Meet-Up tools allow travel groups to coordinate routes, packing checklists, and group expenses using a shared room code. Share room codes only with trusted travel companions.
        </p>
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Group settlement summaries are mathematical aids derived from entries logged by room members. Travelers remain solely responsible for verifying shared expenses and settling balances among themselves.
        </p>
      </section>

      <section
        id="acceptable-use"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="04" title="Fair Use & Regional Mapping Etiquette" />
        <ul className="divide-y divide-[#132625]/10 rounded-2xl border border-[#132625]/10 bg-[#FFFFFF]">
          <li className="p-4 text-sm leading-relaxed text-[#3B5250] sm:p-5">
            <strong className="font-semibold text-[#132625]">No automated scraping or flooding:</strong> Do not run automated bots or bulk request loops that degrade open community map, elevation, or route services for travelers on low-bandwidth mountain networks.
          </li>
          <li className="p-4 text-sm leading-relaxed text-[#3B5250] sm:p-5">
            <strong className="font-semibold text-[#132625]">Respect emergency channels:</strong> Never trigger false SOS logs or misuse helpline links. Emergency dialing routes directly through your phone&apos;s cellular dialer to official public responders.
          </li>
          <li className="p-4 text-sm leading-relaxed text-[#3B5250] sm:p-5">
            <strong className="font-semibold text-[#132625]">Honest corridor stewardship:</strong> Report road blocks or diversions only when assisting genuine route planning for your crew.
          </li>
        </ul>
      </section>

      <section
        id="ip"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="05" title="Brand, Heritage Line Art & Map Attribution" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          The Pothik name, Bengali <span className="font-display-italic text-[#132625]">পথিক</span> wordmark, custom regional heritage line art, editorial guides, and branded Trip Pass dossier layouts belong to Team CHRONEMICS&apos;.
        </p>
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Road geometry, place search names, points of interest, and terrain elevation tiles remain attributed to OpenStreetMap contributors and open geographic communities under their respective open licenses.
        </p>
      </section>

      <section
        id="updates"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="06" title="Updates to Terms & Contact" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          These terms may be refined as new regional corridors, safety tools, or offline capabilities are added to Pothik. Each revision carries a clear month stamp at the top of this page. For safety guidance or permit references, visit{" "}
          <Link
            to="/disclaimer"
            className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/45 underline-offset-4 transition-colors hover:text-[#132625] hover:decoration-[#C97A1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
          >
            Hill Safety Disclaimer
          </Link>{" "}
          or{" "}
          <Link
            to="/help"
            className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/45 underline-offset-4 transition-colors hover:text-[#132625] hover:decoration-[#C97A1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
          >
            Help &amp; Permits
          </Link>
          .
        </p>
      </section>
    </EditorialPageShell>
  );
}

/* =====================================================================
 * 2. PRIVACY POLICY (/privacy)
 * ===================================================================== */

const PRIVACY_SECTIONS = [
  { id: "overview", label: "Privacy-First Design" },
  { id: "account-data", label: "Account & Trip Data" },
  { id: "location", label: "Live GPS & Coordinates" },
  { id: "device-storage", label: "On-Device Storage" },
  { id: "third-party", label: "Open Map & Weather Services" },
  { id: "your-controls", label: "Your Choices & Controls" },
];

export function PrivacyPage() {
  return (
    <EditorialPageShell
      eyebrow="Privacy Policy"
      title="Quiet Privacy for Mountain Journeys"
      subtitle="Pothik collects only the minimum information required to plan your route, coordinate crew rooms, and keep emergency tools responsive — with zero ad trackers."
      metaTitle="Privacy Policy"
      metaDescription="How Pothik protects traveler privacy with optional sign-in, on-demand GPS only, zero ad tracking, and local preference storage."
      path="/privacy"
      readTime="4 min read"
      sections={PRIVACY_SECTIONS}
    >
      <section
        id="overview"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="01" title="Privacy-First Design" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Travel planning should never require surrendering your browsing history to advertising networks. Pothik runs zero behavioral ad trackers, never sells personal trip records, and allows full route discovery, budget calculation, and offline PDF dossier downloads as a guest without signing in.
        </p>
      </section>

      <section
        id="account-data"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="02" title="Account & Saved Trip Information" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          If you choose to create a traveler account or sign in, we collect only your display name, email address, and securely hashed password credentials inside our encrypted account database. Passwords are never stored in readable plain text.
        </p>
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          When you open or join a Shared Trip Room, the room code, member display names, packing checklists, and logged group expenses are stored against that room code solely so every companion in your group sees synchronized totals.
        </p>
      </section>

      <section
        id="location"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="03" title="Live GPS & Location Coordinates" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#132625]/10 bg-[#FFFFFF] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B5E3F]">
              <MapPin className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>Explicit Action Only</span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#3B5250]">
              Device GPS coordinates are requested strictly when you tap <strong className="text-[#132625]">Use GPS</strong>, <strong className="text-[#132625]">Nearby Picks</strong>, <strong className="text-[#132625]">Fair Meet-Up</strong>, or <strong className="text-[#132625]">Emergency SOS</strong>.
            </p>
          </div>

          <div className="rounded-2xl border border-[#132625]/10 bg-[#FFFFFF] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B5E3F]">
              <Lock className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>Zero Background Tracking</span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#3B5250]">
              Coordinates are used transiently to find your nearest hill town, calculate meet-up midpoints, or list nearby hospitals and police posts. Pothik never monitors location continuously in the background.
            </p>
          </div>
        </div>
      </section>

      <section
        id="device-storage"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="04" title="On-Device Preferences & Offline Shell" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Display currency, font size, high-contrast mode, reduced motion, last chosen origin town, and Pothik&apos;s offline hill-signal screen stay directly on your own device via browser local storage and cache storage. Review every stored key or clear them anytime in our{" "}
          <Link
            to="/cookies"
            className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/45 underline-offset-4 transition-colors hover:text-[#132625] hover:decoration-[#C97A1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
          >
            Cookies &amp; Storage Policy
          </Link>
          .
        </p>
      </section>

      <section
        id="third-party"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="05" title="Open Mapping, Routing & Elevation Services" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          When you type a place search, compute driving routes, view regional mountain weather windows, or load 2D/3D map tiles, anonymized location queries or visible map bounding coordinates are sent to open community map, routing, weather, and elevation services. Your email, password, and private crew ledgers are never transmitted to these map providers.
        </p>
      </section>

      <section
        id="your-controls"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="06" title="Your Choices & Data Control" />
        <ul className="divide-y divide-[#132625]/10 rounded-2xl border border-[#132625]/10 bg-[#FFFFFF]">
          <li className="flex items-start gap-3 p-4 text-sm leading-relaxed text-[#3B5250] sm:p-5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
            <span>Revoke or pause location permission at any moment through your mobile or desktop browser site settings.</span>
          </li>
          <li className="flex items-start gap-3 p-4 text-sm leading-relaxed text-[#3B5250] sm:p-5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
            <span>Sign out cleanly from the Profile menu in the planner header to clear your active traveler session token.</span>
          </li>
          <li className="flex items-start gap-3 p-4 text-sm leading-relaxed text-[#3B5250] sm:p-5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
            <span>
              Reset display preferences, banner acknowledgements, and offline shell caches directly on{" "}
              <Link
                to="/cookies"
                className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/45 underline-offset-4 transition-colors hover:text-[#132625] hover:decoration-[#C97A1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
              >
                Cookies &amp; Storage
              </Link>
              .
            </span>
          </li>
        </ul>
      </section>
    </EditorialPageShell>
  );
}

/* =====================================================================
 * 3. HIMALAYAN SAFETY DISCLAIMER (/disclaimer)
 * ===================================================================== */

const DISCLAIMER_SECTIONS = [
  { id: "roads", label: "Monsoon & Hill Roads" },
  { id: "permits", label: "Sikkim & Dooars Permits" },
  { id: "tariffs", label: "Cab & Homestay Tariffs" },
  { id: "offline-readiness", label: "Offline & Helplines" },
];

export function DisclaimerPage() {
  return (
    <EditorialPageShell
      eyebrow="Regional Safety & Permits"
      title="Himalayan Travel & Safety Disclaimer"
      subtitle="Essential road, monsoon, permit, and emergency preparedness notes for journeys rising from Siliguri and the Dooars into Darjeeling, Kalimpong, and Sikkim."
      metaTitle="Hill Safety & Permits Disclaimer"
      metaDescription="Monsoon landslide advisories, Sikkim PAP/ILP permit IDs, Dooars forest entry permits, and tap-to-call emergency helplines for North Bengal and Sikkim."
      path="/disclaimer"
      readTime="5 min read"
      sections={DISCLAIMER_SECTIONS}
    >
      <section
        id="roads"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="01" title="Monsoon Landslides & Hill Road Advisories" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Eastern Himalayan highways change rapidly with mountain weather. Key lifelines — including <strong className="text-[#132625]">NH10 along the Teesta River gorge</strong>, <strong className="text-[#132625]">NH110 (Hill Cart Road)</strong>, <strong className="text-[#132625]">Rohini Road</strong>, <strong className="text-[#132625]">Pankhabari</strong>, and the <strong className="text-[#132625]">Kalimpong-Lava-Algarah</strong> ridge — experience sudden monsoon landslides, dense afternoon mist, falling boulders, and winter black ice at upper elevations.
        </p>
        <div className="rounded-2xl border border-[#B83227]/25 bg-[#FFFFFF] p-5">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#B83227]/10 text-[#B83227]">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-lg font-bold text-[#132625]">
                Always verify live road clearance before ascending
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[#3B5250]">
                Detour overlays and route durations inside Pothik assist planning but cannot replace real-time clearance notices from District Police traffic units, road border agencies, or local Siliguri, Darjeeling, and Gangtok taxi associations.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        id="permits"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="02" title="Mandatory Regional Permits (Sikkim & Dooars)" />
        <div className="rounded-2xl border border-[#132625]/10 bg-[#F1ECE1]/55 p-5">
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.15em] text-[#1B5E3F]">
            Verify Current Rules at Official Counters
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#132625]">
            Permit eligibility, daily vehicle quotas, and accepted ID documents are set by state and defence authorities and can change seasonally. Confirm requirements with official Sikkim Tourism or West Bengal Forest Department counters before departure.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col rounded-2xl border border-[#132625]/10 bg-[#FFFFFF] p-5">
            <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.16em] text-[#1B5E3F]">
              Sikkim Border &amp; High Passes
            </p>
            <h3 className="font-display mt-1 text-xl font-bold text-[#132625]">
              Protected &amp; Inner Line Permits (PAP / ILP)
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#3B5250]">
              Typically required for <strong className="text-[#132625]">Tsomgo Lake</strong>, <strong className="text-[#132625]">Nathula Pass</strong>, <strong className="text-[#132625]">Lachung &amp; Yumthang</strong>, <strong className="text-[#132625]">Lachen &amp; Gurudongmar</strong>, and <strong className="text-[#132625]">Zuluk / Old Silk Route</strong>. Foreign nationals also require Restricted Area Permits at Sikkim entry gates.
            </p>
            <ul className="mt-4 space-y-1.5 border-t border-[#132625]/10 pt-3 text-xs leading-relaxed text-[#3B5250]">
              <li>Carry original government photo ID (Aadhaar, Voter ID, Passport, or Driving Licence — PAN cards are generally not accepted at Sikkim checkpoints, and some high-altitude counters also request non-Aadhaar ID).</li>
              <li>Keep 2 to 4 recent passport-size photographs per traveler ready for local permit desks.</li>
            </ul>
          </div>

          <div className="flex flex-col rounded-2xl border border-[#132625]/10 bg-[#FFFFFF] p-5">
            <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.16em] text-[#1B5E3F]">
              North Bengal Foothills
            </p>
            <h3 className="font-display mt-1 text-xl font-bold text-[#132625]">
              Dooars Wildlife &amp; Forest Entry Permits
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#3B5250]">
              Safaris and watchtowers in <strong className="text-[#132625]">Gorumara (Lataguri)</strong>, <strong className="text-[#132625]">Jaldapara</strong>, <strong className="text-[#132625]">Chapramari</strong>, and <strong className="text-[#132625]">Buxa Tiger Reserve</strong> require official West Bengal Forest Department entry tickets and regulated vehicle/guide slots.
            </p>
            <ul className="mt-4 space-y-1.5 border-t border-[#132625]/10 pt-3 text-xs leading-relaxed text-[#3B5250]">
              <li>Carry original photo ID matching every passenger name on safari entry slips.</li>
              <li>Observe forest monsoon closures (typically mid-June through mid-September) before planning wildlife routes.</li>
            </ul>
          </div>
        </div>
      </section>

      <section
        id="tariffs"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="03" title="Seasonal Cab Tariffs & Homestay Rates" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Shared jeep departures from Siliguri Junction, SNT Bus Stand, and NJP Station, reserved SUV syndicate rates, and cross-border cab handoffs at <strong className="text-[#132625]">Rangpo</strong> and <strong className="text-[#132625]">Melli</strong> follow local union schedules. During peak October festive travel, December winter holidays, and spring bloom months, lodging and transport tariffs shift rapidly. Treat Pothik&apos;s estimates as realistic planning guardrails rather than binding quotes.
        </p>
      </section>

      <section
        id="offline-readiness"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="04" title="Offline Preparedness & Emergency Contacts" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Mobile data frequently drops along forested stretches between Sevoke, Kurseong, Lava, Zuluk, and North Sikkim valleys. Before ascending from Siliguri, download your <strong className="text-[#132625]">offline PDF dossier</strong> (Trip Pass), carry smaller cash notes for village homestays, and keep emergency numbers saved.
        </p>

        <div className="rounded-2xl border border-[#132625]/12 bg-[#F1ECE1]/55 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#132625]/10 pb-4">
            <div>
              <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C97A1B]">
                Tap-to-Call Regional Support
              </p>
              <h3 className="font-display mt-1 text-2xl font-bold text-[#132625]">
                North Bengal &amp; Sikkim Hill Helplines
              </h3>
            </div>
            <Link
              to="/offline"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#132625]/15 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#132625] transition-colors hover:border-[#C97A1B] hover:bg-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
            >
              <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>Open Offline Signal Screen</span>
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {HILL_HELPLINES.map((item) => (
              <a
                key={item.label}
                href={`tel:${item.number.replace(/[^0-9+]/g, "")}`}
                className="group flex min-h-[54px] items-center justify-between gap-3 rounded-2xl border border-[#132625]/10 bg-[#FFFFFF] px-4 py-3 transition-colors hover:border-[#C97A1B] hover:bg-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F1ECE1] text-[#1B5E3F] transition-colors group-hover:bg-[#1B5E3F] group-hover:text-[#FBF9F4]">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-[#132625]">
                      {item.label}
                    </span>
                    <span className="block truncate text-[11px] text-[#3B5250]">
                      {item.note}
                    </span>
                  </span>
                </span>
                <span className="font-mono-num shrink-0 text-sm font-bold text-[#1B5E3F] group-hover:text-[#132625]">
                  {item.number}
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>
    </EditorialPageShell>
  );
}

/* =====================================================================
 * 4. COOKIES & ON-DEVICE STORAGE POLICY (/cookies)
 * ===================================================================== */

const COOKIES_SECTIONS = [
  { id: "no-ads", label: "Zero Tracking Cookies" },
  { id: "inventory", label: "Storage Inventory" },
  { id: "controls", label: "Reset Preferences" },
];

export function CookiesPage() {
  const prefs = usePreferences() || {};
  const [prefStatus, setPrefStatus] = useState("");
  const [cacheStatus, setCacheStatus] = useState("");
  const [clearingCache, setClearingCache] = useState(false);

  function handleResetPreferences() {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(STORAGE_NOTICE_KEY);
      }
    } catch {
      // ignore storage errors in strict privacy browsers
    }

    try {
      resetPwaDismissal();
    } catch {
      // ignore storage errors
    }

    if (typeof prefs.resetPrefs === "function") {
      prefs.resetPrefs();
    }

    setPrefStatus("Display and notice preferences have been reset to defaults.");
  }

  async function handleRefreshOfflineCache() {
    if (typeof window === "undefined" || !("caches" in window)) {
      setCacheStatus("Offline cache clearing is managed automatically in this browser mode.");
      return;
    }

    setClearingCache(true);
    try {
      const keys = await window.caches.keys();
      const shellKeys = keys.filter((k) => k.startsWith("pothik-shell-"));
      await Promise.all(shellKeys.map((k) => window.caches.delete(k)));
      setCacheStatus(
        shellKeys.length > 0
          ? "Offline shell cache cleared. Fresh app files will load on your next online visit."
          : "Offline shell cache is already clean."
      );
    } catch {
      setCacheStatus("Could not clear browser cache in this privacy mode.");
    } finally {
      setClearingCache(false);
    }
  }

  return (
    <EditorialPageShell
      eyebrow="Cookies & Storage"
      title="Cookies & On-Device Storage Policy"
      subtitle="A transparent, plain-language inventory of everything Pothik stores inside your browser — with instant one-tap reset controls."
      metaTitle="Cookies & On-Device Storage"
      metaDescription="Inspect every local storage key and offline cache used by Pothik, with working controls to reset display preferences and clear offline caches."
      path="/cookies"
      readTime="3 min read"
      sections={COOKIES_SECTIONS}
    >
      <section
        id="no-ads"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="01" title="Zero Advertising or Cross-Site Tracking Cookies" />
        <p className="text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Pothik does not set advertising cookies, social retargeting pixels, or third-party cross-site tracking cookies. Any data kept on your phone or laptop stays strictly functional so accessibility preferences, selected currency, signed-in sessions, and offline hill-signal screens work reliably.
        </p>
      </section>

      <section
        id="inventory"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="02" title="What Pothik Stores on Your Device" />
        <p className="text-sm leading-relaxed text-[#3B5250]">
          Below is the complete list of keys stored in your browser&apos;s local storage and cache storage when you use Pothik:
        </p>

        {/* Mobile Card Collapse (< 640px) */}
        <div className="space-y-3 sm:hidden">
          {STORAGE_INVENTORY.map((item) => (
            <div
              key={item.keyName}
              className="rounded-2xl border border-[#132625]/10 bg-[#FFFFFF] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#132625]">
                  {item.name}
                </h3>
                <span className="font-mono-num shrink-0 rounded-full border border-[#132625]/12 bg-[#F1ECE1] px-2.5 py-0.5 text-[10px] font-semibold text-[#132625]">
                  {item.retention}
                </span>
              </div>
              <p className="font-mono-num mt-1.5 break-words text-[11px] font-semibold text-[#1B5E3F]">
                {item.keyName} · {item.kind}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#3B5250]">
                {item.purpose}
              </p>
            </div>
          ))}
        </div>

        {/* Desktop & Tablet Table (sm:+) */}
        <div className="hidden overflow-x-auto rounded-2xl border border-[#132625]/12 bg-[#FFFFFF] sm:block">
          <table className="w-full border-collapse text-start text-xs">
            <thead className="border-b border-[#132625]/12 bg-[#F1ECE1]/70">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-[#132625]">
                  Purpose
                </th>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-[#132625]">
                  Storage Key
                </th>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-[#132625]">
                  Type &amp; Retention
                </th>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-[#132625]">
                  Why It Is Stored
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#132625]/10">
              {STORAGE_INVENTORY.map((item) => (
                <tr key={item.keyName} className="align-top transition-colors hover:bg-[#FBF9F4]">
                  <td className="px-4 py-3.5 font-semibold text-[#132625]">
                    {item.name}
                  </td>
                  <td className="font-mono-num break-all px-4 py-3.5 text-[11px] font-medium text-[#1B5E3F]">
                    {item.keyName}
                  </td>
                  <td className="px-4 py-3.5 text-[#3B5250]">
                    <span className="block font-medium text-[#132625]">{item.kind}</span>
                    <span className="font-mono-num text-[11px] font-medium text-[#1B5E3F]">
                      {item.retention}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 leading-relaxed text-[#3B5250]">
                    {item.purpose}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        id="controls"
        className="scroll-mt-28 space-y-4 border-t border-[#132625]/10 pt-7 first:border-t-0 first:pt-0"
      >
        <SectionHeader index="03" title="Manage & Reset Your Stored Preferences" />
        <div className="rounded-2xl border border-[#132625]/12 bg-[#F1ECE1]/55 p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#132625]/12 bg-[#FFFFFF] text-[#1B5E3F]">
              <Database className="h-4 w-4 text-[#C97A1B]" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-xl font-bold text-[#132625]">
                Instant On-Device Controls
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-[#3B5250]">
                Reset your currency, accessibility scale, contrast, reduced motion, install prompt snooze, and first-visit storage notice, or clear Pothik&apos;s cached offline shell files anytime.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={handleResetPreferences}
              className="pothik-tactile-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#1B5E3F] ps-4 pe-5 text-xs font-bold text-[#FBF9F4] transition-colors hover:bg-[#132625] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F1ECE1]"
            >
              <RotateCcw className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>Reset Display &amp; Notice Preferences</span>
            </button>

            <button
              type="button"
              onClick={handleRefreshOfflineCache}
              disabled={clearingCache}
              className="pothik-tactile-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[#132625]/18 bg-[#FFFFFF] ps-4 pe-5 text-xs font-bold text-[#132625] transition-colors hover:border-[#C97A1B] hover:bg-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 text-[#1B5E3F] ${
                  clearingCache ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              />
              <span>Refresh Offline Cache</span>
            </button>
          </div>

          {prefStatus && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 flex items-center gap-2.5 rounded-2xl border border-[#1B5E3F]/35 bg-[#FFFFFF] px-4 py-3 text-xs font-semibold text-[#1B5E3F]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
              <span>{prefStatus}</span>
            </div>
          )}

          {cacheStatus && (
            <div
              role="status"
              aria-live="polite"
              className="mt-3 flex items-center gap-2.5 rounded-2xl border border-[#1B5E3F]/35 bg-[#FFFFFF] px-4 py-3 text-xs font-semibold text-[#1B5E3F]"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
              <span>{cacheStatus}</span>
            </div>
          )}
        </div>

        <p className="text-xs text-[#3B5250]">
          Related documents:{" "}
          <Link
            to="/privacy"
            className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/45 underline-offset-4 transition-colors hover:text-[#132625] hover:decoration-[#C97A1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
          >
            Privacy Policy
          </Link>{" "}
          ·{" "}
          <Link
            to="/terms"
            className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/45 underline-offset-4 transition-colors hover:text-[#132625] hover:decoration-[#C97A1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
          >
            Terms of Use
          </Link>
        </p>
      </section>
    </EditorialPageShell>
  );
}
