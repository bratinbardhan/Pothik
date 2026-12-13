import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, PlusSquare, RefreshCw, Share, Smartphone, X } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import {
  applyPwaUpdate,
  getPwaSnapshot,
  subscribePwaState,
  triggerPwaInstall,
} from "../utils/pwa";

export function InstallGuideModal({ open = false, onClose }) {
  const prefs = usePreferences() || {};
  const reduceMotion = Boolean(prefs.reduceMotion);
  const [pwa, setPwa] = useState(() => getPwaSnapshot());

  useEffect(() => subscribePwaState(setPwa), []);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === "Escape" && typeof onClose === "function") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="pothik-install-guide-backdrop"
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#132625]/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pothik-install-guide-title"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="pothik-safe-bottom w-full rounded-t-3xl border border-[#132625]/15 bg-[#FBF9F4] p-5 text-[#132625] shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-6"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#132625]/20 sm:hidden"
            />
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C97A1B]/55 bg-[#132625]">
                  <Smartphone className="h-4 w-4 text-[#C97A1B]" />
                </span>
                <div>
                  <p className="pothik-eyebrow">Offline Hill App</p>
                  <h2
                    id="pothik-install-guide-title"
                    className="font-display text-xl font-bold text-[#132625]"
                  >
                    Install Pothik on your device
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close install guide"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#132625]/12 bg-[#FFFFFF] text-[#3B5250] transition hover:border-[#C97A1B] hover:text-[#132625]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#3B5250]">
              Installing Pothik gives you instant full-screen launch and offline access to North Bengal &amp; Sikkim emergency helplines when mountain signal drops.
            </p>

            {pwa.canInstall ? (
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-[#132625]/15 px-4 text-xs font-semibold text-[#3B5250] transition hover:border-[#C97A1B] hover:text-[#132625]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={pwa.installing}
                  onClick={async () => {
                    await triggerPwaInstall();
                    if (typeof onClose === "function") onClose();
                  }}
                  className="pothik-tactile-btn inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1B5E3F] px-5 text-xs font-bold text-[#FBF9F4] transition hover:bg-[#132625] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{pwa.installing ? "Installing..." : "Install Now"}</span>
                </button>
              </div>
            ) : (
              <ol className="mt-4 space-y-2.5 rounded-2xl border border-[#132625]/10 bg-[#F1ECE1]/70 p-4 text-xs text-[#132625]">
                <li className="flex items-start gap-2.5">
                  <Share className="mt-0.5 h-4 w-4 shrink-0 text-[#C97A1B]" />
                  <span>
                    Tap your browser&apos;s <strong>Share</strong> or address-bar <strong>Install</strong> button.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <PlusSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]" />
                  <span>
                    Choose <strong>Add to Home Screen</strong> (Safari) or <strong>Install Pothik</strong> (Chrome / Edge).
                  </span>
                </li>
              </ol>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function InstallAppPrompt() {
  const prefs = usePreferences() || {};
  const reduceMotion = Boolean(prefs.reduceMotion);
  const [pwa, setPwa] = useState(() => getPwaSnapshot());

  useEffect(() => subscribePwaState(setPwa), []);

  // Intentional UX: never ambush users with an automatic floating install popup on load.
  // Surface ONLY a quiet refresh pill when a genuine new Service Worker version is ready.
  const showUpdateToast = Boolean(pwa.updateAvailable);

  return (
    <AnimatePresence>
      {showUpdateToast && (
        <motion.aside
          key="pothik-sw-update-toast"
          role="status"
          aria-live="polite"
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-20 left-3.5 right-3.5 z-40 mx-auto max-w-sm lg:bottom-5 lg:left-auto lg:right-6 lg:mx-0"
        >
          <div className="flex items-center justify-between gap-3 rounded-full border border-[#132625]/15 bg-[#FBF9F4]/95 py-2 pl-4 pr-2 text-[#132625] shadow-[0_12px_30px_rgba(19,38,37,0.16)] backdrop-blur-md">
            <span className="inline-flex items-center gap-2 text-xs font-medium">
              <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" />
              <span>New version ready</span>
            </span>
            <button
              type="button"
              onClick={applyPwaUpdate}
              className="pothik-tactile-btn inline-flex min-h-[36px] shrink-0 items-center rounded-full bg-[#1B5E3F] px-3.5 text-xs font-bold text-[#FBF9F4] transition hover:bg-[#132625]"
            >
              Refresh
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
