import { Capacitor } from "@capacitor/core";
import {
  registerHapticsDriver,
  type HapticImpactStyle,
  type HapticNotificationType,
} from "@/design-system/haptics";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { parseDeepLinkToRoutePath } from "./deepLinkRouter";
import { dismissTopOverlay } from "./overlayBackStack";

export type NativePlatform = "android" | "ios" | "web";

const CANONICAL_STATUS_BAR_COLOR = "#FBF9F4";
const ALLOWED_INTENT_SCHEME_RE = /^(upi|tel|sms|https):/i;
const DEFAULT_NATIVE_PDF_FILENAME = "pothik-field-dossier.pdf";

export interface CapacitorListenerHandle {
  remove: () => Promise<void> | void;
}

export interface CapacitorHapticsPluginLike {
  impact?: (options: { style: HapticImpactStyle }) => Promise<void> | void;
  notification?: (options: {
    type: HapticNotificationType;
  }) => Promise<void> | void;
}

export interface CapacitorNetworkStatus {
  connected: boolean;
  connectionType?: string;
}

export interface CapacitorNetworkPluginLike {
  getStatus?: () => Promise<CapacitorNetworkStatus>;
  addListener?: (
    eventName: "networkStatusChange",
    listenerFunc: (status: CapacitorNetworkStatus) => void
  ) => Promise<CapacitorListenerHandle> | CapacitorListenerHandle;
}

export interface CapacitorAppPluginLike {
  addListener?: {
    (
      eventName: "appStateChange",
      listenerFunc: (state: { isActive: boolean }) => void
    ): Promise<CapacitorListenerHandle> | CapacitorListenerHandle;
    (
      eventName: "appUrlOpen",
      listenerFunc: (event: { url: string }) => void
    ): Promise<CapacitorListenerHandle> | CapacitorListenerHandle;
    (
      eventName: "backButton",
      listenerFunc: (event: { canGoBack: boolean }) => void
    ): Promise<CapacitorListenerHandle> | CapacitorListenerHandle;
  };
}

export interface CapacitorStatusBarPluginLike {
  setStyle?: (options: {
    style: "DARK" | "LIGHT" | "DEFAULT";
  }) => Promise<void> | void;
  setBackgroundColor?: (options: { color: string }) => Promise<void> | void;
  setOverlaysWebView?: (options: { overlay: boolean }) => Promise<void> | void;
}

export interface CapacitorSharePluginLike {
  share?: (options: {
    title?: string;
    text?: string;
    url?: string;
    dialogTitle?: string;
  }) => Promise<unknown> | unknown;
}

export interface CapacitorFilesystemPluginLike {
  writeFile?: (options: {
    path: string;
    data: string;
    directory?: string;
    recursive?: boolean;
  }) => Promise<{ uri: string }> | { uri: string };
}

export interface CapacitorGeolocationPositionLike {
  coords: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    altitude?: number | null;
  };
  timestamp?: number;
}

export interface CapacitorGeolocationPluginLike {
  requestPermissions?: () =>
    | Promise<{ location?: string }>
    | { location?: string };
  getCurrentPosition?: (options?: {
    enableHighAccuracy?: boolean;
    timeout?: number;
    maximumAge?: number;
  }) =>
    | Promise<CapacitorGeolocationPositionLike>
    | CapacitorGeolocationPositionLike;
}

export interface CapacitorAppLauncherPluginLike {
  canOpenUrl?: (
    options: { url: string }
  ) => Promise<{ value: boolean }> | { value: boolean };
  openUrl?: (options: {
    url: string;
  }) => Promise<{ completed?: boolean }> | { completed?: boolean };
}

export interface CapacitorPluginsLike {
  Haptics?: CapacitorHapticsPluginLike;
  Network?: CapacitorNetworkPluginLike;
  App?: CapacitorAppPluginLike;
  StatusBar?: CapacitorStatusBarPluginLike;
  Share?: CapacitorSharePluginLike;
  Filesystem?: CapacitorFilesystemPluginLike;
  Geolocation?: CapacitorGeolocationPluginLike;
  AppLauncher?: CapacitorAppLauncherPluginLike;
}

export interface CapacitorRuntimeLike {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: CapacitorPluginsLike;
}

export interface SharePayload {
  title: string;
  text: string;
  url?: string;
}

export interface ShareResult {
  shared: boolean;
  method: "native_capacitor" | "web_share" | "clipboard" | "unavailable";
}

