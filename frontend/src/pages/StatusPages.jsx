import React, { Suspense, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Compass,
  Home,
  Lock,
  Pause,
  Phone,
  Play,
  RefreshCw,
  ShieldAlert,
  Wifi,
  WifiOff,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import usePageMeta from "../hooks/usePageMeta";
import HoloExpeditionCard from "../components/HoloExpeditionCard";
import { LivePulseBeacon } from "../components/MotionPrimitives";

const HolographicSummit3D = React.lazy(() =>
  import("../components/HolographicSummit3D")
);

const HILL_HELPLINES = [
  { label: "National Emergency", number: "112" },
  { label: "West Bengal Tourism", number: "1363" },
  { label: "Ambulance & Medical", number: "108" },
  { label: "Sikkim Hill Control", number: "03592-202637" },
];

export const STATUS_CATALOG = {
  "101": {
    code: "101",
    shortLabel: "101 Sync",
    category: "Live Protocol Handshake",
    title: "Switching to live crew room sync",
    subtitle:
      "Establishing an encrypted real-time channel so route updates, mid-trip adaptations, and expense splits stay aligned across every traveler's phone.",
    guidance:
      "If your connection is moving through a weak hill tower, Pothik will resume automatically once the corridor handshake finishes.",
    tone: "pine-gold",
    beaconTone: "forest",
    autoRedirectSeconds: 0,
    isInformational: true,
    showHelplines: false,
    secondaryAction: "retry",
    coordStamp: "26.73°N · 88.40°E · Live Sync",
  },
  "102": {
    code: "102",
    shortLabel: "102 Processing",
    category: "Route & Dossier Engine",
    title: "Charting hill corridors and budget pass",
    subtitle:
      "Comparing open mountain routes, real road drive times, and your trip budget cap before locking your itinerary.",
    guidance:
      "Complex Sikkim and North Bengal multi-pass calculations can take a few extra moments during peak mountain traffic.",
    tone: "pine-gold",
    beaconTone: "gold",
    autoRedirectSeconds: 0,
    isInformational: true,
    showHelplines: false,
    secondaryAction: "retry",
    coordStamp: "27.04°N · 88.27°E · Calculating",
  },
  "400": {
    code: "400",
    shortLabel: "400 Link",
    category: "Malformed Trip Request",
    title: "This trail link could not be read",
    subtitle:
      "Part of the shared route address or room parameter looks incomplete or altered in transit.",
    guidance:
      "Return to the planner to pick your starting hub and budget cleanly, or ask your crew leader to re-copy the trip link.",
    tone: "amber",
    beaconTone: "gold",
    autoRedirectSeconds: 8,
    isInformational: false,
    showHelplines: false,
    secondaryAction: "back",
    coordStamp: "26.88°N · 88.28°E · Check Link",
  },
  "401": {
    code: "401",
    shortLabel: "401 Sign In",
    category: "Traveler Authentication",
    title: "Sign in to open this saved pass",
    subtitle:
      "Your session expired or this crew action requires an active Pothik traveler account before proceeding.",
    guidance:
      "Sign in from the planner header to restore your saved itineraries, shared rooms, and synced expense ledgers.",
    tone: "amber",
    beaconTone: "gold",
    autoRedirectSeconds: 8,
    isInformational: false,
    showHelplines: false,
    secondaryAction: "signin",
    coordStamp: "27.06°N · 88.47°E · Auth Required",
  },
  "403": {
    code: "403",
    shortLabel: "403 Restricted",
    category: "Restricted Corridor Access",
    title: "This trail pass is private to its crew",
    subtitle:
      "You do not have permission to view or modify this protected room or travel action.",
    guidance:
      "Ask the trip organizer for a valid room code, or head back to the planner to start a fresh itinerary.",
    tone: "amber",
    beaconTone: "gold",
    autoRedirectSeconds: 8,
    isInformational: false,
    showHelplines: false,
    secondaryAction: "back",
    coordStamp: "27.34°N · 88.61°E · Permit Gate",
  },
  "404": {
    code: "404",
    shortLabel: "404 Not Found",
    category: "Off the Mapped Trail",
    title: "Lost in the Himalayan mist",
    subtitle:
      "The page or trail checkpoint you followed does not exist on Pothik, or it may have shifted to a newer corridor.",
    guidance:
      "We will guide you safely back to the Siliguri Gateway planner automatically, or you can jump straight back right now.",
    tone: "pine-gold",
    beaconTone: "gold",
    autoRedirectSeconds: 8,
    isInformational: false,
    showHelplines: false,
    secondaryAction: "help",
    coordStamp: "27.01°N · 88.24°E · 2,258m Mist",
  },
  "429": {
    code: "429",
    shortLabel: "429 Cooldown",
    category: "Brief Rate Cooldown",
    title: "Take a quiet tea pause on the ridge",
    subtitle:
      "Too many rapid route or place lookups came through in a short window. Pausing briefly keeps regional mapping fair for everyone.",
    guidance:
      "Wait a few seconds before retrying your search, or return home while the corridor lookup resets.",
    tone: "amber",
    beaconTone: "gold",
    autoRedirectSeconds: 8,
    isInformational: false,
    showHelplines: false,
    secondaryAction: "retry",
    coordStamp: "26.88°N · 88.19°E · Brief Pause",
  },
  "500": {
    code: "500",
    shortLabel: "500 Error",
    category: "Unexpected Trail Interruption",
    title: "A sudden bend interrupted this view",
    subtitle:
      "Something unexpected occurred while rendering this screen. Your saved preferences and downloaded Trip Pass PDFs remain safe.",
    guidance:
      "Try recovering this screen or return to the planner home. Regional emergency helplines remain accessible below.",
    tone: "vermilion",
    beaconTone: "alert",
    autoRedirectSeconds: 8,
    isInformational: false,
    showHelplines: true,
    secondaryAction: "retry",
    coordStamp: "27.04°N · 88.27°E · Recovery Mode",
  },
  "503": {
    code: "503",
    shortLabel: "503 Waking Up",
    category: "Temporary Service Pause",
    title: "The mountain relay is warming up",
    subtitle:
      "Live hill routing and real-time place lookup are temporarily waking up or undergoing brief maintenance.",
    guidance:
      "Wait a moment and retry, or check your offline Trip Pass PDF while service resumes.",
    tone: "vermilion",
    beaconTone: "alert",
    autoRedirectSeconds: 8,
    isInformational: false,
    showHelplines: true,
    secondaryAction: "retry",
    coordStamp: "26.71°N · 88.77°E · Relay Standby",
  },
  offline: {
    code: "OFFLINE",
    shortLabel: "Offline",
    category: "No Hill Signal Detected",
    title: "Mobile reception dropped along the pass",
    subtitle:
      "Mountain bends across Darjeeling, Kalimpong, Dooars, and Sikkim frequently lose cellular coverage. Your saved Trip Pass PDF and regional helplines work without data.",
    guidance:
      "Once signal returns, tap Check Connection to resume live corridors, weather windows, and budget sync.",
    tone: "pine-gold",
    beaconTone: "gold",
    autoRedirectSeconds: 0,
    isInformational: false,
    showHelplines: true,
    secondaryAction: "check-online",
    coordStamp: "27.30°N · 88.24°E · Offline Safe",
  },
};

const PREVIEW_ORDER = [
  "101",
  "102",
  "400",
  "401",
  "403",
  "404",
  "429",
  "500",
  "503",
  "offline",
];

function CompassSuspenseFallback({ tone = "pine-gold" }) {
  const accent = tone === "vermilion" ? "#B83227" : "#C97A1B";
  return (
    <div
      className="flex h-full w-full items-center justify-center rounded-2xl bg-[#132625]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 220 190" className="h-44 w-44" fill="none">
        <circle
          cx="110"
          cy="95"
          r="66"
          stroke={accent}
          strokeWidth="1.25"
          strokeOpacity="0.6"
          strokeDasharray="4 5"
        />
        <path
          d="M42,130 L84,68 L112,102 L138,58 L182,130 Z"
          stroke="#FBF9F4"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <circle cx="152" cy="48" r="4.5" fill={accent} />
      </svg>
    </div>
  );
}

export function StatusExperiencePage({
  code = "404",
  onGoHome,
  onRetry,
  onGoBack,
  onOpenSignIn,
  onNavigatePath,
  showPreviewBar = false,
  customMessage = "",
}) {
  const prefs = usePreferences() || {};
  const reduceMotion = Boolean(prefs.reduceMotion);
  const highContrast = Boolean(prefs.highContrast);

  const normalizedKey = String(code || "404").toLowerCase();
  const meta = STATUS_CATALOG[normalizedKey] || STATUS_CATALOG["404"];

  const initialSeconds = meta.autoRedirectSeconds || 0;
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [paused, setPaused] = useState(() => Boolean(reduceMotion));
  const [signalOnline, setSignalOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  usePageMeta({
    title: `${meta.code} — ${meta.title}`,
    description: meta.subtitle,
    path: normalizedKey === "offline" ? "/offline" : `/status/${normalizedKey}`,
    noindex: true,
  });

  // Reset countdown cleanly whenever the status code changes
  useEffect(() => {
    setSecondsLeft(meta.autoRedirectSeconds || 0);
    setPaused(Boolean(reduceMotion));
  }, [meta.code, meta.autoRedirectSeconds, reduceMotion]);

  // Live online listener for the Offline screen
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    function handleOnline() {
      setSignalOnline(true);
    }
    function handleOffline() {
      setSignalOnline(false);
    }
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  function navigateHome() {
    if (typeof onGoHome === "function") {
      onGoHome();
    } else if (typeof window !== "undefined") {
      window.location.assign("/");
    }
  }

  function handleSecondaryAction() {
    if (meta.secondaryAction === "retry") {
      if (typeof onRetry === "function") {
        onRetry();
      } else if (typeof window !== "undefined") {
        window.location.reload();
      }
      return;
    }
    if (meta.secondaryAction === "signin") {
      if (typeof onOpenSignIn === "function") {
        onOpenSignIn();
      } else if (typeof onNavigatePath === "function") {
        onNavigatePath("/?auth=signin");
      } else {
        navigateHome();
      }
      return;
    }
    if (meta.secondaryAction === "help") {
      if (typeof onNavigatePath === "function") {
        onNavigatePath("/help");
      } else if (typeof window !== "undefined") {
        window.location.assign("/help");
      }
      return;
    }
    if (meta.secondaryAction === "check-online") {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        navigateHome();
      } else if (typeof window !== "undefined") {
        window.location.reload();
      }
      return;
    }
    if (typeof onGoBack === "function") {
      onGoBack();
    } else if (typeof window !== "undefined" && window.history.length > 1) {
      window.history.back();
    } else {
      navigateHome();
    }
  }

  // Accessible 8-second auto-redirect countdown
  useEffect(() => {
    if (!initialSeconds || paused) return undefined;
    if (secondsLeft <= 0) {
      navigateHome();
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [initialSeconds, paused, secondsLeft]);

  const ringRadius = 15;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const progressRatio =
    initialSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / initialSeconds)) : 0;
  const ringDashOffset = ringCircumference * (1 - progressRatio);

  const badgeToneClass =
    meta.tone === "vermilion"
      ? "border-[#B83227]/45 bg-[#B83227]/15 text-[#FBF9F4]"
      : meta.tone === "amber"
      ? "border-[#C97A1B]/50 bg-[#C97A1B]/18 text-[#FBF9F4]"
      : "border-[#1B5E3F]/50 bg-[#1B5E3F]/22 text-[#FBF9F4]";

  const secondaryLabel =
    meta.secondaryAction === "retry"
      ? "Retry Now"
      : meta.secondaryAction === "signin"
      ? "Sign In at Planner"
      : meta.secondaryAction === "help"
      ? "Help & Permits"
      : meta.secondaryAction === "check-online"
      ? signalOnline
        ? "Signal Back — Open Planner"
        : "Check Connection"
      : "Go Back";

  const SecondaryIcon =
    meta.secondaryAction === "retry"
      ? RefreshCw
      : meta.secondaryAction === "signin"
      ? Lock
      : meta.secondaryAction === "help"
      ? Compass
      : meta.secondaryAction === "check-online"
      ? signalOnline
        ? Wifi
        : WifiOff
      : ArrowLeft;

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#FBF9F4] text-[#132625]">
      {/* Subtle Atmospheric Topographic Wash (Hidden in High Contrast) */}
      {!highContrast && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-80 opacity-60"
          style={{
            background:
              "radial-gradient(65% 100% at 50% 0%, rgba(241,236,225,0.95) 0%, rgba(251,249,244,0) 100%)",
          }}
        />
      )}

      {/* Minimal Editorial Brand Header */}
      <header className="relative z-10 mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pt-5 sm:px-6">
        <button
          type="button"
          onClick={navigateHome}
          className="group inline-flex min-h-[44px] items-center gap-2.5 rounded-full pr-2 text-left transition-opacity hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C97A1B]/60 bg-[#132625]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M3 18L9.5 7.5L14 14L17 10L21 18H3Z"
                stroke="#FBF9F4"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <circle cx="17.5" cy="6.5" r="2" fill="#C97A1B" />
            </svg>
          </span>
          <span>
            <span className="font-display block text-xl font-bold leading-none text-[#132625]">
              pothik<span className="text-[#C97A1B]">.</span>
            </span>
            <span className="font-mono-num block text-[10px] uppercase tracking-[0.14em] text-[#3B5250]">
              পথিক · Siliguri Gateway
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={navigateHome}
          className="pothik-tactile-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#132625]/15 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#132625] transition hover:border-[#C97A1B]"
        >
          <Home className="h-3.5 w-3.5 text-[#1B5E3F]" />
          <span>Planner Home</span>
        </button>
      </header>

      {/* Main Centered Holographic Expedition Dossier */}
      <main
        id="main-content"
        className="relative z-10 mx-auto flex max-w-5xl flex-col items-center px-4 pb-16 pt-8 sm:px-6 sm:pt-12"
      >
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="w-full"
        >
          <HoloExpeditionCard
            surface="pine"
            tone={meta.tone}
            maxTilt={5.5}
            className="p-5 sm:p-8 lg:p-10"
          >
            <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
              {/* Left Column: Lazy-Loaded 3D Holographic Summit & Brass Compass */}
              <div className="lg:col-span-5">
                <div className="relative h-[220px] w-full overflow-hidden rounded-2xl border border-white/12 bg-[#132625] sm:h-[260px]">
                  <Suspense fallback={<CompassSuspenseFallback tone={meta.tone} />}>
                    <HolographicSummit3D
                      tone={meta.tone}
                      statusCode={meta.code}
                      className="h-full w-full"
                    />
                  </Suspense>

                  {/* Top-Left Coordinate Whisper */}
                  <div className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-2 rounded-full border border-white/12 bg-[#132625]/85 px-3 py-1 backdrop-blur-sm">
                    <LivePulseBeacon
                      active={true}
                      tone={meta.beaconTone}
                      size="sm"
                    />
                    <span className="font-mono-num text-[10px] font-medium tracking-wider text-[#FBF9F4]/90">
                      {meta.coordStamp}
                    </span>
                  </div>

                  {/* Bottom-Right Large Editorial Status Watermark Numeral */}
                  <div className="pointer-events-none absolute bottom-2.5 right-3.5 text-right">
                    <span className="font-mono-num text-2xl font-bold tracking-tight text-[#C97A1B] sm:text-3xl">
                      {meta.code}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: Editorial Explanation, Actions & Countdown */}
              <div className="lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`font-mono-num inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${badgeToneClass}`}
                  >
                    {meta.tone === "vermilion" ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-[#B83227]" />
                    ) : normalizedKey === "offline" ? (
                      <WifiOff className="h-3.5 w-3.5 text-[#C97A1B]" />
                    ) : (
                      <Compass className="h-3.5 w-3.5 text-[#C97A1B]" />
                    )}
                    <span>
                      {meta.code} · {meta.category}
                    </span>
                  </span>
                </div>

                <h1 className="font-display mt-4 text-2xl font-bold leading-tight tracking-tight text-[#FBF9F4] sm:text-4xl">
                  {meta.title}
                </h1>

                <p className="mt-3 text-sm leading-relaxed text-[#FBF9F4]/82 sm:text-base">
                  {customMessage || meta.subtitle}
                </p>

                <p className="font-display-italic mt-3 border-l-2 border-[#C97A1B] pl-3.5 text-sm text-[#FBF9F4]/72">
                  {meta.guidance}
                </p>

                {/* Live Signal Restored Callout on Offline Page */}
                {normalizedKey === "offline" && signalOnline && (
                  <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#1B5E3F] bg-[#1B5E3F]/25 px-3.5 py-2 text-xs font-semibold text-[#FBF9F4]">
                    <Wifi className="h-4 w-4 text-[#C97A1B]" />
                    <span>Signal detected — you are back online.</span>
                  </div>
                )}

                {/* Calm Progress Indicator for 101 / 102 Informational States */}
                {meta.isInformational && (
                  <div className="mt-5 rounded-2xl border border-white/12 bg-white/[0.04] p-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#FBF9F4]/80">
                      <span className="inline-flex items-center gap-2 font-medium">
                        <LivePulseBeacon active={true} tone={meta.beaconTone} size="sm" />
                        <span>
                          {meta.code === "101"
                            ? "Negotiating live corridor room channel..."
                            : "Syncing regional road geometry & budget tiers..."}
                        </span>
                      </span>
                      <span className="font-mono-num text-[11px] text-[#C97A1B]">
                        HTTP {meta.code}
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        aria-hidden="true"
                        className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#1B5E3F] via-[#C97A1B] to-[#FBF9F4]"
                        animate={
                          reduceMotion
                            ? { x: "0%" }
                            : { x: ["-85%", "190%"] }
                        }
                        transition={{
                          duration: 1.9,
                          repeat: reduceMotion ? 0 : Infinity,
                          ease: "easeInOut",
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Accessible 8-Second Circular Auto-Redirect Strip on Error Pages */}
                {initialSeconds > 0 && (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/[0.04] px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
                        <svg
                          viewBox="0 0 38 38"
                          className="h-10 w-10 -rotate-90"
                          aria-hidden="true"
                        >
                          <circle
                            cx="19"
                            cy="19"
                            r={ringRadius}
                            fill="none"
                            stroke="rgba(251, 249, 244, 0.16)"
                            strokeWidth="2.5"
                          />
                          <circle
                            cx="19"
                            cy="19"
                            r={ringRadius}
                            fill="none"
                            stroke={meta.tone === "vermilion" ? "#B83227" : "#C97A1B"}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringDashOffset}
                            style={{ transition: "stroke-dashoffset 320ms linear" }}
                          />
                        </svg>
                        <span className="font-mono-num absolute text-[11px] font-bold text-[#FBF9F4]">
                          {secondsLeft}s
                        </span>
                      </div>

                      <div className="text-xs">
                        <p className="font-semibold text-[#FBF9F4]">
                          {paused
                            ? "Auto-redirect paused"
                            : `Returning to planner in ${secondsLeft} ${
                                secondsLeft === 1 ? "second" : "seconds"
                              }`}
                        </p>
                        <p className="text-[11px] text-[#FBF9F4]/65">
                          {reduceMotion && paused
                            ? "Paused automatically for Reduced Motion."
                            : "Pause anytime if you want to stay on this page."}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPaused((prev) => !prev)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/18 bg-white/[0.06] px-3.5 text-xs font-semibold text-[#FBF9F4] transition hover:border-[#C97A1B] hover:bg-white/[0.12]"
                    >
                      {paused ? (
                        <>
                          <Play className="h-3.5 w-3.5 text-[#C97A1B]" />
                          <span>Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5 text-[#C97A1B]" />
                          <span>Pause</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Primary & Contextual Action Row (>= 44px Touch Targets) */}
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                  <button
                    type="button"
                    onClick={navigateHome}
                    className="pothik-tactile-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#1B5E3F] px-6 text-sm font-bold text-[#FBF9F4] shadow-md transition hover:bg-[#C97A1B]"
                  >
                    <Home className="h-4 w-4" />
                    <span>Return Home Now</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSecondaryAction}
                    className="pothik-tactile-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 text-sm font-semibold text-[#FBF9F4] transition hover:border-[#C97A1B] hover:bg-white/[0.12]"
                  >
                    <SecondaryIcon className="h-4 w-4 text-[#C97A1B]" />
                    <span>{secondaryLabel}</span>
                  </button>
                </div>
              </div>
            </div>
          </HoloExpeditionCard>
        </motion.div>

        {/* Offline / Critical Emergency Helplines Ledger (Shown on Offline, 500, 503) */}
        {meta.showHelplines && (
          <section
            aria-label="Regional Himalayan emergency helplines"
            className="pothik-paper-panel mt-6 w-full rounded-2xl p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#132625]/10 pb-3">
              <div>
                <p className="pothik-eyebrow">Always Reachable Without Data</p>
                <h2 className="font-display mt-0.5 text-xl font-bold text-[#132625]">
                  North Bengal &amp; Sikkim Hill Helplines
                </h2>
              </div>
              <span className="font-mono-num text-[11px] text-[#3B5250]">
                Tap any row to dial directly
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {HILL_HELPLINES.map((item) => (
                <a
                  key={item.label}
                  href={`tel:${item.number.replace(/[^0-9+]/g, "")}`}
                  className="group flex min-h-[46px] items-center justify-between rounded-xl border border-[#132625]/10 bg-[#FFFFFF] px-4 py-2.5 text-xs transition hover:border-[#C97A1B]"
                >
                  <span className="inline-flex items-center gap-2 font-medium text-[#132625]">
                    <Phone className="h-3.5 w-3.5 text-[#1B5E3F] transition-transform group-hover:scale-110" />
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono-num text-sm font-bold text-[#132625] group-hover:text-[#C97A1B]">
                    {item.number}
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* Interactive Status Index Strip (Visible on /status/:code for Easy Exploration) */}
        {showPreviewBar && typeof onNavigatePath === "function" && (
          <nav
            aria-label="Status screen showcase"
            className="mt-6 w-full rounded-2xl border border-[#132625]/10 bg-[#F1ECE1]/70 p-4"
          >
            <p className="font-mono-num mb-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#3B5250]">
              Trail &amp; System Status Screens
            </p>
            <div className="flex flex-wrap gap-2">
              {PREVIEW_ORDER.map((key) => {
                const item = STATUS_CATALOG[key];
                const isActive = normalizedKey === key;
                const dest = key === "offline" ? "/offline" : `/status/${key}`;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onNavigatePath(dest)}
                    className={`font-mono-num min-h-[38px] rounded-full border px-3 text-[11px] font-semibold transition ${
                      isActive
                        ? "border-[#132625] bg-[#132625] text-[#FBF9F4]"
                        : "border-[#132625]/15 bg-[#FFFFFF] text-[#132625] hover:border-[#C97A1B]"
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </main>
    </div>
  );
}

export function StatusRoutePage() {
  const { code } = useParams();
  const navigate = useNavigate();

  const key = String(code || "404").toLowerCase();
  const resolvedCode = STATUS_CATALOG[key] ? key : "404";

  return (
    <StatusExperiencePage
      code={resolvedCode}
      showPreviewBar={true}
      onGoHome={() => navigate("/")}
      onGoBack={() => navigate(-1)}
      onNavigatePath={(path) => navigate(path)}
    />
  );
}

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <StatusExperiencePage
      code="404"
      showPreviewBar={false}
      onGoHome={() => navigate("/")}
      onGoBack={() => navigate(-1)}
      onNavigatePath={(path) => navigate(path)}
    />
  );
}

export function OfflinePage() {
  const navigate = useNavigate();
  return (
    <StatusExperiencePage
      code="offline"
      showPreviewBar={false}
      onGoHome={() => navigate("/")}
      onGoBack={() => navigate(-1)}
      onNavigatePath={(path) => navigate(path)}
    />
  );
}

export default StatusExperiencePage;
