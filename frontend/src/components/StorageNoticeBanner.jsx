import React, { useState } from "react";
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

  const [visible, setVisible] = useState(() => !hasAcknowledged());

  function handleAcknowledge() {
    try {
      window.localStorage.setItem(STORAGE_NOTICE_KEY, "1");
    } catch {
      // ignore storage write errors in strict privacy modes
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
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-20 left-3.5 right-3.5 z-40 mx-auto max-w-2xl lg:bottom-5 lg:left-6 lg:right-auto lg:mx-0"
        >
          <div
            className={`flex flex-col gap-3 rounded-2xl border p-4 shadow-2xl sm:flex-row sm:items-center sm:justify-between ${
              highContrast
                ? "border-[#FFFFFF] bg-[#132625] text-[#FFFFFF]"
                : "border-[#C97A1B]/40 bg-[#132625]/96 text-[#FBF9F4] backdrop-blur-md"
            }`}
          >
            <div className="flex items-start gap-3 pr-2">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#C97A1B]/50 bg-[#1B5E3F]/30">
                <ShieldCheck className="h-4 w-4 text-[#C97A1B]" />
              </span>
              <div className="text-xs leading-relaxed">
                <p className="font-semibold text-[#FBF9F4]">
                  Zero ad trackers · Essential on-device storage only
                </p>
                <p className="mt-0.5 text-[#FBF9F4]/78">
                  Pothik stores your currency, display settings, and offline hill shell locally on your device.{" "}
                  <Link
                    to="/cookies"
                    className="font-semibold text-[#C97A1B] underline decoration-[#C97A1B]/60 underline-offset-2 hover:text-[#FBF9F4]"
                  >
                    Storage Policy
                  </Link>
                  {" · "}
                  <Link
                    to="/privacy"
                    className="font-semibold text-[#C97A1B] underline decoration-[#C97A1B]/60 underline-offset-2 hover:text-[#FBF9F4]"
                  >
                    Privacy
                  </Link>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleAcknowledge}
                className="pothik-tactile-btn inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-[#1B5E3F] px-4 text-xs font-bold text-[#FBF9F4] transition hover:bg-[#C97A1B] sm:flex-initial"
              >
                Got it
              </button>
              <button
                type="button"
                onClick={handleAcknowledge}
                aria-label="Dismiss storage notice"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-[#FBF9F4]/75 transition hover:border-[#C97A1B] hover:text-[#FBF9F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