export interface SavePdfResult {
  saved: boolean;
  method: "native_filesystem" | "web_fallback";
  uri?: string;
}

export interface NativeGpsOptions {
  timeoutMs?: number;
  runtime?: CapacitorRuntimeLike | null;
}

export type NativeGpsResult =
  | {
      ok: true;
      lat: number;
      lng: number;
      accuracyM: number;
      elevationM: number | null;
      timestamp: number;
    }
  | {
      ok: false;
      reason: "not_native" | "permission_denied" | "timeout" | "unavailable";
      userMessage: string;
    };

export interface ExternalIntentResult {
  opened: boolean;
  method: "native_app_launcher" | "web_fallback";
}

export interface NativeBridgeOptions {
  onNavigate?: (internalPath: string) => void;
  onHistoryBack?: () => void;
  runtime?: CapacitorRuntimeLike | null;
  onSyncFlush?: () => Promise<unknown> | void;
}

function sanitizeNativePdfFilename(rawFilename: string): string {
  const cleaned = rawFilename
    .trim()
    .replace(/[/\\]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[._-]+|[._-]+$/g, "");
  if (cleaned.length === 0) {
    return DEFAULT_NATIVE_PDF_FILENAME;
  }
  if (/\.pdf$/i.test(cleaned)) {
    const stem = cleaned.slice(0, -4).slice(0, 72);
    return stem.length > 0 ? `${stem}.pdf` : DEFAULT_NATIVE_PDF_FILENAME;
  }
  return `${cleaned.slice(0, 72)}.pdf`;
}

async function encodeBlobAsBase64(blob: Blob): Promise<string> {
  if (typeof blob.arrayBuffer === "function") {
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) {
      const byte = bytes[i];
      if (byte !== undefined) {
        binary += String.fromCharCode(byte);
      }
    }
    return btoa(binary);
  }

  if (typeof FileReader !== "undefined") {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        const commaIdx = result.indexOf(",");
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => {
        reject(reader.error ?? new Error("Unable to read PDF data."));
      };
      reader.readAsDataURL(blob);
    });
  }

  throw new Error("Base64 encoding is unavailable in this environment.");
}

function mapNativeGpsError(error: unknown): {
  reason: "permission_denied" | "timeout" | "unavailable";
  userMessage: string;
} {
  const record =
    typeof error === "object" && error !== null
      ? (error as { code?: unknown; message?: unknown })
      : null;
  const code = typeof record?.code === "number" ? record.code : undefined;
  const message =
    typeof record?.message === "string" ? record.message.toLowerCase() : "";

  if (
    code === 1 ||
    message.includes("denied") ||
    message.includes("permission")
  ) {
    return {
      reason: "permission_denied",
      userMessage:
        "Location permission was declined. Enable location access or pin your origin hub manually.",
    };
  }

  if (code === 3 || message.includes("timeout") || message.includes("timed out")) {
    return {
      reason: "timeout",
      userMessage:
        "GPS lock timed out under heavy cover or cloud. Try again in open sky or pin your origin hub manually.",
    };
  }

  return {
    reason: "unavailable",
    userMessage:
      "Unable to obtain a live location fix right now. Pin your origin hub manually to arm SOS coordinates.",
  };
}

function normalizeNativePosition(
  position: CapacitorGeolocationPositionLike
): NativeGpsResult {
  const { latitude, longitude, accuracy, altitude } = position.coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return {
      ok: false,
      reason: "unavailable",
      userMessage:
        "Unable to obtain a live location fix right now. Pin your origin hub manually to arm SOS coordinates.",
    };
  }

  return {
    ok: true,
    lat: latitude,
    lng: longitude,
    accuracyM:
      typeof accuracy === "number" && Number.isFinite(accuracy)
        ? Math.round(accuracy)
        : 0,
    elevationM:
      typeof altitude === "number" && Number.isFinite(altitude)
        ? Math.round(altitude)
        : null,
    timestamp:
      typeof position.timestamp === "number" &&
      Number.isFinite(position.timestamp)
        ? position.timestamp
        : Date.now(),
  };
}

function readPluginsFromUnknown(
  source: unknown
): CapacitorPluginsLike | undefined {
  if (typeof source !== "object" || source === null) {
    return undefined;
  }
  const record = source as { Plugins?: unknown };
  if (typeof record.Plugins !== "object" || record.Plugins === null) {
    return undefined;
  }
  return record.Plugins as CapacitorPluginsLike;
}

