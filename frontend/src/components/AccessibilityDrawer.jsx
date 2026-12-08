import React from "react";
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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-[#2A4356]/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Accessibility and Reading Assistance"
    >
      <div className="h-full w-full max-w-md overflow-y-auto border-l border-[#2A4356]/20 bg-[#FDFBF7] p-6 text-[#2A4356] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#2A4356]/15 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2A4356] text-[#FDFBF7]">
              <Eye className="h-5 w-5 text-[#D48822]" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[#2A4356]">Accessibility &amp; Comfort</h2>
              <p className="text-xs text-[#2A4356]/70">
                Senior-friendly text size, contrast, motion, and voice narration
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close accessibility menu"
            className="rounded-xl p-2 text-[#2A4356]/70 hover:bg-[#2A4356]/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Text Size Control */}
          <div className="rounded-2xl border border-[#2A4356]/15 bg-white p-4">
            <div className="mb-3 flex items-center gap-2">
              <Type className="h-4 w-4 text-[#D48822]" />
              <h3 className="text-sm font-bold text-[#2A4356]">Text Size</h3>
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
                  className={`flex flex-col items-center rounded-xl border px-3 py-3 text-xs font-bold transition ${
                    fontScale === opt.id
                      ? "border-[#2E6F40] bg-[#2E6F40] text-white shadow-sm"
                      : "border-[#2A4356]/20 bg-[#FDFBF7] text-[#2A4356] hover:border-[#D48822]"
                  }`}
                >
                  <span className="text-base">{opt.badge}</span>
                  <span className="mt-0.5 text-[11px] font-medium">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* High Contrast & Motion Toggles */}
          <div className="space-y-3 rounded-2xl border border-[#2A4356]/15 bg-white p-4">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Contrast className="mt-0.5 h-4 w-4 shrink-0 text-[#D48822]" />
                <div>
                  <div className="text-sm font-bold text-[#2A4356]">High Contrast Mode</div>
                  <div className="text-xs text-[#2A4356]/70">
                    Sharper dark ink, stronger borders, and simplified surfaces
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={highContrast}
                onChange={(e) => setHighContrast(e.target.checked)}
                className="h-5 w-5 rounded accent-[#2E6F40]"
              />
            </label>

            <div className="border-t border-[#2A4356]/10 pt-3">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#D48822]" />
                  <div>
                    <div className="text-sm font-bold text-[#2A4356]">Pause Falling Petals &amp; Motion</div>
                    <div className="text-xs text-[#2A4356]/70">
                      Turns off background cherry blossoms and page animations
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={reduceMotion}
                  onChange={(e) => setReduceMotion(e.target.checked)}
                  className="h-5 w-5 rounded accent-[#2E6F40]"
                />
              </label>
            </div>
          </div>

          {/* Voice Narration Section */}
          <div className="rounded-2xl border border-[#2A4356]/15 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {narrationEnabled ? (
                  <Volume2 className="h-4 w-4 text-[#2E6F40]" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#2A4356]/60" />
                )}
                <h3 className="text-sm font-bold text-[#2A4356]">Voice Narration (Read Aloud)</h3>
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
                className="h-5 w-5 rounded accent-[#2E6F40]"
              />
            </div>

            {!speechSupported ? (
              <p className="mt-2 text-xs text-[#C0392B]">
                Your current browser does not support built-in voice narration.
              </p>
            ) : (
              <>
                <p className="mt-1.5 text-xs text-[#2A4356]/70">
                  Reads trip sections, routes, and safety guidance aloud for hands-free or low-vision comfort.
                </p>

                <div className="mt-3 flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#2A4356]/80">Voice Speed:</span>
                  {[
                    { rate: 0.8, label: "Slow" },
                    { rate: 0.9, label: "Gentle" },
                    { rate: 1.0, label: "Normal" },
                  ].map((sp) => (
                    <button
                      key={sp.rate}
                      type="button"
                      onClick={() => setNarrationRate(sp.rate)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        narrationRate === sp.rate
                          ? "bg-[#2A4356] text-white"
                          : "border border-[#2A4356]/20 bg-[#FDFBF7] text-[#2A4356]"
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
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2E6F40] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#235631]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Read Current Section
                  </button>
                  {isSpeaking && (
                    <button
                      type="button"
                      onClick={stopSpeaking}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C0392B] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#a33024]"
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
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#2A4356]/25 bg-white px-4 py-2.5 text-xs font-semibold text-[#2A4356] hover:border-[#D48822]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#D48822]" />
            Reset Accessibility &amp; Currency Defaults
          </button>
        </div>
      </div>
    </div>
  );
}
