import { Capacitor } from "@capacitor/core";
import {
  registerHapticsDriver,
  type HapticImpactStyle,
  type HapticNotificationType,
} from "@/design-system/haptics";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { parseDeepLinkToRoutePath } from "./deepLinkRouter";

export type NativePlatform = "android" | "ios" | "web";

const CANONICAL_STATUS_BAR_COLOR = "#FBF9F4";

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

export interface CapacitorAppLauncherPluginLike {
  openUrl?: (options: {
    url: string;
  }) => Promise<{ completed: boolean }> | { completed: boolean };
}

export interface CapacitorPluginsLike {
  Haptics?: CapacitorHapticsPluginLike;
  Network?: CapacitorNetworkPluginLike;
  App?: CapacitorAppPluginLike;
  StatusBar?: CapacitorStatusBarPluginLike;
  Share?: CapacitorSharePluginLike;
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

export interface NativeBridgeOptions {
  onNavigate?: (internalPath: string) => void;
  runtime?: CapacitorRuntimeLike | null;
  onSyncFlush?: () => Promise<unknown> | void;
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
  if (
    isNativeCapacitorApp(cap) &&
    typeof cap.Plugins?.Share?.share === "function"
  ) {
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

export function initNativeBridge(options: NativeBridgeOptions = {}): () => void {
  const cap = getRuntimeCapacitor(options.runtime);
  const platform = getNativePlatform(cap);
  const isNative = isNativeCapacitorApp(cap);

  syncPlatformToDom(platform);

  if (!isNative) {
    return () => {};
  }

  let disposed = false;
  let registeredHaptics = false;
  const handles: Array<Promise<CapacitorListenerHandle> | CapacitorListenerHandle> =
    [];
  const externalOnlineCallbacks = new Set<() => void>();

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
  }

  // Register native Haptics driver into design-system wrapper.
  const haptics = cap.Plugins?.Haptics;
  if (haptics) {
    registerHapticsDriver({
      impact: (opts) => haptics.impact?.(opts),
      notification: (opts) => haptics.notification?.(opts),
    });
    registeredHaptics = true;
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
        const netHandle = network.addListener("networkStatusChange", (status) => {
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
        });
        handles.push(netHandle);
      } catch {
        // Ignore listener attachment errors cleanly.
      }

      if (!options.onSyncFlush) {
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
      }
    }
  }

  // App resume flush and deep-link navigation listeners.
  const app = cap.Plugins?.App;
  if (app && typeof app.addListener === "function") {
    try {
      const stateHandle = app.addListener("appStateChange", (state) => {
        if (
          !disposed &&
          state?.isActive &&
          useConnectivityStore.getState().isOnline
        ) {
          triggerFlush();
        }
      });
      handles.push(stateHandle);
    } catch {
      // Ignore listener attachment errors cleanly.
    }

    try {
      const urlHandle = app.addListener("appUrlOpen", (event) => {
        if (disposed || typeof event?.url !== "string") {
          return;
        }
        const internalPath = parseDeepLinkToRoutePath(event.url);
        if (internalPath !== null) {
          options.onNavigate?.(internalPath);
        }
      });
      handles.push(urlHandle);
    } catch {
      // Ignore listener attachment errors cleanly.
    }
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
