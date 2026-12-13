import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Compass, Phone, Wifi, WifiOff, X } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import { LivePulseBeacon } from "./MotionPrimitives";

export default function NetworkStatusBanner({ onOpenOfflineGuide }) {
  const prefs = usePreferences() || {};
  const reduceMotion = Boolean(prefs.reduceMotion);

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [showRestored, setShowRestored] = useState(false);
  const [dismissedOffline, setDismissedOffline] = useState(false);
  const wasOfflineRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    let restoredTimer = 0;

    function handleOffline() {
      wasOfflineRef.current = true;
      setIsOnline(false);
      setDismissedOffline(false);
      setShowRestored(false);
      if (restoredTimer) window.clearTimeout(restoredTimer);
    }

    function handleOnline() {
      setIsOnline(true);
      setDismissedOffline(false);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setShowRestored(true);
        restoredTimer = window.setTimeout(() => {
          setShowRestored(false);
        }, 4200);
      }
    }

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      if (restoredTimer) window.clearTimeout(restoredTimer);
    };
  }, []);

  function handleOpenOffline() {
    if (typeof onOpenOfflineGuide === "function") {
      onOpenOfflineGuide();
    } else if (typeof window !== "undefined") {
      window.location.assign("/offline");
    }
  }

  const showOfflineBanner = !isOnline && !dismissedOffline;

  return (
    <AnimatePresence>
      {showOfflineBanner && (
        <motion.div
          key="pothik-offline-banner"
          role="status"
          aria-live="assertive"
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 top-0 z-[60] border-b border-[#C97A1B]/30 bg-[#132625]/95 text-[#FBF9F4] shadow-[0_8px_24px_rgba(19,38,37,0.22)] backdrop-blur-md"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
            <div className="flex w-full min-w-0 items-center gap-2.5 text-xs sm:w-auto sm:flex-1">
              <LivePulseBeacon active={true} tone="gold" size="sm" />
              <WifiOff className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <p className="min-w-0 font-medium leading-snug tracking-[0.01em] text-[#FBF9F4]/95">
                Hill signal lost — offline mode active. Saved Trip Pass PDFs remain available.
              </p>
            </div>

            <div className="ms-auto flex shrink-0 items-center gap-2">
              <a
                href="tel:112"
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-[#B83227]/65 bg-[#B83227]/20 px-3.5 text-xs font-semibold text-[#FBF9F4] transition-colors hover:bg-[#B83227] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>SOS 112</span>
              </a>
              <button
                type="button"
                onClick={handleOpenOffline}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-[#FFFFFF]/18 bg-[#FFFFFF]/[0.06] px-3.5 text-xs font-semibold text-[#FBF9F4] transition-colors hover:border-[#C97A1B]/70 hover:bg-[#FFFFFF]/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
              >
                <Compass className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
                <span>Offline Guide</span>
              </button>
              <button
                type="button"
                onClick={() => setDismissedOffline(true)}
                aria-label="Dismiss offline notice"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-transparent text-[#FBF9F4]/75 transition-colors hover:border-[#FFFFFF]/15 hover:bg-[#FFFFFF]/10 hover:text-[#FBF9F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97A1B]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {showRestored && isOnline && (
        <motion.div
          key="pothik-restored-banner"
          role="status"
          aria-live="polite"
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 top-0 z-[60] border-b border-[#C97A1B]/30 bg-[#1B5E3F]/95 text-[#FBF9F4] shadow-[0_6px_20px_rgba(19,38,37,0.16)] backdrop-blur-md"
        >
          <div className="mx-auto flex min-h-[44px] max-w-7xl items-center justify-center gap-2.5 px-4 py-2 text-center text-xs font-medium leading-snug tracking-[0.01em] sm:px-6 lg:px-8">
            <Wifi className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
            <span>Signal restored — live corridors, weather windows, and room sync reconnected.</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
