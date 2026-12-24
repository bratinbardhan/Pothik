import {
  deleteCorridorPackMeta,
  listCorridorPackMeta,
  saveCorridorPackMeta,
} from "./offlineStore";

export const CORRIDOR_TILE_CACHE = "pothik-corridor-tiles-v1";
export const MAX_TILES_PER_PACK = 160;
export const DEFAULT_ZOOM_LEVELS = [10, 11, 12];
export const DOWNLOAD_CONCURRENCY = 4;

// Exact parity with frontend/src/components/PothikMap.jsx (TILE_LAYERS["2d-street"]).
const STREET_TILE_URL_TEMPLATE = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_SUBDOMAINS = ["a", "b", "c"];
const MIN_ALLOWED_ZOOM = 10;
const MAX_ALLOWED_ZOOM = 12;
const AVG_TILE_KB = 18;
const CUSTOM_BOUNDS_PAD_DEG = 0.06;

const SILIGURI_HUB_ALIASES = ["siliguri", "bagdogra", "njp", "new jalpaiguri", "matigara", "sevoke"];

/**
 * Curated North Bengal & Sikkim corridor presets covering common hill dead zones.
 * Bounds format: [south, west, north, east] in WGS84 degrees.
 */
export const CORRIDOR_PRESETS = [
  {
    corridor_id: "siliguri_darjeeling",
    label: "Siliguri – Kurseong – Darjeeling",
    bounds: [26.68, 88.20, 27.10, 88.47],
    keywords: [
      "darjeeling",
      "kurseong",
      "ghoom",
      "batasia",
      "tiger hill",
      "sonada",
      "tinchuley",
      "takdah",
      "tukdah",
      "lebong",
    ],
  },
  {
    corridor_id: "siliguri_gangtok",
    label: "Siliguri – Rangpo – Gangtok",
    bounds: [26.68, 88.33, 27.38, 88.68],
    keywords: [
      "gangtok",
      "rangpo",
      "rumtek",
      "singtam",
      "pakhyong",
      "pakyong",
      "tsomgo",
      "nathu la",
      "nathula",
      "sikkim",
    ],
  },
  {
    corridor_id: "siliguri_mirik",
    label: "Siliguri – Mirik – Pashupati",
    bounds: [26.68, 88.08, 27.02, 88.45],
    keywords: ["mirik", "pashupati", "simana", "gopal dhara", "gopaldhara", "panighata"],
  },
  {
    corridor_id: "siliguri_kalimpong",
    label: "Siliguri – Teesta – Kalimpong – Lava",
    bounds: [26.68, 88.33, 27.16, 88.72],
    keywords: ["kalimpong", "lava", "rishyap", "lolegaon", "teesta", "delo", "pedong"],
  },
  {
    corridor_id: "siliguri_dooars",
    label: "Siliguri – Lataguri – Jaldapara (Dooars)",
    bounds: [26.58, 88.33, 26.86, 89.34],
    keywords: [
      "dooars",
      "lataguri",
      "jaldapara",
      "gorumara",
      "madarihat",
      "chalsa",
      "malbazar",
      "murti",
      "samsing",
      "buxa",
      "alipurduar",
    ],
  },
];

function isFiniteCoord(lat, lng) {
  if (lat === null || lat === undefined || lat === "" || typeof lat === "boolean") return false;
  if (lng === null || lng === undefined || lng === "" || typeof lng === "boolean") return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    Math.abs(nLat) <= 90 &&
    Math.abs(nLng) <= 180
  );
}

function normalizeBounds(bounds) {
  if (!Array.isArray(bounds) || bounds.length !== 4) return null;
  const [rawS, rawW, rawN, rawE] = bounds.map(Number);
  if (![rawS, rawW, rawN, rawE].every(Number.isFinite)) return null;
  const south = Math.max(-85, Math.min(85, Math.min(rawS, rawN)));
  const north = Math.max(-85, Math.min(85, Math.max(rawS, rawN)));
  const west = Math.max(-180, Math.min(180, Math.min(rawW, rawE)));
  const east = Math.max(-180, Math.min(180, Math.max(rawW, rawE)));
  return [south, west, north, east];
}

