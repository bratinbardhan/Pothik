import { Link } from "react-router-dom";
import { CloudUpload, Compass, Phone, WifiOff } from "lucide-react";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";

/**
 * Calm connectivity strip directly beneath the header.
 * Returns null whenever online with zero pending updates.
 */
export function NetworkStatusBanner() {
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const pendingOpsCount = useConnectivityStore((state) => state.pendingOpsCount);
  const isSyncing = useConnectivityStore((state) => state.isSyncing);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  if (isOnline && pendingOpsCount === 0) {
    return null;
  }

  const updateWord = pendingOpsCount === 1 ? "update" : "updates";
  const message = !isOnline
    ? pendingOpsCount > 0
      ? `You are offline. Changes stay saved on this device (${pendingOpsCount} queued for reconnect).`
      : "You are offline. Changes stay saved on this device until signal returns."
    : isSyncing
      ? `Syncing ${pendingOpsCount} saved ${updateWord}.`
      : `${pendingOpsCount} saved ${updateWord} queued for reconnect.`;

  return (
    <div
      data-testid="network-status-banner"
      role="note"
      aria-live="polite"
      className={cn(
        "w-full border-b px-4 py-2 text-xs text-[#132625] print-hidden sm:px-6",
        highContrast
          ? "border-[#132625] bg-[#FFFFFF]"
          : isOnline
            ? "border-[#1B5E3F]/30 bg-[#F1ECE1]"
            : "border-[#C97A1B]/45 bg-[#F1ECE1]"
      )}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 items-start gap-2 sm:items-center">
          {!isOnline ? (
            <WifiOff
              className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10] sm:mt-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          ) : (
            <CloudUpload
              className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F] sm:mt-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          )}
          <p className="min-w-0 font-medium leading-snug text-[#132625]">
            {message}
          </p>
        </div>

        {!isOnline ? (
          <div className="flex shrink-0 items-center gap-2">
            <a
              href="tel:112"
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#B83227]/40 bg-[#FFFFFF] px-3 text-xs font-semibold text-[#B83227] transition-colors duration-150 hover:bg-[#B83227] hover:text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83227] sm:min-h-[36px]"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>SOS 112</span>
            </a>
            <Link
              to="/vault"
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[color:var(--pothik-hairline)] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#132625] transition-colors duration-150 hover:border-[color:var(--pothik-hairline-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:min-h-[36px]"
            >
              <Compass className="h-3.5 w-3.5 shrink-0 text-[#9A5B10]" strokeWidth={1.75} aria-hidden="true" />
              <span>Offline Vault</span>
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default NetworkStatusBanner;
