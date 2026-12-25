const SHELL_CACHE = "pothik-shell-v3";
const TILE_CACHE = "pothik-corridor-tiles-v1";
const PRESERVED_CACHES = new Set([SHELL_CACHE, TILE_CACHE]);
const SHELL_PRECACHE_URLS = ["/", "/manifest.webmanifest"];

const OSM_TILE_RE =
  /^https:\/\/(?:[abc]\.)?tile\.openstreetmap\.org\/(\d+)\/(\d+)\/(\d+)\.png$/i;
const TOPO_TILE_RE =
  /^https:\/\/(?:[abc]\.)?tile\.opentopomap\.org\/(\d+)\/(\d+)\/(\d+)\.png$/i;

function resolveCanonicalTileUrl(urlString) {
  const osmMatch = OSM_TILE_RE.exec(urlString);
  if (osmMatch) {
    return `https://tile.openstreetmap.org/${osmMatch[1]}/${osmMatch[2]}/${osmMatch[3]}.png`;
  }
  const topoMatch = TOPO_TILE_RE.exec(urlString);
  if (topoMatch) {
    return `https://tile.opentopomap.org/${topoMatch[1]}/${topoMatch[2]}/${topoMatch[3]}.png`;
  }
  return null;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(SHELL_CACHE);
        await cache.addAll(SHELL_PRECACHE_URLS);
      } catch {
        // Ignore transient install-time pre-cache failures.
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => !PRESERVED_CACHES.has(key))
            .map((key) => caches.delete(key))
        );
      } catch {
        // Preserve existing caches if enumeration fails.
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(request.url);
  } catch {
    return;
  }

  if (
    parsedUrl.pathname.startsWith("/api/") ||
    parsedUrl.pathname.startsWith("/ws/")
  ) {
    return;
  }

  const canonicalTileUrl = resolveCanonicalTileUrl(request.url);
  if (canonicalTileUrl) {
    event.respondWith(
      (async () => {
        try {
          const tileCache = await caches.open(TILE_CACHE);
          const cachedCanonical = await tileCache.match(canonicalTileUrl, {
            ignoreVary: true,
          });
          if (cachedCanonical) {
            return cachedCanonical;
          }
          const cachedRaw = await tileCache.match(request, {
            ignoreVary: true,
          });
          if (cachedRaw) {
            return cachedRaw;
          }
          return await fetch(request);
        } catch {
          return new Response("Offline tile unavailable", {
            status: 503,
            statusText: "Offline",
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
      })()
    );
    return;
  }

  if (parsedUrl.origin !== self.location.origin) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            const shellCache = await caches.open(SHELL_CACHE);
            shellCache.put("/", copy).catch(() => undefined);
          }
          return networkResponse;
        } catch {
          const shellCache = await caches.open(SHELL_CACHE);
          const cachedShell =
            (await shellCache.match(request)) || (await shellCache.match("/"));
          if (cachedShell) {
            return cachedShell;
          }
          return new Response("Offline", {
            status: 503,
            statusText: "Offline",
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
      })()
    );
    return;
  }

  if (parsedUrl.pathname.startsWith("/assets/")) {
    event.respondWith(
      (async () => {
        const shellCache = await caches.open(SHELL_CACHE);
        const cached = await shellCache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === "basic") {
              shellCache.put(request, response.clone()).catch(() => undefined);
            }
            return response;
          })
          .catch(() => cached);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        const resolved = await networkPromise;
        return (
          resolved ||
          new Response("Asset unavailable offline", {
            status: 503,
            statusText: "Offline",
          })
        );
      })()
    );
  }
});
