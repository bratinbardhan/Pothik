import { useState } from "react";
import { Check, CheckCircle2, FileDown, Printer, ShieldCheck } from "lucide-react";
import { isApiClientError, pothikApi } from "@/api/client";
import type { DisplayCurrency } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { ErrorNotice } from "@/design-system/ErrorNotice";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { StatusBadge } from "@/design-system/StatusBadge";
import { TactileBottomSheet } from "@/design-system/TactileBottomSheet";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import { formatDisplayMoney } from "@/utils/money";
import {
  buildFieldDossierPayload,
  DEFAULT_DOSSIER_OPTIONS,
  sanitizeDossierFilename,
  triggerBlobDownload,
  type DossierBuildInput,
  type DossierSectionOptions,
} from "./dossierBuilder";

export interface FieldDossierSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  buildInput: Omit<DossierBuildInput, "options">;
  displayCurrency: DisplayCurrency;
  isOnline: boolean;
  onDossierExported: (filename: string) => void;
  onTriggerPrintFallback: () => void;
}

interface SectionToggleMeta {
  readonly key: keyof DossierSectionOptions;
  readonly label: string;
  readonly description: string;
}

const SECTION_TOGGLES: readonly SectionToggleMeta[] = [
  {
    key: "includeSafetyReport",
    label: "Regional Safety & Feasibility Checks",
    description:
      "Dusk cutoffs, elevation jumps, and return-transit buffers for your corridor.",
  },
  {
    key: "includeWeatherAdvisory",
    label: "Weather & Corridor Bypass Advisories",
    description:
      "Active landslide alerts, fog precautions, and alternate hill routes.",
  },
  {
    key: "includeCrewRoom",
    label: "Active Crew Room Roster & Checklist",
    description:
      "Shared member list, checklist items, and INR balance summary without payment handles.",
  },
  {
    key: "includeEmergencyDirectory",
    label: "Regional Trauma Hospitals & 112/108 Helplines",
    description:
      "Control room numbers for North Bengal, Dooars, and Sikkim emergencies.",
  },
  {
    key: "includePermitReminder",
    label: "Sikkim Non-Aadhaar ID & Checkpost Reminder",
    description:
      "Accepted ID documents and Rangpo or Melli border vehicle handoff notes.",
  },
] as const;

interface SheetErrorState {
  tone: "advisory" | "alert";
  title: string;
  message: string;
}

