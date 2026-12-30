import { useMemo } from "react";
import { FileDown, Printer } from "lucide-react";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick } from "@/design-system/haptics";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import {
  buildPrintableDossierModel,
  DEFAULT_DOSSIER_OPTIONS,
  type DossierBuildInput,
} from "./dossierBuilder";

export interface FieldDossierCardProps {
  buildInput: Omit<DossierBuildInput, "options">;
  lastExportedFilename: string | null;
  onOpenSheet: () => void;
  onPrintOffline: () => void;
}

export function FieldDossierCard({
  buildInput,
  lastExportedFilename,
  onOpenSheet,
  onPrintOffline,
}: FieldDossierCardProps) {
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const printableModel = useMemo(
    () =>
      buildPrintableDossierModel({
        ...buildInput,
        options: DEFAULT_DOSSIER_OPTIONS,
      }),
    [buildInput]
  );

  const normalizedRoomCode =
    typeof buildInput.roomCode === "string" &&
    buildInput.roomCode.trim().length > 0
      ? buildInput.roomCode.trim().toUpperCase()
      : null;

  const handleOpenClick = (): void => {
    void triggerLightTick();
    onOpenSheet();
  };

  const handlePrintClick = (): void => {
    void triggerLightTick();
    onPrintOffline();
  };

  return (
    <>
      <EditorialCard
        as="article"
        tone={lastExportedFilename ? "emerald" : "canvas"}
        padding="md"
        data-testid="field-dossier-card"
        className={cn(
          "space-y-4 print:hidden",
          highContrast && "border-[#132625] bg-[#FFFFFF] shadow-none"
        )}
      >
        <SectionHeader
          as="h2"
          eyebrow="Offline Paper Backup"
          title="Offline Field Dossier PDF"
          subtitle="Export a clean A4 mountain briefing for checkposts, drivers, and zero-signal stretches."
          action={
            <StatusBadge
              tone={lastExportedFilename ? "verified" : "neutral"}
              size="sm"
            >
              {lastExportedFilename ? "Dossier Exported" : "A4 PDF Ready"}
            </StatusBadge>
          }
        />

        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-3",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/65"
          )}
        >
          <div className="min-w-0 space-y-0.5">
            <p className="font-display text-base font-semibold text-[#132625]">
              {`${buildInput.origin} to ${buildInput.destination}`}
            </p>
            <p className="font-mono-num text-xs text-[#3B5250]">
              {`${buildInput.days}d · ${buildInput.travelers} pax`}
            </p>
          </div>
          {normalizedRoomCode ? (
            <StatusBadge tone="verified" mono size="sm">
              {normalizedRoomCode}
            </StatusBadge>
          ) : null}
        </div>

        {lastExportedFilename ? (
          <p
            data-testid="field-dossier-last-saved"
            className="font-mono text-xs text-[#1B5E3F] break-all"
          >
            {`Saved ${lastExportedFilename} for offline use.`}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2.5">
          <ActionButton
            variant="primary"
            data-testid="open-dossier-sheet-btn"
            onClick={handleOpenClick}
            leftIcon={<FileDown className="h-4 w-4" strokeWidth={1.75} />}
          >
            Export Field Dossier PDF
          </ActionButton>
          <ActionButton
            variant="secondary"
            data-testid="quick-print-dossier-btn"
            onClick={handlePrintClick}
            leftIcon={<Printer className="h-4 w-4" strokeWidth={1.75} />}
          >
            Print Offline Sheet
          </ActionButton>
        </div>
      </EditorialCard>

      <section
        data-testid="printable-dossier-summary"
        aria-label="Printable offline field dossier"
        className="hidden print:block mt-6 rounded-none border border-[#132625] bg-[#FFFFFF] p-6 text-[#132625] print:bg-[#FFFFFF] print:shadow-none print:border-[#132625]"
      >
        <div className="border-b border-[#132625] pb-3">
          <p className="font-mono text-xs uppercase tracking-wider text-[#3B5250]">
            Pothik Field Backup · Zero Payment Handles Included
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#132625]">
            {printableModel.title}
          </h2>
          <p className="mt-1 text-base font-medium text-[#132625]">
            {printableModel.corridorLine}
          </p>
          <p className="mt-1 font-mono-num text-xs text-[#3B5250]">
            {printableModel.metadataLine}
          </p>
          {printableModel.roomCode ? (
            <p className="mt-1 font-mono text-xs font-medium text-[#132625]">
              {`Crew Room: ${printableModel.roomCode}`}
            </p>
          ) : null}
        </div>

        {printableModel.safetyBullets.length > 0 ? (
          <div className="mt-4">
            <h3 className="font-display text-base font-semibold text-[#132625]">
              Safety Checks & Corridor Advisories
            </h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[#132625]">
              {printableModel.safetyBullets.map((line, index) => (
                <li key={`safety-${index}`}>{line}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {printableModel.permitBullets.length > 0 ? (
          <div className="mt-4">
            <h3 className="font-display text-base font-semibold text-[#132625]">
              Sikkim Permit & Checkpost Reminder
            </h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[#132625]">
              {printableModel.permitBullets.map((line, index) => (
                <li key={`permit-${index}`}>{line}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {printableModel.helplines.length > 0 ? (
          <div className="mt-4">
            <h3 className="font-display text-base font-semibold text-[#132625]">
              Emergency Helplines (North Bengal, Dooars & Sikkim)
            </h3>
            <ul className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-[#132625]">
              {printableModel.helplines.map((line) => (
                <li
                  key={line.id}
                  className="border-b border-[#132625]/20 pb-1"
                >
                  <span className="font-mono-num font-semibold">
                    {line.number}
                  </span>
                  {` — ${line.label} (${line.scope})`}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="mt-4 border-t border-[#132625]/30 pt-2 font-mono-num text-[11px] text-[#3B5250]">
          {`Prepared offline at ${printableModel.generatedAtIso} · Receiver UPI IDs and payment handles are excluded.`}
        </p>
      </section>
    </>
  );
}
