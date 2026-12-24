import React, { useState } from "react";
import {
  UtensilsCrossed,
  Utensils,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  WifiOff,
  RefreshCw,
  CloudRain,
  X,
  Download,
  Trash2,
  Map as MapIcon,
  FileText,
  Printer,
  AlertCircle,
  Loader2,
} from "lucide-react";

export function VegMark({ className = "h-3.5 w-3.5" }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <rect
        x="1.2"
        y="1.2"
        width="13.6"
        height="13.6"
        rx="2"
        fill="#FFFFFF"
        stroke="#1B5E3F"
        strokeWidth="1.6"
      />
      <circle cx="8" cy="8" r="3.5" fill="#1B5E3F" />
    </svg>
  );
}

export function NonVegMark({ className = "h-3.5 w-3.5" }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <rect
        x="1.2"
        y="1.2"
        width="13.6"
        height="13.6"
        rx="2"
        fill="#FFFFFF"
        stroke="#B83227"
        strokeWidth="1.6"
      />
      <path d="M8 4L12 11.4H4L8 4Z" fill="#B83227" />
    </svg>
  );
}

export function DietBadge({ tag = "All", active = false }) {
  const key = String(tag || "").trim().toLowerCase();

  if (key === "veg" || key === "vegetarian") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors duration-200 ${
          active
            ? "border-[#1B5E3F] bg-[#1B5E3F]/8 font-semibold text-[#1B5E3F]"
            : "border-[#132625]/15 bg-[#F7F3EA]/75 font-medium text-[#132625] hover:border-[#1B5E3F]/50 hover:text-[#1B5E3F]"
        }`}
      >
        <VegMark className="h-3.5 w-3.5 shrink-0" />
        <span>Veg</span>
      </span>
    );
  }

  if (key === "non-veg" || key === "nonveg") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors duration-200 ${
          active
            ? "border-[#B83227] bg-[#B83227]/8 font-semibold text-[#B83227]"
            : "border-[#132625]/15 bg-[#F7F3EA]/75 font-medium text-[#132625] hover:border-[#B83227]/50 hover:text-[#B83227]"
        }`}
      >
        <NonVegMark className="h-3.5 w-3.5 shrink-0" />
        <span>Non-Veg</span>
      </span>
    );
  }

  if (key === "local") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors duration-200 ${
          active
            ? "border-[#9A5B0E] bg-[#C97A1B]/10 font-semibold text-[#9A5B0E]"
            : "border-[#132625]/15 bg-[#F7F3EA]/75 font-medium text-[#132625] hover:border-[#C97A1B]/60 hover:text-[#9A5B0E]"
        }`}
      >
        <UtensilsCrossed className="h-3.5 w-3.5 shrink-0 text-[#9A5B0E]" />
        <span>Local</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors duration-200 ${
        active
          ? "border-[#132625] bg-[#132625] font-semibold text-[#FBF9F4]"
          : "border-[#132625]/15 bg-white font-medium text-[#132625]/85 hover:border-[#132625]/30"
      }`}
    >
      <Utensils className="h-3.5 w-3.5 shrink-0" />
      <span>{tag || "All"}</span>
    </span>
  );
}

export function RushBadge({ level = "Moderate" }) {
  const key = String(level || "").toLowerCase();
  if (key.includes("low")) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1B5E3F]" aria-hidden="true" />
        <span>Low Rush</span>
      </span>
    );
  }
  if (key.includes("peak") || key.includes("high")) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B83227]" aria-hidden="true" />
        <span>Peak Rush</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C97A1B]" aria-hidden="true" />
      <span>Moderate Rush</span>
    </span>
  );
}

export function RiskBadge({ level = "Moderate" }) {
  const key = String(level || "").toLowerCase();
  if (key.includes("low")) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1B5E3F]" aria-hidden="true" />
        <span>Low Risk</span>
      </span>
    );
  }
  if (key.includes("high")) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B83227]" aria-hidden="true" />
        <span>High Risk</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#132625]">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C97A1B]" aria-hidden="true" />
      <span>Moderate Risk</span>
    </span>
  );
}

const CONSTRAINT_STATUS_META = {
  verified: {
    label: "Field Verified",
    Icon: ShieldCheck,
    pillClass: "border-[#1B5E3F]/30 bg-[#1B5E3F]/10 text-[#1B5E3F]",
    stripClass: "border-[#1B5E3F]/25 bg-[#FBF9F4]",
    headerTintClass: "bg-[#1B5E3F]/6",
    accentText: "text-[#1B5E3F]",
    dotClass: "bg-[#1B5E3F]",
  },
  advisory: {
    label: "Field Advisory",
    Icon: AlertTriangle,
    pillClass: "border-[#C97A1B]/40 bg-[#C97A1B]/12 text-[#9A5B10]",
    stripClass: "border-[#C97A1B]/35 bg-[#FBF9F4]",
    headerTintClass: "bg-[#C97A1B]/8",
    accentText: "text-[#9A5B10]",
    dotClass: "bg-[#C97A1B]",
  },
  violation: {
    label: "Schedule Alert",
    Icon: AlertOctagon,
    pillClass: "border-[#B83227]/35 bg-[#B83227]/10 text-[#B83227]",
    stripClass: "border-[#B83227]/30 bg-[#FBF9F4]",
    headerTintClass: "bg-[#B83227]/6",
    accentText: "text-[#B83227]",
    dotClass: "bg-[#B83227]",
  },
};