export function getRuntimeCapacitor(
  override?: CapacitorRuntimeLike | null
): CapacitorRuntimeLike {
  if (override) {
    return override;
  }
  if (typeof window !== "undefined") {
    const winCap = (window as unknown as { Capacitor?: CapacitorRuntimeLike })
      .Capacitor;
    if (winCap && typeof winCap === "object") {
      return winCap;
    }
  }
  const importedPlugins = readPluginsFromUnknown(Capacitor);
  return {
    isNativePlatform: () => Capacitor.isNativePlatform(),
    getPlatform: () => Capacitor.getPlatform(),
    ...(importedPlugins ? { Plugins: importedPlugins } : {}),
  };
}

export function getNativePlatform(
  runtime?: CapacitorRuntimeLike | null
): NativePlatform {
  const cap = getRuntimeCapacitor(runtime);
  const raw = typeof cap.getPlatform === "function" ? cap.getPlatform() : "web";
  if (raw === "android") {
    return "android";
  }
  if (raw === "ios") {
    return "ios";
  }
  return "web";
}

export function isNativeCapacitorApp(
  runtime?: CapacitorRuntimeLike | null
): boolean {
  const cap = getRuntimeCapacitor(runtime);
  if (typeof cap.isNativePlatform === "function") {
    return Boolean(cap.isNativePlatform());
  }
  const platform =
    typeof cap.getPlatform === "function" ? cap.getPlatform() : "web";
  return platform === "android" || platform === "ios";
}

export function syncPlatformToDom(platform: NativePlatform): void {
  if (typeof document === "undefined" || !document.documentElement) {
    return;
  }
  document.documentElement.dataset.platform = platform;
}

export async function shareTextOrUrl(
  payload: SharePayload,
  options?: { runtime?: CapacitorRuntimeLike | null }
): Promise<ShareResult> {
  const cap = getRuntimeCapacitor(options?.runtime);
  if (isNativeCapacitorApp(cap)) {
    if (typeof cap.Plugins?.Share?.share === "function") {
      try {
        await cap.Plugins.Share.share({
          title: payload.title,
          text: payload.text,
          ...(payload.url !== undefined ? { url: payload.url } : {}),
        });
        return { shared: true, method: "native_capacitor" };
      } catch {
        return { shared: false, method: "native_capacitor" };
      }
    }

    if (options?.runtime === undefined) {
      try {
        const { Share } = await import("@capacitor/share");
        await Share.share({
          title: payload.title,
          text: payload.text,
          ...(payload.url !== undefined ? { url: payload.url } : {}),
        });
        return { shared: true, method: "native_capacitor" };
      } catch {
        // Fall through to web share or clipboard fallback.
      }
    }
  }

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        ...(payload.url !== undefined ? { url: payload.url } : {}),
      });
      return { shared: true, method: "web_share" };
    } catch {
      return { shared: false, method: "web_share" };
    }
  }

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.clipboard?.writeText === "function"
  ) {
    const composed = payload.url
      ? payload.text.length > 0
        ? `${payload.text} ${payload.url}`
        : payload.url
      : payload.text;
    try {
      await navigator.clipboard.writeText(composed);
      return { shared: true, method: "clipboard" };
    } catch {
      return { shared: false, method: "unavailable" };
    }
  }

  return { shared: false, method: "unavailable" };
}

