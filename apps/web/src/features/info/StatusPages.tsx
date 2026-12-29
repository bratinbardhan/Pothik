import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  HelpCircle,
  Phone,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { isApiClientError, pothikApi } from "@/api/client";
import type { HealthResponse } from "@/api/types";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import { HILL_HELPLINES, InfoPageShell } from "./AboutHelpPages";

const HEALTH_TIMEOUT_MS = 6000;

type ServiceState =
  | "checking"
  | "operational"
  | "offline"
  | "unreachable"
  | "degraded";

function measureNowMs(): number {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }
  return Date.now();
}

function formatCheckedTimeIst(date: Date): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(date);
  } catch {
    return date.toTimeString().slice(0, 8);
  }
}

export function StatusPage() {
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const pendingOpsCount = useConnectivityStore(
    (state) => state.pendingOpsCount
  );
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);

  const [serviceState, setServiceState] = useState<ServiceState>(() =>
    isOnline ? "checking" : "offline"
  );
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [lastCheckedIst, setLastCheckedIst] = useState<string | null>(null);

  const activeControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  const runHealthCheck = useCallback(async () => {
    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    if (isMountedRef.current) {
      setServiceState("checking");
      setHttpStatus(null);
    }

    const startedAt = measureNowMs();

    try {
      const payload = await pothikApi.getHealth({
        signal: controller.signal,
        timeoutMs: HEALTH_TIMEOUT_MS,
      });

      if (controller.signal.aborted || !isMountedRef.current) {
        return;
      }

      const elapsedMs = Math.max(0, Math.round(measureNowMs() - startedAt));
      setHealth(payload);
      setLatencyMs(elapsedMs);
      setLastCheckedIst(formatCheckedTimeIst(new Date()));
      setServiceState(payload.status === "ok" ? "operational" : "degraded");
    } catch (err) {
      if (controller.signal.aborted || !isMountedRef.current) {
        return;
      }

      setHealth(null);
      setLatencyMs(null);
      setLastCheckedIst(formatCheckedTimeIst(new Date()));

      if (isApiClientError(err)) {
        if (err.code === "ABORTED") {
          return;
        }
        setHttpStatus(err.status);
        if (
          err.isOffline ||
          err.code === "OFFLINE" ||
          err.code === "TIMEOUT"
        ) {
          setServiceState(
            useConnectivityStore.getState().isOnline ? "unreachable" : "offline"
          );
          return;
        }
      }

      setServiceState("degraded");
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!isOnline) {
      activeControllerRef.current?.abort();
      setServiceState("offline");
      setHealth(null);
      setLatencyMs(null);
      setHttpStatus(null);
      return;
    }

    void runHealthCheck();
  }, [isOnline, runHealthCheck]);

  const borderClass = highContrast ? "border-[#132625]" : "border-[#E2DACB]";
  const allowSpin = !trailMode && !highContrast && !reduceMotion;

  const isChecking = serviceState === "checking";
  const isOperational = serviceState === "operational";
  const isOfflineView = serviceState === "offline";
  const isUnreachable = serviceState === "unreachable";
  const isDegraded = serviceState === "degraded";

  const statusHeadline = isOperational
    ? "Operational"
    : isChecking
      ? "Checking Service"
      : isOfflineView
        ? "Device Offline"
        : isUnreachable
          ? "Service Unreachable"
          : "Temporarily Degraded";

  const statusBody = isOperational
    ? "The cloud route service responded normally. Live corridor planning, weather checks, and Crew Room sync are available."
    : isChecking
      ? "Contacting the cloud route service to confirm current availability."
      : isOfflineView
        ? "Offline Vault and saved plans remain available; live route & weather checks resume when signal returns."
        : isUnreachable
          ? "The cloud route service did not respond in time. Saved plans and Offline Vault remain available while live checks pause."
          : "The cloud route service returned an unexpected status. Offline Vault, saved trip plans, and emergency helplines remain ready.";

  const statusAccentBorder = highContrast
    ? "border-s-[#132625]"
    : isOperational
      ? "border-s-[#1B5E3F]"
      : isDegraded
        ? "border-s-[#B83227]"
        : isOfflineView || isUnreachable
          ? "border-s-[#C97A1B]"
          : "border-s-[#E2DACB]";

  const statusIconColor = highContrast
    ? "text-[#132625]"
    : isOperational
      ? "text-[#1B5E3F]"
      : isDegraded
        ? "text-[#B83227]"
        : isOfflineView || isUnreachable
          ? "text-[#9A5B10]"
          : "text-[#3B5250]";

  const statusHeadingColor = highContrast
    ? "text-[#132625]"
    : isOperational
      ? "text-[#1B5E3F]"
      : isDegraded
        ? "text-[#B83227]"
        : isOfflineView || isUnreachable
          ? "text-[#9A5B10]"
          : "text-[#132625]";

  const featureCount =
    health && Array.isArray(health.features) ? health.features.length : 0;

  return (
    <InfoPageShell
      testId="info-status-page"
      eyebrow="Service Status"
      title="Cloud Route Service & Offline Readiness"
      subtitle="Live availability reported directly by Pothik's route service alongside your device's current signal state. Zero simulated metrics."
      readTime="Live check"
    >
      {/* Primary live status plate — zero pulsing dots */}
      <section aria-labelledby="service-status-heading" className="space-y-4">
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "rounded-2xl border border-s-[3px] p-5 sm:p-6",
            borderClass,
            statusAccentBorder,
            highContrast ? "bg-[#FFFFFF]" : "bg-[#FBF9F4]"
          )}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-3.5">
              <span
                className={cn(
                  "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-[#FFFFFF]",
                  borderClass,
                  statusIconColor
                )}
              >
                {isOperational ? (
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                ) : isChecking ? (
                  <RefreshCw
                    className={cn(
                      "h-5 w-5",
                      allowSpin && "motion-safe:animate-spin"
                    )}
                    aria-hidden="true"
                  />
                ) : isDegraded ? (
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-5 w-5" aria-hidden="true" />
                )}
              </span>

              <div className="min-w-0">
                <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9A5B10]">
                  Cloud Route Service
                </p>
                <h2
                  id="service-status-heading"
                  className={cn(
                    "font-display mt-0.5 text-2xl font-bold leading-snug",
                    statusHeadingColor
                  )}
                >
                  {statusHeadline}
                </h2>
                <p className="mt-1.5 max-w-[68ch] text-sm leading-relaxed text-[#3B5250]">
                  {statusBody}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                void runHealthCheck();
              }}
              disabled={isChecking}
              className={cn(
                "inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-full border px-4 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] disabled:opacity-60",
                highContrast
                  ? "border-[#132625] bg-[#132625] text-[#FFFFFF]"
                  : "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4] hover:bg-[#132625]"
              )}
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  isChecking && allowSpin && "motion-safe:animate-spin"
                )}
                aria-hidden="true"
              />
              <span>Recheck Status</span>
            </button>
          </div>

          {pendingOpsCount > 0 ? (
            <div
              className={cn(
                "mt-4 border-t pt-3.5 text-xs text-[#132625]",
                borderClass
              )}
            >
              <span className="font-mono-num font-bold text-[#9A5B10]">
                {pendingOpsCount}
              </span>{" "}
              {pendingOpsCount === 1
                ? "saved change queued to sync when connected."
                : "saved changes queued to sync when connected."}
            </div>
          ) : null}
        </div>

        {/* Real measured telemetry grid — strictly values returned by /api/health or measured */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div
            className={cn(
              "rounded-2xl border p-4",
              borderClass,
              highContrast ? "bg-[#FFFFFF]" : "bg-[#F1ECE1]"
            )}
          >
            <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
              Device Signal
            </p>
            <p className="font-mono-num mt-1.5 text-lg font-bold text-[#132625]">
              {isOnline ? "Online" : "Offline"}
            </p>
          </div>

          <div
            className={cn(
              "rounded-2xl border p-4",
              borderClass,
              highContrast ? "bg-[#FFFFFF]" : "bg-[#F1ECE1]"
            )}
          >
            <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
              Response Time
            </p>
            <p className="font-mono-num mt-1.5 text-lg font-bold text-[#132625]">
              {latencyMs !== null ? `${latencyMs} ms` : "—"}
            </p>
          </div>

          <div
            className={cn(
              "rounded-2xl border p-4",
              borderClass,
              highContrast ? "bg-[#FFFFFF]" : "bg-[#F1ECE1]"
            )}
          >
            <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
              Service Version
            </p>
            <p className="font-mono-num mt-1.5 text-lg font-bold text-[#132625]">
              {health?.version ? `v${health.version}` : "—"}
            </p>
          </div>

          <div
            className={cn(
              "rounded-2xl border p-4",
              borderClass,
              highContrast ? "bg-[#FFFFFF]" : "bg-[#F1ECE1]"
            )}
          >
            <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
              Last Checked
            </p>
            <p className="font-mono-num mt-1.5 text-lg font-bold text-[#132625]">
              {lastCheckedIst ? `${lastCheckedIst} IST` : "—"}
            </p>
          </div>
        </div>

        {/* Additional verified facts returned by /api/health */}
        {health || httpStatus !== null ? (
          <div
            className={cn(
              "divide-y rounded-2xl border",
              highContrast
                ? "divide-[#132625] border-[#132625] bg-[#FFFFFF]"
                : "divide-[#E2DACB] border-[#E2DACB] bg-[#FFFFFF]"
            )}
          >
            {health ? (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                <span className="font-semibold text-[#3B5250]">
                  Service Identifier
                </span>
                <span className="font-mono-num font-semibold text-[#132625]">
                  {health.service}
                </span>
              </div>
            ) : null}

            {health ? (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                <span className="font-semibold text-[#3B5250]">
                  Reported State
                </span>
                <span
                  className={cn(
                    "font-mono-num font-semibold",
                    health.status === "ok"
                      ? highContrast
                        ? "text-[#132625]"
                        : "text-[#1B5E3F]"
                      : "text-[#B83227]"
                  )}
                >
                  {health.status}
                </span>
              </div>
            ) : null}

            {health &&
            typeof health.seed_destinations === "number" &&
            health.seed_destinations > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                <span className="font-semibold text-[#3B5250]">
                  Regional Destinations Indexed
                </span>
                <span className="font-mono-num font-semibold text-[#132625]">
                  {health.seed_destinations}
                </span>
              </div>
            ) : null}

            {featureCount > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                <span className="font-semibold text-[#3B5250]">
                  Active Capabilities
                </span>
                <span className="font-mono-num font-semibold text-[#132625]">
                  {featureCount}
                </span>
              </div>
            ) : null}

            {httpStatus !== null ? (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                <span className="font-semibold text-[#3B5250]">
                  HTTP Status
                </span>
                <span className="font-mono-num font-semibold text-[#B83227]">
                  {httpStatus}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Calm guidance & direct offline / helpline links */}
      <section
        className={cn("space-y-4 border-t pt-7", borderClass)}
      >
        <div>
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9A5B10]">
            Always Ready
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold leading-snug text-[#132625]">
            Offline Tools &amp; Hill Helplines
          </h2>
          <p className="mt-1.5 max-w-[72ch] text-sm leading-relaxed text-[#3B5250]">
            Even when hill towers drop out or the cloud route service pauses, your saved plans in Offline Vault and regional emergency phone numbers stay reachable directly on your device.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 print-hidden">
          <Link
            to="/vault"
            className={cn(
              "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              borderClass,
              highContrast
                ? "bg-[#FFFFFF]"
                : "bg-[#F1ECE1] hover:border-[#1B5E3F] hover:bg-[#FFFFFF]"
            )}
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
            <span>Open Offline Vault</span>
          </Link>
          <Link
            to="/plan"
            className={cn(
              "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              borderClass,
              highContrast
                ? "bg-[#FFFFFF]"
                : "bg-[#F1ECE1] hover:border-[#1B5E3F] hover:bg-[#FFFFFF]"
            )}
          >
            <Compass className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
            <span>Trip Studio</span>
          </Link>
          <Link
            to="/help"
            className={cn(
              "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              borderClass,
              highContrast
                ? "bg-[#FFFFFF]"
                : "bg-[#F1ECE1] hover:border-[#1B5E3F] hover:bg-[#FFFFFF]"
            )}
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
            <span>Help &amp; Permits</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {HILL_HELPLINES.map((item) => (
            <a
              key={item.label}
              href={`tel:${item.number.replace(/[^0-9+]/g, "")}`}
              className={cn(
                "flex min-h-[48px] items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                borderClass,
                highContrast
                  ? "bg-[#FFFFFF]"
                  : "bg-[#FBF9F4] hover:border-[#1B5E3F]"
              )}
            >
              <span className="inline-flex min-w-0 items-center gap-2 font-semibold text-[#132625]">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#9A5B10]" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="font-mono-num shrink-0 font-bold text-[#1B5E3F]">
                {item.number}
              </span>
            </a>
          ))}
        </div>
      </section>
    </InfoPageShell>
  );
}
