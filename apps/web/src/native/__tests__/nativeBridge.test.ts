import { afterEach, describe, expect, it, vi } from "vitest";
import {
  registerHapticsDriver,
  triggerLightTick,
  triggerSuccessPulse,
  triggerWarningPulse,
  type HapticImpactStyle,
  type HapticNotificationType,
} from "@/design-system/haptics";
import {
  buildShareableDeepLink,
  getNativePlatform,
  initNativeBridge,
  isNativeCapacitorApp,
  parseDeepLinkToRoutePath,
  shareTextOrUrl,
  type CapacitorAppPluginLike,
  type CapacitorListenerHandle,
  type CapacitorNetworkStatus,
  type CapacitorRuntimeLike,
} from "@/native";
import { useConnectivityStore } from "@/store/useConnectivityStore";

interface MockAndroidHarness {
  runtime: CapacitorRuntimeLike;
  statusBarSetStyle: ReturnType<
    typeof vi.fn<(options: { style: "DARK" | "LIGHT" | "DEFAULT" }) => void>
  >;
  statusBarSetBackground: ReturnType<
    typeof vi.fn<(options: { color: string }) => void>
  >;
  statusBarSetOverlays: ReturnType<
    typeof vi.fn<(options: { overlay: boolean }) => void>
  >;
  hapticsImpact: ReturnType<
    typeof vi.fn<(options: { style: HapticImpactStyle }) => Promise<void>>
  >;
  hapticsNotification: ReturnType<
    typeof vi.fn<(options: { type: HapticNotificationType }) => Promise<void>>
  >;
  networkGetStatus: ReturnType<typeof vi.fn<() => Promise<CapacitorNetworkStatus>>>;
  removeNetwork: ReturnType<typeof vi.fn<() => void>>;
  removeAppState: ReturnType<typeof vi.fn<() => void>>;
  removeAppUrl: ReturnType<typeof vi.fn<() => void>>;
  shareNative: ReturnType<
    typeof vi.fn<
      (options: {
        title?: string;
        text?: string;
        url?: string;
        dialogTitle?: string;
      }) => Promise<void>
    >
  >;
  emitNetworkChange: (status: CapacitorNetworkStatus) => void;
  emitAppStateChange: (isActive: boolean) => void;
  emitAppUrlOpen: (url: string) => void;
}

