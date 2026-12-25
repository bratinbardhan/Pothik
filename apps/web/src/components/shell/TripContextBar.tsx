import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import * as m from "motion/react-m";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  CloudUpload,
  HardDriveDownload,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Type,
  Users,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { triggerLightTick } from "@/design-system/haptics";
import type { ConstraintReport } from "@/api/types";
import { EDITORIAL_EASE, useShouldDisableMotion } from "@/design-system/motion";
import { StatusBadge, type StatusBadgeTone } from "@/design-system/StatusBadge";
import {
  CAPSULE_TOTAL_STEPS,
  useConnectivityStore,
} from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import { formatDisplayMoney } from "@/utils/money";
import { buildCrewRoutePath } from "@/utils/urlSync";

const LazyDisplaySettingsSheet = lazy(() => import("./DisplaySettingsSheet"));

interface SealMeta {
  tone: StatusBadgeTone;
  label: string;
  icon: LucideIcon;
}

interface ReadinessMeta {
  tone: StatusBadgeTone;
  label: string;
  ariaLabel: string;
  icon: LucideIcon;
}

function deriveVerificationSeal(report: ConstraintReport | null): SealMeta {
  if (!report) {
    return {
      tone: "neutral",
      label: "Unverified Draft",
      icon: Shield,
    };
  }

  const hasViolation =
    report.status === "violation" ||
    report.warnings.some((warning) => warning.severity === "violation");

  if (hasViolation) {
    return {
      tone: "alert",
      label: "Safety Alert",
      icon: AlertTriangle,
    };
  }

  const hasAdvisory =
    report.status === "advisory" || report.warnings.length > 0;

  if (hasAdvisory) {
    return {
      tone: "advisory",
      label: "Advisory",
      icon: AlertCircle,
    };
  }

  return {
    tone: "verified",
    label: "Field Verified",
    icon: ShieldCheck,
  };
}

function deriveReadinessPill(
  isOnline: boolean,
  pendingOpsCount: number,
  capsuleReadySteps: number
): ReadinessMeta {
  if (!isOnline) {
    const label =
      pendingOpsCount > 0 ? `Offline - ${pendingOpsCount} queued` : "Offline Mode";
    return {
      tone: "advisory",
      label,
      ariaLabel: `${label}. Open Offline Vault`,
      icon: WifiOff,
    };
  }

  if (capsuleReadySteps >= CAPSULE_TOTAL_STEPS) {
    const label = `Dead-Zone Ready ${CAPSULE_TOTAL_STEPS}/${CAPSULE_TOTAL_STEPS}`;
    return {
      tone: "verified",
      label,
      ariaLabel: `${label}. Open Offline Vault`,
      icon: CheckCircle2,
    };
  }

  if (pendingOpsCount > 0) {
    const label = `${pendingOpsCount} pending sync`;
    return {
      tone: "advisory",
      label,
      ariaLabel: `${label}. Open Offline Vault`,
      icon: CloudUpload,
    };
  }

  const label = `Offline Pack ${capsuleReadySteps}/${CAPSULE_TOTAL_STEPS}`;
  return {
    tone: "neutral",
    label,
    ariaLabel: `${label}. Open Offline Vault`,
    icon: HardDriveDownload,
  };
}

