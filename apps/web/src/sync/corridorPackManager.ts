export const CORRIDOR_TILE_CACHE_NAME = "pothik-corridor-tiles-v1";
export const CORRIDOR_PACK_META_KEY = "pothik_v3_corridor_packs";
export const MAX_TILES_PER_PACK = 160;
export const TILE_DOWNLOAD_CONCURRENCY = 4;
export const ESTIMATED_KB_PER_TILE = 22;

export interface CorridorPackBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface CorridorPackDefinition {
  id: string;
  name: string;
  corridorSummary: string;
  bounds: CorridorPackBounds;
  zooms: readonly number[];
  keyHubs: readonly string[];
}

export interface SavedCorridorPackRecord {
  packId: string;
  savedAt: string;
  tileCount: number;
  downloadedCount: number;
  failedCount: number;
  estimatedMb: number;
  tileUrls: string[];
}

export interface PackDownloadProgress {
  packId: string;
  completed: number;
  failed: number;
  total: number;
  percent: number;
}

export interface PackRuntimeDeps {
  cacheStorage?: CacheStorage | null;
  fetchImpl?: typeof fetch;
  storage?: Storage | null;
}

export interface DownloadCorridorPackOptions {
  signal?: AbortSignal;
  onProgress?: (progress: PackDownloadProgress) => void;
  deps?: PackRuntimeDeps;
}

export interface DeleteCorridorPackResult {
  removedTiles: number;
  preservedSharedTiles: number;
}

export const CURATED_CORRIDOR_PACKS: readonly CorridorPackDefinition[] = [
  {
    id: "siliguri_darjeeling",
    name: "Siliguri to Darjeeling",
    corridorSummary: "Siliguri, Kurseong, Sonada, and Darjeeling ridge strip",
    bounds: { south: 26.68, west: 88.2, north: 27.08, east: 88.5 },
    zooms: [10, 11, 12],
    keyHubs: ["Siliguri", "Kurseong", "Sonada", "Darjeeling"],
  },
  {
    id: "siliguri_gangtok_nh10",
    name: "Siliguri to Gangtok (NH10)",
    corridorSummary: "Siliguri, Sevoke, Teesta Gorge, Rangpo, and Gangtok",
    bounds: { south: 26.68, west: 88.36, north: 27.36, east: 88.66 },
    zooms: [10, 11, 12],
    keyHubs: ["Siliguri", "Sevoke", "Teesta", "Rangpo", "Gangtok"],
  },
  {
    id: "siliguri_kalimpong_lava",
    name: "Kalimpong & Lava-Rishyap",
    corridorSummary: "Sevoke, Kalimpong, Algarah, Lava, and Rishyap bypass",
    bounds: { south: 26.86, west: 88.42, north: 27.16, east: 88.74 },
    zooms: [10, 11, 12],
    keyHubs: ["Sevoke", "Kalimpong", "Algarah", "Lava", "Rishyap"],
  },
  {
    id: "siliguri_mirik_kurseong",
    name: "Mirik Lake & Rohini Loop",
    corridorSummary: "Siliguri, Mirik, Pashupati border ridge, and Kurseong",
    bounds: { south: 26.68, west: 88.12, north: 26.96, east: 88.48 },
    zooms: [10, 11, 12],
    keyHubs: ["Siliguri", "Mirik", "Pashupati", "Kurseong"],
  },
  {
    id: "siliguri_dooars_lataguri",
    name: "Dooars & Gorumara Belt",
    corridorSummary: "Sevoke, Malbazar, Lataguri, and Chalsa forest approach",
    bounds: { south: 26.7, west: 88.45, north: 26.98, east: 88.9 },
    zooms: [10, 11, 12],
    keyHubs: ["Sevoke", "Malbazar", "Lataguri", "Chalsa", "Dooars"],
  },
  {
    id: "gangtok_north_sikkim",
    name: "Gangtok to Mangan & Chungthang",
    corridorSummary: "Gangtok, Phodong, Mangan, and Chungthang valley stretch",
    bounds: { south: 27.28, west: 88.48, north: 27.66, east: 88.74 },
    zooms: [10, 11, 12],
    keyHubs: ["Gangtok", "Phodong", "Mangan", "Chungthang", "Lachung", "Lachen"],
  },
] as const;

