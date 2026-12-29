import { useState } from "react";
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
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import {
  HILL_HELPLINES,
  InfoPageShell,
  type InfoSectionAnchor,
} from "./AboutHelpPages";

interface HelplineDetail {
  readonly label: string;
  readonly number: string;
  readonly note: string;
}

interface StorageInventoryItem {
  readonly name: string;
  readonly location: string;
  readonly retention: string;
  readonly purpose: string;
}

const HELPLINE_NOTES: Readonly<Record<string, string>> = {
  "112": "Police, Fire & Hill Rescue",
  "1363": "24x7 Tourist Assistance",
  "108": "Emergency Medical Dispatch",
  "03592-202637": "Gangtok State Control Room",
};

const DETAILED_HELPLINES: readonly HelplineDetail[] = HILL_HELPLINES.map(
  (item) => ({
    ...item,
    note: HELPLINE_NOTES[item.number] ?? "Regional Hill Support",
  })
);

const STORAGE_INVENTORY: readonly StorageInventoryItem[] = [
  {
    name: "Display & Accessibility Preferences",
    location: "On-device preferences",
    retention: "Until reset",
    purpose:
      "Remembers your chosen display currency, Large-Text mode, High-Contrast sunlight toggle, Trail Mode, and reduced-motion preference.",
  },
  {
    name: "Optional Traveler Sign-In Session",
    location: "On-device session record",
    retention: "Until sign-out",
    purpose:
      "Keeps your optional Trail Pass sign-in active across visits. Guest planning and Crew Rooms work without storing any sign-in record.",
  },
  {
    name: "Active Trip & Crew Snapshot",
    location: "Device offline storage",
    retention: "Until updated",
    purpose:
      "Saves your itinerary, checklist ticks, and queued room changes locally so plans remain readable across mountain signal dead zones.",
  },
  {
    name: "Offline App Shell Files",
    location: "Offline app cache",
    retention: "Managed by browser",
    purpose:
      "Keeps Pothik screens, icons, and the emergency helpline directory accessible when cellular data drops.",
  },
  {
    name: "Settlement Payment Handles",
    location: "Never stored",
    retention: "Discarded on close",
    purpose:
      "Payment QR codes for splitting crew expenses are generated transiently in memory only. Payment handles are never written to device storage or sent to Pothik servers.",
  },
];

function LegalSectionHeading({
  index,
  title,
}: {
  readonly index: string;
  readonly title: string;
}) {
  return (
    <div>
      <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9A5B10]">
        Section {index}
      </p>
      <h2 className="font-display mt-1 text-2xl font-bold leading-snug text-[#132625] sm:text-3xl">
        {title}
      </h2>
    </div>
  );
}

/* =====================================================================
 * 1. PRIVACY POLICY (/privacy)
 * ===================================================================== */

const PRIVACY_SECTIONS: readonly InfoSectionAnchor[] = [
  { id: "overview", label: "Guest-First Privacy" },
  { id: "account-data", label: "Rooms & Sign-In" },
  { id: "payments", label: "Transient Payment QR" },
  { id: "location", label: "GPS Usage" },
  { id: "device-storage", label: "Offline Storage" },
  { id: "controls", label: "Your Controls" },
];