export function TripContextBar() {
  const origin = useTripStore((state) => state.origin);
  const destination = useTripStore((state) => state.destination);
  const days = useTripStore((state) => state.days);
  const travelers = useTripStore((state) => state.travelers);
  const budgetInr = useTripStore((state) => state.budgetInr);
  const constraintReport = useTripStore((state) => state.constraintReport);

  const isOnline = useConnectivityStore((state) => state.isOnline);
  const pendingOpsCount = useConnectivityStore((state) => state.pendingOpsCount);
  const capsuleReadySteps = useConnectivityStore(
    (state) => state.capsuleReadySteps
  );

  const roomCode = useRoomStore((state) => state.roomCode);
  const isGuestMode = useRoomStore((state) => state.isGuestMode);

  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const elderlyMode = usePreferencesStore((state) => state.elderlyMode);

  const [settingsMounted, setSettingsMounted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const disableMotion = useShouldDisableMotion();

  const handleOpenDisplaySettings = (): void => {
    void triggerLightTick();
    setSettingsMounted(true);
    setSettingsOpen(true);
  };

  const seal = deriveVerificationSeal(constraintReport);
  const SealIcon = seal.icon;

  const readiness = deriveReadinessPill(
    isOnline,
    pendingOpsCount,
    capsuleReadySteps
  );
  const ReadinessIcon = readiness.icon;

  const crewPath = roomCode
    ? buildCrewRoutePath(roomCode, { guest: isGuestMode })
    : "/crew";

  const sealBadge = (
    <StatusBadge
      tone={seal.tone}
      size="sm"
      icon={<SealIcon className="h-3.5 w-3.5" strokeWidth={1.75} />}
    >
      {seal.label}
    </StatusBadge>
  );

  return (
    <header className="sticky top-0 z-20 w-full border-b border-[#132625]/12 bg-[#FBF9F4]/95 backdrop-blur-xs safe-pt print-hidden lg:pt-0">
      <div className="flex flex-col gap-2 px-4 py-2.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:px-8">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex min-w-0 items-center gap-1.5 font-serif text-base font-semibold leading-tight text-[#132625] sm:text-lg">
            <span className="truncate">{origin}</span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-[#3B5250]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="truncate">{destination}</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#3B5250]">
            <span className="font-mono-num">{days}d</span>
            <span aria-hidden="true" className="text-[#132625]/25">
              ·
            </span>
            <span className="font-mono-num">{travelers} pax</span>
            <span aria-hidden="true" className="text-[#132625]/25">
              ·
            </span>
            <span className="font-mono-num">
              {formatDisplayMoney(budgetInr, displayCurrency)}
            </span>
            {roomCode ? (
              <Link
                to={crewPath}
                aria-label={`Open crew room ${roomCode}`}
                className="inline-flex items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
              >
                <StatusBadge
                  tone="verified"
                  mono
                  size="sm"
                  icon={<Users className="h-3 w-3" strokeWidth={1.75} />}
                >
                  {roomCode}
                </StatusBadge>
              </Link>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {disableMotion ? (
            <div data-testid="field-verification-seal">{sealBadge}</div>
          ) : (
            <m.div
              key={seal.tone}
              data-testid="field-verification-seal"
              initial={{ opacity: 0.7, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
            >
              {sealBadge}
            </m.div>
          )}

          <Link
            to="/vault"
            data-testid="offline-readiness-pill"
            aria-label={readiness.ariaLabel}
            className="inline-flex min-h-[44px] items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:min-h-[36px]"
          >
            <StatusBadge
              tone={readiness.tone}
              size="sm"
              className="transition-colors duration-150 hover:border-[#132625]/30"
              icon={<ReadinessIcon className="h-3.5 w-3.5" strokeWidth={1.75} />}
            >
              {readiness.label}
            </StatusBadge>
          </Link>

          {trailMode ? (
            <StatusBadge
              tone="advisory"
              size="sm"
              icon={<BatteryCharging className="h-3.5 w-3.5" strokeWidth={1.75} />}
            >
              Trail Mode
            </StatusBadge>
          ) : null}

          {elderlyMode ? (
            <StatusBadge
              tone="neutral"
              size="sm"
              icon={<Type className="h-3.5 w-3.5" strokeWidth={1.75} />}
            >
              Large Text
            </StatusBadge>
          ) : null}

          <button
            type="button"
            data-testid="open-display-settings-btn"
            aria-label="Field Display and Accessibility Settings"
            onClick={handleOpenDisplaySettings}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#132625]/15 bg-[#F1ECE1] px-3 text-xs font-medium text-[#132625] transition-colors duration-150 hover:border-[#132625]/30 hover:bg-[#FBF9F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
          >
            <SlidersHorizontal
              className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Display</span>
          </button>
        </div>
      </div>

      {settingsMounted ? (
        <Suspense fallback={null}>
          <LazyDisplaySettingsSheet
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
          />
        </Suspense>
      ) : null}
    </header>
  );
}
