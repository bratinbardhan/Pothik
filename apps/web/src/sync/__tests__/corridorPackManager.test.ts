import { describe, expect, it, vi } from "vitest";
import {
  buildOsmTileUrl,
  CORRIDOR_TILE_CACHE_NAME,
  CURATED_CORRIDOR_PACKS,
  deleteCorridorPack,
  downloadCorridorPack,
  enumeratePackTiles,
  estimatePackSizeMb,
  isOfflineTileStorageSupported,
  latLngToTile,
  listSavedCorridorPacks,
  MAX_TILES_PER_PACK,
  TILE_DOWNLOAD_CONCURRENCY,
  type PackRuntimeDeps,
} from "../corridorPackManager";

function createFakeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function createFakeCacheStorage() {
  const buckets = new Map<string, Map<string, Response>>();

  const getBucket = (name: string): Map<string, Response> => {
    const existing = buckets.get(name);
    if (existing) {
      return existing;
    }
    const created = new Map<string, Response>();
    buckets.set(name, created);
    return created;
  };

  const cacheStorage = {
    open: vi.fn(async (name: string) => {
      const bucket = getBucket(name);
      return {
        match: vi.fn(async (request: RequestInfo | URL) => {
          const key =
            typeof request === "string" ? request : request.toString();
          return bucket.get(key);
        }),
        put: vi.fn(async (request: RequestInfo | URL, response: Response) => {
          const key =
            typeof request === "string" ? request : request.toString();
          bucket.set(key, response);
        }),
        delete: vi.fn(async (request: RequestInfo | URL) => {
          const key =
            typeof request === "string" ? request : request.toString();
          return bucket.delete(key);
        }),
      } as unknown as Cache;
    }),
  } as unknown as CacheStorage;

  return { cacheStorage, getBucket };
}

function okTileResponse(): Response {
  return new Response("tile-bytes", {
    status: 200,
    headers: { "Content-Type": "image/png" },
  });
}

