import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, RefreshCw, Share, Smartphone, X } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import {
  applyPwaUpdate,
  dismissPwaPrompt,
  getPwaSnapshot,
  subscribePwaState,
  triggerPwaInstall,
} from "../utils/pwa";
import { STORAGE_NOTICE_KEY } from "./StorageNoticeBanner";

function isStorageNoticeAcknowledged() {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(STORAGE_NOTICE_KEY) === "1";
  } catch {
    return true;
  }
}

export default function InstallAppPrompt() {
  const prefs = usePreferences() || {};
  const reduceMotion = Boolean(prefs.reduceMotion);
  const highContrast = Boolean(prefs.highContrast);

  const [pwa, setPwa] = useState(() => getPwaSnapshot());
  const [readyToSurface, setReadyToSurface] = useState(false);

  useEffect(() => {
    const unsub = subscribePwaState(setPwa);
    const timer = window.setTimeout(() => setReadyToSurface(true), 2200);
    return () => {
      unsub();
      window.clearTimeout(timer);
    };
  }, []);

  const showUpdateToast = Boolean(pwa.updateAvailable);
  const canShowInstallCard =
    readyToSurface &&
    !showUpdateToast &&
    !pwa.isInstalled &&
    !pwa.dismissed &&
    (pwa.canInstall || pwa.isIosSafari);

  // On narrow phones (< 1024px), avoid overlapping StorageNoticeBanner if not dismissed yet
  const deferForMobileStorage =
    typeof window !== "undefined" &&
    window.innerWidth < 1024 &&
    !isStorageNoticeAcknowledged();

  const showInstallCard = canShowInstallCard && !deferForMobileStorage;

  return (
    <AnimatePresence>
      {showUpdateToast && (
        <motion.aside
          key="pothik-sw-update-toast"
          role="status"
          aria-live="polite"
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-20 left-3.5 right-3.5 z-40 mx-auto max-w-md lg:bottom-5 lg:left-auto lg:right-6 lg:mx-0"
        >
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#C97A1B]/55 bg-[#132625] px-4 py-3 text-[#FBF9F4] shadow-2xl">
            <div className="flex items-center gap-2.5 text-xs">
              <RefreshCw className="h-4 w-4 shrink-0 text-[#C97A1B]" />
              <span>
                <strong className="font-semibold">New Pothik version ready.</strong>{" "}
                <span className="text-[#FBF9F4]/78">Refresh for the latest routes &amp; fixes.</span>
              </span>
            </div>
            <button
              type="button"
              onClick={applyPwaUpdate}
              className="pothik-tactile-btn inline-flex min-h-[40px] shrink-0 items-center rounded-full bg-[#1B5E3F] px-3.5 text-xs font-bold text-[#FBF9F4] transition hover:bg-[#C97A1B]"
            >
              Refresh
            </button>
          </div>
        </motion.aside>
      )}

      {showInstallCard && (
        <motion.aside
          key="pothik-pwa-install-prompt"
          role="region"
          aria-label="Install Pothik app"
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-20 left-3.5 right-3.5 z-40 mx-auto max-w-md lg:bottom-5 lg:left-auto lg:right-6 lg:mx-0"
        >
          <div
            className={`rounded-2xl border p-4 shadow-2xl ${
              highContrast
                ? "border-[#FFFFFF] bg-[#132625] text-[#FFFFFF]"
                : "border-[#C97A1B]/45 bg-[#132625]/96 text-[#FBF9F4] backdrop-blur-md"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C97A1B]/60 bg-[#1B5E3F]/30">
                  <Smartphone className="h-4 w-4 text-[#C97A1B]" />
                </span>
                <div>
                  <p className="font-display text-base font-bold leading-snug text-[#FBF9F4]">
                    Install Pothik for Hill Trips
                  </p>
                  {pwa.canInstall ? (
                    <p className="mt-0.5 text-xs leading-relaxed text-[#FBF9F4]/78">
                      Launch straight from your home screen with offline hill helplines and instant corridor access.
                    </p>
                  ) : (
                    <p className="mt-0.5 text-xs leading-relaxed text-[#FBF9F4]/78">
                      On Safari, tap{" "}
                      <span className="inline-flex items-center gap-1 font-semibold text-[#C97A1B]">
                        <Share className="inline h-3 w-3" /> Share
                      </span>{" "}
                      and choose <strong className="text-[#FBF9F4]">Add to Home Screen</strong>.
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={dismissPwaPrompt}
                aria-label="Dismiss install prompt"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 text-[#FBF9F4]/75 transition hover:border-[#C97A1B] hover:text-[#FBF9F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pwa.canInstall && (
              <div className="mt-3.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={dismissPwaPrompt}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-xs font-semibold text-[#FBF9F4]/82 transition hover:border-[#C97A1B] hover:text-[#FBF9F4]"
                >
                  Not now
                </button>
                <button
                  type="button"
                  disabled={pwa.installing}
                  onClick={triggerPwaInstall}
                  className="pothik-tactile-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#1B5E3F] px-5 text-xs font-bold text-[#FBF9F4] transition hover:bg-[#C97A1B] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{pwa.installing ? "Installing..." : "Install App"}</span>
                </button>
              </div>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