export async function savePdfToDevice(
  blob: Blob,
  filename: string,
  runtime?: CapacitorRuntimeLike | null
): Promise<SavePdfResult> {
  const cap = getRuntimeCapacitor(runtime);
  if (!isNativeCapacitorApp(cap)) {
    return { saved: false, method: "web_fallback" };
  }

  const safeName = sanitizeNativePdfFilename(filename);
  let base64Data: string;
  try {
    base64Data = await encodeBlobAsBase64(blob);
  } catch {
    return { saved: false, method: "web_fallback" };
  }

  const injectedFs = cap.Plugins?.Filesystem;
  if (injectedFs && typeof injectedFs.writeFile === "function") {
    try {
      const res = await injectedFs.writeFile({
        path: safeName,
        data: base64Data,
        directory: "DOCUMENTS",
        recursive: true,
      });
      return {
        saved: true,
        method: "native_filesystem",
        uri: res.uri,
      };
    } catch {
      try {
        const cacheRes = await injectedFs.writeFile({
          path: safeName,
          data: base64Data,
          directory: "CACHE",
          recursive: true,
        });
        if (typeof cap.Plugins?.Share?.share === "function") {
          try {
            await cap.Plugins.Share.share({
              title: safeName,
              url: cacheRes.uri,
            });
          } catch {
            // File is already written to cache; ignore share dismissal.
          }
        }
        return {
          saved: true,
          method: "native_filesystem",
          uri: cacheRes.uri,
        };
      } catch {
        return { saved: false, method: "web_fallback" };
      }
    }
  }

  if (runtime !== undefined) {
    return { saved: false, method: "web_fallback" };
  }

  try {
    const { Filesystem, Directory } = await import("@capacitor/filesystem");
    try {
      const res = await Filesystem.writeFile({
        path: safeName,
        data: base64Data,
        directory: Directory.Documents,
        recursive: true,
      });
      return {
        saved: true,
        method: "native_filesystem",
        uri: res.uri,
      };
    } catch {
      const cacheRes = await Filesystem.writeFile({
        path: safeName,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });
      try {
        const { Share } = await import("@capacitor/share");
        await Share.share({
          title: safeName,
          url: cacheRes.uri,
        });
      } catch {
        // File is already written to cache; ignore share dismissal.
      }
      return {
        saved: true,
        method: "native_filesystem",
        uri: cacheRes.uri,
      };
    }
  } catch {
    return { saved: false, method: "web_fallback" };
  }
}

export async function captureNativeGpsPosition(
  options?: NativeGpsOptions
): Promise<NativeGpsResult> {
  const cap = getRuntimeCapacitor(options?.runtime);
  if (!isNativeCapacitorApp(cap)) {
    return { ok: false, reason: "not_native", userMessage: "" };
  }

  const timeoutMs =
    typeof options?.timeoutMs === "number" &&
    Number.isFinite(options.timeoutMs) &&
    options.timeoutMs > 0
      ? options.timeoutMs
      : 8000;

  const injectedGeo = cap.Plugins?.Geolocation;
  if (injectedGeo && typeof injectedGeo.getCurrentPosition === "function") {
    try {
      if (typeof injectedGeo.requestPermissions === "function") {
        const perm = await injectedGeo.requestPermissions();
        if (perm?.location === "denied") {
          return {
            ok: false,
            reason: "permission_denied",
            userMessage:
              "Location permission was declined. Enable location access or pin your origin hub manually.",
          };
        }
      }
      const position = await injectedGeo.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 30_000,
      });
      return normalizeNativePosition(position);
    } catch (error) {
      const mapped = mapNativeGpsError(error);
      return { ok: false, ...mapped };
    }
  }

  if (options?.runtime !== undefined) {
    return {
      ok: false,
      reason: "unavailable",
      userMessage:
        "Location access is unavailable on this device. Pin your origin hub manually to arm SOS coordinates.",
    };
  }

  try {
    const { Geolocation } = await import("@capacitor/geolocation");
    try {
      const perm = await Geolocation.requestPermissions();
      if (perm?.location === "denied") {
        return {
          ok: false,
          reason: "permission_denied",
          userMessage:
            "Location permission was declined. Enable location access or pin your origin hub manually.",
        };
      }
    } catch (permError) {
      const mappedPerm = mapNativeGpsError(permError);
      if (mappedPerm.reason === "permission_denied") {
        return { ok: false, ...mappedPerm };
      }
    }
    const position = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: timeoutMs,
      maximumAge: 30_000,
    });
    return normalizeNativePosition(position);
  } catch (error) {
    const mapped = mapNativeGpsError(error);
    return { ok: false, ...mapped };
  }
}

export async function openExternalIntentUrl(
  url: string,
  runtime?: CapacitorRuntimeLike | null
): Promise<ExternalIntentResult> {
  if (typeof url !== "string") {
    return { opened: false, method: "web_fallback" };
  }
  const trimmed = url.trim();
  if (trimmed.length === 0 || !ALLOWED_INTENT_SCHEME_RE.test(trimmed)) {
    return { opened: false, method: "web_fallback" };
  }

  const cap = getRuntimeCapacitor(runtime);
  if (!isNativeCapacitorApp(cap)) {
    return { opened: false, method: "web_fallback" };
  }

  const injectedLauncher = cap.Plugins?.AppLauncher;
  if (injectedLauncher && typeof injectedLauncher.openUrl === "function") {
    try {
      const res = await injectedLauncher.openUrl({ url: trimmed });
      return {
        opened: res?.completed !== false,
        method: "native_app_launcher",
      };
    } catch {
      return { opened: false, method: "web_fallback" };
    }
  }

  if (runtime !== undefined) {
    return { opened: false, method: "web_fallback" };
  }

  try {
    const { AppLauncher } = await import("@capacitor/app-launcher");
    const res = await AppLauncher.openUrl({ url: trimmed });
    return {
      opened: res?.completed !== false,
      method: "native_app_launcher",
    };
  } catch {
    return { opened: false, method: "web_fallback" };
  }
}

