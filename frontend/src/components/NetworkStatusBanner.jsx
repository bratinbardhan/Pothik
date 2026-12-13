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
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -16 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 top-0 z-[60] border-b border-[#C97A1B]/45 bg-[#132625] text-[#FBF9F4] shadow-lg"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-3.5 py-2 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5 text-xs">
              <LivePulseBeacon active={true} tone="gold" size="sm" />
              <WifiOff className="h-4 w-4 shrink-0 text-[#C97A1B]" />
              <p className="truncate font-medium">
                Hill signal lost — offline mode active. Saved Trip Pass PDFs remain available.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <a
                href="tel:112"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#B83227]/70 bg-[#B83227]/20 px-3 text-[11px] font-bold text-[#FBF9F4] transition hover:bg-[#B83227]"
              >
                <Phone className="h-3 w-3" />
                <span>SOS 112</span>
              </a>
              <button
                type="button"
                onClick={handleOpenOffline}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-white/20 bg-white/[0.06] px-3 text-[11px] font-semibold text-[#FBF9F4] transition hover:border-[#C97A1B]"
              >
                <Compass className="h-3 w-3 text-[#C97A1B]" />
                <span>Offline Guide</span>
              </button>
              <button
                type="button"
                onClick={() => setDismissedOffline(true)}
                aria-label="Dismiss offline notice"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#FBF9F4]/70 transition hover:bg-white/10 hover:text-[#FBF9F4]"
              >
                <X className="h-4 w-4" />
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
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 top-0 z-[60] border-b border-[#C97A1B]/35 bg-[#1B5E3F] text-[#FBF9F4] shadow-md"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2 text-xs font-semibold">
            <Wifi className="h-4 w-4 text-[#C97A1B]" />
            <span>Signal restored — live corridors, weather windows, and room sync reconnected.</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
