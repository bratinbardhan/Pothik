import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Download, X } from "lucide-react";

const INSTALL_DISMISSED_KEY = "__pothik_install_dismissed__";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const matchesStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone =
    Boolean((window.navigator as NavigatorWithStandalone).standalone);
  return matchesStandalone || iosStandalone;
}

function readInstallDismissed(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.localStorage.getItem(INSTALL_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

function saveInstallDismissed(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(INSTALL_DISMISSED_KEY, "1");
  } catch {
    // Ignore restricted persistence errors; session state still hides the prompt.
  }
}

/**
 * Calm PWA install card shown only after the browser fires beforeinstallprompt.
 * Stays hidden in standalone mode, on /live map views, and after dismissal.
 */
export function InstallAppPrompt() {
  const { pathname } = useLocation();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() =>
    readInstallDismissed()
  );
  const [standalone, setStandalone] = useState<boolean>(() =>
    isStandaloneMode()
  );
  const [installing, setInstalling] = useState(false);

  const isLiveRoute = pathname === "/live" || pathname.startsWith("/live/");

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const handleBeforeInstallPrompt = (event: Event): void => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = (): void => {
      setStandalone(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (!deferredPrompt || dismissed || standalone || isLiveRoute) {
    return null;
  }

  const handleDismiss = (): void => {
    saveInstallDismissed();
    setDismissed(true);
    setDeferredPrompt(null);
  };

  const handleInstall = async (): Promise<void> => {
    if (installing) {
      return;
    }
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setStandalone(true);
      } else {
        saveInstallDismissed();
        setDismissed(true);
      }
      setDeferredPrompt(null);
    } catch {
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <aside
      data-testid="install-app-prompt"
      role="region"
      aria-label="Install Pothik app"
      className="fixed right-3.5 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] left-3.5 z-20 mx-auto max-w-md print-hidden sm:right-6 sm:left-auto lg:bottom-6"
    >
      <div className="pothik-card-floating rounded-2xl border border-[color:var(--pothik-hairline)] bg-[#FFFFFF] px-4 py-3 text-[#132625]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-base font-semibold leading-tight text-[#132625]">
              Install Pothik
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#3B5250]">
              Keep routes, permits, and emergency numbers one tap away when mountain signal drops.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-[#3B5250] transition-colors duration-150 hover:bg-[#F1ECE1] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleDismiss}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[color:var(--pothik-hairline)] bg-[#FBF9F4] px-4 text-xs font-semibold text-[#3B5250] transition-colors duration-150 hover:border-[color:var(--pothik-hairline-strong)] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
          >
            Not now
          </button>
          <button
            type="button"
            disabled={installing}
            onClick={() => {
              void handleInstall();
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#1B5E3F] px-4 text-xs font-semibold text-[#FBF9F4] transition-colors duration-150 hover:bg-[#132625] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{installing ? "Installing..." : "Install"}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

export default InstallAppPrompt;