function lngToTileX(lng, zoom) {
  const n = Math.pow(2, zoom);
  const clampedLng = Math.max(-180, Math.min(180, Number(lng)));
  return Math.max(0, Math.min(n - 1, Math.floor(((clampedLng + 180) / 360) * n)));
}

function latToTileY(lat, zoom) {
  const n = Math.pow(2, zoom);
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, Number(lat)));
  const rad = (clampedLat * Math.PI) / 180;
  const tileY = Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n
  );
  return Math.max(0, Math.min(n - 1, tileY));
}

function buildTileUrl(z, x, y) {
  // Matches Leaflet's default subdomain selection: Math.abs(x + y) % subdomains.length
  const subdomain = TILE_SUBDOMAINS[Math.abs(x + y) % TILE_SUBDOMAINS.length];
  return STREET_TILE_URL_TEMPLATE.replace("{s}", subdomain)
    .replace("{z}", String(z))
    .replace("{x}", String(x))
    .replace("{y}", String(y));
}

function buildSlug(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
}

function makeAbortError(message = "Download cancelled.") {
  const err = new Error(message);
  err.name = "AbortError";
  return err;
}

function getCacheStorage() {
  try {
    if (typeof caches !== "undefined" && caches && typeof caches.open === "function") {
      return caches;
    }
  } catch {
    return null;
  }
  return null;
}

function extractRoutePoints(routePlan) {
  const points = [];
  if (!routePlan || typeof routePlan !== "object") return points;

  if (Array.isArray(routePlan.routes)) {
    for (const rt of routePlan.routes) {
      if (!Array.isArray(rt?.coordinates)) continue;
      for (const pair of rt.coordinates) {
        if (Array.isArray(pair) && pair.length >= 2 && isFiniteCoord(pair[0], pair[1])) {
          points.push([Number(pair[0]), Number(pair[1])]);
        }
      }
    }
  }

  const orig = routePlan.origin_resolved;
  if (orig && isFiniteCoord(orig.lat, orig.lng)) {
    points.push([Number(orig.lat), Number(orig.lng)]);
  }

  const dest = routePlan.destination_resolved;
  if (dest && isFiniteCoord(dest.lat, dest.lng)) {
    points.push([Number(dest.lat), Number(dest.lng)]);
  }

  return points;
}

function pointsToPaddedBounds(points, padDeg = CUSTOM_BOUNDS_PAD_DEG) {
  if (!Array.isArray(points) || points.length === 0) return null;
  let south = Infinity;
  let north = -Infinity;
  let west = Infinity;
  let east = -Infinity;

  for (const [lat, lng] of points) {
    if (lat < south) south = lat;
    if (lat > north) north = lat;
    if (lng < west) west = lng;
    if (lng > east) east = lng;
  }

  return normalizeBounds([south - padDeg, west - padDeg, north + padDeg, east + padDeg]);
}

function isOriginCoveredByPreset(originText, routePlan, presetBounds) {
  const orig = routePlan?.origin_resolved;
  if (orig && isFiniteCoord(orig.lat, orig.lng)) {
    const [south, west, north, east] = presetBounds;
    const lat = Number(orig.lat);
    const lng = Number(orig.lng);
    const margin = 0.25;
    return (
      lat >= south - margin &&
      lat <= north + margin &&
      lng >= west - margin &&
      lng <= east + margin
    );
  }

  const cleanOrigin = String(originText || "").trim().toLowerCase();
  if (!cleanOrigin) return true;
  if (SILIGURI_HUB_ALIASES.some((alias) => cleanOrigin.includes(alias))) return true;
  return CORRIDOR_PRESETS.some((p) => p.keywords.some((kw) => cleanOrigin.includes(kw)));
}

function buildPackConfig({ corridor_id, label, bounds, is_preset }) {
  const cleanBounds = normalizeBounds(bounds);
  if (!cleanBounds) return null;
  const plan = computeCorridorTileUrls(cleanBounds, {
    maxTiles: MAX_TILES_PER_PACK,
    zoomLevels: DEFAULT_ZOOM_LEVELS,
  });
  return {
    corridor_id,
    label,
    bounds: cleanBounds,
    is_preset: Boolean(is_preset),
    zoom_levels: plan.zoomLevels,
    tile_count: plan.tileCount,
    estimated_kb: plan.estimatedKb,
    trimmed: plan.trimmed,
  };
}

