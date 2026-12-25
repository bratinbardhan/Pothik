import {
  BatteryCharging,
  Compass,
  FileText,
  PhoneCall,
  ShieldCheck,
  ZapOff,
} from "lucide-react";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import {
  CAPSULE_TOTAL_STEPS,
  useConnectivityStore,
} from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";

export default function OfflineVaultRoute() {
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const pendingOpsCount = useConnectivityStore((state) => state.pendingOpsCount);
  const capsuleReadySteps = useConnectivityStore(
    (state) => state.capsuleReadySteps
  );

  const trailMode = usePreferencesStore((state) => state.trailMode);
  const toggleTrailMode = usePreferencesStore((state) => state.toggleTrailMode);

  const isCapsuleReady = capsuleReadySteps >= CAPSULE_TOTAL_STEPS;

  const handleToggleTrailMode = () => {
    void triggerLightTick();
    toggleTrailMode();
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <SectionHeader
        as="h1"
        eyebrow="05 · Offline Vault"
        title="Dead-Zone Capsule & Hill Utilities"
        subtitle="Keep your route brief, offline corridor maps, regional phrasebook, and emergency contacts ready before leaving cell coverage."
        action={
          <StatusBadge
            tone={isOnline ? "verified" : "advisory"}
            size="md"
          >
            {isOnline ? "Online" : "Offline Mode"}
          </StatusBadge>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <EditorialCard
          tone={isCapsuleReady ? "emerald" : "canvas"}
          padding="md"
          aria-label="Dead-zone capsule readiness"
        >
          <div className="flex items-start justify-between gap-3">
            <MonoMetric
              label="Capsule Readiness"
              value={`${capsuleReadySteps}/${CAPSULE_TOTAL_STEPS}`}
              tone={isCapsuleReady ? "verified" : "advisory"}
              hint={
                isCapsuleReady
                  ? "Dead-zone pack verified"
                  : "Complete all five steps before departure"
              }
              size="lg"
            />
            <ShieldCheck
              className={
                isCapsuleReady
                  ? "h-5 w-5 shrink-0 text-[#1B5E3F]"
                  : "h-5 w-5 shrink-0 text-[#9A5B10]"
              }
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          <p className="mt-3 font-mono-num text-xs text-[#3B5250]">
            {pendingOpsCount > 0
              ? `${pendingOpsCount} offline ${pendingOpsCount === 1 ? "change" : "changes"} queued for sync`
              : "All local changes are up to date"}
          </p>
        </EditorialCard>

        <EditorialCard
          tone={trailMode ? "muga" : "parchment"}
          padding="md"
          aria-label="Battery-saver trail mode"
        >
          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-base font-semibold text-[#132625]">
                  Battery-Saver Trail Mode
                </h2>
                <StatusBadge
                  tone={trailMode ? "advisory" : "neutral"}
                  size="sm"
                >
                  {trailMode ? "Active" : "Off"}
                </StatusBadge>
              </div>
              <p className="text-xs leading-relaxed text-[#3B5250]">
                Pauses 3D terrain effects and visual transitions to stretch battery life on long climbs and low-signal ridges.
              </p>
            </div>

            <div>
              <ActionButton
                data-testid="vault-trail-mode-toggle"
                variant={trailMode ? "primary" : "secondary"}
                aria-pressed={trailMode}
                onClick={handleToggleTrailMode}
                leftIcon={
                  trailMode ? (
                    <ZapOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <BatteryCharging className="h-4 w-4" strokeWidth={1.75} />
                  )
                }
              >
                {trailMode ? "Disable Trail Mode" : "Enable Trail Mode"}
              </ActionButton>
            </div>
          </div>
        </EditorialCard>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center gap-2 text-[#1B5E3F]">
            <FileText className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-serif text-base font-semibold text-[#132625]">
              Printable Field Dossier
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250]">
            Preview and save an A4 trip brief with corridor backups, schedules, and emergency numbers for paper backup.
          </p>
        </EditorialCard>

        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center gap-2 text-[#B83227]">
            <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-serif text-base font-semibold text-[#132625]">
              Emergency Beacon &amp; Lines
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250]">
            Keep national 112, ambulance 108, and tourist helpline 1363 ready alongside coordinate-based SOS messaging.
          </p>
        </EditorialCard>

        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center gap-2 text-[#1B5E3F]">
            <Compass className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-serif text-base font-semibold text-[#132625]">
              Phrasebook &amp; Solar Windows
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250]">
            Access Nepali, Bangla, and Hindi road phrases, offline sunrise times, and last reliable ATM or fuel notes.
          </p>
        </EditorialCard>
      </div>
    </div>
  );
}