export default function FieldDossierSheet({
  open,
  onOpenChange,
  buildInput,
  displayCurrency,
  isOnline,
  onDossierExported,
  onTriggerPrintFallback,
}: FieldDossierSheetProps) {
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const [options, setOptions] = useState<DossierSectionOptions>(
    () => ({ ...DEFAULT_DOSSIER_OPTIONS })
  );
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportedFilename, setExportedFilename] = useState<string | null>(null);
  const [exportedToDocuments, setExportedToDocuments] = useState<boolean>(false);
  const [errorState, setErrorState] = useState<SheetErrorState | null>(null);

  const hasActiveRoom = Boolean(
    typeof buildInput.roomCode === "string" &&
      buildInput.roomCode.trim().length > 0
  );

  const handleToggleOption = (key: keyof DossierSectionOptions): void => {
    if (key === "includeCrewRoom" && !hasActiveRoom) {
      return;
    }
    void triggerLightTick();
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDownloadPdf = async (): Promise<void> => {
    if (isExporting) {
      return;
    }
    setErrorState(null);
    setExportedFilename(null);
    setExportedToDocuments(false);
    setIsExporting(true);
    try {
      const effectiveOptions: DossierSectionOptions = {
        ...options,
        includeCrewRoom: options.includeCrewRoom && hasActiveRoom,
      };
      const payload = buildFieldDossierPayload({
        ...buildInput,
        options: effectiveOptions,
      });
      const result = await pothikApi.exportFieldDossier(payload);
      const finalFilename = sanitizeDossierFilename(
        buildInput.destination,
        result.filename
      );
      const isNative =
        typeof window !== "undefined" &&
        Boolean(
          (
            window as Window & {
              Capacitor?: { isNativePlatform?: () => boolean };
            }
          ).Capacitor?.isNativePlatform?.()
        );

      let savedNatively = false;
      if (isNative) {
        try {
          const { savePdfToDevice } = await import("@/native/nativeBridge");
          const nativeResult = await savePdfToDevice(result.blob, finalFilename);
          savedNatively = nativeResult.saved;
        } catch {
          savedNatively = false;
        }
      }

      if (!savedNatively) {
        triggerBlobDownload(result.blob, finalFilename);
      }

      setExportedToDocuments(savedNatively);
      setExportedFilename(finalFilename);
      void triggerSuccessPulse();
      onDossierExported(finalFilename);
    } catch (err: unknown) {
      if (isApiClientError(err)) {
        if (err.isOffline) {
          setErrorState({
            tone: "advisory",
            title: "Offline fallback ready",
            message:
              "Could not reach the dossier service right now. Use Print-Clean Offline View below to save an offline copy.",
          });
        } else if (err.code === "RATE_LIMITED") {
          setErrorState({
            tone: "advisory",
            title: "Export temporarily paused",
            message:
              "Too many export requests right now. Please pause briefly and try again.",
          });
        } else {
          setErrorState({
            tone: "alert",
            title: "Could not export dossier",
            message: err.userMessage,
          });
        }
      } else {
        setErrorState({
          tone: "alert",
          title: "Could not export dossier",
          message:
            "Unable to prepare the field dossier right now. Use Print-Clean Offline View below.",
        });
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintFallback = (): void => {
    void triggerLightTick();
    onTriggerPrintFallback();
  };

  return (
    <TactileBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Offline Field Dossier PDF"
      description="Generate an ink-clean A4 mountain dossier with corridor safety checks, emergency helplines, and crew room details."
      footer={
        <div className="flex flex-wrap gap-2.5">
          <ActionButton
            variant="primary"
            data-testid="download-dossier-pdf-btn"
            loading={isExporting}
            loadingLabel="Preparing PDF..."
            onClick={() => {
              void handleDownloadPdf();
            }}
            leftIcon={<FileDown className="h-4 w-4" strokeWidth={1.75} />}
          >
            Download A4 Field Dossier PDF
          </ActionButton>
          <ActionButton
            variant="secondary"
            data-testid="print-offline-dossier-btn"
            onClick={handlePrintFallback}
            leftIcon={<Printer className="h-4 w-4" strokeWidth={1.75} />}
          >
            Print-Clean Offline View
          </ActionButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4 print:bg-[#FFFFFF] print:shadow-none">
        <EditorialCard
          as="section"
          tone="parchment"
          padding="sm"
          className={cn(
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "bg-[var(--pothik-paper)]/75"
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <p className="font-mono text-xs uppercase tracking-wider text-[#3B5250]">
                Dossier Snapshot
              </p>
              <p className="font-display text-base font-semibold text-[#132625]">
                {`${buildInput.origin} to ${buildInput.destination}`}
              </p>
              <p className="font-mono-num text-xs text-[#3B5250]">
                {`${buildInput.days}d · ${buildInput.travelers} pax · ${formatDisplayMoney(buildInput.budgetInr, displayCurrency)}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {hasActiveRoom && buildInput.roomCode ? (
                <StatusBadge tone="verified" mono size="sm">
                  {buildInput.roomCode.trim().toUpperCase()}
                </StatusBadge>
              ) : null}
              {!isOnline ? (
                <StatusBadge tone="advisory" size="sm">
                  Offline — Print Fallback Ready
                </StatusBadge>
              ) : null}
            </div>
          </div>
          {!isOnline ? (
            <p className="mt-2 text-xs leading-relaxed text-[#9A5B10]">
              PDF generation needs mobile signal. Use Print-Clean Offline View
              below to save or print immediately without signal.
            </p>
          ) : null}
        </EditorialCard>

        <EditorialCard
          as="section"
          tone="emerald"
          padding="sm"
          className={cn(
            highContrast && "border-[#132625] bg-[#FFFFFF] shadow-none"
          )}
        >
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <p className="text-xs leading-relaxed text-[#132625]">
              Privacy check: Receiver UPI IDs and payment handles are strictly
              excluded from exported PDFs and printed dossiers.
            </p>
          </div>
        </EditorialCard>

        <fieldset className="space-y-2">
          <legend className="mb-2 font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]">
            Included Dossier Sections
          </legend>
          <div className="flex flex-col gap-2">
            {SECTION_TOGGLES.map((item) => {
              const isCrewDisabled = item.key === "includeCrewRoom" && !hasActiveRoom;
              const isChecked = isCrewDisabled ? false : options[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  role="checkbox"
                  aria-checked={isChecked}
                  disabled={isCrewDisabled}
                  data-testid={`dossier-section-${item.key}`}
                  onClick={() => handleToggleOption(item.key)}
                  className={cn(
                    "flex min-h-[44px] w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                    isCrewDisabled
                      ? highContrast
                        ? "cursor-not-allowed border-[#132625]/40 bg-[#FFFFFF] opacity-70"
                        : "cursor-not-allowed border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/60 opacity-70"
                      : isChecked
                        ? highContrast
                          ? "border-[#1B5E3F] bg-[#FFFFFF]"
                          : "border-[#1B5E3F]/30 bg-[#1B5E3F]/[0.06] hover:border-[#1B5E3F]/45"
                        : highContrast
                          ? "border-[#132625] bg-[#FFFFFF] hover:bg-[#F1ECE1]"
                          : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] hover:border-[color:var(--pothik-hairline-strong)]"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors",
                      isChecked
                        ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                        : highContrast
                          ? "border-[#132625] bg-[#FFFFFF] text-transparent"
                          : "border-[color:var(--pothik-hairline-strong)] bg-[#FFFFFF] text-transparent"
                    )}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.25} />
                  </span>
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-[#132625]">
                      <span>{item.label}</span>
                      {isCrewDisabled ? (
                        <span className="font-mono text-xs font-normal text-[#3B5250]">
                          No active room
                        </span>
                      ) : null}
                    </span>
                    <span className="block text-xs leading-relaxed text-[#3B5250]">
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {exportedFilename ? (
          <div
            role="status"
            data-testid="dossier-export-success"
            className="flex items-start gap-2 rounded-xl border border-[#1B5E3F]/30 bg-[#1B5E3F]/10 px-3 py-2.5 text-xs font-medium text-[#1B5E3F]"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 leading-snug break-all">
              {exportedToDocuments
                ? `Saved ${exportedFilename} to device Documents.`
                : `Saved ${exportedFilename} for offline use.`}
            </span>
          </div>
        ) : null}

        {errorState ? (
          <ErrorNotice
            tone={errorState.tone}
            title={errorState.title}
            message={errorState.message}
            onDismiss={() => setErrorState(null)}
          />
        ) : null}
      </div>
    </TactileBottomSheet>
  );
}
