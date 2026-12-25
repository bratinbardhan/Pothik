import { useEffect, useMemo, useState } from "react";
import {
  BatteryWarning,
  Hospital,
  MapPin,
  PhoneCall,
  Users,
  X,
} from "lucide-react";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import {
  triggerLightTick,
  triggerWarningPulse,
} from "@/design-system/haptics";
import { StatusBadge } from "@/design-system/StatusBadge";
import { registerOverlayBackHandler } from "@/native/overlayBackStack";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import type { GpsBreadcrumbRecord } from "@/sync/offlineStore";
import {
  findNearestTraumaHospital,
  resolveOriginHubReference,
} from "./emergencyDirectory";

export interface SurvivalModePanelProps {
  breadcrumbs: readonly GpsBreadcrumbRecord[];
}

export function SurvivalModePanel({ breadcrumbs }: SurvivalModePanelProps) {
  const origin = useTripStore((state) => state.origin);
  const destination = useTripStore((state) => state.destination);
  const days = useTripStore((state) => state.days);
  const travelers = useTripStore((state) => state.travelers);
  const itineraryDetails = useTripStore((state) => state.itineraryDetails);
  const roomCode = useRoomStore((state) => state.roomCode);

  const [survivalOpen, setSurvivalOpen] = useState(false);

  const latestBreadcrumb =
    breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1] ?? null : null;

  const nearestHospital = useMemo(() => {
    if (latestBreadcrumb) {
      return findNearestTraumaHospital(
        latestBreadcrumb.lat,
        latestBreadcrumb.lng
      );
    }
    const fallbackHub = resolveOriginHubReference(destination || origin);
    return findNearestTraumaHospital(fallbackHub.lat, fallbackHub.lng);
  }, [destination, latestBreadcrumb, origin]);

  const nextStopHeadline = useMemo(() => {
    const firstDay = itineraryDetails?.day_plans?.[0];
    if (!firstDay) {
      return "Check corridor status and permit window before departure";
    }
    const title = firstDay.title?.trim();
    if (title && title.length > 0) {
      return `Day ${firstDay.day}: ${title}`;
    }
    const firstStop = firstDay.stops?.[0]?.trim();
    if (firstStop && firstStop.length > 0) {
      return `Day ${firstDay.day}: ${firstStop}`;
    }
    return "Check corridor status and permit window before departure";
  }, [itineraryDetails]);

  useEffect(() => {
    if (!survivalOpen) {
      return;
    }

    const unregister = registerOverlayBackHandler(() => {
      setSurvivalOpen(false);
    });

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setSurvivalOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      unregister();
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [survivalOpen]);

  const handleOpenSurvival = (): void => {
    void triggerWarningPulse();
    setSurvivalOpen(true);
  };

  const handleExitSurvival = (): void => {
    void triggerLightTick();
    setSurvivalOpen(false);
  };

  const corridorSummary = `${origin} to ${destination}`;
  const roomSummary = roomCode ?? "Solo Trip";
  const coordsSummary = latestBreadcrumb
    ? `${latestBreadcrumb.lat.toFixed(5)}, ${latestBreadcrumb.lng.toFixed(5)}`
    : "No GPS fix captured yet — open Vault to pin";

  return (
    <>
      <EditorialCard
        as="section"
        tone="canvas"
        padding="md"
        aria-label="Right now trip command card"
        data-testid="right-now-card"
        className="space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-0.5">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]">
              Right Now
            </p>
            <h2 className="font-serif text-lg font-semibold text-[#132625]">
              One-Handed Active Corridor Card
            </h2>
          </div>
          <StatusBadge tone={roomCode ? "verified" : "neutral"} size="sm">
            {roomSummary}
          </StatusBadge>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1 rounded-lg border border-[#132625]/12 bg-[#F1ECE1]/60 p-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#3B5250]">
              Active Corridor
            </p>
            <p className="text-sm font-semibold text-[#132625]">
              {corridorSummary}
            </p>
            <p className="font-mono-num text-xs text-[#3B5250]">
              {`${days}d · ${travelers} pax`}
            </p>
          </div>

          <div className="space-y-1 rounded-lg border border-[#132625]/12 bg-[#F1ECE1]/60 p-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#3B5250]">
              Next Step
            </p>
            <p className="text-xs leading-relaxed font-medium text-[#132625]">
              {nextStopHeadline}
            </p>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-[#132625]/12 bg-[#F1ECE1]/60 p-3 sm:col-span-2">
            <Hospital
              className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-semibold text-[#132625]">
                {nearestHospital.hospital.name}
              </p>
              <p className="font-mono-num text-[11px] text-[#3B5250]">
                {`${nearestHospital.hospital.town}, ${nearestHospital.hospital.state} · ~${nearestHospital.distanceKm.toFixed(1)} km${latestBreadcrumb ? " from GPS pin" : " from corridor hub"}`}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#132625]/12 pt-3">
          <p className="text-xs text-[#3B5250]">
            Below 10% battery? Switch to a pure-black static card with emergency
            dials only.
          </p>
          <ActionButton
            variant="danger"
            data-testid="open-survival-mode-btn"
            onClick={handleOpenSurvival}
            leftIcon={<BatteryWarning className="h-4 w-4" strokeWidth={1.75} />}
          >
            {"Open <10% Battery Survival Card"}
          </ActionButton>
        </div>
      </EditorialCard>

      {survivalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Low-power survival card"
          data-testid="survival-mode-overlay"
          className="fixed inset-0 z-50 flex flex-col justify-between gap-6 overflow-y-auto overflow-x-hidden bg-[#000000] p-5 text-[#FBF9F4] safe-pt safe-pb"
        >
          <div className="space-y-6">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FBF9F4]/20 pb-4">
              <p className="font-mono-num text-xs font-semibold uppercase tracking-widest text-[#C97A1B]">
                LOW-POWER SURVIVAL CARD
              </p>
              <button
                type="button"
                data-testid="exit-survival-mode-btn"
                onClick={handleExitSurvival}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#FBF9F4]/35 bg-[#000000] px-4 py-2 text-sm font-semibold text-[#FBF9F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C97A1B]"
              >
                <X className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Exit Survival Card</span>
              </button>
            </header>

            <section className="space-y-5" aria-label="Essential survival details">
              <div className="space-y-1">
                <p className="font-mono text-xs uppercase tracking-wider text-[#FBF9F4]/70">
                  Route / Stay Hub
                </p>
                <p className="font-serif text-2xl font-semibold text-[#FBF9F4]">
                  {corridorSummary}
                </p>
                <p className="font-mono-num text-sm text-[#C97A1B]">
                  {`${days}d · ${travelers} pax`}
                </p>
              </div>

              <div className="flex items-start gap-3 border-t border-[#FBF9F4]/15 pt-4">
                <Users
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#C97A1B]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="font-mono text-xs uppercase tracking-wider text-[#FBF9F4]/70">
                    Active Crew Room
                  </p>
                  <p className="font-mono-num text-lg font-semibold text-[#FBF9F4]">
                    {roomSummary}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-[#FBF9F4]/15 pt-4">
                <MapPin
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#C97A1B]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-0.5">
                  <p className="font-mono text-xs uppercase tracking-wider text-[#FBF9F4]/70">
                    Last Saved Coordinates
                  </p>
                  <p className="break-words font-mono-num text-base font-semibold text-[#FBF9F4]">
                    {coordsSummary}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-[#FBF9F4]/15 pt-4">
                <Hospital
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#C97A1B]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="font-mono text-xs uppercase tracking-wider text-[#FBF9F4]/70">
                    Nearest Verified Hospital
                  </p>
                  <p className="text-base font-semibold text-[#FBF9F4]">
                    {`${nearestHospital.hospital.name} (~${nearestHospital.distanceKm.toFixed(1)} km)`}
                  </p>
                  <p className="text-xs text-[#FBF9F4]/75">
                    {`${nearestHospital.hospital.town}, ${nearestHospital.hospital.state}`}
                  </p>
                </div>
              </div>
            </section>
          </div>

          <footer
            className="flex flex-col gap-3 border-t border-[#FBF9F4]/20 pt-5"
            aria-label="Direct emergency dials"
          >
            <a
              href="tel:112"
              data-testid="survival-dial-112"
              onClick={() => {
                void triggerWarningPulse();
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#B83227] px-4 py-3 text-base font-semibold text-[#FBF9F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBF9F4]"
            >
              <PhoneCall className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>Dial 112 Emergency</span>
            </a>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <a
                href="tel:108"
                data-testid="survival-dial-108"
                onClick={() => {
                  void triggerWarningPulse();
                }}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-[#FBF9F4]/35 bg-[#000000] px-4 py-3 text-sm font-semibold text-[#FBF9F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C97A1B]"
              >
                <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Dial 108 Ambulance</span>
              </a>

              <a
                href="tel:1070"
                data-testid="survival-dial-1070"
                onClick={() => {
                  void triggerWarningPulse();
                }}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-[#FBF9F4]/35 bg-[#000000] px-4 py-3 text-sm font-semibold text-[#FBF9F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C97A1B]"
              >
                <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Dial 1070 Landslide Control</span>
              </a>
            </div>
          </footer>
        </div>
      ) : null}
    </>
  );
}