export function PrivacyPage() {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const borderClass = highContrast ? "border-[#132625]" : "border-[#E2DACB]";

  return (
    <InfoPageShell
      testId="info-privacy-page"
      eyebrow="Privacy Policy"
      title="Quiet Privacy for Mountain Journeys"
      subtitle="Pothik collects only what is needed to plan corridors, sync crew rooms, and keep emergency tools responsive — with zero ad trackers."
      readTime="4 min read"
      sections={PRIVACY_SECTIONS}
    >
      <section id="overview" className="scroll-mt-24 space-y-4">
        <LegalSectionHeading index="01" title="Guest-First, Tracker-Free Design" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Travel planning should not surrender your browsing history to ad networks. Pothik runs zero behavioral advertising trackers, never sells trip records, and allows corridor planning, permit checks, Crew Rooms, and printable field dossier exports as a guest without creating an account.
        </p>
      </section>

      <section
        id="account-data"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="02" title="Optional Trail Pass & Crew Rooms" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Creating a Trail Pass account is optional. If you sign in, only your display name, email address, and encrypted password digest are stored so your session stays protected. Passwords are never saved in readable form.
        </p>
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          When you open or join a Crew Room by code, the room code, member display names, packing items, stop votes, and logged trip expenses are stored against that room solely so companions see synchronized totals.
        </p>
      </section>

      <section
        id="payments"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="03" title="Transient-Only Settlement QR Codes" />
        <div
          className={cn(
            "rounded-2xl border p-5",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[#E2DACB] bg-[#F1ECE1]"
          )}
        >
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
            <p className="max-w-[70ch] text-sm leading-relaxed text-[#132625]">
              When splitting shared trip balances, any settlement payment handle you type is used solely inside your screen session to render a temporary QR code. Payment handles are never stored on Pothik servers, never saved in device offline storage, and discarded immediately when you close the sheet.
            </p>
          </div>
        </div>
      </section>

      <section
        id="location"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="04" title="User-Triggered GPS Only" />
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div
            className={cn(
              "rounded-2xl border p-5",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF]"
                : "border-[#E2DACB] bg-[#FBF9F4]"
            )}
          >
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B5E3F]">
              <MapPin className="h-4 w-4 shrink-0 text-[#9A5B10]" aria-hidden="true" />
              <span>Explicit Action Only</span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#3B5250]">
              Device location is requested only when you tap location controls on Live Map, Fair Meet-Up, or Emergency SOS inside Offline Vault.
            </p>
          </div>

          <div
            className={cn(
              "rounded-2xl border p-5",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF]"
                : "border-[#E2DACB] bg-[#FBF9F4]"
            )}
          >
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B5E3F]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#9A5B10]" aria-hidden="true" />
              <span>No Background Tracking</span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#3B5250]">
              Coordinates are used transiently to center nearby hill hubs, compare meetup drive times, or surface nearby hospitals and police posts. Pothik never tracks movement in the background.
            </p>
          </div>
        </div>
      </section>

      <section
        id="device-storage"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="05" title="On-Device Offline Trip Storage" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Display preferences, active trip briefs, queued offline room changes, and offline app files stay on your own device so you stay oriented when hill signal drops. Open map, routing, and mountain weather requests send only geographic coordinates or place queries — never your email or private crew ledgers.
        </p>
      </section>

      <section
        id="controls"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="06" title="Your Privacy Controls" />
        <ul
          className={cn(
            "divide-y rounded-2xl border",
            highContrast
              ? "divide-[#132625] border-[#132625] bg-[#FFFFFF]"
              : "divide-[#E2DACB] border-[#E2DACB] bg-[#FBF9F4]"
          )}
        >
          <li className="flex items-start gap-3 p-4 text-sm leading-relaxed text-[#3B5250] sm:p-5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
            <span>Pause or revoke location access anytime from your browser or phone settings.</span>
          </li>
          <li className="flex items-start gap-3 p-4 text-sm leading-relaxed text-[#3B5250] sm:p-5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
            <span>Sign out from the profile menu to remove your optional session token immediately.</span>
          </li>
          <li className="flex items-start gap-3 p-4 text-sm leading-relaxed text-[#3B5250] sm:p-5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
            <span>
              Reset display preferences or clear offline app files directly on the{" "}
              <Link
                to="/cookies"
                className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/45 underline-offset-4 hover:text-[#132625]"
              >
                Device Storage Notice
              </Link>
              .
            </span>
          </li>
        </ul>
      </section>
    </InfoPageShell>
  );
}

/* =====================================================================
 * 2. TERMS OF USE (/terms)
 * ===================================================================== */

const TERMS_SECTIONS: readonly InfoSectionAnchor[] = [
  { id: "scope", label: "Scope" },
  { id: "estimates", label: "Estimates & Checkposts" },
  { id: "rooms", label: "Crew Rooms" },
  { id: "fair-use", label: "Fair Use" },
  { id: "attribution", label: "Attribution" },
];