function createAbortError(message = "Offline map download cancelled."): Error {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

function resolveCacheStorage(deps?: PackRuntimeDeps): CacheStorage | null {
  if (deps && "cacheStorage" in deps) {
    return deps.cacheStorage ?? null;
  }
  try {
    if (
      typeof globalThis !== "undefined" &&
      "caches" in globalThis &&
      globalThis.caches &&
      typeof globalThis.caches.open === "function"
    ) {
      return globalThis.caches;
    }
  } catch {
    return null;
  }
  return null;
}

function resolveStorage(deps?: PackRuntimeDeps): Storage | null {
  if (deps && "storage" in deps) {
    return deps.storage ?? null;
  }
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function resolveFetch(deps?: PackRuntimeDeps): typeof fetch | null {
  if (deps?.fetchImpl) {
    return deps.fetchImpl;
  }
  if (typeof globalThis.fetch === "function") {
    return globalThis.fetch.bind(globalThis);
  }
  return null;
}

function writeSavedPackRecords(
  records: SavedCorridorPackRecord[],
  deps?: PackRuntimeDeps
): void {
  const storage = resolveStorage(deps);
  if (!storage) {
    return;
  }
  try {
    storage.setItem(CORRIDOR_PACK_META_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

export function latLngToTile(
  lat: number,
  lng: number,
  zoom: number
): { x: number; y: number } {
  const safeZoom = Math.max(0, Math.min(20, Math.floor(zoom)));
  const scale = 2 ** safeZoom;
  const clampedLng = Math.max(-180, Math.min(180, lng));
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const latRad = (clampedLat * Math.PI) / 180;

  const rawX = Math.floor(((clampedLng + 180) / 360) * scale);
  const rawY = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
      scale
  );

  return {
    x: Math.max(0, Math.min(scale - 1, rawX)),
    y: Math.max(0, Math.min(scale - 1, rawY)),
  };
}

export function buildOsmTileUrl(z: number, x: number, y: number): string {
  return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

export function enumeratePackTiles(pack: CorridorPackDefinition): string[] {
  const south = Math.min(pack.bounds.south, pack.bounds.north);
  const north = Math.max(pack.bounds.south, pack.bounds.north);
  const west = Math.min(pack.bounds.west, pack.bounds.east);
  const east = Math.max(pack.bounds.west, pack.bounds.east);

  const seen = new Set<string>();
  const urls: string[] = [];

  for (const zoom of pack.zooms) {
    const safeZoom = Math.floor(zoom);
    const nw = latLngToTile(north, west, safeZoom);
    const se = latLngToTile(south, east, safeZoom);

    const xMin = Math.min(nw.x, se.x);
    const xMax = Math.max(nw.x, se.x);
    const yMin = Math.min(nw.y, se.y);
    const yMax = Math.max(nw.y, se.y);

    for (let x = xMin; x <= xMax; x += 1) {
      for (let y = yMin; y <= yMax; y += 1) {
        const url = buildOsmTileUrl(safeZoom, x, y);
        if (!seen.has(url)) {
          seen.add(url);
          urls.push(url);
          if (urls.length >= MAX_TILES_PER_PACK) {
            return urls;
          }
        }
      }
    }
  }

  return urls;
}

export function estimatePackSizeMb(tileCount: number): number {
  if (!Number.isFinite(tileCount) || tileCount <= 0) {
    return 0;
  }
  const mb = (tileCount * ESTIMATED_KB_PER_TILE) / 1024;
  return Math.max(0.1, Math.round(mb * 10) / 10);
}

export function isOfflineTileStorageSupported(deps?: PackRuntimeDeps): boolean {
  return resolveCacheStorage(deps) !== null;
}

function isSavedPackRecord(value: unknown): value is SavedCorridorPackRecord {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.packId === "string" &&
    typeof record.savedAt === "string" &&
    typeof record.tileCount === "number" &&
    Array.isArray(record.tileUrls)
  );
}

export function listSavedCorridorPacks(
  deps?: PackRuntimeDeps
): SavedCorridorPackRecord[] {
  const storage = resolveStorage(deps);
  if (!storage) {
    return [];
  }
  try {
    const raw = storage.getItem(CORRIDOR_PACK_META_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isSavedPackRecord).map((item) => ({
      packId: item.packId,
      savedAt: item.savedAt,
      tileCount: item.tileCount,
      downloadedCount:
        typeof item.downloadedCount === "number"
          ? item.downloadedCount
          : item.tileCount,
      failedCount: typeof item.failedCount === "number" ? item.failedCount : 0,
      estimatedMb:
        typeof item.estimatedMb === "number"
          ? item.estimatedMb
          : estimatePackSizeMb(item.tileCount),
      tileUrls: item.tileUrls.filter(
        (url): url is string => typeof url === "string"
      ),
    }));
  } catch {
    return [];
  }
}

export async function downloadCorridorPack(
  packId: string,
  options?: DownloadCorridorPackOptions
): Promise<SavedCorridorPackRecord> {
  const pack = CURATED_CORRIDOR_PACKS.find((item) => item.id === packId);
  if (!pack) {
    throw new Error(`Unknown corridor pack: ${packId}`);
  }

  const signal = options?.signal;
  if (signal?.aborted) {
    throw createAbortError();
  }

  const cacheStorage = resolveCacheStorage(options?.deps);
  if (!cacheStorage) {
    throw new Error(
      "Offline map storage is unavailable in this private browsing window."
    );
  }

  const fetchImpl = resolveFetch(options?.deps);
  if (!fetchImpl) {
    throw new Error("Network requests are unavailable in this view.");
  }

  const urls = enumeratePackTiles(pack);
  const total = urls.length;
  const cache = await cacheStorage.open(CORRIDOR_TILE_CACHE_NAME);

  const cachedUrls: string[] = [];
  const newlyCachedUrls: string[] = [];
  let completed = 0;
  let failed = 0;
  let nextIndex = 0;
  let aborted = false;

  const emitProgress = (): void => {
    options?.onProgress?.({
      packId: pack.id,
      completed,
      failed,
      total,
      percent:
        total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 100,
    });
  };

  emitProgress();

  const runWorker = async (): Promise<void> => {
    while (!aborted) {
      if (signal?.aborted) {
        aborted = true;
        return;
      }

      const currentIdx = nextIndex;
      nextIndex += 1;
      const url = urls[currentIdx];
      if (!url) {
        return;
      }

      try {
        const existing = await cache.match(url, { ignoreVary: true });
        if (signal?.aborted) {
          aborted = true;
          return;
        }
        if (existing) {
          cachedUrls.push(url);
          completed += 1;
          emitProgress();
          continue;
        }

        const response = await fetchImpl(url, { signal });
        if (signal?.aborted) {
          aborted = true;
          return;
        }

        if (response && (response.ok || response.type === "opaque")) {
          await cache.put(url, response.clone());
          cachedUrls.push(url);
          newlyCachedUrls.push(url);
        } else {
          failed += 1;
        }
      } catch (error: unknown) {
        if (
          signal?.aborted ||
          (error instanceof Error && error.name === "AbortError")
        ) {
          aborted = true;
          return;
        }
        failed += 1;
      }

      completed += 1;
      emitProgress();
    }
  };

  const workerCount = Math.min(TILE_DOWNLOAD_CONCURRENCY, total);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

  if (aborted || signal?.aborted) {
    if (newlyCachedUrls.length > 0) {
      const protectedUrls = new Set<string>();
      for (const saved of listSavedCorridorPacks(options?.deps)) {
        if (saved.packId === pack.id) {
          continue;
        }
        for (const existingUrl of saved.tileUrls) {
          protectedUrls.add(existingUrl);
        }
      }
      await Promise.all(
        newlyCachedUrls
          .filter((url) => !protectedUrls.has(url))
          .map((url) => cache.delete(url).catch(() => false))
      );
    }
    throw createAbortError();
  }

  if (cachedUrls.length === 0) {
    throw new Error(
      "Could not save offline map tiles right now. Check your connection and try again."
    );
  }

  const record: SavedCorridorPackRecord = {
    packId: pack.id,
    savedAt: new Date().toISOString(),
    tileCount: cachedUrls.length,
    downloadedCount: cachedUrls.length,
    failedCount: failed,
    estimatedMb: estimatePackSizeMb(cachedUrls.length),
    tileUrls: [...cachedUrls],
  };

  const existingRecords = listSavedCorridorPacks(options?.deps).filter(
    (item) => item.packId !== pack.id
  );
  writeSavedPackRecords([...existingRecords, record], options?.deps);

  return record;
}

export async function deleteCorridorPack(
  packId: string,
  deps?: PackRuntimeDeps
): Promise<DeleteCorridorPackResult> {
  const existingRecords = listSavedCorridorPacks(deps);
  const target = existingRecords.find((item) => item.packId === packId);

  if (!target) {
    return { removedTiles: 0, preservedSharedTiles: 0 };
  }

  const protectedUrls = new Set<string>();
  for (const record of existingRecords) {
    if (record.packId === packId) {
      continue;
    }
    for (const url of record.tileUrls) {
      protectedUrls.add(url);
    }
  }

  const urlsToDelete = target.tileUrls.filter((url) => !protectedUrls.has(url));
  const preservedSharedTiles = target.tileUrls.length - urlsToDelete.length;

  const cacheStorage = resolveCacheStorage(deps);
  if (cacheStorage && urlsToDelete.length > 0) {
    try {
      const cache = await cacheStorage.open(CORRIDOR_TILE_CACHE_NAME);
      await Promise.all(
        urlsToDelete.map((url) => cache.delete(url).catch(() => false))
      );
    } catch {
      // Still clean metadata if cache delete fails in restricted contexts.
    }
  }

  const nextRecords = existingRecords.filter((item) => item.packId !== packId);
  writeSavedPackRecords(nextRecords, deps);

  return {
    removedTiles: urlsToDelete.length,
    preservedSharedTiles,
  };
}