/**
 * Computes Slippy Map tile URLs matching PothikMap.jsx's exact URL template.
 * Auto-trims highest zoom level first whenever total tiles exceed maxTiles.
 */
export function computeCorridorTileUrls(
  bounds,
  { maxTiles = MAX_TILES_PER_PACK, zoomLevels = DEFAULT_ZOOM_LEVELS } = {}
) {
  const cleanBounds = normalizeBounds(bounds);
  const safeMax = Math.max(1, Math.min(MAX_TILES_PER_PACK, Math.floor(Number(maxTiles) || MAX_TILES_PER_PACK)));

  if (!cleanBounds) {
    return {
      urls: [],
      zoomLevels: [],
      tileCount: 0,
      estimatedKb: 0,
      trimmed: false,
    };
  }

  const requestedZooms = Array.isArray(zoomLevels) && zoomLevels.length > 0
    ? zoomLevels
    : DEFAULT_ZOOM_LEVELS;

  const normalizedZooms = Array.from(
    new Set(
      requestedZooms
        .map((z) => Math.floor(Number(z)))
        .filter((z) => Number.isFinite(z) && z >= MIN_ALLOWED_ZOOM && z <= MAX_ALLOWED_ZOOM)
    )
  ).sort((a, b) => a - b);

  if (normalizedZooms.length === 0) {
    normalizedZooms.push(...DEFAULT_ZOOM_LEVELS);
  }

  const [south, west, north, east] = cleanBounds;
  const tilesByZoom = new Map();

  for (const z of normalizedZooms) {
    const xMin = Math.min(lngToTileX(west, z), lngToTileX(east, z));
    const xMax = Math.max(lngToTileX(west, z), lngToTileX(east, z));
    const yMin = Math.min(latToTileY(north, z), latToTileY(south, z));
    const yMax = Math.max(latToTileY(north, z), latToTileY(south, z));

    const entries = [];
    for (let x = xMin; x <= xMax; x += 1) {
      for (let y = yMin; y <= yMax; y += 1) {
        entries.push({ x, y, url: buildTileUrl(z, x, y) });
      }
    }
    tilesByZoom.set(z, { entries, xMin, xMax, yMin, yMax });
  }

  const activeZooms = [...normalizedZooms];
  const countTotal = (zooms) =>
    zooms.reduce((sum, z) => sum + (tilesByZoom.get(z)?.entries.length || 0), 0);

  while (activeZooms.length > 1 && countTotal(activeZooms) > safeMax) {
    activeZooms.pop();
  }

  let urls = [];
  if (activeZooms.length === 1 && countTotal(activeZooms) > safeMax) {
    // Hard safety cap even on very wide corridors at the lowest allowed zoom.
    const z = activeZooms[0];
    const bucket = tilesByZoom.get(z);
    const centerX = (bucket.xMin + bucket.xMax) / 2;
    const centerY = (bucket.yMin + bucket.yMax) / 2;
    urls = [...bucket.entries]
      .sort((a, b) => {
        const distA = Math.pow(a.x - centerX, 2) + Math.pow(a.y - centerY, 2);
        const distB = Math.pow(b.x - centerX, 2) + Math.pow(b.y - centerY, 2);
        return distA - distB;
      })
      .slice(0, safeMax)
      .map((entry) => entry.url);
  } else {
    const seen = new Set();
    for (const z of activeZooms) {
      const bucket = tilesByZoom.get(z);
      if (!bucket) continue;
      for (const entry of bucket.entries) {
        if (!seen.has(entry.url)) {
          seen.add(entry.url);
          urls.push(entry.url);
        }
      }
    }
  }

  const trimmed =
    activeZooms.length < normalizedZooms.length ||
    (activeZooms.length === 1 && countTotal(activeZooms) > safeMax);

  return {
    urls,
    zoomLevels: activeZooms,
    tileCount: urls.length,
    estimatedKb: Math.round(urls.length * AVG_TILE_KB),
    trimmed,
  };
}

