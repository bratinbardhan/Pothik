export type HapticImpactStyle = "LIGHT" | "MEDIUM" | "HEAVY";
export type HapticNotificationType = "SUCCESS" | "WARNING" | "ERROR";

export interface HapticsDriver {
  impact: (options: { style: HapticImpactStyle }) => Promise<void> | void;
  notification: (options: {
    type: HapticNotificationType;
  }) => Promise<void> | void;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    Haptics?: Partial<HapticsDriver>;
  };
}

let customDriver: HapticsDriver | null = null;

/**
 * Allows Phase 8A nativeBridge.ts to plug in @capacitor/haptics cleanly
 * without forcing apps/web to bundle Capacitor native packages before Phase 8.
 */
export function registerHapticsDriver(driver: HapticsDriver | null): void {
  customDriver = driver;
}

function isTrailModeQuiet(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return document.documentElement.dataset.trailMode === "true";
}

function resolveRuntimeDriver(): Partial<HapticsDriver> | null {
  if (customDriver) {
    return customDriver;
  }
  if (typeof window === "undefined") {
    return null;
  }
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  if (!cap) {
    return null;
  }
  if (typeof cap.isNativePlatform === "function" && !cap.isNativePlatform()) {
    return null;
  }
  return cap.Plugins?.Haptics ?? null;
}

export function isNativeHapticsAvailable(): boolean {
  return resolveRuntimeDriver() !== null;
}

export async function triggerLightTick(): Promise<boolean> {
  if (isTrailModeQuiet()) {
    return false;
  }
  const driver = resolveRuntimeDriver();
  if (!driver?.impact) {
    return false;
  }
  try {
    await driver.impact({ style: "LIGHT" });
    return true;
  } catch {
    return false;
  }
}

export async function triggerSuccessPulse(): Promise<boolean> {
  if (isTrailModeQuiet()) {
    return false;
  }
  const driver = resolveRuntimeDriver();
  if (!driver?.notification) {
    return false;
  }
  try {
    await driver.notification({ type: "SUCCESS" });
    return true;
  } catch {
    return false;
  }
}

export async function triggerWarningPulse(): Promise<boolean> {
  const driver = resolveRuntimeDriver();
  if (!driver?.notification) {
    return false;
  }
  try {
    await driver.notification({ type: "WARNING" });
    return true;
  } catch {
    return false;
  }
}
