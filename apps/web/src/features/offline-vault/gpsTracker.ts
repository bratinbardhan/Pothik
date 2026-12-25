import {
  appendBreadcrumb,
  type GpsBreadcrumbRecord,
} from "@/sync/offlineStore";
import type { TraumaHospitalHub } from "./emergencyDirectory";

export interface GeolocationProvider {
  getCurrentPosition: (
    success: PositionCallback,
    error?: PositionErrorCallback,
    options?: PositionOptions
  ) => void;
}

export type GpsFailureReason =
  | "unsupported"
  | "permission_denied"
  | "timeout"
  | "unavailable";

export type GpsCaptureResult =
  | { readonly ok: true; readonly record: GpsBreadcrumbRecord }
  | {
      readonly ok: false;
      readonly reason: GpsFailureReason;
      readonly userMessage: string;
    };

export interface CaptureGpsOptions {
  geolocation?: GeolocationProvider | null;
  timeoutMs?: number;
}

export interface SosMessageInput {
  senderName: string;
  corridorLabel: string;
  roomCode: string | null;
  breadcrumb: GpsBreadcrumbRecord | null;
  nearestHospital?: {
    hospital: TraumaHospitalHub;
    distanceKm: number;
  } | null;
  customNote?: string;
}

function resolveGeolocationProvider(
  options?: CaptureGpsOptions
): GeolocationProvider | null {
  if (options && "geolocation" in options) {
    return options.geolocation ?? null;
  }
  if (
    typeof navigator !== "undefined" &&
    navigator.geolocation &&
    typeof navigator.geolocation.getCurrentPosition === "function"
  ) {
    return navigator.geolocation;
  }
  return null;
}

function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function mapFailureReason(errorCode: number | undefined): {
  reason: GpsFailureReason;
  userMessage: string;
} {
  if (errorCode === 1) {
    return {
      reason: "permission_denied",
      userMessage:
        "Location permission was denied. Enable GPS access or pin your nearest hub manually.",
    };
  }
  if (errorCode === 3) {
    return {
      reason: "timeout",
      userMessage:
        "GPS lock timed out under heavy cover or cloud. Try again in open sky or pin your nearest hub.",
    };
  }
  return {
    reason: "unavailable",
    userMessage:
      "Unable to obtain a live GPS fix right now. Pin your last known hub to arm SOS coordinates.",
  };
}

export async function captureAndStoreGpsFix(
  options?: CaptureGpsOptions
): Promise<GpsCaptureResult> {
  const hasCustomProvider = Boolean(options && "geolocation" in options);
  const isNative =
    !hasCustomProvider &&
    typeof window !== "undefined" &&
    Boolean(
      (
        window as Window & {
          Capacitor?: { isNativePlatform?: () => boolean };
        }
      ).Capacitor?.isNativePlatform?.()
    );

  if (isNative) {
    try {
      const { captureNativeGpsPosition } = await import("@/native/nativeBridge");
      const nativeRes = await captureNativeGpsPosition({
        ...(options?.timeoutMs !== undefined
          ? { timeoutMs: options.timeoutMs }
          : {}),
      });
      if (nativeRes.ok) {
        const lat = roundCoord(nativeRes.lat);
        const lng = roundCoord(nativeRes.lng);
        const accuracyM = Number.isFinite(nativeRes.accuracyM)
          ? Math.round(nativeRes.accuracyM)
          : null;
        const elevationM =
          typeof nativeRes.elevationM === "number" &&
          Number.isFinite(nativeRes.elevationM)
            ? Math.round(nativeRes.elevationM)
            : null;
        const recordedAt = Number.isFinite(nativeRes.timestamp)
          ? new Date(nativeRes.timestamp).toISOString()
          : new Date().toISOString();

        try {
          const retained = await appendBreadcrumb({
            lat,
            lng,
            accuracyM,
            elevationM,
            recordedAt,
          });
          const latest = retained[retained.length - 1] ?? {
            lat,
            lng,
            accuracyM,
            elevationM,
            recordedAt,
          };
          return { ok: true, record: latest };
        } catch {
          return {
            ok: true,
            record: { lat, lng, accuracyM, elevationM, recordedAt },
          };
        }
      }

      if (nativeRes.reason !== "not_native") {
        return {
          ok: false,
          reason: nativeRes.reason,
          userMessage: nativeRes.userMessage,
        };
      }
    } catch {
      // Fall through cleanly to browser geolocation fallback.
    }
  }

  const provider = resolveGeolocationProvider(options);
  if (!provider) {
    return {
      ok: false,
      reason: "unsupported",
      userMessage:
        "Location access is unavailable on this device. You can still pin your last known hub manually.",
    };
  }

  const timeoutMs =
    typeof options?.timeoutMs === "number" &&
    Number.isFinite(options.timeoutMs) &&
    options.timeoutMs > 0
      ? options.timeoutMs
      : 8000;

  return new Promise<GpsCaptureResult>((resolve) => {
    try {
      provider.getCurrentPosition(
        (position) => {
          const lat = roundCoord(position.coords.latitude);
          const lng = roundCoord(position.coords.longitude);
          const accuracyM = Number.isFinite(position.coords.accuracy)
            ? Math.round(position.coords.accuracy)
            : null;
          const elevationM =
            typeof position.coords.altitude === "number" &&
            Number.isFinite(position.coords.altitude)
              ? Math.round(position.coords.altitude)
              : null;
          const recordedAt = Number.isFinite(position.timestamp)
            ? new Date(position.timestamp).toISOString()
            : new Date().toISOString();

          void appendBreadcrumb({
            lat,
            lng,
            accuracyM,
            elevationM,
            recordedAt,
          })
            .then((retained) => {
              const latest = retained[retained.length - 1] ?? {
                lat,
                lng,
                accuracyM,
                elevationM,
                recordedAt,
              };
              resolve({ ok: true, record: latest });
            })
            .catch(() => {
              resolve({
                ok: true,
                record: { lat, lng, accuracyM, elevationM, recordedAt },
              });
            });
        },
        (error) => {
          const mapped = mapFailureReason(error?.code);
          resolve({
            ok: false,
            reason: mapped.reason,
            userMessage: mapped.userMessage,
          });
        },
        {
          enableHighAccuracy: true,
          timeout: timeoutMs,
          maximumAge: 30_000,
        }
      );
    } catch {
      resolve({
        ok: false,
        reason: "unavailable",
        userMessage:
          "Unable to obtain a live GPS fix right now. Pin your last known hub to arm SOS coordinates.",
      });
    }
  });
}

