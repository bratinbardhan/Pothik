export type ReadinessCheckId =
  | "platform"
  | "offline_storage"
  | "offline_maps"
  | "geolocation"
  | "touch_safe_areas";

export interface ReadinessCheckItem {
  id: ReadinessCheckId;
  label: string;
  status: "ready" | "limited";
  detail: string;
}

export interface MobileReadinessSnapshot {
  platformLabel: "Web App" | "Android App" | "iOS App";
  isStandalone: boolean;
  isOnline: boolean;
  readyChecksCount: number;
  totalChecks: number;
  checks: ReadinessCheckItem[];
}

export interface ReadinessRuntimeEnv {
  platform?: "web" | "android" | "ios";
  isOnline?: boolean;
  isStandalone?: boolean;
  hasIndexedDb?: boolean;
  hasCacheStorage?: boolean;
  hasGeolocation?: boolean;
}

function detectPlatform(
  override?: "web" | "android" | "ios"
): "web" | "android" | "ios" {
  if (override) {
    return override;
  }
  if (typeof document !== "undefined") {
    const domPlatform = document.documentElement?.dataset.platform;
    if (domPlatform === "android" || domPlatform === "ios") {
      return domPlatform;
    }
    if (domPlatform === "web") {
      return "web";
    }
  }
  if (typeof window !== "undefined") {
    try {
      const cap = (
        window as unknown as {
          Capacitor?: { getPlatform?: () => string };
        }
      ).Capacitor;
      const raw = cap?.getPlatform?.();
      if (raw === "android" || raw === "ios") {
        return raw;
      }
    } catch {
      // Ignore unavailable runtime bridge globals.
    }
  }
  return "web";
}

function detectStandalone(
  platform: "web" | "android" | "ios",
  override?: boolean
): boolean {
  if (typeof override === "boolean") {
    return override;
  }
  if (platform === "android" || platform === "ios") {
    return true;
  }
  try {
    if (
      typeof navigator !== "undefined" &&
      (navigator as unknown as { standalone?: boolean }).standalone === true
    ) {
      return true;
    }
  } catch {
    // Ignore restricted navigator properties.
  }
  try {
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches
    ) {
      return true;
    }
  } catch {
    // Ignore unsupported matchMedia queries.
  }
  return false;
}

function detectOnline(override?: boolean): boolean {
  if (typeof override === "boolean") {
    return override;
  }
  if (typeof navigator !== "undefined" && typeof navigator.onLine === "boolean") {
    return navigator.onLine;
  }
  return true;
}

function detectLocalStorageCapability(override?: boolean): boolean {
  if (typeof override === "boolean") {
    return override;
  }
  try {
    return typeof globalThis.indexedDB !== "undefined";
  } catch {
    return false;
  }
}

function detectOfflineMapCapability(override?: boolean): boolean {
  if (typeof override === "boolean") {
    return override;
  }
  try {
    return typeof globalThis.caches !== "undefined";
  } catch {
    return false;
  }
}

function detectGeolocationCapability(override?: boolean): boolean {
  if (typeof override === "boolean") {
    return override;
  }
  try {
    return (
      typeof navigator !== "undefined" && Boolean(navigator.geolocation)
    );
  } catch {
    return false;
  }
}

function toPlatformLabel(
  platform: "web" | "android" | "ios"
): "Web App" | "Android App" | "iOS App" {
  if (platform === "android") {
    return "Android App";
  }
  if (platform === "ios") {
    return "iOS App";
  }
  return "Web App";
}

export function inspectMobileReadiness(
  env: ReadinessRuntimeEnv = {}
): MobileReadinessSnapshot {
  const platform = detectPlatform(env.platform);
  const platformLabel = toPlatformLabel(platform);
  const isStandalone = detectStandalone(platform, env.isStandalone);
  const isOnline = detectOnline(env.isOnline);
  const hasLocalStore = detectLocalStorageCapability(env.hasIndexedDb);
  const hasOfflineMaps = detectOfflineMapCapability(env.hasCacheStorage);
  const hasGeolocation = detectGeolocationCapability(env.hasGeolocation);

  const platformDetail =
    platform !== "web"
      ? "Installed mobile companion active"
      : isStandalone
        ? "Installed home-screen app active"
        : "Browser companion ready to install";

  const checks: ReadinessCheckItem[] = [
    {
      id: "platform",
      label: "App Shell",
      status: "ready",
      detail: platformDetail,
    },
    {
      id: "offline_storage",
      label: "Offline Storage",
      status: hasLocalStore ? "ready" : "limited",
      detail: hasLocalStore
        ? "Local trip and crew saving available"
        : "Temporary memory mode active",
    },
    {
      id: "offline_maps",
      label: "Offline Map Engine",
      status: hasOfflineMaps ? "ready" : "limited",
      detail: hasOfflineMaps
        ? "Corridor map packs can be saved locally"
        : "Map pack saving unavailable in this browser view",
    },
    {
      id: "geolocation",
      label: "Location & SOS GPS",
      status: hasGeolocation ? "ready" : "limited",
      detail: hasGeolocation
        ? "Device location available for SOS coordinates"
        : "Manual hub pinning available if location is off",
    },
    {
      id: "touch_safe_areas",
      label: "Touch & Notch Spacing",
      status: "ready",
      detail: "Large tap targets and screen edge padding active",
    },
  ];

  const readyChecksCount = checks.filter(
    (item) => item.status === "ready"
  ).length;

  return {
    platformLabel,
    isStandalone,
    isOnline,
    readyChecksCount,
    totalChecks: checks.length,
    checks,
  };
}
