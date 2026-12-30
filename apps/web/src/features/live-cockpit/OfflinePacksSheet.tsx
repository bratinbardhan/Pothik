import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  HardDriveDownload,
  Trash2,
  X,
} from "lucide-react";
import { ActionButton } from "@/design-system/ActionButton";
import { ErrorNotice } from "@/design-system/ErrorNotice";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import { useShouldDisableMotion } from "@/design-system/motion";
import { StatusBadge } from "@/design-system/StatusBadge";
import { TactileBottomSheet } from "@/design-system/TactileBottomSheet";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import {
  CURATED_CORRIDOR_PACKS,
  deleteCorridorPack,
  downloadCorridorPack,
  enumeratePackTiles,
  estimatePackSizeMb,
  isOfflineTileStorageSupported,
  listSavedCorridorPacks,
  type CorridorPackBounds,
  type CorridorPackDefinition,
  type PackDownloadProgress,
  type SavedCorridorPackRecord,
} from "@/sync/corridorPackManager";
import { cn } from "@/utils/cn";

export interface OfflinePacksSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeDestination: string;
  previewPackId: string | null;
  onPreviewBounds: (
    bounds: CorridorPackBounds | null,
    packId: string | null
  ) => void;
  onSavedPacksChanged?: (savedCount: number) => void;
}

function doesPackMatchDestination(
  pack: CorridorPackDefinition,
  destination: string
): boolean {
  const destNorm = destination.trim().toLowerCase();
  if (!destNorm) {
    return false;
  }
  return (
    pack.name.toLowerCase().includes(destNorm) ||
    pack.keyHubs.some((hub) => {
      const hubNorm = hub.toLowerCase();
      return destNorm.includes(hubNorm) || hubNorm.includes(destNorm);
    })
  );
}

function formatBoundsRange(bounds: CorridorPackBounds): string {
  return `${bounds.south.toFixed(2)}°-${bounds.north.toFixed(2)}°N · ${bounds.west.toFixed(2)}°-${bounds.east.toFixed(2)}°E`;
}