function getConstraintMeta(status) {
  const key = String(status || "verified").trim().toLowerCase();
  return CONSTRAINT_STATUS_META[key] || CONSTRAINT_STATUS_META.verified;
}

export function ConstraintStatusBadge({ report, compact = false }) {
  if (!report || typeof report !== "object") return null;

  const meta = getConstraintMeta(report.status);
  const StatusIcon = meta.Icon;
  const warnings = Array.isArray(report.warnings) ? report.warnings : [];
  const checkCount = Math.max(0, Number(report.rules_evaluated) || 0);
  const titleHint = Array.isArray(report.badges)
    ? report.badges.filter(Boolean).join(" · ")
    : meta.label;

  return (
    <span
      title={titleHint || meta.label}
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border font-semibold ${
        compact ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs"
      } ${meta.pillClass}`}
    >
      <StatusIcon className={compact ? "h-3 w-3 shrink-0" : "h-3.5 w-3.5 shrink-0"} aria-hidden="true" />
      <span className="truncate">{meta.label}</span>
      {compact && warnings.length > 0 && (
        <span className="font-mono-num shrink-0 opacity-85">
          · {warnings.length}
        </span>
      )}
      {compact && warnings.length === 0 && checkCount > 0 && (
        <span className="font-mono-num shrink-0 opacity-80">
          · {checkCount}
        </span>
      )}
    </span>
  );
}

export function FieldVerificationStrip({ report, onOpenDetails = null }) {
  const [expanded, setExpanded] = useState(false);

  if (!report || typeof report !== "object") return null;

  const meta = getConstraintMeta(report.status);
  const warnings = Array.isArray(report.warnings) ? report.warnings : [];
  const checksPassed = Array.isArray(report.checks_passed) ? report.checks_passed : [];
  const checkCount = Math.max(
    0,
    Number(report.rules_evaluated) || checksPassed.length + warnings.length
  );
  const adjust = report.auto_adjustments || {};
  const recDeparture = adjust.recommended_departure_hour || null;
  const stagingHub = adjust.suggested_staging_hub || null;
  const extraBufferMins = Math.max(0, Number(adjust.extra_buffer_mins) || 0);
  const hasAutoAdjust = Boolean(recDeparture || stagingHub || extraBufferMins > 0);
  const isVerified = String(report.status || "").toLowerCase() === "verified" && warnings.length === 0;

  function handleDetailsClick() {
    if (typeof onOpenDetails === "function") {
      onOpenDetails();
    } else {
      setExpanded((prev) => !prev);
    }
  }

  return (
    <section
      aria-label="Field verification summary"
      className={`overflow-x-clip rounded-xl border ${meta.stripClass}`}
    >
      {/* Header Row */}
      <div
        className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${meta.headerTintClass}`}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <ConstraintStatusBadge report={report} />
            {checkCount > 0 && (
              <span className="font-mono-num text-[11px] font-medium text-[#3B5250]">
                {checkCount} {checkCount === 1 ? "check" : "checks"} {isVerified ? "verified" : "reviewed"}
              </span>
            )}
          </div>
          {report.summary && (
            <p className="text-xs sm:text-sm font-medium leading-snug text-[#132625]">
              {report.summary}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleDetailsClick}
          aria-expanded={onOpenDetails ? undefined : expanded}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3.5 py-2 text-xs font-semibold text-[#132625] transition-colors hover:border-[#132625]/35 hover:bg-[#F1ECE1] sm:w-auto cursor-pointer"
        >
          <span>{onOpenDetails ? "Why / Details" : expanded ? "Hide details" : "Why / Details"}</span>
          {!onOpenDetails && (expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />)}
        </button>
      </div>

      {/* Verified Compact Confirmation Row */}
      {isVerified && checksPassed.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#1B5E3F]/15 px-4 py-2.5 text-xs text-[#3B5250]">
          {checksPassed.slice(0, 3).map((item, idx) => (
            <span key={`${item}-${idx}`} className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
              <span>{item}</span>
            </span>
          ))}
        </div>
      )}

      {/* Auto-Adjustment Guidance Line */}
      {hasAutoAdjust && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#132625]/10 bg-[#F1ECE1]/60 px-4 py-2 text-xs text-[#132625]">
          {recDeparture && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>
                Suggested start:{" "}
                <strong className="font-mono-num font-semibold">{recDeparture}</strong>
              </span>
            </span>
          )}
          {stagingHub && (
            <span className="inline-flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
              <span>
                Staging stop: <strong className="font-semibold">{stagingHub}</strong>
              </span>
            </span>
          )}
          {extraBufferMins > 0 && (
            <span className="font-mono-num inline-flex items-center rounded-md border border-[#132625]/12 bg-[#FBF9F4] px-2 py-0.5 text-[11px] font-semibold text-[#132625]">
              +{extraBufferMins}m buffer
            </span>
          )}
        </div>
      )}

      {/* Concise Stacked Warning Rows */}
      {warnings.length > 0 && (
        <div className="divide-y divide-[#132625]/10 border-t border-[#132625]/10">
          {warnings.map((warn, idx) => {
            const wMeta = getConstraintMeta(warn?.severity);
            const bufMins = Math.max(0, Number(warn?.time_buffer_mins) || 0);
            return (
              <div key={`${warn?.title || "warning"}-${idx}`} className="px-4 py-3 text-xs">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${wMeta.dotClass}`} aria-hidden="true" />
                    <span className={`font-display text-sm font-bold ${wMeta.accentText}`}>
                      {warn?.title}
                    </span>
                  </div>
                  {bufMins > 0 && (
                    <span className="font-mono-num shrink-0 rounded-md border border-[#132625]/12 bg-[#F1ECE1] px-2 py-0.5 text-[11px] font-semibold text-[#132625]">
                      +{bufMins}m buffer
                    </span>
                  )}
                </div>
                {expanded && warn?.reason && (
                  <p className="mt-1 pl-3.5 leading-relaxed text-[#3B5250]">
                    {warn.reason}
                  </p>
                )}
                {warn?.remediation && (
                  <p className="mt-1 pl-3.5 leading-relaxed text-[#132625]/85">
                    {warn.remediation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Inline Passed Checks when Expanded Without Drawer */}
      {!onOpenDetails && expanded && !isVerified && checksPassed.length > 0 && (
        <div className="border-t border-[#132625]/10 bg-[#F1ECE1]/45 px-4 py-2.5 text-xs">
          <div className="mb-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
            Verified Checks
          </div>
          <ul className="space-y-1 text-[#3B5250]">
            {checksPassed.map((item, idx) => (
              <li key={`${item}-${idx}`} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function formatSyncTime(isoString) {
  if (!isoString) return "";
  try {
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return "";
    return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function OfflineSyncStrip({
  isOnline = true,
  pendingCount = 0,
  rejectedCount = 0,
  isSyncing = false,
  lastSyncedAt = null,
  onSyncNow = null,
}) {
  const safePending = Math.max(0, Number(pendingCount) || 0);
  const safeRejected = Math.max(0, Number(rejectedCount) || 0);

  if (isOnline && safePending === 0 && safeRejected === 0 && !isSyncing) {
    return null;
  }

  const hasIssue = safeRejected > 0;
  const formattedTime = formatSyncTime(lastSyncedAt);
  const containerClass = hasIssue && isOnline && safePending === 0
    ? "border-[#B83227]/30 bg-[#FBF9F4]"
    : "border-[#C97A1B]/35 bg-[#F1ECE1]/75";

  const headline = !isOnline && safePending > 0
    ? `Offline — ${safePending} ${safePending === 1 ? "update" : "updates"} queued`
    : !isOnline
    ? "Offline — changes saved on device"
    : isSyncing
    ? safePending > 0
      ? `Syncing ${safePending} ${safePending === 1 ? "update" : "updates"}`
      : "Syncing room updates"
    : safePending > 0
    ? `${safePending} ${safePending === 1 ? "update" : "updates"} queued`
    : `${safeRejected} ${safeRejected === 1 ? "update" : "updates"} could not sync`;

  const secondaryNote = !isOnline
    ? "Saved on device. Will sync when signal returns."
    : safePending > 0
    ? "Ready to sync with your crew room."
    : "";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`overflow-x-clip rounded-xl border px-3.5 py-2.5 sm:px-4 ${containerClass}`}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-2.5">
          {!isOnline ? (
            <WifiOff
              className="mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10]"
              aria-hidden="true"
            />
          ) : hasIssue && safePending === 0 ? (
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#B83227]"
              aria-hidden="true"
            />
          ) : (
            <RefreshCw
              className={`mt-0.5 h-4 w-4 shrink-0 text-[#9A5B10] ${isSyncing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span
                className={`font-mono-num text-xs font-semibold ${
                  hasIssue && isOnline && safePending === 0
                    ? "text-[#B83227]"
                    : "text-[#132625]"
                }`}
              >
                {headline}
              </span>
              {formattedTime && (
                <span className="font-mono-num text-[11px] text-[#3B5250]">
                  Last synced {formattedTime}
                </span>
              )}
            </div>
            {secondaryNote && (
              <p className="mt-0.5 text-[11px] text-[#3B5250]">{secondaryNote}</p>
            )}
            {hasIssue && (safePending > 0 || !isOnline) && (
              <p className="font-mono-num mt-0.5 text-[11px] font-medium text-[#B83227]">
                {safeRejected} {safeRejected === 1 ? "update" : "updates"} could not sync
              </p>
            )}
          </div>
        </div>

        {isOnline && typeof onSyncNow === "function" && (safePending > 0 || isSyncing) && (
          <button
            type="button"
            onClick={onSyncNow}
            disabled={isSyncing}
            className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#132625]/20 bg-[#FBF9F4] px-3.5 py-2 text-xs font-semibold text-[#132625] transition-colors hover:border-[#1B5E3F] hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{isSyncing ? "Syncing..." : "Sync Now"}</span>
          </button>
        )}
      </div>
    </div>
  );
}

function formatProactiveDelta(amountInr, formatInr = null) {
  const num = Math.round(Number(amountInr) || 0);
  if (num <= 0) return "No extra cost";
  if (typeof formatInr === "function") {
    return `+${formatInr(num)} est.`;
  }
  return `+₹${num.toLocaleString("en-IN")} est.`;
}

function getProactiveTriggerMeta(trigger) {
  const code = String(trigger?.code || "");
  const actionType = String(trigger?.action_type || "");

  const Icon =
    code === "LANDSLIDE_WEATHER_RISK"
      ? CloudRain
      : code === "ETA_DUSK_DELAY"
      ? Clock
      : AlertTriangle;

  const actionLabel =
    actionType === "SWITCH_BYPASS"
      ? "Preview Bypass"
      : actionType === "SHIFT_DEPARTURE"
      ? "Preview Earlier Start"
      : actionType === "SWAP_VIEWPOINT"
      ? "Preview Window Shift"
      : "Preview Adjustment";

  const changeHeading =
    actionType === "SWITCH_BYPASS"
      ? "Proposed bypass"
      : actionType === "SHIFT_DEPARTURE"
      ? "Suggested departure"
      : actionType === "SWAP_VIEWPOINT"
      ? "Clearer viewing window"
      : "Proposed adjustment";

  const changeDetail =
    actionType === "SWITCH_BYPASS"
      ? trigger?.bypass_corridor || "Alternate open hill corridor"
      : actionType === "SHIFT_DEPARTURE"
      ? trigger?.recommended_departure_shift || "Earlier morning start"
      : actionType === "SWAP_VIEWPOINT"
      ? trigger?.suggested_window || "Midday daylight window"
      : trigger?.title || "Review updated schedule";

  return { Icon, actionLabel, changeHeading, changeDetail };
}

export function ProactiveAdvisoryBanner({
  report = null,
  isLoading = false,
  isOnline = true,
  activePreview = null,
  onSelectPreview = null,
  onConfirmPreview = null,
  onCancelPreview = null,
  onRefresh = null,
  onDismiss = null,
  isApplying = false,
  formatInr = null,
}) {
  if (!report) {
    if (!isOnline || !isLoading) return null;
    return (
      <section
        aria-label="Route weather and timing check"
        className="overflow-x-clip rounded-xl border border-[#132625]/12 bg-[#FBF9F4] px-4 py-2.5"
      >
        <div className="flex items-center gap-2 text-xs text-[#3B5250]">
          <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-[#1B5E3F]" aria-hidden="true" />
          <span>Checking weather and hill road timing...</span>
        </div>
      </section>
    );
  }

  const triggers = Array.isArray(report.triggers) ? report.triggers : [];
  const statusKey = String(report.status || "clear").trim().toLowerCase();
  const isClear = statusKey === "clear" || triggers.length === 0;
  const isAlert = statusKey === "alert";
  const checkedAt = report.checked_at_ist ? String(report.checked_at_ist) : "";
  const totalDeltaLabel = formatProactiveDelta(report.total_inr_delta_estimate, formatInr);

  if (isClear) {
    return (
      <section
        aria-label="Route weather and timing status"
        className="overflow-x-clip rounded-xl border border-[#1B5E3F]/25 bg-[#FBF9F4] px-3.5 py-2 sm:px-4"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1B5E3F]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Weather &amp; route timing clear</span>
            </span>
            {checkedAt && (
              <span className="font-mono-num text-[11px] text-[#3B5250]">
                {checkedAt}
              </span>
            )}
            {!isOnline && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#3B5250]">
                <WifiOff className="h-3 w-3 shrink-0 text-[#9A5B10]" aria-hidden="true" />
                <span>Live weather check pauses offline — showing last field check</span>
              </span>
            )}
          </div>

          {isOnline && typeof onRefresh === "function" && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3.5 py-2 text-xs font-semibold text-[#132625] transition-colors hover:border-[#1B5E3F] hover:bg-[#F1ECE1] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#1B5E3F] ${isLoading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{isLoading ? "Checking..." : "Recheck"}</span>
            </button>
          )}
        </div>
      </section>
    );
  }

  const cardBorderClass = isAlert ? "border-[#B83227]/30" : "border-[#C97A1B]/35";
  const headerTintClass = isAlert ? "bg-[#B83227]/6" : "bg-[#C97A1B]/8";
  const pillClass = isAlert
    ? "border-[#B83227]/35 bg-[#B83227]/10 text-[#B83227]"
    : "border-[#C97A1B]/40 bg-[#C97A1B]/12 text-[#9A5B10]";
  const HeaderIcon = isAlert
    ? AlertTriangle
    : triggers.some((t) => t?.code === "LANDSLIDE_WEATHER_RISK")
    ? CloudRain
    : Clock;
  const statusLabel = isAlert ? "Route Disruption Alert" : "Weather & Timing Advisory";

  return (
    <section
      aria-label="Proactive route weather and timing advisories"
      className={`overflow-x-clip rounded-xl border bg-[#FBF9F4] ${cardBorderClass}`}
    >
      {/* Header Row */}
      <div
        className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start sm:justify-between ${headerTintClass}`}
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${pillClass}`}
            >
              <HeaderIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{statusLabel}</span>
            </span>
            <span className="font-mono-num inline-flex items-center rounded-md border border-[#132625]/12 bg-[#FBF9F4] px-2 py-0.5 text-[11px] font-semibold text-[#132625]">
              {totalDeltaLabel}
            </span>
            {checkedAt && (
              <span className="font-mono-num text-[11px] text-[#3B5250]">
                {checkedAt}
              </span>
            )}
          </div>

          {report.summary && (
            <p className="text-xs sm:text-sm font-medium leading-snug text-[#132625]">
              {report.summary}
            </p>
          )}

          {!isOnline && (
            <p className="inline-flex items-center gap-1.5 text-[11px] text-[#3B5250]">
              <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#9A5B10]" aria-hidden="true" />
              <span>Live weather check pauses offline — showing last field check</span>
            </p>
          )}
        </div>

        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
          {isOnline && typeof onRefresh === "function" && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading || isApplying}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3 py-2 text-xs font-semibold text-[#132625] transition-colors hover:border-[#132625]/35 hover:bg-[#F1ECE1] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#C97A1B] ${isLoading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{isLoading ? "Checking..." : "Recheck"}</span>
            </button>
          )}
          {typeof onDismiss === "function" && (
            <button
              type="button"
              onClick={onDismiss}
              disabled={isApplying}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3 py-2 text-xs font-semibold text-[#3B5250] transition-colors hover:border-[#132625]/35 hover:bg-[#F1ECE1] hover:text-[#132625] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dismiss</span>
            </button>
          )}
        </div>
      </div>

      {/* Stacked Trigger Rows */}
      <div className="divide-y divide-[#132625]/10 border-t border-[#132625]/10">
        {triggers.map((trigger, idx) => {
          const isRowAlert = String(trigger?.severity || "").toLowerCase() === "alert";
          const rowAccentText = isRowAlert ? "text-[#B83227]" : "text-[#9A5B10]";
          const rowDotClass = isRowAlert ? "bg-[#B83227]" : "bg-[#C97A1B]";
          const { Icon: TriggerIcon, actionLabel, changeHeading, changeDetail } =
            getProactiveTriggerMeta(trigger);
          const bufferMins = Math.max(0, Number(trigger?.time_buffer_mins) || 0);
          const costLabel = formatProactiveDelta(trigger?.inr_delta_estimate, formatInr);
          const isPreviewOpen = Boolean(
            activePreview &&
              activePreview.code === trigger?.code &&
              activePreview.title === trigger?.title
          );

          return (
            <div key={`${trigger?.code || "trigger"}-${idx}`}>
              <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${rowDotClass}`}
                      aria-hidden="true"
                    />
                    <TriggerIcon className={`h-3.5 w-3.5 shrink-0 ${rowAccentText}`} aria-hidden="true" />
                    <h4 className={`font-display text-sm font-bold leading-snug ${rowAccentText}`}>
                      {trigger?.title}
                    </h4>
                  </div>

                  {trigger?.reason && (
                    <p className="pl-3.5 leading-relaxed text-[#3B5250]">
                      {trigger.reason}
                    </p>
                  )}

                  {trigger?.remediation && (
                    <p className="pl-3.5 leading-relaxed text-[#132625]/85">
                      {trigger.remediation}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pl-3.5 pt-1">
                    {trigger?.bypass_corridor && (
                      <span className="font-mono-num rounded-md border border-[#132625]/12 bg-[#F1ECE1] px-2 py-0.5 text-[11px] font-medium text-[#132625]">
                        Bypass: {trigger.bypass_corridor}
                      </span>
                    )}
                    {trigger?.suggested_window && (
                      <span className="font-mono-num rounded-md border border-[#132625]/12 bg-[#F1ECE1] px-2 py-0.5 text-[11px] font-medium text-[#132625]">
                        Window: {trigger.suggested_window}
                      </span>
                    )}
                    {trigger?.recommended_departure_shift && (
                      <span className="font-mono-num rounded-md border border-[#132625]/12 bg-[#F1ECE1] px-2 py-0.5 text-[11px] font-medium text-[#132625]">
                        Start: {trigger.recommended_departure_shift}
                      </span>
                    )}
                    {bufferMins > 0 && (
                      <span className="font-mono-num rounded-md border border-[#132625]/12 bg-[#F1ECE1] px-2 py-0.5 text-[11px] font-semibold text-[#132625]">
                        +{bufferMins}m buffer
                      </span>
                    )}
                    <span className="font-mono-num rounded-md border border-[#132625]/12 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#132625]">
                      {costLabel}
                    </span>
                  </div>
                </div>

                {typeof onSelectPreview === "function" && (
                  <button
                    type="button"
                    aria-expanded={isPreviewOpen}
                    disabled={isApplying}
                    onClick={() => {
                      if (isPreviewOpen && typeof onCancelPreview === "function") {
                        onCancelPreview();
                      } else {
                        onSelectPreview(trigger);
                      }
                    }}
                    className={`inline-flex min-h-[44px] w-full shrink-0 items-center justify-center rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto cursor-pointer ${
                      isPreviewOpen
                        ? "border-[#132625] bg-[#132625] text-[#FBF9F4]"
                        : "border-[#132625]/20 bg-white text-[#132625] hover:border-[#C97A1B] hover:bg-[#F1ECE1]"
                    }`}
                  >
                    {actionLabel}
                  </button>
                )}
              </div>

              {/* Inline Human-in-the-Loop Confirmation Preview */}
              {isPreviewOpen && (
                <div className="border-t border-[#132625]/15 bg-[#F1ECE1]/85 px-4 py-3.5 text-xs">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="font-display text-sm font-bold text-[#132625]">
                        Review this adjustment before applying
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <div className="rounded-lg border border-[#132625]/10 bg-[#FBF9F4] px-3 py-2">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#3B5250]">
                            {changeHeading}
                          </span>
                          <span className="mt-0.5 block font-medium text-[#132625]">
                            {changeDetail}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#132625]/10 bg-[#FBF9F4] px-3 py-2">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#3B5250]">
                            Time impact
                          </span>
                          <span className="font-mono-num mt-0.5 block font-semibold text-[#132625]">
                            {bufferMins > 0 ? `+${bufferMins}m buffer` : "No added transit time"}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#132625]/10 bg-[#FBF9F4] px-3 py-2">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#3B5250]">
                            Budget impact
                          </span>
                          <span className="font-mono-num mt-0.5 block font-semibold text-[#132625]">
                            {costLabel}
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#3B5250]">
                        Your itinerary, route, and budget stay unchanged until you confirm.
                      </p>
                    </div>

                    <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
                      <button
                        type="button"
                        disabled={isApplying}
                        onClick={() => onConfirmPreview?.(trigger)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#1B5E3F] px-4 py-2 text-xs font-semibold text-[#FBF9F4] transition-colors hover:bg-[#132625] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto cursor-pointer"
                      >
                        {isApplying ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isApplying ? "Applying..." : "Confirm & Apply"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isApplying}
                        onClick={() => onCancelPreview?.()}
                        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[#132625]/20 bg-[#FBF9F4] px-3.5 py-2 text-xs font-semibold text-[#132625] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto cursor-pointer"
                      >
                        Keep Current Plan
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function formatPackSize(estimatedKb) {
  const kb = Math.max(0, Math.round(Number(estimatedKb) || 0));
  if (kb >= 1024) {
    return `~${(kb / 1024).toFixed(1)} MB`;
  }
  return `~${kb} KB`;
}

function formatPackTimestamp(isoString) {
  if (!isoString) return "";
  try {
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return "";
    return dt.toLocaleString([], {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function OfflineMapPackCard({
  activePack = null,
  downloadedPack = null,
  allPacks = [],
  isOnline = true,
  downloadState = null,
  onDownload = null,
  onCancel = null,
  onRemove = null,
}) {
  const [showOtherPacks, setShowOtherPacks] = useState(false);

  const safeAllPacks = Array.isArray(allPacks) ? allPacks : [];
  const isDownloading = downloadState?.status === "downloading";
  const hasError =
    downloadState?.status === "error" &&
    Boolean(downloadState?.error) &&
    (!activePack || downloadState?.corridorId === activePack.corridor_id);

  if (!activePack && safeAllPacks.length === 0 && !isDownloading) {
    return null;
  }

  const otherPacks = safeAllPacks.filter(
    (pack) => pack && (!activePack || pack.corridor_id !== activePack.corridor_id)
  );

  const progressTotal = Math.max(0, Number(downloadState?.total) || 0);
  const progressDone = Math.max(0, Number(downloadState?.completed) || 0);
  const progressPct = Math.max(0, Math.min(100, Number(downloadState?.percent) || 0));
  const progressScale = progressPct / 100;
  const savedAtLabel = formatPackTimestamp(downloadedPack?.downloaded_at);

  return (
    <section
      aria-label="Offline map pack"
      className="overflow-x-clip rounded-xl border border-[#132625]/12 bg-[#FBF9F4]"
    >
      {isDownloading ? (
        <div className="space-y-3 px-4 py-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C97A1B]/40 bg-[#C97A1B]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#9A5B10]">
                  <Download className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Saving for hill dead zones</span>
                </span>
                <span className="font-mono-num text-[11px] font-semibold text-[#132625]">
                  {progressPct}%
                </span>
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold leading-snug text-[#132625]">
                Offline Map Pack · {downloadState?.label || activePack?.label || "Hill corridor"}
              </h3>
              <p className="font-mono-num text-[11px] text-[#3B5250]">
                {progressDone} of {progressTotal || activePack?.tile_count || 0} map tiles saved
              </p>
            </div>

            <button
              type="button"
              onClick={() => onCancel?.()}
              className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#B83227]/30 bg-[#FBF9F4] px-3.5 py-2 text-xs font-semibold text-[#B83227] transition-colors hover:border-[#B83227]/55 hover:bg-[#B83227]/6 sm:w-auto cursor-pointer"
            >
              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>

          <div
            role="progressbar"
            aria-label="Offline map download progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
            className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1ECE1]"
          >
            <div
              className="h-full w-full rounded-full bg-[#1B5E3F] transition-transform duration-150 ease-out"
              style={{
                transform: `scaleX(${progressScale})`,
                transformOrigin: "left",
              }}
            />
          </div>
        </div>
      ) : activePack && downloadedPack ? (
        <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1B5E3F]/30 bg-[#1B5E3F]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#1B5E3F]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Saved for hill dead zones</span>
              </span>
              <span className="font-mono-num text-[11px] font-medium text-[#3B5250]">
                {downloadedPack.tile_count} map tiles · {formatPackSize(downloadedPack.estimated_kb)}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h3 className="font-display text-sm sm:text-base font-bold leading-snug text-[#132625]">
                Offline Map Pack · {downloadedPack.label || activePack.label}
              </h3>
              {savedAtLabel && (
                <span className="font-mono-num text-[11px] text-[#3B5250]">
                  Saved {savedAtLabel}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onRemove?.(downloadedPack.corridor_id)}
            className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3.5 py-2 text-xs font-semibold text-[#3B5250] transition-colors hover:border-[#B83227]/40 hover:bg-[#B83227]/6 hover:text-[#B83227] sm:w-auto cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Remove Pack</span>
          </button>
        </div>
      ) : activePack ? (
        <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#132625]">
                <MapIcon className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
                <span className="font-display text-sm sm:text-base font-bold">
                  Offline Map Pack
                </span>
              </span>
              <span className="font-mono-num rounded-md border border-[#132625]/12 bg-[#F1ECE1] px-2 py-0.5 text-[11px] font-medium text-[#132625]">
                ~{activePack.tile_count} map tiles · {formatPackSize(activePack.estimated_kb)}
              </span>
            </div>
            <p className="text-xs text-[#3B5250]">
              {activePack.label} · Keep road maps readable where mobile signal drops.
            </p>
            {!isOnline && (
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#9A5B10]">
                <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Connect to the internet to save this corridor for offline use.</span>
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={!isOnline || typeof onDownload !== "function"}
            onClick={() => onDownload?.(activePack)}
            className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#132625] px-4 py-2 text-xs font-semibold text-[#FBF9F4] transition-colors hover:bg-[#1B5E3F] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
            <span>Save for Offline</span>
          </button>
        </div>
      ) : null}

      {hasError && !isDownloading && (
        <div
          role="alert"
          className="flex items-start gap-2 border-t border-[#B83227]/20 bg-[#B83227]/6 px-4 py-2.5 text-xs text-[#B83227]"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{downloadState.error}</span>
        </div>
      )}

      {otherPacks.length > 0 && (
        <div className="border-t border-[#132625]/10 bg-[#F1ECE1]/55">
          <button
            type="button"
            aria-expanded={showOtherPacks}
            onClick={() => setShowOtherPacks((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2 text-left text-xs font-semibold text-[#3B5250] transition-colors hover:text-[#132625] cursor-pointer"
          >
            <span className="font-mono-num">
              {otherPacks.length}{" "}
              {activePack
                ? `other saved ${otherPacks.length === 1 ? "corridor" : "corridors"}`
                : `saved ${otherPacks.length === 1 ? "corridor" : "corridors"}`}
            </span>
            {showOtherPacks ? (
              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {showOtherPacks && (
            <div className="divide-y divide-[#132625]/10 border-t border-[#132625]/10 bg-[#FBF9F4]">
              {otherPacks.map((pack) => {
                const ts = formatPackTimestamp(pack.downloaded_at);
                return (
                  <div
                    key={pack.corridor_id}
                    className="flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-[#132625]">
                        {pack.label}
                      </div>
                      <div className="font-mono-num text-[11px] text-[#3B5250]">
                        {pack.tile_count} map tiles · {formatPackSize(pack.estimated_kb)}
                        {ts ? ` · Saved ${ts}` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove?.(pack.corridor_id)}
                      className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3 py-1.5 text-xs font-semibold text-[#3B5250] transition-colors hover:border-[#B83227]/40 hover:bg-[#B83227]/6 hover:text-[#B83227] sm:w-auto cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function FieldDossierCard({
  destination = "",
  roomCode = null,
  isOnline = true,
  isExporting = false,
  lastExportedAt = null,
  errorMessage = "",
  onExportPdf = null,
  onPrintFallback = null,
  onDismissError = null,
}) {
  const [dismissedError, setDismissedError] = useState("");

  const cleanDest = String(destination || "").trim();
  const cleanRoom = String(roomCode || "").trim().toUpperCase();
  const hasActiveRoom = Boolean(cleanRoom && cleanRoom !== "LOCAL-DRAFT");
  const roomBadgeLabel = hasActiveRoom ? `Room ${cleanRoom}` : "Solo / Offline Brief";

  const exportedLabel = formatPackTimestamp(lastExportedAt) || (lastExportedAt ? String(lastExportedAt) : "");
  const visibleError =
    errorMessage && errorMessage !== dismissedError ? String(errorMessage) : "";

  function handlePrint() {
    if (typeof onPrintFallback === "function") {
      onPrintFallback();
    } else if (typeof window !== "undefined" && typeof window.print === "function") {
      window.print();
    }
  }

  function handleDismissError() {
    setDismissedError(String(errorMessage || ""));
    onDismissError?.();
  }

  return (
    <section
      aria-label="Printable Field Dossier"
      className="overflow-x-clip rounded-xl border border-[#132625]/12 bg-[#FBF9F4]"
    >
      <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-[#132625]">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
              <h3 className="font-display text-sm sm:text-base font-bold leading-snug">
                Printable Field Dossier
              </h3>
            </span>
            <span className="font-mono-num rounded-md border border-[#132625]/12 bg-[#F1ECE1] px-2 py-0.5 text-[11px] font-medium text-[#132625]">
              {roomBadgeLabel}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#3B5250]">
            Includes safety checks, landslide bypasses, crew ledger, and emergency numbers.
          </p>
        </div>

        <button
          type="button"
          disabled={!isOnline || !cleanDest || isExporting || typeof onExportPdf !== "function"}
          onClick={() => onExportPdf?.()}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#1B5E3F] px-4 py-2 text-xs font-semibold text-[#FBF9F4] transition-colors hover:bg-[#132625] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto cursor-pointer"
        >
          {isExporting ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{isExporting ? "Preparing PDF..." : "Download PDF"}</span>
        </button>
      </div>

      {!isOnline && (
        <div className="flex flex-col gap-2.5 border-t border-[#C97A1B]/30 bg-[#C97A1B]/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-medium text-[#9A5B10]">
            Connect briefly to generate the PDF, or print this screen offline.
          </p>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#C97A1B]/45 bg-[#FBF9F4] px-3.5 py-2 text-xs font-semibold text-[#9A5B10] transition-colors hover:border-[#9A5B10] hover:bg-white sm:w-auto cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Print Screen</span>
          </button>
        </div>
      )}

      {!isExporting && exportedLabel && !visibleError && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1B5E3F]/20 bg-[#1B5E3F]/6 px-4 py-2 text-xs text-[#1B5E3F]"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Dossier downloaded</span>
          </span>
          <span className="font-mono-num text-[11px] font-medium text-[#3B5250]">
            {exportedLabel}
          </span>
        </div>
      )}

      {visibleError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 border-t border-[#B83227]/25 bg-[#B83227]/6 px-4 py-2.5 text-xs text-[#B83227]"
        >
          <span className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{visibleError}</span>
          </span>
          <button
            type="button"
            onClick={handleDismissError}
            aria-label="Dismiss dossier error"
            className="-my-1 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#B83227] transition-colors hover:bg-[#B83227]/10 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
