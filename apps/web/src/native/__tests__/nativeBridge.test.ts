import { createElement } from "react";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  registerHapticsDriver,
  triggerLightTick,
  triggerSuccessPulse,
  triggerWarningPulse,
  type HapticImpactStyle,
  type HapticNotificationType,
} from "@/design-system/haptics";
import { TactileBottomSheet } from "@/design-system/TactileBottomSheet";
import {
  buildShareableDeepLink,
  captureNativeGpsPosition,
  clearOverlayBackStackForTests,
  dismissTopOverlay,
  getNativePlatform,
  getOpenOverlayCount,
  initNativeBridge,
  isNativeCapacitorApp,
  openExternalIntentUrl,
  parseDeepLinkToRoutePath,
  registerOverlayBackHandler,
  savePdfToDevice,
  shareTextOrUrl,
  type CapacitorAppPluginLike,
  type CapacitorGeolocationPositionLike,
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
  removeBackButton: ReturnType<typeof vi.fn<() => void>>;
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
  emitBackButton: (canGoBack: boolean) => void;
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
  const backButtonListeners: Array<(event: { canGoBack: boolean }) => void> = [];

  const removeNetwork = vi.fn<() => void>();
  const removeAppState = vi.fn<() => void>();
  const removeAppUrl = vi.fn<() => void>();
  const removeBackButton = vi.fn<() => void>();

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
    eventName: "appStateChange" | "appUrlOpen" | "backButton",
    listener:
      | ((state: { isActive: boolean }) => void)
      | ((event: { url: string }) => void)
      | ((event: { canGoBack: boolean }) => void)
  ): CapacitorListenerHandle => {
    if (eventName === "appStateChange") {
      appStateListeners.push(
        listener as (state: { isActive: boolean }) => void
      );
      return { remove: removeAppState };
    }
    if (eventName === "backButton") {
      backButtonListeners.push(
        listener as (event: { canGoBack: boolean }) => void
      );
      return { remove: removeBackButton };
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
    removeBackButton,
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
    emitBackButton: (canGoBack) => {
      for (const listener of backButtonListeners) {
        listener({ canGoBack });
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
  clearOverlayBackStackForTests();
  useConnectivityStore.getState().reset();
  delete document.documentElement.dataset.platform;
  delete document.documentElement.dataset.trailMode;
  window.localStorage.clear();
  window.sessionStorage.clear();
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

  it("overlayBackStack dismisses registered handlers strictly in LIFO order", () => {
    const order: string[] = [];
    const unregisterA = registerOverlayBackHandler(() => order.push("sheet-a"));
    const unregisterB = registerOverlayBackHandler(() => order.push("sheet-b"));

    expect(getOpenOverlayCount()).toBe(2);
    expect(dismissTopOverlay()).toBe(true);
    expect(order).toEqual(["sheet-b"]);

    // Simulate Sheet B closing and unregistering itself.
    unregisterB();
    unregisterB();
    expect(getOpenOverlayCount()).toBe(1);

    expect(dismissTopOverlay()).toBe(true);
    expect(order).toEqual(["sheet-b", "sheet-a"]);

    unregisterA();
    expect(getOpenOverlayCount()).toBe(0);
    expect(dismissTopOverlay()).toBe(false);
  });

  it("hardware backButton dismisses topmost overlay without calling onHistoryBack", () => {
    const onHistoryBack = vi.fn<() => void>();
    const historyBackSpy = vi
      .spyOn(window.history, "back")
      .mockImplementation(() => {});
    const closeOverlay = vi.fn<() => void>();
    const harness = createMockNativeRuntime("android", true);

    registerOverlayBackHandler(closeOverlay);
    const dispose = initNativeBridge({
      runtime: harness.runtime,
      onHistoryBack,
      onSyncFlush: vi.fn(),
    });

    harness.emitBackButton(true);
    expect(closeOverlay).toHaveBeenCalledTimes(1);
    expect(onHistoryBack).not.toHaveBeenCalled();
    expect(historyBackSpy).not.toHaveBeenCalled();

    dispose();
  });

  it("hardware backButton navigates back when no overlay is open and cleans up on dispose", async () => {
    const onHistoryBack = vi.fn<() => void>();
    const historyBackSpy = vi
      .spyOn(window.history, "back")
      .mockImplementation(() => {});
    const harness = createMockNativeRuntime("android", true);

    const disposeCustom = initNativeBridge({
      runtime: harness.runtime,
      onHistoryBack,
      onSyncFlush: vi.fn(),
    });

    harness.emitBackButton(true);
    expect(onHistoryBack).toHaveBeenCalledTimes(1);
    expect(historyBackSpy).not.toHaveBeenCalled();

    disposeCustom();
    await flushMicrotasks();
    expect(harness.removeBackButton).toHaveBeenCalledTimes(1);

    harness.emitBackButton(true);
    expect(onHistoryBack).toHaveBeenCalledTimes(1);

    const fallbackHarness = createMockNativeRuntime("android", true);
    const disposeFallback = initNativeBridge({
      runtime: fallbackHarness.runtime,
      onSyncFlush: vi.fn(),
    });

    fallbackHarness.emitBackButton(false);
    expect(historyBackSpy).not.toHaveBeenCalled();

    fallbackHarness.emitBackButton(true);
    expect(historyBackSpy).toHaveBeenCalledTimes(1);

    disposeFallback();
  });

  it("registers and unregisters TactileBottomSheet on overlayBackStack cleanly", () => {
    const onOpenChange = vi.fn<(open: boolean) => void>();
    const { rerender, unmount } = render(
      createElement(TactileBottomSheet, {
        open: true,
        onOpenChange,
        title: "Permit Notes",
        children: createElement("p", null, "Carry non-Aadhaar ID"),
      })
    );

    expect(getOpenOverlayCount()).toBe(1);
    expect(dismissTopOverlay()).toBe(true);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);

    rerender(
      createElement(TactileBottomSheet, {
        open: false,
        onOpenChange,
        title: "Permit Notes",
        children: createElement("p", null, "Carry non-Aadhaar ID"),
      })
    );
    expect(getOpenOverlayCount()).toBe(0);

    rerender(
      createElement(TactileBottomSheet, {
        open: true,
        onOpenChange,
        title: "Locked Notice",
        dismissible: false,
        children: createElement("p", null, "Mandatory notice"),
      })
    );
    expect(getOpenOverlayCount()).toBe(0);

    unmount();
    expect(getOpenOverlayCount()).toBe(0);
  });

  it("savePdfToDevice returns web_fallback outside native runtime", async () => {
    const pdfBlob = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    const result = await savePdfToDevice(
      pdfBlob,
      "pothik-field-dossier-gangtok.pdf"
    );
    expect(result).toEqual({
      saved: false,
      method: "web_fallback",
    });
  });

  it("savePdfToDevice encodes PDF Blob to base64 and writes to DOCUMENTS on native Android", async () => {
    const writeFile = vi.fn<
      (options: {
        path: string;
        data: string;
        directory?: string;
        recursive?: boolean;
      }) => Promise<{ uri: string }>
    >(() =>
      Promise.resolve({
        uri: "file:///storage/emulated/0/Documents/pothik-field-dossier-gangtok.pdf",
      })
    );
    const runtime: CapacitorRuntimeLike = {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      Plugins: {
        Filesystem: { writeFile },
      },
    };

    const pdfBlob = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    const result = await savePdfToDevice(
      pdfBlob,
      "../../pothik-field-dossier-gangtok.pdf",
      runtime
    );

    expect(result).toEqual({
      saved: true,
      method: "native_filesystem",
      uri: "file:///storage/emulated/0/Documents/pothik-field-dossier-gangtok.pdf",
    });
    expect(writeFile).toHaveBeenCalledTimes(1);
    expect(writeFile).toHaveBeenCalledWith({
      path: "pothik-field-dossier-gangtok.pdf",
      data: "JVBERi0xLjQ=",
      directory: "DOCUMENTS",
      recursive: true,
    });
  });

  it("savePdfToDevice falls back to CACHE and shares when DOCUMENTS write fails", async () => {
    const share = vi.fn<
      (options: {
        title?: string;
        text?: string;
        url?: string;
        dialogTitle?: string;
      }) => Promise<void>
    >(() => Promise.resolve());
    const writeFile = vi
      .fn<
        (options: {
          path: string;
          data: string;
          directory?: string;
          recursive?: boolean;
        }) => Promise<{ uri: string }>
      >()
      .mockRejectedValueOnce(new Error("Documents unavailable"))
      .mockResolvedValueOnce({
        uri: "file:///data/user/0/in.pothik.travel/cache/dossier.pdf",
      });
    const runtime: CapacitorRuntimeLike = {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      Plugins: {
        Filesystem: { writeFile },
        Share: { share },
      },
    };

    const result = await savePdfToDevice(
      new Blob(["%PDF-1.4"], { type: "application/pdf" }),
      "dossier.pdf",
      runtime
    );

    expect(result).toEqual({
      saved: true,
      method: "native_filesystem",
      uri: "file:///data/user/0/in.pothik.travel/cache/dossier.pdf",
    });
    expect(writeFile).toHaveBeenNthCalledWith(2, {
      path: "dossier.pdf",
      data: "JVBERi0xLjQ=",
      directory: "CACHE",
      recursive: true,
    });
    expect(share).toHaveBeenCalledWith({
      title: "dossier.pdf",
      url: "file:///data/user/0/in.pothik.travel/cache/dossier.pdf",
    });
  });

  it("captureNativeGpsPosition normalizes coordinates and handles denial/timeout calmly", async () => {
    expect(await captureNativeGpsPosition()).toEqual({
      ok: false,
      reason: "not_native",
      userMessage: "",
    });

    const samplePosition: CapacitorGeolocationPositionLike = {
      coords: {
        latitude: 27.3314,
        longitude: 88.6138,
        accuracy: 11.6,
        altitude: 1650.4,
      },
      timestamp: 1_766_669_400_000,
    };
    const okRuntime: CapacitorRuntimeLike = {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      Plugins: {
        Geolocation: {
          requestPermissions: () => Promise.resolve({ location: "granted" }),
          getCurrentPosition: () => Promise.resolve(samplePosition),
        },
      },
    };
    expect(
      await captureNativeGpsPosition({ timeoutMs: 5000, runtime: okRuntime })
    ).toEqual({
      ok: true,
      lat: 27.3314,
      lng: 88.6138,
      accuracyM: 12,
      elevationM: 1650,
      timestamp: 1_766_669_400_000,
    });

    const deniedRuntime: CapacitorRuntimeLike = {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      Plugins: {
        Geolocation: {
          requestPermissions: () => Promise.resolve({ location: "denied" }),
          getCurrentPosition: vi.fn(),
        },
      },
    };
    const denied = await captureNativeGpsPosition({ runtime: deniedRuntime });
    expect(denied.ok).toBe(false);
    if (!denied.ok) {
      expect(denied.reason).toBe("permission_denied");
      expect(denied.userMessage).toContain("permission was declined");
    }

    const timeoutRuntime: CapacitorRuntimeLike = {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      Plugins: {
        Geolocation: {
          requestPermissions: () => Promise.resolve({ location: "granted" }),
          getCurrentPosition: () =>
            Promise.reject(new Error("Location timeout expired")),
        },
      },
    };
    const timedOut = await captureNativeGpsPosition({ runtime: timeoutRuntime });
    expect(timedOut.ok).toBe(false);
    if (!timedOut.ok) {
      expect(timedOut.reason).toBe("timeout");
    }
  });

  it("openExternalIntentUrl launches allowed schemes natively, rejects unsafe URLs, and stores zero VPA data", async () => {
    const openUrl = vi.fn<
      (options: { url: string }) => Promise<{ completed: boolean }>
    >(() => Promise.resolve({ completed: true }));
    const runtime: CapacitorRuntimeLike = {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      Plugins: {
        AppLauncher: { openUrl },
      },
    };

    const upiUrl = "upi://pay?pa=driver@okaxis&pn=Driver&am=450.00&cu=INR";
    expect(await openExternalIntentUrl(upiUrl)).toEqual({
      opened: false,
      method: "web_fallback",
    });

    expect(await openExternalIntentUrl(upiUrl, runtime)).toEqual({
      opened: true,
      method: "native_app_launcher",
    });
    expect(openUrl).toHaveBeenCalledWith({ url: upiUrl });

    expect(await openExternalIntentUrl("tel:112", runtime)).toEqual({
      opened: true,
      method: "native_app_launcher",
    });
    expect(await openExternalIntentUrl("sms:108?body=SOS", runtime)).toEqual({
      opened: true,
      method: "native_app_launcher",
    });
    expect(
      await openExternalIntentUrl("https://wa.me/?text=POTHIK", runtime)
    ).toEqual({
      opened: true,
      method: "native_app_launcher",
    });

    expect(await openExternalIntentUrl("javascript:alert(1)", runtime)).toEqual({
      opened: false,
      method: "web_fallback",
    });
    expect(await openExternalIntentUrl("file:///etc/passwd", runtime)).toEqual({
      opened: false,
      method: "web_fallback",
    });
    expect(await openExternalIntentUrl("data:text/html,hi", runtime)).toEqual({
      opened: false,
      method: "web_fallback",
    });
    expect(openUrl).toHaveBeenCalledTimes(4);

    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});