export function TermsPage() {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const borderClass = highContrast ? "border-[#132625]" : "border-[#E2DACB]";

  return (
    <InfoPageShell
      testId="info-terms-page"
      eyebrow="Terms of Use"
      title="Trail Terms & Wayfarer Charter"
      subtitle="Clear ground rules for planning hill itineraries, shared cab budgets, permit checklists, and Crew Rooms across Northern West Bengal, Dooars, and Sikkim."
      readTime="4 min read"
      sections={TERMS_SECTIONS}
    >
      <section id="scope" className="scroll-mt-24 space-y-4">
        <LegalSectionHeading index="01" title="Acceptance & Informational Scope" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Pothik is an informational travel planning and safety-reference companion created by Team CHRONEMICS&apos; in Siliguri, West Bengal. Pothik does not operate taxi syndicates, hotels, homestays, or forest safaris, and does not issue government travel permits or accept travel bookings.
        </p>
      </section>

      <section
        id="estimates"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="02" title="Estimates & Official Checkpost Verification" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Budget tiers, driving distances, syndicate fare benchmarks, weather windows, and permit checklists serve as grounded planning estimates. Travelers remain responsible for confirming live road clearance, weather conditions, and permit eligibility with official checkposts at Rangpo, Melli, local district offices, and Sikkim or West Bengal tourism counters before departure.
        </p>
        <div
          className={cn(
            "rounded-2xl border p-5",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[#E2DACB] bg-[#F1ECE1]"
          )}
        >
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.15em] text-[#1B5E3F]">
            Local Tariff Note
          </p>
          <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-[#132625]">
            Actual union fares, border vehicle handoffs at Rangpo or Melli, and festive-season room rates shift on the ground. Always confirm final terms directly with your driver or homestay host.
          </p>
        </div>
      </section>

      <section
        id="rooms"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="03" title="Acceptable Crew Room Usage" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Share room codes only with trusted companions. Expense splits and balance summaries inside Crew Hub reflect entries logged by participants, and travelers remain responsible for verifying amounts and settling expenses directly among themselves.
        </p>
      </section>

      <section
        id="fair-use"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="04" title="Fair Use & Emergency Etiquette" />
        <ul
          className={cn(
            "divide-y rounded-2xl border",
            highContrast
              ? "divide-[#132625] border-[#132625] bg-[#FFFFFF]"
              : "divide-[#E2DACB] border-[#E2DACB] bg-[#FBF9F4]"
          )}
        >
          <li className="p-4 text-sm leading-relaxed text-[#3B5250] sm:p-5">
            <strong className="font-semibold text-[#132625]">No automated flooding:</strong> Avoid automated requests that slow down route, map, or weather lookups for travelers on low-bandwidth mountain links.
          </li>
          <li className="p-4 text-sm leading-relaxed text-[#3B5250] sm:p-5">
            <strong className="font-semibold text-[#132625]">Respect emergency channels:</strong> Never misuse helpline links or false alerts. Dial links route straight through your cellular dialer to public responders.
          </li>
        </ul>
      </section>

      <section
        id="attribution"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="05" title="Brand & Open Map Attribution" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          The Pothik name, Bengali{" "}
          <span className="font-display italic text-[#132625]">পথিক</span> wordmark, regional illustrations, and printable field dossier layouts belong to Team CHRONEMICS&apos;. Road geometry, place names, and terrain contours remain attributed to OpenStreetMap contributors and open geographic data projects.
        </p>
        <p className="text-sm text-[#3B5250]">
          Related notices:{" "}
          <Link
            to="/disclaimer"
            className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/45 underline-offset-4 hover:text-[#132625]"
          >
            Hill Safety Disclaimer
          </Link>{" "}
          ·{" "}
          <Link
            to="/help"
            className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/45 underline-offset-4 hover:text-[#132625]"
          >
            Help &amp; Permits
          </Link>
        </p>
      </section>
    </InfoPageShell>
  );
}

/* =====================================================================
 * 3. HIMALAYAN SAFETY DISCLAIMER (/disclaimer)
 * ===================================================================== */

const DISCLAIMER_SECTIONS: readonly InfoSectionAnchor[] = [
  { id: "roads", label: "Landslides & Snow" },
  { id: "permits", label: "Permit Rules" },
  { id: "tariffs", label: "Tariffs" },
  { id: "helplines", label: "Helplines" },
];

export function DisclaimerPage() {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const borderClass = highContrast ? "border-[#132625]" : "border-[#E2DACB]";

  return (
    <InfoPageShell
      testId="info-disclaimer-page"
      eyebrow="Regional Safety Notice"
      title="Himalayan Travel & Safety Disclaimer"
      subtitle="Essential road, monsoon landslide, snowfall closure, permit, and emergency preparedness reminders for journeys across North Bengal, Dooars, and Sikkim."
      readTime="4 min read"
      sections={DISCLAIMER_SECTIONS}
    >
      <section id="roads" className="scroll-mt-24 space-y-4">
        <LegalSectionHeading index="01" title="NH10 Landslides, Monsoon & Snow Closures" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Eastern Himalayan highways — including{" "}
          <strong className="font-semibold text-[#132625]">NH10 along the Teesta gorge</strong>,{" "}
          <strong className="font-semibold text-[#132625]">NH110 (Hill Cart Road)</strong>,{" "}
          <strong className="font-semibold text-[#132625]">Rohini Road</strong>,{" "}
          <strong className="font-semibold text-[#132625]">Pankhabari</strong>, and the{" "}
          <strong className="font-semibold text-[#132625]">Kalimpong-Lava-Algarah</strong> ridge — can close abruptly due to monsoon landslides, falling rocks, thick mist, or winter snowfall and black ice.
        </p>
        <div
          className={cn(
            "rounded-2xl border border-s-[3px] p-5",
            highContrast
              ? "border-[#132625] border-s-[#B83227] bg-[#FFFFFF]"
              : "border-[#E2DACB] border-s-[#B83227] bg-[#FBF9F4]"
          )}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B83227]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-display text-lg font-bold text-[#132625]">
                Follow official police, BRO / GREF, and district advisories
              </p>
              <p className="mt-1 max-w-[70ch] text-sm leading-relaxed text-[#3B5250]">
                Bypass routes and travel estimates inside Pothik assist planning but never replace real-time clearance orders from local police, BRO / GREF road crews, or district administration. In any emergency, dial{" "}
                <strong className="font-mono-num font-bold text-[#132625]">112</strong> or{" "}
                <strong className="font-mono-num font-bold text-[#132625]">108</strong> immediately.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        id="permits"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="02" title="Sikkim & Dooars Permit Requirements" />
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div
            className={cn(
              "rounded-2xl border p-5",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF]"
                : "border-[#E2DACB] bg-[#FBF9F4]"
            )}
          >
            <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B5E3F]">
              Sikkim Checkposts
            </p>
            <h3 className="font-display mt-1 text-xl font-bold text-[#132625]">
              Protected &amp; Inner Line Permits
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#3B5250]">
              Required for Tsomgo Lake, Nathula Pass, Lachung, Yumthang, Lachen, Gurudongmar, and Zuluk. Daily quotas and weather closures change rapidly. Carry original Voter ID, Passport, or Driving Licence plus 2-4 passport photographs.
            </p>
          </div>

          <div
            className={cn(
              "rounded-2xl border p-5",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF]"
                : "border-[#E2DACB] bg-[#FBF9F4]"
            )}
          >
            <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B5E3F]">
              Dooars Sanctuaries
            </p>
            <h3 className="font-display mt-1 text-xl font-bold text-[#132625]">
              Forest Department Safari Tickets
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#3B5250]">
              Gorumara, Jaldapara, Chapramari, and Buxa require official entry tickets and photo ID matching every visitor. Wildlife parks observe annual monsoon closures, typically mid-June through mid-September.
            </p>
          </div>
        </div>
      </section>

      <section
        id="tariffs"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="03" title="Fare Benchmarks & Seasonal Rates" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Shared jeep departures from Siliguri Junction, SNT Bus Stand, and NJP Station, reserved SUV fares, and cross-border cab handoffs at Rangpo and Melli follow local syndicate tariffs. Peak festive and holiday windows shift rapidly; treat Pothik numbers as planning guardrails rather than binding quotes.
        </p>
      </section>

      <section
        id="helplines"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="04" title="Offline Readiness & Emergency Helplines" />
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
                Tap-to-Call Support
              </p>
              <h3 className="font-display mt-1 text-2xl font-bold text-[#132625]">
                North Bengal &amp; Sikkim Helplines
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
            {DETAILED_HELPLINES.map((item) => (
              <a
                key={item.label}
                href={`tel:${item.number.replace(/[^0-9+]/g, "")}`}
                className={cn(
                  "flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  highContrast
                    ? "border-[#132625] bg-[#FFFFFF]"
                    : "border-[#E2DACB] bg-[#FFFFFF] hover:border-[#1B5E3F]"
                )}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                      highContrast
                        ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                        : "border-[#E2DACB] bg-[#F1ECE1] text-[#1B5E3F]"
                    )}
                  >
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
                <span className="font-mono-num shrink-0 text-sm font-bold text-[#1B5E3F]">
                  {item.number}
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>
    </InfoPageShell>
  );
}

/* =====================================================================
 * 4. COOKIE & ON-DEVICE STORAGE NOTICE (/cookies)
 * ===================================================================== */

const COOKIES_SECTIONS: readonly InfoSectionAnchor[] = [
  { id: "no-ads", label: "Zero Ad Trackers" },
  { id: "inventory", label: "Storage Overview" },
  { id: "controls", label: "Reset Controls" },
];

export function CookiesPage() {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const resetPreferences = usePreferencesStore((state) => state.reset);

  const [prefStatus, setPrefStatus] = useState("");
  const [cacheStatus, setCacheStatus] = useState("");
  const [clearingCache, setClearingCache] = useState(false);

  const borderClass = highContrast ? "border-[#132625]" : "border-[#E2DACB]";

  function handleResetPreferences(): void {
    resetPreferences();
    setPrefStatus("Display preferences have been reset to defaults.");
  }

  async function handleRefreshOfflineCache(): Promise<void> {
    if (typeof window === "undefined" || !("caches" in window)) {
      setCacheStatus(
        "Offline app files are managed automatically in this browser mode."
      );
      return;
    }

    setClearingCache(true);
    try {
      const keys = await window.caches.keys();
      const pothikKeys = keys.filter((key) => key.startsWith("pothik-"));
      await Promise.all(pothikKeys.map((key) => window.caches.delete(key)));
      setCacheStatus(
        pothikKeys.length > 0
          ? "Offline app cache cleared. Fresh app files will load when you are online."
          : "Offline app cache is already clean."
      );
    } catch {
      setCacheStatus(
        "Offline app files could not be cleared in this privacy mode."
      );
    } finally {
      setClearingCache(false);
    }
  }

  return (
    <InfoPageShell
      testId="info-cookies-page"
      eyebrow="Cookies & Device Notice"
      title="Cookies & On-Device Storage"
      subtitle="Strictly functional device storage for display preferences, offline trip continuity, and optional sign-in — zero third-party ad trackers."
      readTime="3 min read"
      sections={COOKIES_SECTIONS}
    >
      <section id="no-ads" className="scroll-mt-24 space-y-4">
        <LegalSectionHeading index="01" title="Zero Third-Party Ad Trackers" />
        <p className="max-w-[72ch] text-sm leading-relaxed text-[#3B5250] sm:text-base">
          Pothik does not place advertising cookies, retargeting pixels, or cross-site tracking identifiers on your device. On-device storage is used strictly to preserve your accessibility toggles, display currency, offline trip readiness, and optional sign-in session.
        </p>
      </section>

      <section
        id="inventory"
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="02" title="What Stays on Your Device" />

        {/* Mobile card collapse (< 640px) */}
        <div className="space-y-3 sm:hidden">
          {STORAGE_INVENTORY.map((item) => (
            <div
              key={item.name}
              className={cn(
                "rounded-2xl border p-4",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#FBF9F4]"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#132625]">
                  {item.name}
                </h3>
                <span
                  className={cn(
                    "font-mono-num shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold text-[#132625]",
                    highContrast
                      ? "border-[#132625] bg-[#FFFFFF]"
                      : "border-[#E2DACB] bg-[#F1ECE1]"
                  )}
                >
                  {item.retention}
                </span>
              </div>
              <p className="mt-1.5 text-xs font-semibold text-[#1B5E3F]">
                {item.location}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#3B5250]">
                {item.purpose}
              </p>
            </div>
          ))}
        </div>

        {/* Tablet & desktop table (sm:+) */}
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
                  Item
                </th>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-[#132625]">
                  Where Kept
                </th>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-[#132625]">
                  Retention
                </th>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-[#132625]">
                  Purpose
                </th>
              </tr>
            </thead>
            <tbody
              className={cn(
                "divide-y",
                highContrast ? "divide-[#132625]" : "divide-[#E2DACB]"
              )}
            >
              {STORAGE_INVENTORY.map((item) => (
                <tr key={item.name} className="align-top">
                  <td className="px-4 py-3.5 font-semibold text-[#132625]">
                    {item.name}
                  </td>
                  <td className="px-4 py-3.5 font-medium text-[#1B5E3F]">
                    {item.location}
                  </td>
                  <td className="font-mono-num px-4 py-3.5 text-[11px] font-medium text-[#132625]">
                    {item.retention}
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
        className={cn("scroll-mt-24 space-y-4 border-t pt-7", borderClass)}
      >
        <LegalSectionHeading index="03" title="Reset Preferences & Offline Files" />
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
              <Database className="h-4 w-4 text-[#1B5E3F]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-xl font-bold text-[#132625]">
                On-Device Controls
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-[#3B5250]">
                Reset display currency, Large-Text mode, High-Contrast mode, Trail Mode, and motion preferences, or clear cached offline app files anytime.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={handleResetPreferences}
              className={cn(
                "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-5 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                highContrast
                  ? "border-[#132625] bg-[#132625] text-[#FFFFFF]"
                  : "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4] hover:bg-[#132625]"
              )}
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Reset Display Preferences</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void handleRefreshOfflineCache();
              }}
              disabled={clearingCache}
              className={cn(
                "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-5 text-xs font-bold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] disabled:opacity-60",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[#E2DACB] bg-[#FFFFFF] hover:border-[#1B5E3F]"
              )}
            >
              <RefreshCw
                className={cn(
                  "h-4 w-4 shrink-0 text-[#1B5E3F]",
                  clearingCache && !trailMode && !highContrast && !reduceMotion && "motion-safe:animate-spin"
                )}
                aria-hidden="true"
              />
              <span>Clear Offline App Files</span>
            </button>
          </div>

          {prefStatus ? (
            <div
              role="status"
              aria-live="polite"
              className={cn(
                "mt-4 flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold text-[#1B5E3F]",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                  : "border-[#1B5E3F]/35 bg-[#FFFFFF]"
              )}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{prefStatus}</span>
            </div>
          ) : null}

          {cacheStatus ? (
            <div
              role="status"
              aria-live="polite"
              className={cn(
                "mt-3 flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold text-[#1B5E3F]",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                  : "border-[#1B5E3F]/35 bg-[#FFFFFF]"
              )}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{cacheStatus}</span>
            </div>
          ) : null}
        </div>

        <p className="text-xs text-[#3B5250]">
          Related documents:{" "}
          <Link
            to="/privacy"
            className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/45 underline-offset-4 hover:text-[#132625]"
          >
            Privacy Policy
          </Link>{" "}
          ·{" "}
          <Link
            to="/terms"
            className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/45 underline-offset-4 hover:text-[#132625]"
          >
            Terms of Use
          </Link>
        </p>
      </section>
    </InfoPageShell>
  );
}
