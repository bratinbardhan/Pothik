import { useEffect, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";

const STORAGE_PROBE_KEY = "__pothik_storage_probe__";

/**
 * Surfaces a calm notice only when browser persistence is blocked or full.
 * Returns null in normal writable browsers.
 */
export function StorageNoticeBanner() {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const [restricted, setRestricted] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    try {
      const storage = window.localStorage;
      storage.setItem(STORAGE_PROBE_KEY, "1");
      storage.removeItem(STORAGE_PROBE_KEY);
      setRestricted(false);
    } catch {
      setRestricted(true);
    }
  }, []);

  if (!restricted || dismissed) {
    return null;
  }

  return (
    <div
      data-testid="storage-notice-banner"
      role="note"
      aria-live="polite"
      className={cn(
        "w-full border-b px-4 py-2 text-xs text-[#132625] print-hidden sm:px-6",
        highContrast
          ? "border-[#132625] bg-[#FFFFFF]"
          : "border-[#C97A1B]/40 bg-[#F1ECE1]"
      )}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-2 sm:items-center">
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10] sm:mt-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="min-w-0 leading-snug text-[#132625]">
            Device storage is restricted in this browser mode. Your plan stays open until you close this tab.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss device storage notice"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-[#3B5250] transition-colors duration-150 hover:bg-[#FFFFFF] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default StorageNoticeBanner;
