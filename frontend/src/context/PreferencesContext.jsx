import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "pothik_prefs_v1";

export const CURRENCY_OPTIONS = [
  { code: "INR", symbol: "₹", label: "INR (₹)", locale: "en-IN", fallbackRate: 1, decimals: 0 },
  { code: "USD", symbol: "$", label: "USD ($)", locale: "en-US", fallbackRate: 0.0118, decimals: 0 },
  { code: "EUR", symbol: "€", label: "EUR (€)", locale: "de-DE", fallbackRate: 0.0109, decimals: 0 },
  { code: "GBP", symbol: "£", label: "GBP (£)", locale: "en-GB", fallbackRate: 0.0093, decimals: 0 },
  { code: "AUD", symbol: "A$", label: "AUD (A$)", locale: "en-AU", fallbackRate: 0.0182, decimals: 0 },
  { code: "SGD", symbol: "S$", label: "SGD (S$)", locale: "en-SG", fallbackRate: 0.0158, decimals: 0 },
  { code: "JPY", symbol: "¥", label: "JPY (¥)", locale: "ja-JP", fallbackRate: 1.78, decimals: 0 },
];

const FALLBACK_RATES = Object.fromEntries(CURRENCY_OPTIONS.map((c) => [c.code, c.fallbackRate]));

const DEFAULT_PREFS = {
  currency: "INR",
  fontScale: "normal",
  highContrast: false,
  reduceMotion: false,
  narrationEnabled: false,
  narrationRate: 0.9,
};

function loadInitialPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      currency: FALLBACK_RATES[parsed?.currency] ? parsed.currency : "INR",
      fontScale: ["normal", "large", "xlarge"].includes(parsed?.fontScale) ? parsed.fontScale : "normal",
      highContrast: Boolean(parsed?.highContrast),
      reduceMotion: Boolean(parsed?.reduceMotion),
      narrationEnabled: Boolean(parsed?.narrationEnabled),
      narrationRate: parsed?.narrationRate === 0.8 || parsed?.narrationRate === 0.9 || parsed?.narrationRate === 1.0 ? parsed.narrationRate : 0.9,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

const PreferencesContext = createContext(null);

export function PreferencesProvider({ children }) {
  const [prefs, setPrefs] = useState(loadInitialPrefs);
  const [rates, setRates] = useState(FALLBACK_RATES);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const speechSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined";

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage quota failures
    }
  }, [prefs]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.fontScale = prefs.fontScale;
    root.dataset.highContrast = prefs.highContrast ? "true" : "false";
    root.dataset.reduceMotion = prefs.reduceMotion ? "true" : "false";
  }, [prefs.fontScale, prefs.highContrast, prefs.reduceMotion]);

  // Silently refresh indicative INR exchange rates when online (4s timeout)
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    fetch("https://open.er-api.com/v6/latest/INR", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.result === "success" && data?.rates) {
          const next = { ...FALLBACK_RATES };
          CURRENCY_OPTIONS.forEach((c) => {
            if (typeof data.rates[c.code] === "number" && data.rates[c.code] > 0) {
              next[c.code] = data.rates[c.code];
            }
          });
          setRates(next);
        }
      })
      .catch(() => {
        // keep fallback rates silently
      })
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (!speechSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    setIsSpeaking(false);
  }, [speechSupported]);

  const speakText = useCallback(
    (text) => {
      if (!speechSupported || !text) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new window.SpeechSynthesisUtterance(String(text).slice(0, 1400));
        utter.lang = "en-IN";
        utter.rate = prefs.narrationRate || 0.9;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    },
    [speechSupported, prefs.narrationRate]
  );

  const readMainContent = useCallback(() => {
    if (!speechSupported) return;
    const target = document.getElementById("planner-section") || document.body;
    const rawText = (target?.innerText || "").replace(/\s+/g, " ").trim();
    if (rawText) {
      speakText(rawText.slice(0, 1100));
    }
  }, [speechSupported, speakText]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const activeCurrencyMeta = useMemo(
    () => CURRENCY_OPTIONS.find((c) => c.code === prefs.currency) || CURRENCY_OPTIONS[0],
    [prefs.currency]
  );

  const currentRate = rates[prefs.currency] || activeCurrencyMeta.fallbackRate || 1;

  const formatMoney = useCallback(
    (inrValue) => {
      const num = Number(inrValue) || 0;
      const converted = num * currentRate;
      const rounded = prefs.currency === "INR" || converted >= 100 ? Math.round(converted) : Math.round(converted * 10) / 10;
      const formatted = rounded.toLocaleString(activeCurrencyMeta.locale, {
        maximumFractionDigits: rounded % 1 === 0 ? 0 : 1,
      });
      return `${activeCurrencyMeta.symbol}${formatted}`;
    },
    [currentRate, prefs.currency, activeCurrencyMeta]
  );

  const convertInrToDisplay = useCallback(
    (inrValue) => Math.round((Number(inrValue) || 0) * currentRate),
    [currentRate]
  );

  const convertFromDisplayToInr = useCallback(
    (displayValue) => Math.round((Number(displayValue) || 0) / Math.max(0.0001, currentRate)),
    [currentRate]
  );

  const updatePref = useCallback((key, value) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  }, []);

  const resetPrefs = useCallback(() => {
    stopSpeaking();
    setPrefs(DEFAULT_PREFS);
  }, [stopSpeaking]);

  const value = useMemo(
    () => ({
      ...prefs,
      currencyMeta: activeCurrencyMeta,
      currencyOptions: CURRENCY_OPTIONS,
      isSpeaking,
      speechSupported,
      formatMoney,
      convertInrToDisplay,
      convertFromDisplayToInr,
      setCurrency: (code) => updatePref("currency", code),
      setFontScale: (scale) => updatePref("fontScale", scale),
      setHighContrast: (v) => updatePref("highContrast", Boolean(v)),
      setReduceMotion: (v) => updatePref("reduceMotion", Boolean(v)),
      setNarrationEnabled: (v) => {
        if (!v) stopSpeaking();
        updatePref("narrationEnabled", Boolean(v));
      },
      setNarrationRate: (r) => updatePref("narrationRate", Number(r) || 0.9),
      speakText,
      stopSpeaking,
      readMainContent,
      resetPrefs,
    }),
    [
      prefs,
      activeCurrencyMeta,
      isSpeaking,
      speechSupported,
      formatMoney,
      convertInrToDisplay,
      convertFromDisplayToInr,
      updatePref,
      speakText,
      stopSpeaking,
      readMainContent,
      resetPrefs,
    ]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within a PreferencesProvider");
  }
  return ctx;
}