export default function OfflinePacksSheet({
  open,
  onOpenChange,
  activeDestination,
  previewPackId,
  onPreviewBounds,
  onSavedPacksChanged,
}: OfflinePacksSheetProps) {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const disableMotion = useShouldDisableMotion();
  const useFlatSurface = highContrast || trailMode;
  const hoverTransition = !disableMotion ? "transition-colors duration-150" : "";

  const setCapsuleReadySteps = useConnectivityStore(
    (state) => state.setCapsuleReadySteps
  );
  const capsuleReadySteps = useConnectivityStore(
    (state) => state.capsuleReadySteps
  );

  const storageSupported = useMemo(() => isOfflineTileStorageSupported(), []);

  const [savedPacks, setSavedPacks] = useState<SavedCorridorPackRecord[]>(() =>
    listSavedCorridorPacks()
  );
  const [downloadingPackId, setDownloadingPackId] = useState<string | null>(
    null
  );
  const [progress, setProgress] = useState<PackDownloadProgress | null>(null);
  const [deletingPackId, setDeletingPackId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const downloadAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) {
      setSavedPacks(listSavedCorridorPacks());
    }
  }, [open]);

  useEffect(() => {
    return () => {
      downloadAbortRef.current?.abort();
    };
  }, []);

  const savedById = useMemo(() => {
    const map = new Map<string, SavedCorridorPackRecord>();
    for (const record of savedPacks) {
      map.set(record.packId, record);
    }
    return map;
  }, [savedPacks]);

  const sortedPacks = useMemo(() => {
    return [...CURATED_CORRIDOR_PACKS].sort((a, b) => {
      const aMatch = doesPackMatchDestination(a, activeDestination) ? 1 : 0;
      const bMatch = doesPackMatchDestination(b, activeDestination) ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [activeDestination]);

  const totalSavedTiles = useMemo(
    () => savedPacks.reduce((sum, item) => sum + item.tileCount, 0),
    [savedPacks]
  );

  const totalEstimatedMb = useMemo(() => {
    const raw = savedPacks.reduce((sum, item) => sum + item.estimatedMb, 0);
    return Math.round(raw * 10) / 10;
  }, [savedPacks]);

  const syncSavedState = (next: SavedCorridorPackRecord[]) => {
    setSavedPacks(next);
    onSavedPacksChanged?.(next.length);
    if (next.length >= 1 && capsuleReadySteps < 2) {
      setCapsuleReadySteps(2);
    }
  };

  const handleDownload = async (packId: string) => {
    void triggerLightTick();
    setErrorNotice(null);
    setStatusNotice(null);
    downloadAbortRef.current?.abort();

    const controller = new AbortController();
    downloadAbortRef.current = controller;
    setDownloadingPackId(packId);
    setProgress({
      packId,
      completed: 0,
      failed: 0,
      total: 0,
      percent: 0,
    });

    try {
      const saved = await downloadCorridorPack(packId, {
        signal: controller.signal,
        onProgress: (nextProgress) => {
          if (!controller.signal.aborted) {
            setProgress(nextProgress);
          }
        },
      });
      if (controller.signal.aborted) {
        return;
      }
      const nextPacks = listSavedCorridorPacks();
      syncSavedState(nextPacks);
      void triggerSuccessPulse();
      setStatusNotice(
        `Saved ${saved.tileCount} tiles for dead-zone use (~${saved.estimatedMb} MB).`
      );
    } catch (error: unknown) {
      if (
        controller.signal.aborted ||
        (error instanceof Error && error.name === "AbortError")
      ) {
        setStatusNotice("Download cancelled. No incomplete map area was saved.");
      } else {
        setErrorNotice(
          error instanceof Error
            ? error.message
            : "Could not save this corridor map right now."
        );
      }
    } finally {
      if (downloadAbortRef.current === controller) {
        downloadAbortRef.current = null;
        setDownloadingPackId(null);
        setProgress(null);
      }
    }
  };

  const handleCancelDownload = () => {
    void triggerLightTick();
    downloadAbortRef.current?.abort();
  };

  const handleDelete = async (packId: string) => {
    void triggerLightTick();
    setErrorNotice(null);
    setDeletingPackId(packId);
    try {
      const result = await deleteCorridorPack(packId);
      const nextPacks = listSavedCorridorPacks();
      syncSavedState(nextPacks);
      if (previewPackId === packId) {
        onPreviewBounds(null, null);
      }
      setStatusNotice(
        result.preservedSharedTiles > 0
          ? `Removed ${result.removedTiles} tiles (${result.preservedSharedTiles} shared corridor tiles preserved).`
          : `Removed ${result.removedTiles} tiles from offline storage.`
      );
    } catch {
      setErrorNotice("Could not remove this corridor map pack right now.");
    } finally {
      setDeletingPackId(null);
    }
  };

  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <span className="font-mono-num min-w-0 text-xs font-medium text-[#3B5250]">
        {savedPacks.length}/{CURATED_CORRIDOR_PACKS.length} saved · ~
        {totalEstimatedMb.toFixed(1)} MB
      </span>
      <ActionButton
        variant="secondary"
        onClick={() => {
          void triggerLightTick();
          onOpenChange(false);
        }}
        className="shrink-0"
      >
        Done
      </ActionButton>
    </div>
  );

  return (
    <TactileBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Offline Corridor Map Packs"
      description="Download bounded regional map strips before entering mountain dead zones. Each pack stays under 160 tiles."
      footer={footer}
    >
      <div className="flex min-w-0 flex-col gap-4">
        {/* Storage summary strip */}
        <section
          aria-label="Offline map storage summary"
          className={cn(
            "rounded-2xl border p-3.5 sm:p-4",
            highContrast
              ? "border-[#132625] bg-[#FFFFFF]"
              : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]"
          )}
        >
          <div className="grid grid-cols-3 gap-2">
            <MonoMetric
              label="Corridors Saved"
              value={`${savedPacks.length} of ${CURATED_CORRIDOR_PACKS.length}`}
              size="sm"
              tone={savedPacks.length > 0 ? "verified" : "default"}
            />
            <MonoMetric
              label="Saved Tiles"
              value={totalSavedTiles}
              size="sm"
            />
            <MonoMetric
              label="Est. Footprint"
              value={totalEstimatedMb.toFixed(1)}
              unit="MB"
              size="sm"
            />
          </div>
        </section>

        {!storageSupported ? (
          <ErrorNotice
            tone="advisory"
            title="Offline map saving unavailable"
            message="Offline map storage is unavailable in this private browsing window. Live viewing remains active whenever signal returns."
          />
        ) : null}

        {statusNotice ? (
          <div
            role="status"
            data-testid="offline-packs-status-notice"
            className={cn(
              "flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium text-[#1B5E3F]",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF]"
                : "border-[#1B5E3F]/30 bg-[#1B5E3F]/[0.06]"
            )}
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 leading-snug">{statusNotice}</span>
          </div>
        ) : null}

        {errorNotice ? (
          <ErrorNotice
            tone="alert"
            title="Offline pack paused"
            message={errorNotice}
          />
        ) : null}

        {/* Regional corridor packs */}
        <ul className="flex flex-col gap-3" aria-label="Regional corridor packs">
          {sortedPacks.map((pack) => {
            const savedRecord = savedById.get(pack.id);
            const isSaved = Boolean(savedRecord);
            const isDownloading = downloadingPackId === pack.id;
            const isDeleting = deletingPackId === pack.id;
            const isPreviewing = previewPackId === pack.id;
            const matchesTrip = doesPackMatchDestination(pack, activeDestination);
            const tileCount = enumeratePackTiles(pack).length;
            const estMb = estimatePackSizeMb(tileCount);
            const zoomLabel = `z${pack.zooms[0] ?? 10}-z${
              pack.zooms[pack.zooms.length - 1] ?? 12
            }`;
            const packProgress =
              isDownloading && progress?.packId === pack.id ? progress : null;

            return (
              <li key={pack.id}>
                <article
                  data-testid={`offline-pack-card-${pack.id}`}
                  className={cn(
                    "min-w-0 rounded-2xl border p-3.5 sm:p-4",
                    highContrast
                      ? "border-[#132625] bg-[#FFFFFF]"
                      : isSaved
                        ? "border-[#1B5E3F]/35 bg-[var(--pothik-surface)]"
                        : isPreviewing
                          ? "border-[#C97A1B]/50 bg-[var(--pothik-surface)]"
                          : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)]",
                    !useFlatSurface && "shadow-[var(--pothik-shadow-editorial)]"
                  )}
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-display text-base font-semibold leading-snug text-[#132625]">
                            {pack.name}
                          </h3>
                          {matchesTrip ? (
                            <StatusBadge tone="advisory" size="sm">
                              Matches Current Trip
                            </StatusBadge>
                          ) : null}
                        </div>
                        <p className="text-xs leading-relaxed text-[#3B5250]">
                          {pack.corridorSummary}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {isPreviewing ? (
                          <StatusBadge tone="advisory" size="sm">
                            Previewing on Map
                          </StatusBadge>
                        ) : null}
                        <StatusBadge
                          tone={isSaved ? "verified" : "neutral"}
                          size="sm"
                        >
                          {isSaved ? "Saved Offline" : "Not Downloaded"}
                        </StatusBadge>
                      </div>
                    </div>

                    <div
                      className={cn(
                        "flex flex-wrap items-center gap-x-3 gap-y-1 border-y py-2 font-mono-num text-[11px] text-[#3B5250] sm:text-xs",
                        highContrast
                          ? "border-[#132625]"
                          : "border-[color:var(--pothik-hairline)]"
                      )}
                    >
                      <span>{tileCount} tiles</span>
                      <span>~{estMb.toFixed(1)} MB</span>
                      <span>{zoomLabel}</span>
                      <span>{formatBoundsRange(pack.bounds)}</span>
                    </div>

                    {isDownloading && packProgress ? (
                      <div className="space-y-1.5" role="status">
                        <div className="flex items-center justify-between font-mono-num text-xs text-[#132625]">
                          <span>
                            {packProgress.completed}/{packProgress.total || tileCount}{" "}
                            tiles ({packProgress.percent}%)
                          </span>
                          {packProgress.failed > 0 ? (
                            <span className="text-[#9A5B10]">
                              {packProgress.failed} missed
                            </span>
                          ) : null}
                        </div>
                        <div
                          className={cn(
                            "h-1.5 w-full overflow-hidden rounded-full",
                            highContrast
                              ? "border border-[#132625]/30 bg-[#FFFFFF]"
                              : "bg-[var(--pothik-paper)]"
                          )}
                        >
                          <div
                            className={cn(
                              "h-full w-full origin-left bg-[#1B5E3F]",
                              !disableMotion && "transition-transform duration-150"
                            )}
                            style={{
                              transform: `scaleX(${Math.max(
                                0,
                                Math.min(1, packProgress.percent / 100)
                              )})`,
                            }}
                          />
                        </div>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        data-testid={`preview-pack-btn-${pack.id}`}
                        onClick={() => {
                          void triggerLightTick();
                          if (isPreviewing) {
                            onPreviewBounds(null, null);
                          } else {
                            onPreviewBounds(pack.bounds, pack.id);
                          }
                        }}
                        className={cn(
                          "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                          hoverTransition,
                          highContrast
                            ? "border-[#132625] bg-[#FFFFFF] text-[#132625]"
                            : isPreviewing
                              ? "border-[#C97A1B]/50 bg-[var(--pothik-paper)] text-[#9A5B10] hover:bg-[#E7E0D1]"
                              : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] text-[#132625] hover:bg-[var(--pothik-paper)]"
                        )}
                      >
                        {isPreviewing ? (
                          <EyeOff
                            className="h-3.5 w-3.5 shrink-0 text-[#9A5B10]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        ) : (
                          <Eye
                            className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {isPreviewing ? "Hide Footprint" : "Preview Footprint"}
                        </span>
                      </button>

                      {isDownloading ? (
                        <ActionButton
                          variant="secondary"
                          data-testid={`cancel-pack-btn-${pack.id}`}
                          onClick={handleCancelDownload}
                          leftIcon={
                            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                          }
                        >
                          Cancel
                        </ActionButton>
                      ) : (
                        <ActionButton
                          variant={isSaved ? "secondary" : "primary"}
                          data-testid={`download-pack-btn-${pack.id}`}
                          disabled={
                            !storageSupported ||
                            (downloadingPackId !== null && !isDownloading) ||
                            isDeleting
                          }
                          onClick={() => {
                            void handleDownload(pack.id);
                          }}
                          leftIcon={
                            <HardDriveDownload
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                          }
                        >
                          {isSaved ? "Re-download" : "Download"}
                        </ActionButton>
                      )}

                      {isSaved && !isDownloading ? (
                        <button
                          type="button"
                          data-testid={`remove-pack-btn-${pack.id}`}
                          disabled={isDeleting}
                          onClick={() => {
                            void handleDelete(pack.id);
                          }}
                          className={cn(
                            "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold text-[#B83227] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                            hoverTransition,
                            highContrast
                              ? "border-[#132625] bg-[#FFFFFF] hover:bg-[#FFFFFF]"
                              : "border-[#B83227]/30 bg-[#B83227]/[0.06] hover:bg-[#B83227]/[0.14]"
                          )}
                        >
                          <Trash2
                            className="h-3.5 w-3.5 shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>{isDeleting ? "Removing..." : "Remove"}</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </TactileBottomSheet>
  );
}
