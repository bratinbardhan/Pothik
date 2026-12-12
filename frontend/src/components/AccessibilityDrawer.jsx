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
          className="fixed inset-0 z-50 flex items-center justify-end bg-[#101E20]/55 backdrop-blur-sm"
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
            className="h-full w-full max-w-md overflow-y-auto border-l border-[#162A2C]/20 bg-[#FAF8F3] p-6 text-[#162A2C] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#162A2C]/15 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#162A2C] text-[#FAF8F3]">
                  <Eye className="h-5 w-5 text-[#C87D1E]" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-[#162A2C]">Accessibility &amp; Comfort</h2>
                  <p className="text-xs text-[#162A2C]/70">
                    Senior-friendly text size, contrast, motion, and voice narration
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close accessibility menu"
                className="rounded-xl p-2 text-[#162A2C]/70 hover:bg-[#162A2C]/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {/* Text Size Control */}
              <div className="rounded-2xl border border-[#162A2C]/15 bg-white p-4">
                <div className="mb-3 flex items-center gap-2">
                  <Type className="h-4 w-4 text-[#C87D1E]" />
                  <h3 className="text-sm font-bold text-[#162A2C]">Text Size</h3>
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
                      className={`flex flex-col items-center rounded-xl border px-3 py-3 text-xs font-bold transition cursor-pointer ${
                        fontScale === opt.id
                          ? "border-[#1F5E3B] bg-[#1F5E3B] text-white shadow-sm"
                          : "border-[#162A2C]/20 bg-[#FAF8F3] text-[#162A2C] hover:border-[#C87D1E]"
                      }`}
                    >
                      <span className="text-base">{opt.badge}</span>
                      <span className="mt-0.5 text-[11px] font-medium">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* High Contrast & Motion Toggles */}
              <div className="space-y-3 rounded-2xl border border-[#162A2C]/15 bg-white p-4">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Contrast className="mt-0.5 h-4 w-4 shrink-0 text-[#C87D1E]" />
                    <div>
                      <div className="text-sm font-bold text-[#162A2C]">High Contrast Mode</div>
                      <div className="text-xs text-[#162A2C]/70">
                        Sharper dark ink, stronger borders, and simplified surfaces
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={highContrast}
                    onChange={(e) => setHighContrast(e.target.checked)}
                    className="h-5 w-5 rounded accent-[#1F5E3B]"
                  />
                </label>

                <div className="border-t border-[#162A2C]/10 pt-3">
                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#C87D1E]" />
                      <div>
                        <div className="text-sm font-bold text-[#162A2C]">Pause Falling Petals &amp; Motion</div>
                        <div className="text-xs text-[#162A2C]/70">
                          Turns off background cherry blossoms, 3D scene, and page animations
                        </div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={reduceMotion}
                      onChange={(e) => setReduceMotion(e.target.checked)}
                      className="h-5 w-5 rounded accent-[#1F5E3B]"
                    />
                  </label>
                </div>
              </div>

              {/* Voice Narration Section */}
              <div className="rounded-2xl border border-[#162A2C]/15 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {narrationEnabled ? (
                      <Volume2 className="h-4 w-4 text-[#1F5E3B]" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[#162A2C]/60" />
                    )}
                    <h3 className="text-sm font-bold text-[#162A2C]">Voice Narration (Read Aloud)</h3>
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
                    className="h-5 w-5 rounded accent-[#1F5E3B]"
                  />
                </div>

                {!speechSupported ? (
                  <p className="mt-2 text-xs text-[#B83227]">
                    Your current browser does not support built-in voice narration.
                  </p>
                ) : (
                  <>
                    <p className="mt-1.5 text-xs text-[#162A2C]/70">
                      Reads trip sections, routes, and safety guidance aloud for hands-free or low-vision comfort.
                    </p>

                    <div className="mt-3 flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#162A2C]/80">Voice Speed:</span>
                      {[
                        { rate: 0.8, label: "Slow" },
                        { rate: 0.9, label: "Gentle" },
                        { rate: 1.0, label: "Normal" },
                      ].map((sp) => (
                        <button
                          key={sp.rate}
                          type="button"
                          onClick={() => setNarrationRate(sp.rate)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                            narrationRate === sp.rate
                              ? "bg-[#162A2C] text-white"
                              : "border border-[#162A2C]/20 bg-[#FAF8F3] text-[#162A2C]"
                          }`}
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={readMainContent}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1F5E3B] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#17482D] cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Read Current Section
                      </button>
                      {isSpeaking && (
                        <button
                          type="button"
                          onClick={stopSpeaking}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B83227] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#98271E] cursor-pointer"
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
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#162A2C]/25 bg-white px-4 py-2.5 text-xs font-semibold text-[#162A2C] hover:border-[#C87D1E] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#C87D1E]" />
                Reset Accessibility &amp; Currency Defaults
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