export function initNativeBridge(options: NativeBridgeOptions = {}): () => void {
  const cap = getRuntimeCapacitor(options.runtime);
  const platform = getNativePlatform(cap);
  const isNative = isNativeCapacitorApp(cap);

  syncPlatformToDom(platform);

  if (!isNative) {
    return () => {};
  }

  const allowDynamicPlugins = options.runtime === undefined;
  let disposed = false;
  let registeredHaptics = false;
  const handles: Array<Promise<CapacitorListenerHandle> | CapacitorListenerHandle> =
    [];
  const externalOnlineCallbacks = new Set<() => void>();

  const trackHandle = (
    handle: Promise<CapacitorListenerHandle> | CapacitorListenerHandle
  ): void => {
    if (disposed) {
      void Promise.resolve(handle)
        .then((resolved) => resolved?.remove?.())
        .catch(() => {});
      return;
    }
    handles.push(handle);
  };

  const triggerFlush = (): void => {
    if (disposed) {
      return;
    }
    if (options.onSyncFlush) {
      void Promise.resolve(options.onSyncFlush()).catch(() => {});
      return;
    }
    void import("@/sync/syncEngine")
      .then((mod) => {
        if (!disposed) {
          return mod.flushAllPendingOps();
        }
        return undefined;
      })
      .catch(() => {});
  };

  const registerExternalSyncListener = (): void => {
    if (options.onSyncFlush) {
      return;
    }
    void import("@/sync/syncEngine")
      .then((mod) => {
        if (disposed) {
          return;
        }
        mod.registerExternalOnlineListener((cb) => {
          externalOnlineCallbacks.add(cb);
          return () => {
            externalOnlineCallbacks.delete(cb);
          };
        });
      })
      .catch(() => {});
  };

  const handleNetworkStatusChange = (status: CapacitorNetworkStatus): void => {
    if (disposed || typeof status?.connected !== "boolean") {
      return;
    }
    useConnectivityStore.getState().setOnline(status.connected);
    if (status.connected) {
      if (externalOnlineCallbacks.size > 0) {
        for (const cb of externalOnlineCallbacks) {
          cb();
        }
      } else {
        triggerFlush();
      }
    }
  };

  const handleAppStateChange = (state: { isActive: boolean }): void => {
    if (
      !disposed &&
      state?.isActive &&
      useConnectivityStore.getState().isOnline
    ) {
      triggerFlush();
    }
  };

  const handleAppUrlOpen = (event: { url: string }): void => {
    if (disposed || typeof event?.url !== "string") {
      return;
    }
    const internalPath = parseDeepLinkToRoutePath(event.url);
    if (internalPath !== null) {
      options.onNavigate?.(internalPath);
    }
  };

  const handleBackButton = (event: { canGoBack: boolean }): void => {
    if (disposed) {
      return;
    }
    if (dismissTopOverlay()) {
      return;
    }
    if (options.onHistoryBack) {
      options.onHistoryBack();
      return;
    }
    if (event?.canGoBack && typeof window !== "undefined") {
      window.history.back();
    }
  };

  // StatusBar editorial styling aligned with canonical #FBF9F4 canvas.
  const statusBar = cap.Plugins?.StatusBar;
  if (statusBar) {
    try {
      void Promise.resolve(
        statusBar.setOverlaysWebView?.({ overlay: false })
      ).catch(() => {});
    } catch {
      // Ignore unsupported StatusBar call on older WebViews.
    }
    try {
      void Promise.resolve(
        statusBar.setBackgroundColor?.({ color: CANONICAL_STATUS_BAR_COLOR })
      ).catch(() => {});
    } catch {
      // Ignore unsupported StatusBar call on older WebViews.
    }
    try {
      void Promise.resolve(statusBar.setStyle?.({ style: "DARK" })).catch(
        () => {}
      );
    } catch {
      // Ignore unsupported StatusBar call on older WebViews.
    }
  } else if (allowDynamicPlugins) {
    void import("@capacitor/status-bar")
      .then(({ StatusBar, Style }) => {
        if (disposed) {
          return;
        }
        void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
        void StatusBar.setBackgroundColor({
          color: CANONICAL_STATUS_BAR_COLOR,
        }).catch(() => {});
        void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
      })
      .catch(() => {});
  }

  // Register native Haptics driver into design-system wrapper.
  const haptics = cap.Plugins?.Haptics;
  if (haptics) {
    registerHapticsDriver({
      impact: (opts) => haptics.impact?.(opts),
      notification: (opts) => haptics.notification?.(opts),
    });
    registeredHaptics = true;
  } else if (allowDynamicPlugins) {
    void import("@capacitor/haptics")
      .then(({ Haptics, ImpactStyle, NotificationType }) => {
        if (disposed) {
          return;
        }
        registerHapticsDriver({
          impact: ({ style }) => {
            const mapped =
              style === "HEAVY"
                ? ImpactStyle.Heavy
                : style === "MEDIUM"
                  ? ImpactStyle.Medium
                  : ImpactStyle.Light;
            return Haptics.impact({ style: mapped });
          },
          notification: ({ type }) => {
            const mapped =
              type === "ERROR"
                ? NotificationType.Error
                : type === "WARNING"
                  ? NotificationType.Warning
                  : NotificationType.Success;
            return Haptics.notification({ type: mapped });
          },
        });
        registeredHaptics = true;
      })
      .catch(() => {});
  }

  // Network reachability hydration and reconnect sync flush.
  const network = cap.Plugins?.Network;
  if (network) {
    if (typeof network.getStatus === "function") {
      try {
        void Promise.resolve(network.getStatus())
          .then((status) => {
            if (!disposed && typeof status?.connected === "boolean") {
              useConnectivityStore.getState().setOnline(status.connected);
            }
          })
          .catch(() => {});
      } catch {
        // Ignore transient network query errors.
      }
    }

    if (typeof network.addListener === "function") {
      try {
        trackHandle(
          network.addListener("networkStatusChange", handleNetworkStatusChange)
        );
      } catch {
        // Ignore listener attachment errors cleanly.
      }
      registerExternalSyncListener();
    }
  } else if (allowDynamicPlugins) {
    void import("@capacitor/network")
      .then(({ Network }) => {
        if (disposed) {
          return;
        }
        void Network.getStatus()
          .then((status) => {
            if (!disposed && typeof status?.connected === "boolean") {
              useConnectivityStore.getState().setOnline(status.connected);
            }
          })
          .catch(() => {});
        trackHandle(
          Network.addListener("networkStatusChange", handleNetworkStatusChange)
        );
        registerExternalSyncListener();
      })
      .catch(() => {});
  }

  // App resume flush, deep-link routing, and hardware Back overlay stack.
  const app = cap.Plugins?.App;
  if (app && typeof app.addListener === "function") {
    try {
      trackHandle(app.addListener("appStateChange", handleAppStateChange));
    } catch {
      // Ignore listener attachment errors cleanly.
    }

    try {
      trackHandle(app.addListener("appUrlOpen", handleAppUrlOpen));
    } catch {
      // Ignore listener attachment errors cleanly.
    }

    try {
      trackHandle(app.addListener("backButton", handleBackButton));
    } catch {
      // Ignore listener attachment errors cleanly.
    }
  } else if (allowDynamicPlugins) {
    void import("@capacitor/app")
      .then(({ App }) => {
        if (disposed) {
          return;
        }
        trackHandle(App.addListener("appStateChange", handleAppStateChange));
        trackHandle(App.addListener("appUrlOpen", handleAppUrlOpen));
        trackHandle(App.addListener("backButton", handleBackButton));
      })
      .catch(() => {});
  }

  return () => {
    if (disposed) {
      return;
    }
    disposed = true;
    externalOnlineCallbacks.clear();
    if (registeredHaptics) {
      registerHapticsDriver(null);
      registeredHaptics = false;
    }
    for (const handle of handles) {
      void Promise.resolve(handle)
        .then((resolved) => resolved?.remove?.())
        .catch(() => {});
    }
    handles.length = 0;
  };
}