/**
 * Matches one of the curated North Bengal & Sikkim corridor presets, or builds
 * a bounded custom corridor pack directly from live route coordinates.
 */
export function resolveCorridorPreset(origin = "", destination = "", routePlan = null) {
  const destCandidates = [
    destination,
    routePlan?.destination,
    routePlan?.destination_resolved?.name,
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  const destSearchText = destCandidates.join(" ").toLowerCase();
  const matchedPreset = destSearchText
    ? CORRIDOR_PRESETS.find((preset) =>
        preset.keywords.some((kw) => destSearchText.includes(kw))
      )
    : null;

  const routePoints = extractRoutePoints(routePlan);
  const cleanOrigin = String(origin || routePlan?.origin || "Siliguri").trim();
  const cleanDest = destCandidates[0] || "";

  if (matchedPreset && isOriginCoveredByPreset(cleanOrigin, routePlan, matchedPreset.bounds)) {
    return buildPackConfig({
      corridor_id: matchedPreset.corridor_id,
      label: matchedPreset.label,
      bounds: matchedPreset.bounds,
      is_preset: true,
    });
  }

  const customBounds = pointsToPaddedBounds(routePoints);
  if (customBounds) {
    const originLabel = cleanOrigin || "Start";
    const destLabel = cleanDest || "Destination";
    const slugOrig = buildSlug(originLabel) || "origin";
    const slugDest = buildSlug(destLabel) || "corridor";
    return buildPackConfig({
      corridor_id: `custom_${slugOrig}_${slugDest}`,
      label: `${originLabel} – ${destLabel}`,
      bounds: customBounds,
      is_preset: false,
    });
  }

  if (matchedPreset) {
    return buildPackConfig({
      corridor_id: matchedPreset.corridor_id,
      label: matchedPreset.label,
      bounds: matchedPreset.bounds,
      is_preset: true,
    });
  }

  return null;
}

/**
 * Downloads a bounded offline corridor map pack into CORRIDOR_TILE_CACHE with
 * polite low concurrency (<= 4) and clean AbortSignal cancellation.
 */
export async function downloadCorridorPack(
  packConfig,
  { signal, onProgress } = {}
) {
  if (!packConfig || !packConfig.corridor_id || !packConfig.bounds) {
    throw new Error("Choose a corridor before saving an offline map pack.");
  }

  if (signal?.aborted) {
    throw makeAbortError();
  }

  const cacheStorage = getCacheStorage();
  if (!cacheStorage) {
    throw new Error("Offline maps are unavailable in this browser context.");
  }

  const tilePlan = computeCorridorTileUrls(packConfig.bounds, {
    maxTiles: MAX_TILES_PER_PACK,
    zoomLevels: packConfig.zoom_levels || DEFAULT_ZOOM_LEVELS,
  });

  const urls = tilePlan.urls;
  const total = urls.length;
  if (total === 0) {
    throw new Error("No map area could be resolved for this corridor.");
  }

  // Best-effort storage persistence so mobile browsers keep hill packs longer.
  try {
    if (typeof navigator !== "undefined" && typeof navigator.storage?.persist === "function") {
      navigator.storage.persist().catch(() => false);
    }
  } catch {
    // ignore permission or browser incompatibility
  }

  const cache = await cacheStorage.open(CORRIDOR_TILE_CACHE);
  const cachedUrls = [];
  const newlyCachedUrls = [];
  let completed = 0;
  let failed = 0;

  const emitProgress = () => {
    if (typeof onProgress === "function") {
      onProgress({
        completed,
        total,
        failed,
        percent: total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 100,
      });
    }
  };

  const cleanupAbortedTiles = async () => {
    if (newlyCachedUrls.length === 0) return;
    await Promise.all(
      newlyCachedUrls.map((url) => cache.delete(url).catch(() => false))
    );
  };

  try {
    emitProgress();

    for (let i = 0; i < urls.length; i += DOWNLOAD_CONCURRENCY) {
      if (signal?.aborted) {
        throw makeAbortError();
      }

      const batch = urls.slice(i, i + DOWNLOAD_CONCURRENCY);
      const results = await Promise.allSettled(
        batch.map(async (url) => {
          if (signal?.aborted) {
            throw makeAbortError();
          }

          try {
            const existing = await cache.match(url, { ignoreVary: true });
            if (existing) {
              cachedUrls.push(url);
              completed += 1;
              emitProgress();
              return;
            }

            const response = await fetch(url, { signal });
            if (signal?.aborted) {
              throw makeAbortError();
            }

            if (response && (response.ok || response.type === "opaque")) {
              await cache.put(url, response);
              cachedUrls.push(url);
              newlyCachedUrls.push(url);
            } else {
              failed += 1;
            }
          } catch (err) {
            if (err?.name === "AbortError" || signal?.aborted) {
              throw makeAbortError();
            }
            failed += 1;
          }

          completed += 1;
          emitProgress();
        })
      );

      if (
        signal?.aborted ||
        results.some((r) => r.status === "rejected" && r.reason?.name === "AbortError")
      ) {
        throw makeAbortError();
      }
    }

    if (signal?.aborted) {
      throw makeAbortError();
    }
  } catch (err) {
    if (err?.name === "AbortError" || signal?.aborted) {
      await cleanupAbortedTiles();
      throw makeAbortError();
    }
    throw err;
  }

  if (cachedUrls.length === 0) {
    throw new Error("Could not download map tiles right now. Check your signal and try again.");
  }

  const meta = {
    corridor_id: String(packConfig.corridor_id).trim(),
    label: String(packConfig.label || packConfig.corridor_id).trim(),
    downloaded_at: new Date().toISOString(),
    tile_count: cachedUrls.length,
    failed_count: failed,
    cached_urls: cachedUrls,
    estimated_kb: Math.round(cachedUrls.length * AVG_TILE_KB),
    zoom_levels: tilePlan.zoomLevels,
    bounds: normalizeBounds(packConfig.bounds),
  };

  await saveCorridorPackMeta(meta.corridor_id, meta);
  return meta;
}

export async function listDownloadedPacks() {
  return listCorridorPackMeta();
}

/**
 * Deletes tiles belonging solely to corridorId while preserving tiles shared
 * by any other still-installed corridor pack.
 */
export async function removeCorridorPack(corridorId) {
  const cleanId = String(corridorId || "").trim();
  if (!cleanId) return { removed: false, deletedTiles: 0, preservedSharedTiles: 0 };

  const allPacks = await listCorridorPackMeta();
  const targetPack = allPacks.find((p) => p?.corridor_id === cleanId) || null;
  const targetUrls = Array.isArray(targetPack?.cached_urls) ? targetPack.cached_urls : [];

  const sharedUrls = new Set();
  for (const pack of allPacks) {
    if (!pack || pack.corridor_id === cleanId) continue;
    if (!Array.isArray(pack.cached_urls)) continue;
    for (const url of pack.cached_urls) {
      sharedUrls.add(url);
    }
  }

  const urlsToDelete = targetUrls.filter((url) => !sharedUrls.has(url));
  const cacheStorage = getCacheStorage();

  if (cacheStorage && urlsToDelete.length > 0) {
    try {
      const cache = await cacheStorage.open(CORRIDOR_TILE_CACHE);
      await Promise.all(urlsToDelete.map((url) => cache.delete(url).catch(() => false)));
    } catch {
      // Proceed to remove metadata even if Cache API deletion fails in restricted contexts.
    }
  }

  await deleteCorridorPackMeta(cleanId);

  return {
    removed: true,
    deletedTiles: urlsToDelete.length,
    preservedSharedTiles: targetUrls.length - urlsToDelete.length,
  };
}

export async function getOfflineStorageEstimate() {
  try {
    if (typeof navigator === "undefined" || typeof navigator.storage?.estimate !== "function") {
      return null;
    }
    const est = await navigator.storage.estimate();
    const usage = Number(est?.usage);
    const quota = Number(est?.quota);
    if (!Number.isFinite(usage) || !Number.isFinite(quota)) return null;
    return {
      usedMb: Math.round((usage / (1024 * 1024)) * 10) / 10,
      quotaMb: Math.round((quota / (1024 * 1024)) * 10) / 10,
    };
  } catch {
    return null;
  }
}
