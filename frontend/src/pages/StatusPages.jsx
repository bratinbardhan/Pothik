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
  Wifi,
  WifiOff,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import usePageMeta from "../hooks/usePageMeta";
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
    category: "Live Sync Handshake",
    title: "Switching to live crew room sync",
    subtitle:
      "Opening a real-time channel so route updates, mid-trip adaptations, and expense splits stay aligned across every traveler's phone.",
    guidance:
      "If your connection is passing through a weak hill tower, Pothik will resume automatically once the corridor handshake finishes.",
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
    category: "Route & Dossier Engine",
    title: "Charting hill corridors and budget pass",
    subtitle:
      "Comparing open mountain routes, real road drive times, and your trip budget cap before locking your itinerary.",
    guidance:
      "Multi-pass Sikkim and North Bengal calculations can take a few extra moments during peak mountain traffic.",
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
    category: "Malformed Trip Link",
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
    category: "Traveler Sign-In Required",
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

function CompassSuspenseFallback({ tone = "pine-gold" }) {
  const accent = tone === "vermilion" ? "#B83227" : "#C97A1B";
  return (
    <div
      className="flex h-full w-full items-center justify-center"
      aria-hidden="true"
    >
      <svg viewBox="0 0 260 220" className="h-56 w-56 opacity-80" fill="none">
        <circle
          cx="130"
          cy="110"
          r="78"
          stroke={accent}
          strokeWidth="1.15"
          strokeOpacity="0.55"
          strokeDasharray="4 6"
        />
        <path
          d="M52,148 L98,78 L128,116 L158,68 L208,148 Z"
          stroke="#FBF9F4"
          strokeOpacity="0.65"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <circle cx="176" cy="56" r="4.5" fill={accent} />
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

  useEffect(() => {
    setSecondsLeft(meta.autoRedirectSeconds || 0);
    setPaused(Boolean(reduceMotion));
  }, [meta.code, meta.autoRedirectSeconds, reduceMotion]);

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

  const ringRadius = 14;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const progressRatio =
    initialSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / initialSeconds)) : 0;
  const ringDashOffset = ringCircumference * (1 - progressRatio);

  const accentHex = meta.tone === "vermilion" ? "#B83227" : "#C97A1B";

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
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#132625] text-[#FBF9F4]">
      {/* Subtle Atmospheric Dawn-Mist Glow Behind Summit (Hidden in High Contrast) */}
      {!highContrast && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              meta.tone === "vermilion"
                ? "radial-gradient(52% 48% at 72% 42%, rgba(184, 50, 39, 0.14) 0%, rgba(19, 38, 37, 0) 70%)"
                : "radial-gradient(52% 48% at 72% 42%, rgba(201, 122, 27, 0.12) 0%, rgba(27, 94, 63, 0.08) 40%, rgba(19, 38, 37, 0) 72%)",
          }}
        />
      )}

      {/* Minimal Top Brand Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 pt-6 sm:px-8">
        <button
          type="button"
          onClick={navigateHome}
          className="inline-flex min-h-[44px] items-center gap-2.5 rounded-full pr-2 text-left transition-opacity hover:opacity-85"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C97A1B]/55 bg-[#132625]">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
            <span className="font-display block text-xl font-bold leading-none text-[#FBF9F4]">
              pothik<span className="text-[#C97A1B]">.</span>
            </span>
            <span className="font-mono-num block text-[10px] uppercase tracking-[0.14em] text-[#FBF9F4]/55">
              পথিক · Siliguri Gateway
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={navigateHome}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#FBF9F4]/18 px-4 text-xs font-semibold text-[#FBF9F4]/90 transition hover:border-[#C97A1B] hover:text-[#FBF9F4]"
        >
          <Home className="h-3.5 w-3.5 text-[#C97A1B]" />
          <span>Planner Home</span>
        </button>
      </header>

      {/* Main Frameless Editorial Split */}
      <main
        id="main-content"
        className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-10 sm:px-8 lg:py-12"
      >
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Airy Editorial Typography, Countdown & Actions */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="order-2 lg:order-1 lg:col-span-6"
          >
            <div className="flex items-center gap-2.5">
              <LivePulseBeacon active={true} tone={meta.beaconTone} size="sm" />
              <span
                className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.18em]"
                style={{ color: accentHex }}
              >
                {meta.category}
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-4">
              <span
                className="font-display text-5xl font-bold leading-none tracking-tight sm:text-6xl"
                style={{ color: accentHex }}
              >
                {meta.code}
              </span>
              <span className="font-mono-num text-[11px] tracking-wider text-[#FBF9F4]/50">
                {meta.coordStamp}
              </span>
            </div>

            <h1 className="font-display mt-4 text-3xl font-bold leading-[1.15] tracking-tight text-[#FBF9F4] sm:text-4xl">
              {meta.title}
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#FBF9F4]/78 sm:text-base">
              {customMessage || meta.subtitle}
            </p>

            <p className="font-display-italic mt-4 max-w-lg border-l border-[#C97A1B]/70 pl-4 text-sm text-[#FBF9F4]/65">
              {meta.guidance}
            </p>

            {/* Live Signal Restored Note on Offline Screen */}
            {normalizedKey === "offline" && signalOnline && (
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#1B5E3F] bg-[#1B5E3F]/25 px-4 py-2 text-xs font-semibold text-[#FBF9F4]">
                <Wifi className="h-4 w-4 text-[#C97A1B]" />
                <span>Signal detected — you are back online.</span>
              </div>
            )}

            {/* Calm Hairline Progress Bar for 101 / 102 */}
            {meta.isInformational && (
              <div className="mt-7 max-w-md">
                <div className="flex items-center justify-between text-xs text-[#FBF9F4]/70">
                  <span>
                    {meta.code === "101"
                      ? "Negotiating live corridor room channel..."
                      : "Syncing regional road geometry & budget tiers..."}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#C97A1B]">
                    HTTP {meta.code}
                  </span>
                </div>
                <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-[#FBF9F4]/12">
                  <motion.div
                    aria-hidden="true"
                    className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#1B5E3F] via-[#C97A1B] to-[#FBF9F4]"
                    animate={
                      reduceMotion
                        ? { x: "0%" }
                        : { x: ["-85%", "195%"] }
                    }
                    transition={{
                      duration: 2,
                      repeat: reduceMotion ? 0 : Infinity,
                      ease: "easeInOut",
                    }}
                  />
                </div>
              </div>
            )}

            {/* Inline Pauseable 8-Second Circular Countdown on Error States */}
            {initialSeconds > 0 && (
              <div className="mt-7 flex flex-wrap items-center gap-4 border-t border-[#FBF9F4]/12 pt-5">
                <div className="flex items-center gap-3">
                  <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
                    <svg
                      viewBox="0 0 36 36"
                      className="h-9 w-9 -rotate-90"
                      aria-hidden="true"
                    >
                      <circle
                        cx="18"
                        cy="18"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(251, 249, 244, 0.14)"
                        strokeWidth="2.2"
                      />
                      <circle
                        cx="18"
                        cy="18"
                        r={ringRadius}
                        fill="none"
                        stroke={accentHex}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        style={{ transition: "stroke-dashoffset 320ms linear" }}
                      />
                    </svg>
                    <span className="font-mono-num absolute text-[10px] font-bold text-[#FBF9F4]">
                      {secondsLeft}s
                    </span>
                  </div>

                  <p className="text-xs text-[#FBF9F4]/78">
                    {paused
                      ? "Auto-redirect paused"
                      : `Returning to planner in ${secondsLeft} ${
                          secondsLeft === 1 ? "second" : "seconds"
                        }`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPaused((prev) => !prev)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#FBF9F4]/18 px-3.5 text-xs font-semibold text-[#FBF9F4]/90 transition hover:border-[#C97A1B] hover:text-[#FBF9F4]"
                >
                  {paused ? (
                    <>
                      <Play className="h-3 w-3 text-[#C97A1B]" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3 w-3 text-[#C97A1B]" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Primary & Contextual Actions */}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <button
                type="button"
                onClick={navigateHome}
                className="pothik-tactile-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#1B5E3F] px-6 text-sm font-bold text-[#FBF9F4] transition hover:bg-[#C97A1B]"
              >
                <Home className="h-4 w-4" />
                <span>Return Home Now</span>
              </button>

              <button
                type="button"
                onClick={handleSecondaryAction}
                className="pothik-tactile-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[#FBF9F4]/20 px-5 text-sm font-semibold text-[#FBF9F4] transition hover:border-[#C97A1B] hover:bg-[#FBF9F4]/5"
              >
                <SecondaryIcon className="h-4 w-4 text-[#C97A1B]" />
                <span>{secondaryLabel}</span>
              </button>
            </div>
          </motion.div>

          {/* Right Column: Frameless Wide-Breathing 3D Himalayan Summit */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            <div className="relative mx-auto h-[260px] w-full max-w-[520px] sm:h-[340px] lg:h-[400px]">
              <Suspense fallback={<CompassSuspenseFallback tone={meta.tone} />}>
                <HolographicSummit3D
                  tone={meta.tone}
                  statusCode={meta.code}
                  className="h-full w-full"
                />
              </Suspense>
            </div>
          </div>
        </div>

        {/* Hairline Regional Emergency Helplines Strip (Shown on Offline, 500, 503) */}
        {meta.showHelplines && (
          <section
            aria-label="Regional Himalayan emergency helplines"
            className="mt-12 border-t border-[#FBF9F4]/12 pt-6"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C97A1B]">
                North Bengal &amp; Sikkim Hill Helplines · Always Reachable
              </p>
              <span className="font-mono-num text-[11px] text-[#FBF9F4]/50">
                Tap any number to dial directly
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {HILL_HELPLINES.map((item) => (
                <a
                  key={item.label}
                  href={`tel:${item.number.replace(/[^0-9+]/g, "")}`}
                  className="group flex min-h-[46px] items-center justify-between rounded-xl border border-[#FBF9F4]/12 bg-[#FBF9F4]/[0.03] px-4 py-2.5 text-xs transition hover:border-[#C97A1B]/70 hover:bg-[#FBF9F4]/[0.06]"
                >
                  <span className="inline-flex items-center gap-2 text-[#FBF9F4]/82">
                    <Phone className="h-3.5 w-3.5 text-[#C97A1B]" />
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono-num font-bold text-[#FBF9F4] group-hover:text-[#C97A1B]">
                    {item.number}
                  </span>
                </a>
              ))}
            </div>
          </section>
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
      onGoHome={() => navigate("/")}
      onGoBack={() => navigate(-1)}
      onNavigatePath={(path) => navigate(path)}
    />
  );
}

export default StatusExperiencePage;
