import { useMemo, useState } from "react";
import {
  Copy,
  Hospital,
  LocateFixed,
  MapPin,
  MessageSquare,
  PhoneCall,
  Radio,
  Trash2,
} from "lucide-react";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import {
  triggerLightTick,
  triggerWarningPulse,
} from "@/design-system/haptics";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import { cn } from "@/utils/cn";
import {
  clearBreadcrumbs,
  listBreadcrumbs,
  MAX_GPS_BREADCRUMBS,
  type GpsBreadcrumbRecord,
} from "@/sync/offlineStore";
import { enqueueRoomOp, flushRoomOps } from "@/sync/syncEngine";
import {
  EMERGENCY_HELPLINES,
  findNearestTraumaHospital,
  resolveOriginHubReference,
  TRAUMA_HOSPITAL_HUBS,
} from "./emergencyDirectory";
import {
  buildSosMessageText,
  buildSosSmsHref,
  buildSosWhatsAppHref,
  captureAndStoreGpsFix,
  recordManualHubBreadcrumb,
} from "./gpsTracker";

export interface EmergencySosPanelProps {
  breadcrumbs: GpsBreadcrumbRecord[];
  onBreadcrumbsChange: (next: GpsBreadcrumbRecord[]) => void;
}

export function EmergencySosPanel({
  breadcrumbs,
  onBreadcrumbsChange,
}: EmergencySosPanelProps) {
  const origin = useTripStore((state) => state.origin);
  const destination = useTripStore((state) => state.destination);
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const roomCode = useRoomStore((state) => state.roomCode);
  const guestName = useRoomStore((state) => state.guestName);

  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [gpsFeedback, setGpsFeedback] = useState<string | null>(null);
  const [sosNote, setSosNote] = useState<string>("");
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [crewSosStatus, setCrewSosStatus] = useState<string | null>(null);
  const [isSendingCrewSos, setIsSendingCrewSos] = useState<boolean>(false);

  const latestBreadcrumb =
    breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1] ?? null : null;

  const nearestHospital = useMemo(() => {
    if (!latestBreadcrumb) {
      return null;
    }
    return findNearestTraumaHospital(latestBreadcrumb.lat, latestBreadcrumb.lng);
  }, [latestBreadcrumb]);

  const corridorLabel = `${origin} to ${destination}`;
  const senderName = guestName.trim() || "Traveler";

  const sosMessageText = useMemo(
    () =>
      buildSosMessageText({
        senderName,
        corridorLabel,
        roomCode,
        breadcrumb: latestBreadcrumb,
        nearestHospital,
        customNote: sosNote,
      }),
    [senderName, corridorLabel, roomCode, latestBreadcrumb, nearestHospital, sosNote]
  );

  const smsHref = useMemo(() => buildSosSmsHref(sosMessageText), [sosMessageText]);
  const whatsappHref = useMemo(
    () => buildSosWhatsAppHref(sosMessageText),
    [sosMessageText]
  );

  const recentTrail = useMemo(
    () => [...breadcrumbs].slice(-3).reverse(),
    [breadcrumbs]
  );

  const handleCaptureGps = async (): Promise<void> => {
    void triggerLightTick();
    setIsCapturing(true);
    setGpsFeedback(null);
    try {
      const result = await captureAndStoreGpsFix();
      if (result.ok) {
        const refreshed = await listBreadcrumbs();
        onBreadcrumbsChange(refreshed);
        setGpsFeedback("Live GPS position saved to your trail.");
      } else {
        setGpsFeedback(result.userMessage);
      }
    } finally {
      setIsCapturing(false);
    }
  };

  const handlePinOriginHub = async (): Promise<void> => {
    void triggerLightTick();
    const hub = resolveOriginHubReference(origin);
    await recordManualHubBreadcrumb(
      hub.label,
      hub.lat,
      hub.lng,
      hub.elevationM
    );
    const refreshed = await listBreadcrumbs();
    onBreadcrumbsChange(refreshed);
    setGpsFeedback(`Pinned reference hub: ${hub.label}.`);
  };

  const handleClearTrail = async (): Promise<void> => {
    void triggerLightTick();
    await clearBreadcrumbs();
    onBreadcrumbsChange([]);
    setGpsFeedback("Saved location trail cleared.");
  };

  const handleCopySos = async (): Promise<void> => {
    void triggerWarningPulse();
    setCopyFeedback(null);
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
      ) {
        await navigator.clipboard.writeText(sosMessageText);
        setCopyFeedback("SOS coordinates copied");
      } else {
        setCopyFeedback("Select and copy the SOS message above.");
      }
    } catch {
      setCopyFeedback("Select and copy the SOS message above.");
    }
  };

  const handleBroadcastCrewSos = async (): Promise<void> => {
    if (!roomCode || isSendingCrewSos) {
      return;
    }
    void triggerWarningPulse();
    setIsSendingCrewSos(true);
    setCrewSosStatus(null);
    try {
      const coords =
        latestBreadcrumb ?? resolveOriginHubReference(origin);
      await enqueueRoomOp({
        roomCode,
        opType: "SOS_OFFLINE_PING",
        payload: {
          sender: senderName,
          member_name: senderName,
          lat: coords.lat,
          lng: coords.lng,
          accuracy_m: latestBreadcrumb?.accuracyM ?? 0,
          elevation_m:
            latestBreadcrumb?.elevationM ??
            resolveOriginHubReference(origin).elevationM,
          corridor: corridorLabel,
          note: sosNote.trim() || "Emergency assistance requested",
          recorded_at: latestBreadcrumb?.recordedAt ?? new Date().toISOString(),
        },
      });

      if (isOnline) {
        void flushRoomOps(roomCode);
        setCrewSosStatus(`Crew SOS ping dispatched to ${roomCode}`);
      } else {
        setCrewSosStatus(`Crew SOS ping queued for ${roomCode}`);
      }
    } catch {
      setCrewSosStatus("Could not queue crew SOS ping right now.");
    } finally {
      setIsSendingCrewSos(false);
    }
  };

  const plateClass = highContrast
    ? "rounded-xl border border-[#132625] bg-[#FFFFFF]"
    : "rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/65";

  const dividerClass = highContrast
    ? "border-[#132625]"
    : "border-[color:var(--pothik-hairline)]";

  return (
    <EditorialCard
      tone="canvas"
      padding="md"
      data-testid="emergency-sos-panel"
      className={cn(
        "space-y-5",
        highContrast
          ? "border-2 border-[#132625] bg-[#FFFFFF] shadow-none"
          : trailMode
            ? "border border-[color:var(--pothik-hairline)] border-l-[3px] border-l-[#B83227] bg-[var(--pothik-surface)] shadow-none"
            : "border-l-[3px] border-l-[#B83227]"
      )}
    >
      <SectionHeader
        as="h2"
        eyebrow="Emergency Safety Desk"
        title="GPS SOS & Rolling Location Trail"
        subtitle="Capture coordinates, locate the nearest regional hospital, and prepare 112 or SMS dispatch even without data signal."
        action={
          <StatusBadge tone="alert" mono size="sm">
            {`${breadcrumbs.length} / ${MAX_GPS_BREADCRUMBS} breadcrumbs saved`}
          </StatusBadge>
        }
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div
          data-testid="latest-gps-position"
          className={cn("min-w-0 space-y-2 p-3.5", plateClass)}
        >
          <div className="flex items-center gap-2">
            <MapPin
              className="h-4 w-4 shrink-0 text-[#B83227]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h3 className="font-display text-sm font-semibold text-[#132625]">
              Latest Saved Position
            </h3>
          </div>

          {latestBreadcrumb ? (
            <div className="space-y-1">
              <p className="font-mono-num text-base font-semibold text-[#132625]">
                {`${latestBreadcrumb.lat.toFixed(5)}, ${latestBreadcrumb.lng.toFixed(5)}`}
              </p>
              <p className="font-mono-num text-xs text-[#3B5250]">
                {[
                  typeof latestBreadcrumb.accuracyM === "number"
                    ? `Accuracy +/-${latestBreadcrumb.accuracyM}m`
                    : "Hub reference",
                  typeof latestBreadcrumb.elevationM === "number"
                    ? `Elev ${latestBreadcrumb.elevationM}m`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p className="font-mono-num text-xs text-[#3B5250]">
                {latestBreadcrumb.recordedAt}
              </p>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-[#3B5250]">
              No location saved yet. Capture a live GPS fix or pin your active
              origin hub to arm SOS coordinates.
            </p>
          )}
        </div>

        <div
          data-testid="nearest-hospital-card"
          className={cn("min-w-0 space-y-2 p-3.5", plateClass)}
        >
          <div className="flex items-center gap-2">
            <Hospital
              className="h-4 w-4 shrink-0 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h3 className="font-display text-sm font-semibold text-[#132625]">
              Nearest Verified Hospital
            </h3>
          </div>

          {nearestHospital ? (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#132625]">
                {nearestHospital.hospital.name}
              </p>
              <p className="font-mono-num text-xs font-medium text-[#1B5E3F]">
                {`${nearestHospital.hospital.town}, ${nearestHospital.hospital.state} · ~${nearestHospital.distanceKm.toFixed(1)} km`}
              </p>
              <p className="text-xs leading-relaxed text-[#3B5250]">
                {nearestHospital.hospital.note}
              </p>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-[#3B5250]">
              Save a GPS fix or hub pin to calculate straight-line distance to
              the nearest emergency hospital.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <ActionButton
          variant="secondary"
          data-testid="capture-gps-btn"
          loading={isCapturing}
          loadingLabel="Locating..."
          onClick={() => {
            void handleCaptureGps();
          }}
          leftIcon={<LocateFixed className="h-4 w-4" strokeWidth={1.75} />}
        >
          Capture Live GPS Fix
        </ActionButton>

        <ActionButton
          variant="ghost"
          onClick={() => {
            void handlePinOriginHub();
          }}
          className={cn(
            "border bg-[var(--pothik-surface)]",
            highContrast
              ? "border-[#132625]"
              : "border-[color:var(--pothik-hairline)]"
          )}
        >
          Pin Active Origin Hub
        </ActionButton>

        {breadcrumbs.length > 0 ? (
          <ActionButton
            variant="ghost"
            onClick={() => {
              void handleClearTrail();
            }}
            leftIcon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />}
          >
            Clear Trail
          </ActionButton>
        ) : null}
      </div>

      {gpsFeedback ? (
        <p role="status" className="text-xs font-medium text-[#132625]">
          {gpsFeedback}
        </p>
      ) : null}

      {recentTrail.length > 0 ? (
        <div className={cn("space-y-1.5 p-3", plateClass)}>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#3B5250]">
            Recent Location Trail (Last 3 of 50 Max)
          </p>
          <ul className="space-y-1">
            {recentTrail.map((point, index) => (
              <li
                key={`${point.id ?? index}-${point.recordedAt}`}
                className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-xs text-[#132625]"
              >
                <span>{`${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`}</span>
                <span className="text-[#3B5250]">{point.recordedAt}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className={cn("space-y-2 border-t pt-4", dividerClass)}>
        <label
          htmlFor="sos-custom-note"
          className="block text-xs font-medium text-[#132625]"
        >
          Optional SOS Status Note
        </label>
        <input
          id="sos-custom-note"
          type="text"
          value={sosNote}
          onChange={(event) => setSosNote(event.target.value)}
          placeholder="e.g., Landslide wait near Kalijhora, 4 travelers safe"
          maxLength={140}
          className={cn(
            "min-h-[44px] w-full rounded-xl border bg-[var(--pothik-surface)] px-3 py-2 text-base text-[#132625] placeholder:text-[#3B5250]/85 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#B83227] sm:text-sm",
            highContrast
              ? "border-[#132625]"
              : "border-[color:var(--pothik-hairline)]"
          )}
        />

        <p
          className={cn(
            "break-words rounded-xl border p-3 font-mono text-xs leading-relaxed text-[#3B5250]",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/55"
          )}
        >
          {sosMessageText}
        </p>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <a
            href="tel:112"
            data-testid="sos-call-112"
            onClick={() => {
              void triggerWarningPulse();
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#B83227] px-4 py-2 text-sm font-medium text-[#FBF9F4] transition-colors hover:bg-[#99271E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83227]"
          >
            <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Call 112 Emergency</span>
          </a>

          <a
            href={smsHref}
            data-testid="sos-sms-link"
            onClick={() => {
              void triggerWarningPulse();
            }}
            className={cn(
              "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border bg-[var(--pothik-surface)] px-4 py-2 text-sm font-medium text-[#132625] transition-colors hover:bg-[var(--pothik-paper)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              highContrast
                ? "border-[#132625]"
                : "border-[color:var(--pothik-hairline-strong)]"
            )}
          >
            <MessageSquare className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Compose Offline SOS SMS</span>
          </a>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="sos-whatsapp-link"
            onClick={() => {
              void triggerWarningPulse();
            }}
            className={cn(
              "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium text-[#1B5E3F] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              highContrast
                ? "border-[#1B5E3F] bg-[#FFFFFF]"
                : "border-[#1B5E3F]/30 bg-[#1B5E3F]/[0.08] hover:bg-[#1B5E3F]/[0.14]"
            )}
          >
            <MessageSquare className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Share SOS on WhatsApp</span>
          </a>

          <ActionButton
            variant="secondary"
            data-testid="copy-sos-btn"
            onClick={() => {
              void handleCopySos();
            }}
            leftIcon={<Copy className="h-4 w-4" strokeWidth={1.75} />}
          >
            Copy SOS Coordinates
          </ActionButton>

          {roomCode ? (
            <ActionButton
              variant="danger"
              data-testid="broadcast-crew-sos-btn"
              loading={isSendingCrewSos}
              loadingLabel="Sending..."
              onClick={() => {
                void handleBroadcastCrewSos();
              }}
              leftIcon={<Radio className="h-4 w-4" strokeWidth={1.75} />}
            >
              Broadcast Crew SOS Ping
            </ActionButton>
          ) : null}
        </div>

        {copyFeedback ? (
          <p role="status" className="text-xs font-medium text-[#1B5E3F]">
            {copyFeedback}
          </p>
        ) : null}
        {crewSosStatus ? (
          <p role="status" className="text-xs font-medium text-[#B83227]">
            {crewSosStatus}
          </p>
        ) : null}
      </div>

      <div className={cn("space-y-3 border-t pt-4", dividerClass)}>
        <h3 className="font-display text-base font-semibold text-[#132625]">
          Verified Regional Helplines
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {EMERGENCY_HELPLINES.map((line) => (
            <a
              key={line.id}
              href={`tel:${line.number}`}
              className={cn(
                plateClass,
                "flex min-h-[44px] flex-col justify-between gap-1 p-3 transition-colors hover:border-[#B83227]/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83227]"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-base font-semibold text-[#B83227]">
                  {line.number}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wide text-[#3B5250]">
                  Tap to call
                </span>
              </div>
              <p className="text-xs font-semibold text-[#132625]">
                {line.label}
              </p>
              <p className="text-xs text-[#3B5250]">{line.scope}</p>
            </a>
          ))}
        </div>
      </div>

      <div className={cn("space-y-2.5 border-t pt-4", dividerClass)}>
        <h3 className="font-display text-base font-semibold text-[#132625]">
          Regional Trauma & Stabilization Hospitals
        </h3>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {TRAUMA_HOSPITAL_HUBS.map((hospital) => (
            <div
              key={hospital.id}
              className={cn(plateClass, "p-3")}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs font-semibold text-[#132625]">
                  {hospital.name}
                </p>
                <span className="font-mono-num text-[11px] text-[#3B5250]">
                  {`${hospital.elevationM.toLocaleString("en-IN")} m`}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#3B5250]">
                {`${hospital.town}, ${hospital.state} · ${hospital.note}`}
              </p>
            </div>
          ))}
        </div>
      </div>
    </EditorialCard>
  );
}
