---
name: pothik-web-standards-seo
description: "PWA installability (manifest, icons, zero-dependency Service Worker, beforeinstallprompt, iOS A2HS), SPA routing, Vercel rewrites/headers, OG/Twitter/in-app link previews, crafted HTTP status pages (101/102/400/401/403/404/429/500/503/Offline) with auto-redirect, ErrorBoundary, and regional legal/trust pages for Pothik. Do not use for backend APIs or Three.js shaders."
---

# Pothik Web Standards, PWA & Trust Pages Skill

## 1. Installable PWA & Service Worker Architecture
- Icon & asset suite in `frontend/public/`:
  - `favicon.svg`, multi-size `favicon.ico` (`16x16`, `32x32`, `48x48`), `favicon-16x16.png`, `favicon-32x32.png`.
  - `apple-touch-icon.png` (`180x180`, deep pine-slate `#132625` ground with safe inset padding).
  - `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, plus `screenshots/desktop-wide.png` (`form_factor: "wide"`) and `screenshots/mobile-narrow.png` (`form_factor: "narrow"`).
- `frontend/public/site.webmanifest`:
  - `name: "Pothik — Adaptive Hill & Local Travel Companion"`, `short_name: "Pothik"`, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `theme_color: "#132625"`, `background_color: "#FBF9F4"`, `orientation: "portrait-primary"`, plus quick `shortcuts` (Discover, Routes, Emergency SOS).
- Zero-dependency `frontend/public/sw.js` (Vite 8 / Rolldown safe):
  - Versioned cache (`pothik-shell-v1`), pruning older caches on `activate`.
  - **Network-First** for HTML navigations and `/api/*` requests (never serve stale live OSRM routes or budget pricing); on navigation network failure, serve cached app shell or `/offline`.
  - **Cache-First** for hashed static assets (`/assets/*`, icons, manifest, fonts).
  - Support `SKIP_WAITING` message for clean one-click updates.
- Custom `<InstallAppPrompt />` & `src/utils/pwa.js`:
  - Capture `beforeinstallprompt` on Android/Desktop Chromium for a clean one-tap **Install Pothik** trigger.
  - Auto-hide install prompts when `matchMedia("(display-mode: standalone)").matches` or `navigator.standalone` is true, or when dismissed in `localStorage`.
  - On iOS Safari (no `beforeinstallprompt`), show a compact non-intrusive `"Tap Share -> Add to Home Screen"` tip.
  - Surface a quiet `"New version ready — Refresh"` toast whenever a waiting Service Worker is detected.

## 2. SPA Routing, Vercel Rewrites & Security Headers
- Use `react-router-dom` `BrowserRouter` with clean route map:
  - `/` (Main Pothik Planner)
  - `/terms`, `/privacy`, `/disclaimer`, `/cookies`, `/about`, `/help`
  - `/offline`, `/status/:code` (`101`, `102`, `400`, `401`, `403`, `404`, `429`, `500`, `503`)
  - `*` (Wildcard catch-all -> branded `404`)
- `frontend/vercel.json`:
  - Rewrite non-file app routes to `/index.html` while keeping `/sw.js`, `/site.webmanifest`, `/robots.txt`, `/sitemap.xml`, `/browserconfig.xml`, `/favicon*`, `/icon-*`, `/apple-touch-icon.png`, `/og-preview.png`, and `/screenshots/*` served directly.
  - Set `Cache-Control: no-cache, no-store, must-revalidate` on `/sw.js` and `public, max-age=31536000, immutable` on `/assets/*`.
  - Set security headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`.

## 3. Crafted HTTP Status, Error & Offline Pages + Auto-Redirect
- Provide themed experiences for:
  - `101` (Switching Protocols — Live Crew Room WebSocket Handshake)
  - `102` (Processing — Preparing Multi-Corridor Route / Trip Pass Dossier)
  - `400` (Malformed Shared Trip Link), `401` (Sign-In Required), `403` (Restricted Crew Access)
  - `404` (Trail Not Found in the Mist), `429` (Too Many Requests — Brief Cooldown)
  - `500` (Unexpected Trail Interruption), `503` (Mountain Server Waking Up)
  - `Offline` (No Hill Signal — displays cached Trip Pass guidance & tap-to-call helplines `112`, `1363`, `108`)
- Auto-Redirect UX Standard:
  - Use an **8-second circular SVG countdown** back to `/` on error pages (`400`, `401`, `403`, `404`, `429`, `500`, `503`) with explicit **Pause / Resume** and **Return Home Now** controls (`min-h-[44px]`).
  - Include contextual primary actions (`Sign In` on `401`, `Retry` on `500`/`503`, `Check Connection` on `Offline`).
  - Pause automatic countdowns cleanly when `reduceMotion` is enabled or user pauses.
- Resilience Wrappers:
  - Wrap the app root in `<AppErrorBoundary />` (renders branded `500` recovery without white-screen crash).
  - Mount a live `<NetworkStatusBanner />` responding to browser `online` / `offline` events.

## 4. Social & In-App Link Previews + SEO Hygiene
- `frontend/index.html` must include Open Graph (`og:title`, `og:description`, `og:image` -> `/og-preview.png` `1200x630`, `og:type`, `og:site_name`), Twitter (`summary_large_image`), canonical link, theme-color `#132625`, and JSON-LD `WebApplication` structured data.
- Create `src/hooks/usePageMeta.js` to update `document.title` and meta description dynamically per route.
- Create `PothikLinkPreview.jsx` (desktop hover / mobile info-tap rich preview popover for stays, circuits, and internal links) and `SharePreviewModal.jsx` (live WhatsApp/X share card preview + Copy Link + `navigator.share()`).

## 5. Regional Legal, Trust, About & Help Pages
- Render all editorial pages inside a shared `<EditorialPageShell />` (minimal header, skip-to-content `#main-content`, sticky TOC, last-updated stamp, Back-to-Planner bar, and `MountainFooter`).
- Ground copy specifically in North Bengal, Dooars, and Sikkim travel:
  - `/terms`, `/privacy`, `/disclaimer` (monsoon landslides, Sikkim ILP/RAP for Nathula/Lachung/Lachen/Zuluk, Dooars permits), `/cookies` (transparent `localStorage` inventory + working **Reset Local Preferences** action), `/about` (`পথিক` heritage ethos), and `/help` (expandable FAQ).
- Show a quiet, non-intrusive first-visit `<StorageNoticeBanner />` linking to `/cookies` and `/privacy`.

## 6. Palette, Typography & Hygiene Lock
- Strictly use Pothik's 60-30-10 palette (`#FBF9F4`, `#F1ECE1`, `#132625`, `#3B5250`, `#1B5E3F`, `#C97A1B`, `#B83227`), `Newsreader` + `Manrope` + `IBM Plex Mono`, `<PothikSelect />` (zero native `<select>`), zero emojis, zero developer telemetry strings, and zero `"Ananya"`.
