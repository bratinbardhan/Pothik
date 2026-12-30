import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  LocateFixed,
  MapPin,
  X,
} from "lucide-react";
import {
  captureNativeGpsPosition,
  isNativeCapacitorApp,
} from "@/native/nativeBridge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";

export interface LiveLocationFix {
  lat: number;
  lng: number;
  accuracyM?: number;
}

export interface LiveLocationBarProps {
  onLocationFix?: (fix: LiveLocationFix) => void;
  onClear?: () => void;
  activeCorridorLabel?: string;
  nearestHubLabel?: string;
  className?: string;
}

type LocationErrorKind =
  | "permission_denied"
  | "timeout"
  | "unsupported"
  | "unavailable";

const GPS_TIMEOUT_MS = 8000;
const GPS_MAX_AGE_MS = 30_000;

function roundCoord(value: number): number {
  return Number(value.toFixed(5));
}

function formatCoordinates(lat: number, lng: number): string {
  const latHemisphere = lat >= 0 ? "N" : "S";
  const lngHemisphere = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(4)} ${latHemisphere}, ${Math.abs(lng).toFixed(4)} ${lngHemisphere}`;
}

function buildLocationFix(
  rawLat: number,
  rawLng: number,
  rawAccuracy: number | undefined
): LiveLocationFix | null {
  if (!Number.isFinite(rawLat) || !Number.isFinite(rawLng)) {
    return null;
  }
  const lat = roundCoord(rawLat);
  const lng = roundCoord(rawLng);
  if (
    typeof rawAccuracy === "number" &&
    Number.isFinite(rawAccuracy) &&
    rawAccuracy > 0
  ) {
    return { lat, lng, accuracyM: Math.round(rawAccuracy) };
  }
  return { lat, lng };
}

function mapFailureMessage(kind: LocationErrorKind): string {
  switch (kind) {
    case "permission_denied":
      return "Location permission was declined. Enable location access or keep browsing the corridor map.";
    case "timeout":
      return "Location lock timed out under tree cover or cloud. Try again with clear sky overhead.";
    case "unsupported":
      return "Live location is unavailable in this browser. The corridor map remains ready to browse.";
    case "unavailable":
      return "Could not get a location fix right now. The corridor map remains ready to browse.";
  }
}

function mapBrowserErrorKind(code: number | undefined): LocationErrorKind {
  if (code === 1) {
    return "permission_denied";
  }
  if (code === 3) {
    return "timeout";
  }
  return "unavailable";
}

export function LiveLocationBar({
  onLocationFix,
  onClear,
  activeCorridorLabel,
  nearestHubLabel,
  className,
}: LiveLocationBarProps) {
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const [fix, setFix] = useState<LiveLocationFix | null>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copiedTimerRef.current !== null) {
        clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
    };
  }, []);

  const clearCopiedTimer = useCallback(() => {
    if (copiedTimerRef.current !== null) {
      clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = null;
    }
  }, []);

  const commitFix = useCallback(
    (nextFix: LiveLocationFix) => {
      setFix(nextFix);
      setLocating(false);
      setNotice(null);
      setCopied(false);
      clearCopiedTimer();
      onLocationFix?.(nextFix);
    },
    [clearCopiedTimer, onLocationFix]
  );

  const handleLocate = useCallback(async () => {
    requestIdRef.current += 1;
    const activeRequestId = requestIdRef.current;

    setNotice(null);
    setLocating(true);
    setCopied(false);
    clearCopiedTimer();

    if (isNativeCapacitorApp()) {
      const nativeResult = await captureNativeGpsPosition({
        timeoutMs: GPS_TIMEOUT_MS,
      });
      if (!mountedRef.current || requestIdRef.current !== activeRequestId) {
        return;
      }
      if (nativeResult.ok) {
        const nextFix = buildLocationFix(
          nativeResult.lat,
          nativeResult.lng,
          nativeResult.accuracyM
        );
        if (nextFix) {
          commitFix(nextFix);
        } else {
          setLocating(false);
          setNotice(mapFailureMessage("unavailable"));
        }
        return;
      }
      if (nativeResult.reason !== "not_native") {
        setLocating(false);
        setNotice(mapFailureMessage(nativeResult.reason));
        return;
      }
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.geolocation ||
      typeof navigator.geolocation.getCurrentPosition !== "function"
    ) {
      setLocating(false);
      setNotice(mapFailureMessage("unsupported"));
      return;
    }

    try {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (!mountedRef.current || requestIdRef.current !== activeRequestId) {
            return;
          }
          const nextFix = buildLocationFix(
            position.coords.latitude,
            position.coords.longitude,
            position.coords.accuracy
          );
          if (nextFix) {
            commitFix(nextFix);
          } else {
            setLocating(false);
            setNotice(mapFailureMessage("unavailable"));
          }
        },
        (error) => {
          if (!mountedRef.current || requestIdRef.current !== activeRequestId) {
            return;
          }
          setLocating(false);
          setNotice(mapFailureMessage(mapBrowserErrorKind(error?.code)));
        },
        {
          enableHighAccuracy: true,
          timeout: GPS_TIMEOUT_MS,
          maximumAge: GPS_MAX_AGE_MS,
        }
      );
    } catch {
      if (!mountedRef.current || requestIdRef.current !== activeRequestId) {
        return;
      }
      setLocating(false);
      setNotice(mapFailureMessage("unavailable"));
    }
  }, [clearCopiedTimer, commitFix]);

  const handleClear = useCallback(() => {
    requestIdRef.current += 1;
    clearCopiedTimer();
    setLocating(false);
    setFix(null);
    setNotice(null);
    setCopied(false);
    onClear?.();
  }, [clearCopiedTimer, onClear]);

  const handleCopy = useCallback(async () => {
    if (!fix) {
      return;
    }
    const text = formatCoordinates(fix.lat, fix.lng);
    if (
      typeof navigator === "undefined" ||
      typeof navigator.clipboard?.writeText !== "function"
    ) {
      setNotice("Could not copy coordinates right now. Select them manually.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      if (!mountedRef.current) {
        return;
      }
      setCopied(true);
      setNotice(null);
      clearCopiedTimer();
      copiedTimerRef.current = setTimeout(() => {
        if (mountedRef.current) {
          setCopied(false);
        }
        copiedTimerRef.current = null;
      }, 2000);
    } catch {
      if (mountedRef.current) {
        setNotice("Could not copy coordinates right now. Select them manually.");
      }
    }
  }, [clearCopiedTimer, fix]);

  const surfaceClass = highContrast
    ? "border border-[#132625] bg-[#FFFFFF]"
    : trailMode
      ? "border border-[color:var(--pothik-hairline)] bg-[#FBF9F4]"
      : "border border-[color:var(--pothik-hairline)] bg-[#FBF9F4]/95 shadow-[var(--pothik-shadow-editorial)] backdrop-blur-xs";

  const noticeClass = highContrast
    ? "border border-[#132625] bg-[#FFFFFF] text-[#132625]"
    : "border border-[#C97A1B]/35 bg-[#FBF9F4] text-[#9A5B10]";

  const secondaryBtnClass = highContrast
    ? "border border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
    : "border border-[color:var(--pothik-hairline)] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]";

  const locateBtnClass = highContrast
    ? "border border-[#132625] bg-[#1B5E3F] text-[#FFFFFF] hover:bg-[#154B32]"
    : fix
      ? secondaryBtnClass
      : "border border-[#1B5E3F]/25 bg-[#1B5E3F] text-[#FBF9F4] hover:bg-[#154B32]";

  const formattedCoords = fix ? formatCoordinates(fix.lat, fix.lng) : null;

  return (
    <div
      data-testid="live-location-bar"
      className={cn("print-hidden w-full min-w-0", className)}
    >
      <div
        className={cn(
          "flex w-full min-w-0 items-center justify-between gap-2 rounded-2xl px-2 py-1 sm:rounded-full sm:px-3 sm:py-1.5",
          fix ? "flex-wrap sm:flex-nowrap" : "flex-nowrap",
          surfaceClass
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border sm:h-8 sm:w-8",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                : fix
                  ? "border-[#1B5E3F]/25 bg-[#1B5E3F]/10 text-[#1B5E3F]"
                  : "border-[color:var(--pothik-hairline)] bg-[#F1ECE1] text-[#3B5250]"
            )}
            aria-hidden="true"
          >
            <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>

          <div className="min-w-0 flex-1">
            {fix && formattedCoords ? (
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span
                  data-testid="live-location-coords"
                  className="font-mono-num select-all text-xs font-semibold text-[#132625]"
                >
                  {formattedCoords}
                </span>
                {typeof fix.accuracyM === "number" ? (
                  <span className="font-mono-num text-[11px] font-medium text-[#3B5250]">
                    {"\u00B1"}
                    {fix.accuracyM}m
                  </span>
                ) : null}
                {nearestHubLabel ? (
                  <span
                    data-testid="live-location-nearest-hub"
                    className="min-w-0 truncate text-xs text-[#3B5250]"
                  >
                    {nearestHubLabel}
                  </span>
                ) : null}
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-xs font-semibold text-[#132625]">
                  {locating ? "Checking location..." : "Current Position"}
                </span>
                <span className="hidden truncate text-xs text-[#3B5250] sm:inline">
                  {activeCorridorLabel
                    ? `Check distance along ${activeCorridorLabel}`
                    : "Check distance to nearest corridor hub"}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {fix && formattedCoords ? (
            <>
              <button
                type="button"
                data-testid="live-location-copy-btn"
                aria-label="Copy GPS coordinates"
                onClick={() => {
                  void handleCopy();
                }}
                className={cn(
                  "inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  secondaryBtnClass
                )}
              >
                {copied ? (
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                ) : (
                  <Copy
                    className="h-3.5 w-3.5 shrink-0 text-[#3B5250]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>

              <button
                type="button"
                data-testid="live-location-clear-btn"
                aria-label="Clear live location"
                onClick={handleClear}
                className={cn(
                  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  secondaryBtnClass
                )}
              >
                <X className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            </>
          ) : null}

          <button
            type="button"
            data-testid="live-locate-me-btn"
            disabled={locating}
            aria-label={fix ? "Refresh live location" : "Locate Me"}
            onClick={() => {
              void handleLocate();
            }}
            className={cn(
              "inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:px-3.5",
              locateBtnClass
            )}
          >
            {locating ? (
              <Loader2
                className="h-3.5 w-3.5 shrink-0 motion-safe:animate-spin"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            ) : (
              <LocateFixed
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
            <span>{locating ? "Locating..." : fix ? "Refresh" : "Locate Me"}</span>
          </button>
        </div>
      </div>

      {notice ? (
        <div
          role="status"
          data-testid="live-location-notice"
          className={cn(
            "mt-1.5 flex w-full min-w-0 items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs font-medium",
            noticeClass
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 leading-snug">
            <AlertCircle
              className="h-3.5 w-3.5 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="min-w-0">{notice}</span>
          </span>
          <button
            type="button"
            aria-label="Dismiss location notice"
            onClick={() => setNotice(null)}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#3B5250] transition-colors hover:bg-[#F1ECE1] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
