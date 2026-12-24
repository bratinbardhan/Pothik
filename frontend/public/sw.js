const CACHE_NAME = "pothik-shell-v1";
const CORRIDOR_TILE_CACHE = "pothik-corridor-tiles-v1";
const PRESERVED_CACHES = new Set([CACHE_NAME, CORRIDOR_TILE_CACHE]);
// Exact tile hosts used by PothikMap.jsx (OSM street & OpenTopoMap topo layers).
const ALLOWED_TILE_HOST_RE = /^(?:[abc]\.)?tile\.(?:openstreetmap|opentopomap)\.org$/i;
const XYZ_TILE_PATH_RE = /^\/\d+\/\d+\/\d+\.png$/i;
const PRECACHE_URLS = [
  "/",
  "/site.webmanifest",
  "/favicon.svg",
  "/favicon.ico",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/og-preview.png",
];

const OFFLINE_FALLBACK_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#132625" />
  <title>No Hill Signal | Pothik</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#FBF9F4;color:#132625;font-family:system-ui,-apple-system,sans-serif;padding:24px;}
    .card{max-width:460px;width:100%;background:#132625;color:#FBF9F4;border:1px solid rgba(201,122,27,0.4);border-radius:22px;padding:28px;box-shadow:0 20px 44px rgba(19,38,37,0.2);}
    .eyebrow{font-family:monospace;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#C97A1B;margin:0 0 8px;}
    h1{font-family:Georgia,serif;font-size:28px;margin:0 0 10px;line-height:1.15;}
    p{font-size:14px;line-height:1.55;color:rgba(251,249,244,0.82);margin:0 0 18px;}
    .helplines{background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);border-radius:14px;padding:12px 14px;margin:0 0 18px;font-size:13px;}
    .row{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.08);}
    .row:last-child{border-bottom:none;}
    a.num{color:#C97A1B;font-family:monospace;font-weight:700;text-decoration:none;}
    button{width:100%;min-height:44px;border:none;border-radius:999px;background:#1B5E3F;color:#FBF9F4;font-weight:700;font-size:14px;cursor:pointer;}
  </style>
</head>
<body>
  <main class="card">
    <p class="eyebrow">Pothik · Offline Hill Signal Mode</p>
    <h1>Mobile signal dropped along the corridor.</h1>
    <p>Mountain passes across Darjeeling, Kalimpong, and Sikkim often lose reception. Use your saved Trip Pass PDF or dial regional helplines below.</p>
    <div class="helplines">
      <div class="row"><span>National Emergency</span><a class="num" href="tel:112">112</a></div>
      <div class="row"><span>West Bengal Tourism</span><a class="num" href="tel:1363">1363</a></div>
      <div class="row"><span>Ambulance &amp; Medical</span><a class="num" href="tel:108">108</a></div>
      <div class="row"><span>Sikkim Hill Control</span><a class="num" href="tel:03592202637">03592-202637</a></div>
    </div>
    <button type="button" onclick="window.location.reload()">Retry Connection</button>
  </main>
</body>
</html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => undefined))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("pothik-shell-") && !PRESERVED_CACHES.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Corridor map tiles (OSM & OpenTopoMap): Cache-First with network fallback.
  // Never routes POST, WebSocket, or /api/ mutations through the tile cache.
  const isAllowedTile =
    url.protocol === "https:" &&
    ALLOWED_TILE_HOST_RE.test(url.hostname) &&
    XYZ_TILE_PATH_RE.test(url.pathname);

  if (isAllowedTile) {
    event.respondWith(
      caches.open(CORRIDOR_TILE_CACHE).then(async (tileCache) => {
        const cachedTile =
          (await tileCache.match(req, { ignoreVary: true })) ||
          (await caches.match(req, { ignoreVary: true }));
        if (cachedTile) return cachedTile;
        return fetch(req);
      })
    );
    return;
  }

  // Never intercept other cross-origin requests (OSRM, Photon, Overpass, weather, fonts, or API servers)
  if (url.origin !== self.location.origin) return;

  // Never cache live backend API endpoints or Vite dev HMR paths
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/ws/") ||
    url.pathname.startsWith("/@vite") ||
    url.pathname.startsWith("/@react-refresh") ||
    url.pathname.startsWith("/src/") ||
    url.pathname.startsWith("/node_modules/")
  ) {
    return;
  }

  // HTML Navigation: Network-First -> cached SPA shell -> branded Offline fallback
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/", copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(async () => {
          const cachedShell = (await caches.match(req)) || (await caches.match("/"));
          if (cachedShell) return cachedShell;
          return new Response(OFFLINE_FALLBACK_HTML, {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        })
    );
    return;
  }

  // Static Hashed Assets & Icons: Cache-First with background refresh
  const isStaticAsset =
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/screenshots/") ||
    /\.(?:png|ico|svg|webp|jpg|jpeg|woff2|css|js|webmanifest)$/i.test(url.pathname);

  if (isStaticAsset && url.pathname !== "/sw.js") {
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkFetch = fetch(req)
          .then((res) => {
            if (res && res.ok && res.type === "basic") {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
