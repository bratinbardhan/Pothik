import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ShieldCheck, X } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

export const STORAGE_NOTICE_KEY = "pothik_storage_notice_ack";

function hasAcknowledged() {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(STORAGE_NOTICE_KEY) === "1";
  } catch {
    return false;
  }
}

export default function StorageNoticeBanner() {
  const prefs = usePreferences() || {};
  const reduceMotion = Boolean(prefs.reduceMotion);
  const highContrast = Boolean(prefs.highContrast);

  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (hasAcknowledged()) return undefined;
    // Calm delay so initial hero impression stays clean and unobstructed
    const timer = window.setTimeout(() => setVisible(true), 2400);
    return () => window.clearTimeout(timer);
  }, []);

  function handleAcknowledge() {
    try {
      window.localStorage.setItem(STORAGE_NOTICE_KEY, "1");
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          key="pothik-storage-notice"
          role="region"
          aria-label="On-device storage notice"
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-20 left-3.5 right-3.5 z-40 mx-auto max-w-xl lg:bottom-5 lg:left-6 lg:right-auto lg:mx-0"
        >
          <div
            className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 shadow-[0_12px_30px_rgba(19,38,37,0.12)] sm:flex-nowrap sm:rounded-full sm:py-2 sm:pl-4 sm:pr-2 ${
              highContrast
                ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                : "border-[#132625]/14 bg-[#FBF9F4]/95 text-[#132625] backdrop-blur-md"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#1B5E3F]" />
              <p className="leading-snug text-[#3B5250]">
                <span className="font-semibold text-[#132625]">Essential local storage only</span>
                {" — zero ad trackers. "}
                <Link
                  to="/cookies"
                  className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/40 underline-offset-2 hover:text-[#C97A1B]"
                >
                  Storage
                </Link>
                {" · "}
                <Link
                  to="/privacy"
                  className="font-semibold text-[#1B5E3F] underline decoration-[#1B5E3F]/40 underline-offset-2 hover:text-[#C97A1B]"
                >
                  Privacy
                </Link>
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleAcknowledge}
                className="pothik-tactile-btn inline-flex min-h-[36px] items-center rounded-full bg-[#132625] px-3.5 text-[11px] font-semibold text-[#FBF9F4] transition hover:bg-[#1B5E3F]"
              >
                Got it
              </button>
              <button
                type="button"
                onClick={handleAcknowledge}
                aria-label="Dismiss storage notice"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#3B5250] transition hover:bg-[#F1ECE1] hover:text-[#132625]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