describe("corridorPackManager (Phase 4D / F25)", () => {
  it("computes accurate Web Mercator tile coordinates for Siliguri and Darjeeling", () => {
    const siliguriZ10 = latLngToTile(26.7271, 88.3953, 10);
    const siliguriZ12 = latLngToTile(26.7271, 88.3953, 12);
    const darjeelingZ12 = latLngToTile(27.041, 88.2663, 12);

    expect(siliguriZ10).toEqual({ x: 763, y: 433 });
    expect(siliguriZ12.x).toBe(3053);
    expect(siliguriZ12.y).toBeGreaterThanOrEqual(1731);
    expect(siliguriZ12.y).toBeLessThanOrEqual(1733);
    expect(darjeelingZ12.x).toBeLessThan(siliguriZ12.x);
    expect(darjeelingZ12.y).toBeLessThan(siliguriZ12.y);
    expect(buildOsmTileUrl(10, 763, 433)).toBe(
      "https://tile.openstreetmap.org/10/763/433.png"
    );
  });

  it("bounds all 6 curated corridor packs strictly under 160 canonical OSM tiles", () => {
    expect(CURATED_CORRIDOR_PACKS).toHaveLength(6);
    const osmCanonicalRe =
      /^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/;

    for (const pack of CURATED_CORRIDOR_PACKS) {
      const tiles = enumeratePackTiles(pack);
      expect(tiles.length).toBeGreaterThanOrEqual(1);
      expect(tiles.length).toBeLessThanOrEqual(MAX_TILES_PER_PACK);
      expect(tiles.every((url) => osmCanonicalRe.test(url))).toBe(true);
    }
  });

  it("enforces max concurrency <= 4 and emits monotonic progress while caching tiles", async () => {
    const { cacheStorage, getBucket } = createFakeCacheStorage();
    const storage = createFakeStorage();

    let inFlight = 0;
    let peakConcurrency = 0;
    const progressValues: number[] = [];

    const fetchImpl = vi.fn(async () => {
      inFlight += 1;
      peakConcurrency = Math.max(peakConcurrency, inFlight);
      await Promise.resolve();
      inFlight -= 1;
      return okTileResponse();
    }) as unknown as typeof fetch;

    const deps: PackRuntimeDeps = { cacheStorage, fetchImpl, storage };
    const record = await downloadCorridorPack("siliguri_kalimpong_lava", {
      deps,
      onProgress: (p) => progressValues.push(p.percent),
    });

    const pack = CURATED_CORRIDOR_PACKS.find(
      (item) => item.id === "siliguri_kalimpong_lava"
    );
    expect(pack).toBeDefined();
    if (!pack) return;
    const expectedCount = enumeratePackTiles(pack).length;

    expect(peakConcurrency).toBeGreaterThanOrEqual(1);
    expect(peakConcurrency).toBeLessThanOrEqual(TILE_DOWNLOAD_CONCURRENCY);
    expect(record.tileCount).toBe(expectedCount);
    expect(record.failedCount).toBe(0);
    expect(getBucket(CORRIDOR_TILE_CACHE_NAME).size).toBe(expectedCount);
    expect(progressValues[0]).toBe(0);
    expect(progressValues[progressValues.length - 1]).toBe(100);
    for (let i = 1; i < progressValues.length; i += 1) {
      const prev = progressValues[i - 1] ?? 0;
      const curr = progressValues[i] ?? 0;
      expect(curr).toBeGreaterThanOrEqual(prev);
    }
    expect(listSavedCorridorPacks(deps)).toHaveLength(1);
  });

  it("skips network fetches for tiles already present in CacheStorage", async () => {
    const { cacheStorage } = createFakeCacheStorage();
    const storage = createFakeStorage();
    const fetchImpl = vi.fn(async () =>
      okTileResponse()
    ) as unknown as typeof fetch;
    const deps: PackRuntimeDeps = { cacheStorage, fetchImpl, storage };

    await downloadCorridorPack("siliguri_mirik_kurseong", { deps });
    const firstCallCount = vi.mocked(fetchImpl).mock.calls.length;
    expect(firstCallCount).toBeGreaterThan(0);

    await downloadCorridorPack("siliguri_mirik_kurseong", { deps });
    expect(vi.mocked(fetchImpl).mock.calls.length).toBe(firstCallCount);
  });

  it("aborts cleanly on AbortSignal mid-download without saving partial metadata", async () => {
    const { cacheStorage, getBucket } = createFakeCacheStorage();
    const storage = createFakeStorage();
    const controller = new AbortController();
    let callCount = 0;

    const fetchImpl = vi.fn(async () => {
      callCount += 1;
      if (callCount >= 3) {
        controller.abort();
      }
      await Promise.resolve();
      return okTileResponse();
    }) as unknown as typeof fetch;

    const deps: PackRuntimeDeps = { cacheStorage, fetchImpl, storage };

    await expect(
      downloadCorridorPack("siliguri_darjeeling", {
        signal: controller.signal,
        deps,
      })
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(listSavedCorridorPacks(deps)).toHaveLength(0);
    expect(getBucket(CORRIDOR_TILE_CACHE_NAME).size).toBe(0);
  });

  it("preserves shared Siliguri/Sevoke tiles when deleting one overlapping corridor pack", async () => {
    const { cacheStorage, getBucket } = createFakeCacheStorage();
    const storage = createFakeStorage();
    const fetchImpl = vi.fn(async () =>
      okTileResponse()
    ) as unknown as typeof fetch;
    const deps: PackRuntimeDeps = { cacheStorage, fetchImpl, storage };

    const darjeelingRecord = await downloadCorridorPack("siliguri_darjeeling", {
      deps,
    });
    const gangtokRecord = await downloadCorridorPack("siliguri_gangtok_nh10", {
      deps,
    });

    const gangtokSet = new Set(gangtokRecord.tileUrls);
    const sharedUrls = darjeelingRecord.tileUrls.filter((url) =>
      gangtokSet.has(url)
    );
    expect(sharedUrls.length).toBeGreaterThan(0);

    const result = await deleteCorridorPack("siliguri_darjeeling", deps);

    expect(result.preservedSharedTiles).toBe(sharedUrls.length);
    expect(result.removedTiles).toBe(
      darjeelingRecord.tileUrls.length - sharedUrls.length
    );

    const bucket = getBucket(CORRIDOR_TILE_CACHE_NAME);
    for (const sharedUrl of sharedUrls) {
      expect(bucket.has(sharedUrl)).toBe(true);
    }
    expect(bucket.size).toBe(gangtokRecord.tileUrls.length);
    expect(listSavedCorridorPacks(deps).map((p) => p.packId)).toEqual([
      "siliguri_gangtok_nh10",
    ]);
  });

  it("degrades gracefully when CacheStorage is unavailable", async () => {
    const deps: PackRuntimeDeps = {
      cacheStorage: null,
      storage: createFakeStorage(),
    };

    expect(isOfflineTileStorageSupported(deps)).toBe(false);
    await expect(
      downloadCorridorPack("siliguri_darjeeling", { deps })
    ).rejects.toThrow(/offline map storage is unavailable/i);
  });

  it("estimates rounded positive MB storage footprints cleanly", () => {
    expect(estimatePackSizeMb(0)).toBe(0);
    expect(estimatePackSizeMb(42)).toBe(0.9);
    expect(estimatePackSizeMb(160)).toBe(3.4);
  });
});
