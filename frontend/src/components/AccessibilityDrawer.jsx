import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Type,
  Contrast,
  Volume2,
  VolumeX,
  Play,
  Square,
  Sparkles,
  RotateCcw,
  Eye,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

export default function AccessibilityDrawer({ open, onClose }) {
  const {
    fontScale,
    setFontScale,
    highContrast,
    setHighContrast,
    reduceMotion,
    setReduceMotion,
    narrationEnabled,
    setNarrationEnabled,
    narrationRate,
    setNarrationRate,
    isSpeaking,
    speechSupported,
    readMainContent,
    stopSpeaking,
    speakText,
    resetPrefs,
  } = usePreferences();

  useEffect(() => {
    if (!open) return undefined;
    function handleEsc(e) {
      if (e.key === "Escape") onClose?.();
    }
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="a11y-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-end bg-[#132625]/55 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Accessibility and Reading Assistance"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose?.();
            }
          }}
        >
          <motion.div
            key="a11y-panel"
            initial={{ x: 28, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 24, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="pothik-safe-bottom h-full w-full max-w-[340px] sm:max-w-sm overflow-y-auto border-l border-[#132625]/20 bg-[#FBF9F4] text-[#132625] shadow-2xl"
          >
            <div className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3 border-b border-[#132625]/15 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#132625] text-[#FBF9F4]">
                    <Eye className="h-5 w-5 text-[#C97A1B]" />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-[#132625]">Accessibility &amp; Comfort</h2>
                    <p className="text-xs text-[#3B5250]">
                      Senior-friendly text size, contrast, motion, and voice narration
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close accessibility menu"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl p-2 text-[#3B5250] hover:bg-[#132625]/10 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 space-y-5">
                {/* Text Size Control */}
                <div className="rounded-2xl border border-[#132625]/15 bg-white p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <Type className="h-4 w-4 text-[#C97A1B]" />
                    <h3 className="text-sm font-bold text-[#132625]">Text Size</h3>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "normal", label: "Standard", badge: "A" },
                      { id: "large", label: "Large", badge: "A+" },
                      { id: "xlarge", label: "Extra Large", badge: "A++" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFontScale(opt.id)}
                        className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-xs font-bold transition cursor-pointer ${
                          fontScale === opt.id
                            ? "border-[#1B5E3F] bg-[#1B5E3F] text-white shadow-sm"
                            : "border-[#132625]/20 bg-[#FBF9F4] text-[#132625] hover:border-[#C97A1B]"
                        }`}
                      >
                        <span className="text-base">{opt.badge}</span>
                        <span className="mt-0.5 text-[11px] font-medium">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* High Contrast & Motion Toggles */}
                <div className="space-y-3 rounded-2xl border border-[#132625]/15 bg-white p-4">
                  <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <Contrast className="mt-0.5 h-4 w-4 shrink-0 text-[#C97A1B]" />
                      <div>
                        <div className="text-sm font-bold text-[#132625]">High Contrast Mode</div>
                        <div className="text-xs text-[#3B5250]">
                          Sharper dark ink, stronger borders, and simplified surfaces
                        </div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={highContrast}
                      onChange={(e) => setHighContrast(e.target.checked)}
                      className="h-5 w-5 shrink-0 rounded accent-[#1B5E3F]"
                    />
                  </label>

                  <div className="border-t border-[#132625]/10 pt-3">
                    <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#C97A1B]" />
                        <div>
                          <div className="text-sm font-bold text-[#132625]">Pause Falling Petals &amp; Motion</div>
                          <div className="text-xs text-[#3B5250]">
                            Turns off background cherry blossoms, 3D scene, and page animations
                          </div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={reduceMotion}
                        onChange={(e) => setReduceMotion(e.target.checked)}
                        className="h-5 w-5 shrink-0 rounded accent-[#1B5E3F]"
                      />
                    </label>
                  </div>
                </div>

                {/* Voice Narration Section */}
                <div className="rounded-2xl border border-[#132625]/15 bg-white p-4">
                  <div className="flex min-h-[44px] items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {narrationEnabled ? (
                        <Volume2 className="h-4 w-4 text-[#1B5E3F]" />
                      ) : (
                        <VolumeX className="h-4 w-4 text-[#3B5250]" />
                      )}
                      <h3 className="text-sm font-bold text-[#132625]">Voice Narration (Read Aloud)</h3>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!speechSupported}
                      checked={narrationEnabled}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setNarrationEnabled(next);
                        if (next) {
                          speakText("Voice narration enabled on Pothik. Tap Read Current Section anytime to listen.");
                        }
                      }}
                      className="h-5 w-5 shrink-0 rounded accent-[#1B5E3F]"
                    />
                  </div>

                  {!speechSupported ? (
                    <p className="mt-2 text-xs text-[#B83227]">
                      Your current browser does not support built-in voice narration.
                    </p>
                  ) : (
                    <>
                      <p className="mt-1.5 text-xs text-[#3B5250]">
                        Reads trip sections, routes, and safety guidance aloud for hands-free or low-vision comfort.
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#132625]/80">Voice Speed:</span>
                        <div className="flex flex-1 gap-1.5">
                          {[
                            { rate: 0.8, label: "Slow" },
                            { rate: 0.9, label: "Gentle" },
                            { rate: 1.0, label: "Normal" },
                          ].map((sp) => (
                            <button
                              key={sp.rate}
                              type="button"
                              onClick={() => setNarrationRate(sp.rate)}
                              className={`min-h-[40px] flex-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                narrationRate === sp.rate
                                  ? "bg-[#132625] text-white"
                                  : "border border-[#132625]/20 bg-[#FBF9F4] text-[#132625]"
                              }`}
                            >
                              {sp.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={readMainContent}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1B5E3F] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#144830] cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Read Current Section
                        </button>
                        {isSpeaking && (
                          <button
                            type="button"
                            onClick={stopSpeaking}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#B83227] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#96261D] cursor-pointer"
                          >
                            <Square className="h-3.5 w-3.5" />
                            Stop
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={resetPrefs}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#132625]/25 bg-white px-4 py-2.5 text-xs font-semibold text-[#132625] hover:border-[#C97A1B] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#C97A1B]" />
                  Reset Accessibility &amp; Currency Defaults
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