function createMockNativeRuntime(
  platform: "android" | "ios" = "android",
  initialConnected = false
): MockAndroidHarness {
  const statusBarSetStyle =
    vi.fn<(options: { style: "DARK" | "LIGHT" | "DEFAULT" }) => void>();
  const statusBarSetBackground =
    vi.fn<(options: { color: string }) => void>();
  const statusBarSetOverlays =
    vi.fn<(options: { overlay: boolean }) => void>();

  const hapticsImpact = vi.fn<
    (options: { style: HapticImpactStyle }) => Promise<void>
  >(() => Promise.resolve());
  const hapticsNotification = vi.fn<
    (options: { type: HapticNotificationType }) => Promise<void>
  >(() => Promise.resolve());

  const networkListeners: Array<(status: CapacitorNetworkStatus) => void> = [];
  const appStateListeners: Array<(state: { isActive: boolean }) => void> = [];
  const appUrlListeners: Array<(event: { url: string }) => void> = [];

  const removeNetwork = vi.fn<() => void>();
  const removeAppState = vi.fn<() => void>();
  const removeAppUrl = vi.fn<() => void>();

  const networkGetStatus = vi.fn<() => Promise<CapacitorNetworkStatus>>(() =>
    Promise.resolve({ connected: initialConnected, connectionType: "wifi" })
  );

  const shareNative = vi.fn<
    (options: {
      title?: string;
      text?: string;
      url?: string;
      dialogTitle?: string;
    }) => Promise<void>
  >(() => Promise.resolve());

  const appAddListener: NonNullable<CapacitorAppPluginLike["addListener"]> = (
    eventName: "appStateChange" | "appUrlOpen",
    listener:
      | ((state: { isActive: boolean }) => void)
      | ((event: { url: string }) => void)
  ): CapacitorListenerHandle => {
    if (eventName === "appStateChange") {
      appStateListeners.push(
        listener as (state: { isActive: boolean }) => void
      );
      return { remove: removeAppState };
    }
    appUrlListeners.push(listener as (event: { url: string }) => void);
    return { remove: removeAppUrl };
  };

  const runtime: CapacitorRuntimeLike = {
    isNativePlatform: () => true,
    getPlatform: () => platform,
    Plugins: {
      StatusBar: {
        setStyle: statusBarSetStyle,
        setBackgroundColor: statusBarSetBackground,
        setOverlaysWebView: statusBarSetOverlays,
      },
      Haptics: {
        impact: hapticsImpact,
        notification: hapticsNotification,
      },
      Network: {
        getStatus: networkGetStatus,
        addListener: (_eventName, listener) => {
          networkListeners.push(listener);
          return { remove: removeNetwork };
        },
      },
      App: {
        addListener: appAddListener,
      },
      Share: {
        share: shareNative,
      },
    },
  };

  return {
    runtime,
    statusBarSetStyle,
    statusBarSetBackground,
    statusBarSetOverlays,
    hapticsImpact,
    hapticsNotification,
    networkGetStatus,
    removeNetwork,
    removeAppState,
    removeAppUrl,
    shareNative,
    emitNetworkChange: (status) => {
      for (const listener of networkListeners) {
        listener(status);
      }
    },
    emitAppStateChange: (isActive) => {
      for (const listener of appStateListeners) {
        listener({ isActive });
      }
    },
    emitAppUrlOpen: (url) => {
      for (const listener of appUrlListeners) {
        listener({ url });
      }
    },
  };
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

const originalShareDescriptor = Object.getOwnPropertyDescriptor(
  navigator,
  "share"
);
const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(
  navigator,
  "clipboard"
);

function restoreNavigatorDescriptors(): void {
  if (originalShareDescriptor) {
    Object.defineProperty(navigator, "share", originalShareDescriptor);
  } else {
    Reflect.deleteProperty(navigator, "share");
  }

  if (originalClipboardDescriptor) {
    Object.defineProperty(
      navigator,
      "clipboard",
      originalClipboardDescriptor
    );
  } else {
    Reflect.deleteProperty(navigator, "clipboard");
  }
}

afterEach(() => {
  registerHapticsDriver(null);
  useConnectivityStore.getState().reset();
  delete document.documentElement.dataset.platform;
  delete document.documentElement.dataset.trailMode;
  Reflect.deleteProperty(window as unknown as Record<string, unknown>, "Capacitor");
  restoreNavigatorDescriptors();
  vi.restoreAllMocks();
});

describe("Pothik V3 deepLinkRouter", () => {
  it("normalizes crew deep links across custom scheme and allowed https host", () => {
    expect(parseDeepLinkToRoutePath("pothik://crew/gtk-5501?guest=1")).toBe(
      "/crew/GTK-5501?guest=1"
    );
    expect(
      parseDeepLinkToRoutePath(
        "https://pothik-planner.vercel.app/crew/gtk-5501?guest=1"
      )
    ).toBe("/crew/GTK-5501?guest=1");
    expect(parseDeepLinkToRoutePath("pothik://crew")).toBe("/crew");
    expect(parseDeepLinkToRoutePath("pothik://crew/!")).toBe("/crew");
  });

  it("normalizes plan deep-link query parameters cleanly", () => {
    expect(
      parseDeepLinkToRoutePath(
        "pothik://plan?origin=Bagdogra&dest=Gangtok&days=5&travelers=4&budget=32000&profile=Family"
      )
    ).toBe(
      "/plan?origin=Bagdogra&dest=Gangtok&days=5&travelers=4&budget=32000&profile=Family"
    );
  });

  it("strips forbidden VPA and payment parameters per ADR-003", () => {
    const parsed = parseDeepLinkToRoutePath(
      "pothik://plan?dest=Darjeeling&vpa=secret@okaxis&upi_id=leak@ybl&upi_vpa=a@b&payee_vpa=c@d&receiver_vpa=e@f&upi_uri=upi://pay&pa=bad@icici"
    );
    expect(parsed).toBe("/plan?dest=Darjeeling");
    expect(parsed).not.toContain("secret@okaxis");
    expect(parsed).not.toContain("leak@ybl");
    expect(parsed).not.toContain("bad@icici");
    expect(parsed).not.toContain("upi_uri");
    expect(parsed).not.toContain("vpa=");
  });

  it("rejects untrusted hosts, unsafe schemes, path traversal, and unknown routes", () => {
    expect(
      parseDeepLinkToRoutePath("https://evil.example/crew/GTK-5501")
    ).toBeNull();
    expect(parseDeepLinkToRoutePath("javascript:alert(1)")).toBeNull();
    expect(
      parseDeepLinkToRoutePath("data:text/html,<script>alert(1)</script>")
    ).toBeNull();
    expect(parseDeepLinkToRoutePath("pothik://crew/../../etc")).toBeNull();
    expect(parseDeepLinkToRoutePath("pothik://crew/%2e%2e/etc")).toBeNull();
    expect(
      parseDeepLinkToRoutePath("https://user:pass@pothik.in/vault")
    ).toBeNull();
    expect(parseDeepLinkToRoutePath("pothik://unknown/page")).toBeNull();
    expect(parseDeepLinkToRoutePath("not-a-valid-url")).toBeNull();
  });

  it("supports live, permits, and vault routes across allowed schemes and hosts", () => {
    expect(parseDeepLinkToRoutePath("pothik://live")).toBe("/live");
    expect(parseDeepLinkToRoutePath("https://pothik.in/permits")).toBe(
      "/permits"
    );
    expect(parseDeepLinkToRoutePath("https://www.pothik.in/vault")).toBe(
      "/vault"
    );
    expect(parseDeepLinkToRoutePath("http://localhost:5173/live")).toBe("/live");
    expect(parseDeepLinkToRoutePath("pothik://live/extra")).toBeNull();
  });

  it("builds sanitized shareable URLs without leaking VPA parameters", () => {
    expect(
      buildShareableDeepLink(
        "/crew/gtk-5501?guest=1&vpa=secret@okaxis",
        "https://pothik-planner.vercel.app"
      )
    ).toBe("https://pothik-planner.vercel.app/crew/GTK-5501?guest=1");
  });
});

describe("Pothik V3 nativeBridge", () => {
  it("defaults safely to web platform with no-op cleanup", () => {
    expect(isNativeCapacitorApp()).toBe(false);
    expect(getNativePlatform()).toBe("web");

    const dispose = initNativeBridge();
    expect(document.documentElement.dataset.platform).toBe("web");
    expect(() => dispose()).not.toThrow();
  });

  it("sets Android platform dataset and configures canonical #FBF9F4 StatusBar", () => {
    const harness = createMockNativeRuntime("android", true);
    const dispose = initNativeBridge({
      runtime: harness.runtime,
      onSyncFlush: vi.fn(),
    });

    expect(document.documentElement.dataset.platform).toBe("android");
    expect(harness.statusBarSetOverlays).toHaveBeenCalledWith({
      overlay: false,
    });
    expect(harness.statusBarSetBackground).toHaveBeenCalledWith({
      color: "#FBF9F4",
    });
    expect(harness.statusBarSetStyle).toHaveBeenCalledWith({ style: "DARK" });

    dispose();
  });

  it("reads window.Capacitor fallback and detects iOS platform", () => {
    const harness = createMockNativeRuntime("ios", true);
    (window as unknown as { Capacitor?: CapacitorRuntimeLike }).Capacitor =
      harness.runtime;

    expect(isNativeCapacitorApp()).toBe(true);
    expect(getNativePlatform()).toBe("ios");

    const dispose = initNativeBridge({ onSyncFlush: vi.fn() });
    expect(document.documentElement.dataset.platform).toBe("ios");
    dispose();
  });

  it("wires native Haptics driver and unregisters cleanly on dispose", async () => {
    const harness = createMockNativeRuntime("android", true);
    const dispose = initNativeBridge({
      runtime: harness.runtime,
      onSyncFlush: vi.fn(),
    });

    expect(await triggerLightTick()).toBe(true);
    expect(await triggerSuccessPulse()).toBe(true);
    expect(await triggerWarningPulse()).toBe(true);

    expect(harness.hapticsImpact).toHaveBeenCalledWith({ style: "LIGHT" });
    expect(harness.hapticsNotification).toHaveBeenNthCalledWith(1, {
      type: "SUCCESS",
    });
    expect(harness.hapticsNotification).toHaveBeenNthCalledWith(2, {
      type: "WARNING",
    });

    dispose();
    harness.hapticsImpact.mockClear();
    expect(await triggerLightTick()).toBe(false);
    expect(harness.hapticsImpact).not.toHaveBeenCalled();
  });

  it("hydrates connectivity from Network plugin and flushes only on reconnect", async () => {
    useConnectivityStore.getState().setOnline(true);
    const onSyncFlush = vi.fn<() => void>();
    const harness = createMockNativeRuntime("android", false);

    const dispose = initNativeBridge({
      runtime: harness.runtime,
      onSyncFlush,
    });
    await flushMicrotasks();

    expect(harness.networkGetStatus).toHaveBeenCalledTimes(1);
    expect(useConnectivityStore.getState().isOnline).toBe(false);

    harness.emitNetworkChange({ connected: false });
    expect(onSyncFlush).not.toHaveBeenCalled();

    harness.emitNetworkChange({ connected: true });
    expect(useConnectivityStore.getState().isOnline).toBe(true);
    expect(onSyncFlush).toHaveBeenCalledTimes(1);

    dispose();
  });

  it("flushes on app resume only when active and online", () => {
    const onSyncFlush = vi.fn<() => void>();
    const harness = createMockNativeRuntime("android", true);
    useConnectivityStore.getState().setOnline(true);

    const dispose = initNativeBridge({
      runtime: harness.runtime,
      onSyncFlush,
    });

    harness.emitAppStateChange(false);
    expect(onSyncFlush).not.toHaveBeenCalled();

    useConnectivityStore.getState().setOnline(false);
    harness.emitAppStateChange(true);
    expect(onSyncFlush).not.toHaveBeenCalled();

    useConnectivityStore.getState().setOnline(true);
    harness.emitAppStateChange(true);
    expect(onSyncFlush).toHaveBeenCalledTimes(1);

    dispose();
  });

  it("routes valid appUrlOpen deep links, ignores untrusted URLs, and cleans up on dispose", async () => {
    const onNavigate = vi.fn<(path: string) => void>();
    const onSyncFlush = vi.fn<() => void>();
    const harness = createMockNativeRuntime("android", true);

    const dispose = initNativeBridge({
      runtime: harness.runtime,
      onNavigate,
      onSyncFlush,
    });

    harness.emitAppUrlOpen("pothik://crew/gtk-5501?guest=1");
    expect(onNavigate).toHaveBeenCalledWith("/crew/GTK-5501?guest=1");

    harness.emitAppUrlOpen("https://evil.example/crew/GTK-5501");
    expect(onNavigate).toHaveBeenCalledTimes(1);

    dispose();
    await flushMicrotasks();

    expect(harness.removeNetwork).toHaveBeenCalledTimes(1);
    expect(harness.removeAppState).toHaveBeenCalledTimes(1);
    expect(harness.removeAppUrl).toHaveBeenCalledTimes(1);

    harness.emitAppUrlOpen("pothik://live");
    harness.emitNetworkChange({ connected: true });
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onSyncFlush).not.toHaveBeenCalled();
  });

  it("shareTextOrUrl follows native -> web share -> clipboard -> unavailable priority", async () => {
    const harness = createMockNativeRuntime("android", true);
    const webShare = vi.fn<
      (data?: ShareData) => Promise<void>
    >(() => Promise.resolve());
    const writeText = vi.fn<(text: string) => Promise<void>>(() =>
      Promise.resolve()
    );

    Object.defineProperty(navigator, "share", {
      value: webShare,
      configurable: true,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const nativeResult = await shareTextOrUrl(
      {
        title: "Pothik Crew",
        text: "Join our Sikkim room",
        url: "https://pothik-planner.vercel.app/crew/GTK-5501",
      },
      { runtime: harness.runtime }
    );
    expect(nativeResult).toEqual({
      shared: true,
      method: "native_capacitor",
    });
    expect(harness.shareNative).toHaveBeenCalledTimes(1);
    expect(webShare).not.toHaveBeenCalled();

    const webShareResult = await shareTextOrUrl({
      title: "Pothik Crew",
      text: "Join our Sikkim room",
      url: "https://pothik-planner.vercel.app/crew/GTK-5501",
    });
    expect(webShareResult).toEqual({ shared: true, method: "web_share" });
    expect(webShare).toHaveBeenCalledTimes(1);

    Object.defineProperty(navigator, "share", {
      value: undefined,
      configurable: true,
    });
    const clipboardResult = await shareTextOrUrl({
      title: "Pothik Crew",
      text: "Join our Sikkim room",
      url: "https://pothik-planner.vercel.app/crew/GTK-5501",
    });
    expect(clipboardResult).toEqual({ shared: true, method: "clipboard" });
    expect(writeText).toHaveBeenCalledWith(
      "Join our Sikkim room https://pothik-planner.vercel.app/crew/GTK-5501"
    );

    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    const unavailableResult = await shareTextOrUrl({
      title: "Pothik Crew",
      text: "Join our Sikkim room",
    });
    expect(unavailableResult).toEqual({
      shared: false,
      method: "unavailable",
    });
  });
});