export async function recordManualHubBreadcrumb(
  _hubName: string,
  lat: number,
  lng: number,
  elevationM: number
): Promise<GpsBreadcrumbRecord> {
  const safePoint: Omit<GpsBreadcrumbRecord, "id"> = {
    lat: roundCoord(lat),
    lng: roundCoord(lng),
    accuracyM: null,
    elevationM: Number.isFinite(elevationM) ? Math.round(elevationM) : null,
    recordedAt: new Date().toISOString(),
  };

  const retained = await appendBreadcrumb(safePoint);
  return retained[retained.length - 1] ?? safePoint;
}

function sanitizeAsciiPart(raw: string): string {
  return raw
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildSosMessageText(input: SosMessageInput): string {
  const sender = sanitizeAsciiPart(input.senderName) || "Traveler";
  const corridor = sanitizeAsciiPart(input.corridorLabel) || "North Bengal / Sikkim";
  const parts: string[] = [
    "POTHIK SOS",
    `Traveler: ${sender}`,
    `Corridor: ${corridor}`,
  ];

  if (input.roomCode && input.roomCode.trim().length > 0) {
    parts.push(`Room: ${sanitizeAsciiPart(input.roomCode.toUpperCase())}`);
  }

  if (input.breadcrumb) {
    const coordPart = `${input.breadcrumb.lat.toFixed(4)}, ${input.breadcrumb.lng.toFixed(4)}`;
    const accuracyPart =
      typeof input.breadcrumb.accuracyM === "number"
        ? ` (+/-${Math.round(input.breadcrumb.accuracyM)}m)`
        : "";
    const elevationPart =
      typeof input.breadcrumb.elevationM === "number"
        ? ` Elev: ${Math.round(input.breadcrumb.elevationM)}m`
        : "";
    parts.push(`GPS: ${coordPart}${accuracyPart}${elevationPart}`);
    parts.push(`Time: ${sanitizeAsciiPart(input.breadcrumb.recordedAt)}`);
  } else {
    parts.push("GPS: Pending fix");
    parts.push(`Time: ${new Date().toISOString()}`);
  }

  if (input.nearestHospital) {
    const hospName = sanitizeAsciiPart(input.nearestHospital.hospital.name);
    parts.push(
      `Nearest Hospital: ${hospName} (~${input.nearestHospital.distanceKm.toFixed(1)} km)`
    );
  }

  const customNote = input.customNote ? sanitizeAsciiPart(input.customNote) : "";
  if (customNote.length > 0) {
    parts.push(`Note: ${customNote}`);
  }

  return parts.join(" | ");
}

export function buildSosSmsHref(
  messageText: string,
  recipientNumber?: string
): string {
  const cleanRecipient = (recipientNumber ?? "").replace(/[^0-9+]/g, "");
  return `sms:${cleanRecipient}?body=${encodeURIComponent(messageText)}`;
}

export function buildSosWhatsAppHref(messageText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(messageText)}`;
}
