const DISMISS_KEY = "pothik_pwa_install_dismissed_at";
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const listeners = new Set();

function detectStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    window.navigator?.standalone === true
  );
}

function detectIosSafari() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/i.test(ua) || (ua.includes("Macintosh") && "ontouchend" in document);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return isIos && isSafari;
}

function isDismissedRecently() {
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

let state = {
  canInstall: false,
  isInstalled: detectStandalone(),
  isIosSafari: detectIosSafari(),
  dismissed: isDismissedRecently(),
  updateAvailable: false,
  installing: false,
};

let deferredPromptEvent = null;
let waitingWorker = null;
let initialized = false;

function emit() {
  const snapshot = { ...state };
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {
      // ignore subscriber errors
    }
  });
}

function setState(patch) {
  state = { ...state, ...patch };
  emit();
}

export function getPwaSnapshot() {
  return { ...state };
}

export function subscribePwaState(listener) {
  listeners.add(listener);
  listener(getPwaSnapshot());
  return () => listeners.delete(listener);
}

export function dismissPwaPrompt() {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // ignore storage errors
  }
  setState({ dismissed: true });
}

export function resetPwaDismissal() {
  try {
    window.localStorage.removeItem(DISMISS_KEY);
  } catch {
    // ignore storage errors
  }
  setState({ dismissed: false });
}

export async function triggerPwaInstall() {
  if (!deferredPromptEvent) return { outcome: "unavailable" };
  setState({ installing: true });
  try {
    await deferredPromptEvent.prompt();
    const choice = await deferredPromptEvent.userChoice;
    deferredPromptEvent = null;
    if (choice?.outcome === "accepted") {
      setState({ canInstall: false, isInstalled: true, installing: false });
    } else {
      setState({ canInstall: false, installing: false });
    }
    return choice || { outcome: "dismissed" };
  } catch {
    setState({ installing: false });
    return { outcome: "error" };
  }
}

export function applyPwaUpdate() {
  if (waitingWorker) {
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  } else if (typeof window !== "undefined") {
    window.location.reload();
  }
}

export function initPwaSupport() {
  if (typeof window === "undefined" || initialized) return;
  initialized = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPromptEvent = event;
    setState({
      canInstall: true,
      isInstalled: detectStandalone(),
    });
  });

  window.addEventListener("appinstalled", () => {
    deferredPromptEvent = null;
    setState({ canInstall: false, isInstalled: true, installing: false });
  });

  const media = window.matchMedia?.("(display-mode: standalone)");
  if (media && typeof media.addEventListener === "function") {
    media.addEventListener("change", (e) => {
      if (e.matches) {
        setState({ isInstalled: true, canInstall: false });
      }
    });
  }

  // Register Service Worker in production builds (including `vite preview` & Vercel)
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          if (reg.waiting) {
            waitingWorker = reg.waiting;
            setState({ updateAvailable: true });
          }
          reg.addEventListener("updatefound", () => {
            const nextWorker = reg.installing;
            if (!nextWorker) return;
            nextWorker.addEventListener("statechange", () => {
              if (nextWorker.state === "installed" && navigator.serviceWorker.controller) {
                waitingWorker = nextWorker;
                setState({ updateAvailable: true });
              }
            });
          });
        })
        .catch(() => {
          // Graceful no-op if SW registration is blocked by browser privacy mode
        });

      let refreshing = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    });
  }
}
