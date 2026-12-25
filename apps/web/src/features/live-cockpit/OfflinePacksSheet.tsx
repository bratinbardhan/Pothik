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
import { EditorialCard } from "@/design-system/EditorialCard";
import { ErrorNotice } from "@/design-system/ErrorNotice";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import { StatusBadge } from "@/design-system/StatusBadge";
import { TactileBottomSheet } from "@/design-system/TactileBottomSheet";
import { useConnectivityStore } from "@/store/useConnectivityStore";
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

export default function OfflinePacksSheet({
  open,
  onOpenChange,
  activeDestination,
  previewPackId,
  onPreviewBounds,
  onSavedPacksChanged,
}: OfflinePacksSheetProps) {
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

  return (
    <TactileBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Offline Corridor Map Packs"
      description="Download bounded regional map strips before entering mountain dead zones. Each pack stays under 160 tiles."
    >
      <div className="flex flex-col gap-4">
        {/* Storage summary strip */}
        <EditorialCard as="section" tone="parchment" padding="sm">
          <div className="grid grid-cols-3 gap-2">
            <MonoMetric
              label="Corridors Saved"
              value={`${savedPacks.length} of ${CURATED_CORRIDOR_PACKS.length}`}
              size="sm"
              tone={savedPacks.length > 0 ? "verified" : "default"}
            />
            <MonoMetric
              label="Cached Tiles"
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
        </EditorialCard>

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
            className="flex items-start gap-2 rounded-xl border border-[#1B5E3F]/30 bg-[#1B5E3F]/10 px-3 py-2 text-xs font-medium text-[#1B5E3F]"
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

        {/* Curated regional corridor packs */}
        <ul className="flex flex-col gap-3" aria-label="Curated corridor packs">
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
                <EditorialCard
                  as="article"
                  tone={isSaved ? "emerald" : "canvas"}
                  padding="sm"
                  data-testid={`offline-pack-card-${pack.id}`}
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-serif text-base font-semibold leading-snug text-[#132625]">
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

                      <StatusBadge
                        tone={isSaved ? "verified" : "neutral"}
                        size="sm"
                      >
                        {isSaved ? "Saved Offline" : "Not Downloaded"}
                      </StatusBadge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-xs text-[#3B5250]">
                      <span>{tileCount} tiles</span>
                      <span>~{estMb.toFixed(1)} MB</span>
                      <span>{zoomLabel}</span>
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
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1ECE1]">
                          <div
                            className="h-full w-full origin-left bg-[#1B5E3F] transition-transform duration-150"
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
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3 text-xs font-semibold text-[#132625] transition-colors hover:bg-[#F1ECE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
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
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#B83227]/30 bg-[#B83227]/10 px-3 text-xs font-semibold text-[#B83227] transition-colors hover:bg-[#B83227]/20 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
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
                </EditorialCard>
              </li>
            );
          })}
        </ul>
      </div>
    </TactileBottomSheet>
  );
}
