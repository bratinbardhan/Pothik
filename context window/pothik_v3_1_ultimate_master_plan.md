# Pothik V3.1 Ultimate Master Plan — Complete Architecture, Import Matrix & Phase-by-Phase Execution Spec

> **Target IDE / Agent:** Antigravity (Helium Extra High) using `.agent/rules/` and `.agents/skills/`
> **Repository Root:** `D:\Pothik`
> **Working Branch:** `v3.1-ui-overhaul` (branched from `main` at `a67ec42`)
> **Production Backend (FROZEN):** `https://pothik-bdeq.onrender.com` (`pothik-api v3.0.0`, SQLite WAL, `F22`–`F34`, hybrid CORS)
> **Production Frontend Target:** `apps/web/` (`@pothik/web`, Vite 8.4.0, React 19.3.1, Tailwind CSS 4.3.5, Motion 15.0.3, Vaul 1.1.2, Dexie 4.0.0, Zustand 5.0.0, MapLibre GL 6.22.0, Leaflet 1.9.4, Capacitor 7.0.0)
> **Read-Only Visual Reference:** `frontend/` (OG Pothik V2.6)

---

## 1. Executive Context & Why V3.1 Exists

Pothik V3.0.0 succeeded as an engineering platform (offline-first Dexie sync, 3D MapLibre terrain, Capacitor 7 Android shell, `F00`–`F34` engines, 293 Vitest tests, Playwright E2E). However, the V3.0.0 frontend (`apps/web/`) suffered two major product regressions compared to OG Pothik (`frontend/` V2.6):

1. **Aesthetic & Identity Regression:** The warm Himalayan editorial soul—paper-grain Sandalwood Cream canvas, full-bleed Kanchenjunga/stupa hero (*"The hills are calling. Let's plan your escape."*), overlapping white floating planner bar, top editorial navigation, regional destination photography, and illustrated Himalayan dividers/footer—was replaced by a sterile B2B left-sidebar and stacked boxy form cards.
2. **Feature Parity Regression:** Working OG V2.6 user-facing features (`AuthModal`, `ProfileMenu`, `ExploreTab`, `placePhotos.js`, `SharePreviewModal`, `PothikLinkPreview`, `InstallAppPrompt`, `LiveLocationBar`, `WellnessCareSection`, `AboutHelpPages`, `LegalPages`, `StatusPages`, `MountainFooter`, `NerWaveDivider`, `CherryBlossomBg`, `HeritagePanoramaSvg`) were omitted.

**Goal of V3.1:** Restore 100% of OG Pothik's visual identity and missing features inside `apps/web/`, elevate them with curated craft components (`21st.dev`, `reactbits.dev`, `motionsites.ai`) and purposeful motion (`GSAP`, `Lenis`, `Vanta.js`), and enforce zero AI-slop (`unslop-ui`, `taste-skill`, `ui-ux-pro-max`, `design-motion-principles`, `DESIGN.md`, `SuperDesign`)—while keeping every V3.0.0 engine, test, and `< 120 KB` gzipped initial JS budget strictly intact.

---

## 2. Conflict Resolution Precedence Matrix (Mandatory Reading for Agent)

Because `unslop-ui` (minimalist anti-slop) and `motionsites.ai` / `GSAP` / `ReactBits` (cinematic motion) have opposing rules, **Antigravity MUST resolve every design conflict using this strict hierarchy (Priority 1 always wins):**

| Priority | Authority | Non-Negotiable Scope |
| :--- | :--- | :--- |
| **1 (Highest)** | **V3 Field Safety, Tests & Performance Gates** | `< 120 KB` gz initial JS entry; zero emojis; all existing `data-testid`s & routes preserved; `360x800` zero horizontal overflow; Capacitor 7 Android stability; **Battery-Saver Trail Mode** (`data-trail-mode="true"`), **High-Contrast Sunlight**, **Elderly Large-Text**, **Reduced Motion**, and pure-black `#000000` `< 10%` OLED Survival Card (`SurvivalModePanel.tsx`). |
| **2** | **OG Pothik V2.6 Identity (`frontend/src/`)** | Paper-grain `#FBF9F4` canvas + warm radial top wash; `HeroLanding` + `hero.png` (*"The hills are calling. Let's plan your escape."*); single overlapping `#FFFFFF` floating planner card; top editorial nav + `PothikLogoMark`; `MountainFooter`, `NerWaveDivider`, `placePhotos.js` regional imagery. |
| **3** | **Anti-Slop & Taste (`unslop-ui` + `.unslop-ui/taste.md` + `ui-ux-pro-max`)** | Governs **all copy, forms, cards, utility screens (`/permits`, `/vault`, `/crew`), and contrast**: bans AI buzzwords (*"seamless"*, *"elevate"*, *"curated"*, *"smart"*, *"unlock"*), bans fake pulsing live dots, bans `hover:scale-105` card spam, bans dark-mode neon/glassmorphism from `21st.dev`/`ReactBits`, bans B2B left sidebars. |
| **4** | **Purposeful Motion & Craft (`design-motion-principles` + `motionsites.ai` + `GSAP` + `Lenis` + `Vanta.js` + `ReactBits`)** | Governs **selective editorial choreography ONLY**: `SplitText` hero entrance, `TiltedCard` on regional destination photos, `SpotlightCard` on Feasibility/Permit highlights, restrained `GSAP ScrollTrigger` reveals on `/plan`, optional desktop `Vanta.js` mist, and desktop `Lenis` smooth scroll on non-map routes. **Strictly forbidden** on `/live` map canvas, `SurvivalModePanel.tsx`, and `TactileBottomSheet.tsx` interiors. |

---

## 3. Canonical Design System Tokens

Every ported V2.6 component and every borrowed `21st.dev` / `reactbits.dev` component MUST be skinned to these exact tokens in `apps/web/src/design-system/tokens.css`:

* **Canvas:** `--pothik-canvas: #FBF9F4` (Soft Sandalwood Cream; `#FFFFFF` in `@media print`)
* **Paper Surface:** `--pothik-paper: #F1ECE1` (Warm Parchment)
* **Elevated Card:** `--pothik-surface: #FFFFFF` with `1px solid #E2DACB` hairline (`--pothik-hairline`)
* **Primary Ink:** `--pothik-ink: #132625` (Deep Pine Slate)
* **Muted Ink:** `--pothik-muted: #3B5250`
* **Forest Emerald (Primary CTA / Verified):** `--pothik-forest: #1B5E3F`
* **Muga Silk Gold (Advisory / Warm Accent):** `--pothik-gold: #C97A1B` (text-safe `#9A5B10`)
* **Himalayan Vermilion (Safety Alerts / Landslide / SOS Only):** `--pothik-alert: #B83227`
* **Forbidden Legacy V1.5 Hexes:** `#FDFBF7`, `#2A4356`, `#D48822`, `#2E6F40`, `#C0392B`
* **Typography:**
  * Display / Editorial: `'Newsreader', Georgia, 'Times New Roman', serif`
  * UI / Body: `'Manrope', system-ui, -apple-system, sans-serif`
  * Numeric / Mono (`tabular-nums`): `'IBM Plex Mono', ui-monospace, monospace` (mandatory for INR, elevations, coordinates, ETAs, room codes)

---

## 4. Complete Skills, Registries & Runtime Packages — What to Import & Where It Is Used

### 4.1 Antigravity Skills & Design Contracts (Install in Phase 0)

| Skill / Repo | Installation / Setup Command | Exact Location in `D:\Pothik` | Exact Purpose & Active Phases |
| :--- | :--- | :--- | :--- |
| **Workspace Rules** | Author directly | `.agent/rules/pothik-v3-1.md` | Always-on Antigravity rulebook enforcing Precedence Matrix, token palette, and frozen paths. |
| **Design System Spec** | Author directly (inspired by `awesome-claude-design`) | `DESIGN.md` | Root design architecture contract read by all skills. |
| **Taste Contract** | Author directly | `.unslop-ui/taste.md` | Explicit list of OG Pothik keeps vs banned AI-slop patterns & copy. |
| **Unslop UI** | `npx skills add felipebasurto/unslop-ui` | `.agents/skills/unslop-ui/` | Copy, border, and anti-slop audits (Phases 1–6). |
| **Taste Skill** | `npx skills add Leonxlnx/taste-skill --skill design-taste-frontend` | `.agents/skills/design-taste-frontend/` | Frontend visual taste calibration (Phases 1–5). |
| **UI UX Pro Max** | `npm install -g ui-ux-pro-max-cli` then `uipro init --ai antigravity` | `.agents/skills/ui-ux-pro-max/` | WCAG contrast, typography pairing, layout density checks (Phases 1, 2, 6). |
| **Design Motion Principles** | `npx skills add kylezantos/design-motion-principles` | `.agents/skills/design-motion-principles/` | Motion choreography creation & final Audit mode (Phases 1, 2, 6). |
| **MotionSites: Web Builder** | Save `SKILL.md` from `https://motionsites.ai/skills` | `.agents/skills/motionsites-web-builder/SKILL.md` | Editorial hero & page composition (Phases 1–2). |
| **MotionSites: Walk-In Website** | Save `SKILL.md` from `https://motionsites.ai/skills` | `.agents/skills/motionsites-walk-in/SKILL.md` | Tactile physical-place warmth for regional hill destinations (Phase 2). |
| **MotionSites: Cinematic Scroll** | Save `SKILL.md` from `https://motionsites.ai/skills` | `.agents/skills/motionsites-cinematic-scroll/SKILL.md` | ScrollTrigger pacing & section reveals on `/plan` (Phase 2). |
| **21st.dev CLI / MCP** | `npx -y @21st-dev/cli@latest setup` | MCP + `apps/web/src/components/crafted/` | Component discovery & `21st check src/ --fix` (Phases 2, 4, 6). |
| **React Bits Registry** | `npx jsrepo@latest add https://reactbits.dev/r/<Name>-TS-TW` | `apps/web/src/components/crafted/` | Source-owned `SplitText`, `TiltedCard`, `SpotlightCard` (Phases 2, 5). |
| **SuperDesign** | Install SuperDesign extension in Antigravity IDE | IDE Extension | Rapid side-by-side Tailwind v4 visual iteration. |

### 4.2 Complete Runtime Import-to-Placement Matrix (Zero Bloat & Zero Contention)

Every new runtime library or crafted component is mapped below with its **exact loading strategy**, **exact file path**, **exact usage**, and **mandatory safety guard**:

| Library / Source | Install / Import Method | Exact File in `apps/web/src/` | Where & How It Is Used | Mandatory Safety / Cleanup Guard |
| :--- | :--- | :--- | :--- | :--- |
| **`lenis`** | `npm --prefix apps/web install lenis` -> **Dynamic `import('lenis')`** inside `useEffect` | `components/shell/SmoothScrollProvider.tsx` (wrapped in `AppShell.tsx`) | Desktop inertial smooth scroll on `/plan`, `/crew`, `/permits`, `/vault`, `/about`. | **Disabled** when `pathname === '/live'`, `pointer: coarse` (mobile/touch), `trailMode === true`, or `reducedMotion === true`. Calls `lenis.stop()` when any `TactileBottomSheet` or modal opens; `lenis.destroy()` on unmount. |
| **`gsap` + `ScrollTrigger`** | `npm --prefix apps/web install gsap` -> **Dynamic `import('gsap')` & `import('gsap/ScrollTrigger')`** | `features/trip-studio/useEditorialScroll.ts` (used in `TripStudioPage.tsx`) | Restrained GPU-only (`opacity`, `transform: translateY`) section reveals & subtle hero parallax on `/plan`. | Uses `gsap.context()` with full `ctx.revert()` on unmount. Skipped entirely in Trail Mode, Reduced Motion, or Playwright test env if reduced motion is set. |
| **`vanta` + `three`** | `npm --prefix apps/web install three vanta` + `-D @types/three` -> **Dynamic `import('three')` & `import('vanta/dist/vanta.fog.min')`** | `components/atmosphere/HimalayanMistBg.tsx` (lazy-loaded on `/plan` only) | Subtle low-opacity Himalayan mist (`highlightColor: 0xFBF9F4`, `midtoneColor: 0xF1ECE1`, `lowlightColor: 0x1B5E3F`, `baseColor: 0xFBF9F4`, `speed: 0.45`) behind hero edge on desktop. | **Desktop-only (`>= 1024px`, `pointer: fine`)**, strictly `/plan` only. **Must call `effect.destroy()` on unmount/route-leave** so `/live` (`MapLibre3DCanvas.tsx`) never suffers WebGL context contention. Disabled in Trail Mode, Capacitor Android, and `< 10%` battery. |
| **ReactBits `SplitText`** | `jsrepo` -> adapted to `EditorialSplitText.tsx` | `components/crafted/EditorialSplitText.tsx` -> `TripStudioPage.tsx` | Editorial entrance for *"The hills are calling. Let's plan your escape."* in `Newsreader` serif. | Renders static `<h1>` immediately in Trail Mode, Reduced Motion, or SSR/test environments. |
| **ReactBits `TiltedCard`** | `jsrepo` -> adapted to `DestinationTiltCard.tsx` | `components/crafted/DestinationTiltCard.tsx` -> `HotPicksStrip.tsx` & `ExploreGallery.tsx` | Regional photography cards (`placePhotos.ts`) for Darjeeling, Gangtok, Mirik, Kalimpong, Lataguri, Lachung. | Zero tilt on touch devices, Trail Mode, or Reduced Motion. Light `#FFFFFF` + `#E2DACB` caption plate. |
| **ReactBits `SpotlightCard`** | `jsrepo` -> adapted to `EditorialSpotlightCard.tsx` | `components/crafted/EditorialSpotlightCard.tsx` -> `LiveFeasibilityGauge.tsx` & `PermitDeskPage.tsx` | Subtle warm Muga Gold (`rgba(201, 122, 27, 0.08)`) pointer spotlight on primary feasibility & permit summary cards. | Static `#FFFFFF` surface on touch / Trail Mode. No dark-mode neon glow. |
| **21st.dev Floating Bar** | Adapted to `FloatingPlannerBar.tsx` | `components/crafted/FloatingPlannerBar.tsx` -> `TripStudioPage.tsx` | Single elevated `#FFFFFF` planner card overlapping hero bottom edge (`-mt-12` desktop, `-mt-6` mobile), housing Origin, Swap, Destination, Days, Travelers, Budget + inline `VibePromptCard.tsx`. | Preserves all existing `/plan` input `data-testid`s and labels. Zero horizontal overflow at `360x800`. |
| **21st.dev Editorial Timeline** | Adapted into `ItineraryTimeline.tsx` | `features/trip-studio/ItineraryTimeline.tsx` | Clean day-by-day corridor itinerary with lockable stops, tabular INR costs, and altitude tags. | Preserves existing lock/unlock handlers and `CostBreakdownSheet.tsx` trigger. |
| **21st.dev Segmented Tabs** | Adapted into `CrewHubPage.tsx` | `features/crew-hub/CrewHubPage.tsx` | Refined segmented tab switcher (Roster, Checklist, Stop Voting, Expenses & UPI, Fair Meet-Up) with Motion `layoutId`. | Preserves keyboard navigation and all Crew Hub `data-testid`s. |

---

## 5. Complete OG V2.6 (`frontend/`) -> V3.1 (`apps/web/`) Feature & File Parity Map

| OG V2.6 Source (`frontend/`) | Target in `apps/web/` | Phase | Integration Notes |
| :--- | :--- | :--- | :--- |
| `src/assets/hero.png` | `src/assets/hero.png` | 0D / 2A | Full-bleed hero photo (`loading="eager"`, `fetchPriority="high"`). |
| `src/data/placePhotos.js` | `src/data/placePhotos.ts` | 0D / 2C | Strongly typed photo & attribution map for all hill corridors. |
| `public/og-preview.png`, `favicon*`, `icon-*`, `apple-touch-icon.png`, `robots.txt`, `sitemap.xml` | `public/*` | 0D | Sync brand/SEO files; **never** overwrite V3 `public/sw.js` or `public/manifest.webmanifest`. |
| `src/index.css` | `src/index.css` + `src/design-system/tokens.css` | 1A | Paper-grain SVG noise, warm radial top wash, selection tint, scrollbar, Trail/Sunlight overrides. |
| `src/components/PothikLogoMark.jsx` | `src/components/brand/PothikLogoMark.tsx` | 1B | Signature Pothik SVG brand emblem. |
| `src/components/WorkspaceNav.jsx`, `EditorialPageShell.jsx` | `src/components/shell/AppShell.tsx` | 1B | Sticky desktop top editorial nav replacing `240px` B2B left rail; slim `TripContextBar.tsx`; mobile bottom dock kept. |
| `src/components/MountainFooter.jsx`, `NerWaveDivider.jsx`, `HeritagePanoramaSvg.jsx`, `NatureAccents.jsx`, `CherryBlossomBg.jsx` | `src/components/atmosphere/*` | 1C | Illustrated footer, wave dividers, ambient petals (lazy; off in Trail Mode / mobile / `/live`). |
| `src/components/AuthModal.jsx`, `ProfileMenu.jsx` | `src/components/auth/AuthModal.tsx`, `ProfileMenu.tsx` | 1D | Lazy-loaded auth modal & header profile menu wired to Render `/api/auth/*` (guest-first offline fallback preserved). |
| `src/components/InstallAppPrompt.jsx`, `NetworkStatusBanner.jsx`, `StorageNoticeBanner.jsx` | `src/components/shell/*` | 1D | Harmonized with `useConnectivityStore.ts` and Dexie sync status. |
| `src/components/HeroLanding.jsx` | `src/features/trip-studio/TripStudioPage.tsx` | 2A | *"The hills are calling. Let's plan your escape."* hero + Pine Slate scrim + Trail Mode static header fallback. |
| `src/components/HotPicksStrip.jsx`, `ExploreTab.jsx`, `HoloExpeditionCard.jsx` | `src/features/trip-studio/HotPicksStrip.tsx`, `ExploreGallery.tsx` | 2C | Photo-rich regional discovery cards with `DestinationTiltCard.tsx`. |
| `src/components/LiveLocationBar.jsx` | `src/features/live-cockpit/LiveLocationBar.tsx` -> `LiveCockpitPage.tsx` | 3A | Wired to `nativeBridge.ts` / GPS without touching `LeafletMapCanvas.tsx` or `MapLibre3DCanvas.tsx` internals. |
| `src/components/SharePreviewModal.jsx`, `PothikLinkPreview.jsx` | `src/components/sharing/SharePreviewModal.tsx`, `PothikLinkPreview.tsx` | 4A | Lazy-loaded share modal wired into `CrewHubPage.tsx` and `TripStudioPage.tsx` alongside V3 Room-Join QR. |
| `src/components/WellnessCareSection.jsx` | `src/features/offline-vault/WellnessCareSection.tsx` -> `OfflineVaultPage.tsx` | 5B | Altitude & travel wellness care integrated alongside `DeadZoneCapsuleCard.tsx` and `HillUtilitiesPanel.tsx`. |
| `src/pages/AboutHelpPages.jsx`, `LegalPages.jsx`, `StatusPages.jsx` | `src/features/info/*` -> `src/routes/AppRouter.tsx` | 5C | Lazy-loaded `/about`, `/help`, `/privacy`, `/terms`, `/status` routes wired to `MountainFooter.tsx` & live `/api/health`. |

---

## 6. Exhaustive Phase-by-Phase & Subphase Execution Plan

> **Execution Rule:** Antigravity executes **strictly one phase per session**, pushes to `v3.1-ui-overhaul`, prints all gate outputs, and pauses for visual sign-off on the Vercel Preview URL before starting the next phase.

---

### Phase 0: Workspace Safety, Antigravity Skills, Design Contracts & Asset Staging

* **Subphase 0A — Optional Production Rollback (User Action in Vercel):**
  * If you want `pothik-planner.vercel.app` serving OG V2.6 while V3.1 builds on Preview, switch **Vercel -> `pothik` -> Settings -> Root Directory** back to `frontend` and redeploy `a67ec42`.
* **Subphase 0B — Branch Isolation & Runtime Package Install:**
  * Checkout `main` (`a67ec42`), create branch `v3.1-ui-overhaul`.
  * Run `npm --prefix apps/web install gsap lenis three vanta` and `npm --prefix apps/web install -D @types/three`.
  * Record baseline `npm --prefix apps/web run build` entry chunk gzip size and `npm --prefix apps/web run test:run` count (293 tests).
* **Subphase 0C — Antigravity Skills & Contracts:**
  * Install `unslop-ui`, `taste-skill`, `ui-ux-pro-max`, `design-motion-principles`, and save the 3 `motionsites.ai` skills (`web-builder`, `walk-in`, `cinematic-scroll`) into `.agents/skills/`.
  * Author `D:\Pothik\DESIGN.md`, `D:\Pothik\.unslop-ui\taste.md`, and `D:\Pothik\.agent\rules\pothik-v3-1.md`.
* **Subphase 0D — Static OG Asset Staging:**
  * Copy `frontend/src/assets/hero.png` -> `apps/web/src/assets/hero.png`.
  * Port `frontend/src/data/placePhotos.js` -> `apps/web/src/data/placePhotos.ts`.
  * Sync `og-preview.png`, favicons, icons, `robots.txt`, and `sitemap.xml` from `frontend/public/` -> `apps/web/public/` (preserving V3 `sw.js` and `manifest.webmanifest`).
* **Phase 0 Gate:** `npm --prefix apps/web run typecheck`, `npm --prefix apps/web run build` (`< 120 KB` gz), `npm --prefix apps/web run test:run` (all 293 green).

---

### Phase 1: Global Editorial Shell, Paper-Grain Canvas, Lenis & Brand Chrome

* **Subphase 1A — Paper-Grain Canvas & Softened Card Tokens:**
  * Read `frontend/src/index.css` and port the SVG paper-grain noise, warm top radial wash, linear parchment fade, `::selection`, and custom scrollbar into `apps/web/src/index.css`.
  * Update `apps/web/src/design-system/tokens.css` and `apps/web/src/design-system/EditorialCard.tsx` to replace heavy uniform borders with `#FFFFFF` elevated cards + `1px solid #E2DACB` hairlines and Trail Mode / High-Contrast overrides.
* **Subphase 1B — Top Editorial Navigation (`AppShell.tsx` Overhaul):**
  * Read `frontend/src/components/PothikLogoMark.jsx` and `WorkspaceNav.jsx`.
  * Port `PothikLogoMark.tsx` into `apps/web/src/components/brand/PothikLogoMark.tsx`.
  * Refactor `apps/web/src/components/shell/AppShell.tsx`: remove the `240px` B2B desktop left sidebar and replace it with a sticky desktop top editorial header (Left: `PothikLogoMark` + `Pothik` `Newsreader` wordmark; Center: 5-destination nav with Motion `layoutId` active pill; Right: Offline badge, `DisplaySettingsSheet` trigger, `ProfileMenu` / Sign-In).
  * Render `TripContextBar.tsx` as a slim editorial sub-ribbon below the header (hidden on `/live` so the map stays full-bleed). Keep the thumb-reachable 5-destination bottom dock on mobile (`< 1024px`).
* **Subphase 1C — Smooth Scroll & Atmospheric Framing:**
  * Create `apps/web/src/components/shell/SmoothScrollProvider.tsx` using dynamic `import('lenis')` with `/live`, touch, Trail Mode, Reduced Motion, and sheet/modal pause guards.
  * Port `MountainFooter.jsx`, `NerWaveDivider.jsx`, `HeritagePanoramaSvg.jsx`, `NatureAccents.jsx`, and lazy `CherryBlossomBg.jsx` into `apps/web/src/components/atmosphere/`.
  * Render `MountainFooter` globally inside `AppShell.tsx` on all scrollable routes (omitted on `/live` and `@media print`).
* **Subphase 1D — Auth, Profile, PWA Install & Status Chrome:**
  * Port `AuthModal.jsx` (lazy) and `ProfileMenu.jsx` into `apps/web/src/components/auth/` wired to Render `/api/auth/*`.
  * Port `InstallAppPrompt.jsx`, `NetworkStatusBanner.jsx`, and `StorageNoticeBanner.jsx` into `apps/web/src/components/shell/` synced with `useConnectivityStore.ts`.
* **Phase 1 Gate:** `typecheck` + `build` (`< 120 KB` gz, `lenis` in lazy chunk) + `test:run` + `test:e2e` (`360x800` & `1440x900`) + Vercel Preview visual sign-off.

---

### Phase 2: `/plan` (`features/trip-studio/`) — Himalayan Hero, Floating Planner & Discovery

* **Subphase 2A — Atmospheric Himalayan Hero & Optional Desktop Mist:**
  * Read `frontend/src/components/HeroLanding.jsx` for exact copy, spacing, and visual hierarchy.
  * Create `apps/web/src/components/crafted/EditorialSplitText.tsx` (`ReactBits SplitText` adapted to `Newsreader` serif with static Trail Mode fallback).
  * Create `apps/web/src/components/atmosphere/HimalayanMistBg.tsx` (lazy desktop-only `Vanta.js` FOG with mandatory `destroy()` on unmount).
  * Render the full-width rounded Himalayan Hero (`assets/hero.png`, Deep Pine Slate scrim, *"The hills are calling. Let's plan your escape."*) at the top of `TripStudioPage.tsx`, with a crisp static Pine Slate + topographic SVG banner in Trail Mode.
* **Subphase 2B — Overlapping Floating Planner Card & Horizontal Preset Chips:**
  * Create `apps/web/src/components/crafted/FloatingPlannerBar.tsx` overlapping the hero bottom edge (`-mt-12` desktop, `-mt-6` mobile).
  * Merge Origin, Swap, Destination, Days, Travelers, Budget Ceiling, and inline `VibePromptCard.tsx` (`F01`) into this single `#FFFFFF` elevated card.
  * Move `regionalPresets.ts` Quick Hill Presets directly beneath the floating card as sleek single-row horizontal scrollable pill chips.
* **Subphase 2C — Destination Photography, Hot Picks & Explore Gallery:**
  * Create `apps/web/src/components/crafted/DestinationTiltCard.tsx` (`ReactBits TiltedCard` skinned to `#FFFFFF` / `#E2DACB`, static on touch & Trail Mode).
  * Upgrade `HotPicksStrip.tsx` and build `ExploreGallery.tsx` using `placePhotos.ts` so every hill destination displays real regional photography with one-click corridor load.
* **Subphase 2D — Editorial Below-the-Fold Rebalance & Restrained ScrollTrigger:**
  * Create `apps/web/src/components/crafted/EditorialSpotlightCard.tsx` (`ReactBits SpotlightCard` with subtle warm Muga Gold tint) and wrap `LiveFeasibilityGauge.tsx` (`F22`).
  * Create `apps/web/src/features/trip-studio/useEditorialScroll.ts` (dynamic `GSAP` + `ScrollTrigger` with `gsap.context()` cleanup).
  * Separate sections with `NerWaveDivider`: (1) Feasibility + Budget Tiers side-by-side, (2) `FareBenchmarkCard.tsx` (`F29`) + `AltitudeAmsChart.tsx` (`F30`) two-column pairing, (3) `ItineraryTimeline.tsx` (`21st.dev` editorial timeline) + `HeritagePanoramaSvg` accent.
* **Phase 2 Gate:** All `/plan` `data-testid`s intact; `typecheck` + `build` (`< 120 KB` gz) + `test:run` + `test:e2e` + Vercel Preview sign-off at `1440x900` and `360x800`.

---

### Phase 3: `/live` (`features/live-cockpit/`) — Editorial HUD & Location Bar

* **Subphase 3A — Live Location Bar & Editorial Map HUD:**
  * Read `frontend/src/components/LiveLocationBar.jsx` and port to `apps/web/src/features/live-cockpit/LiveLocationBar.tsx` wired to `nativeBridge.ts` / GPS.
  * Restyle floating corridor pills, 2D OSM/Topo vs. 3D MapLibre toggle, and road/weather status chips in `LiveCockpitPage.tsx` using `#FBF9F4` / `#FFFFFF` hairline surfaces (strictly zero Motion layout wrappers around `LeafletMapCanvas.tsx` or `MapLibre3DCanvas.tsx`; `Lenis` and `Vanta` strictly off on `/live`).
* **Subphase 3B — Trigger & Offline Pack Sheet Polish:**
  * Align `ProactiveBanner.tsx`, `ProactiveBypassSheet.tsx` (`F24`), `CorridorDetailSheet.tsx`, and `OfflinePacksSheet.tsx` (`F25`) to V3.1 typography and hairlines while preserving the Vaul `TactileBottomSheet.tsx` pinned non-scrolling footer at `360x800`.
* **Phase 3 Gate:** Zero WebGL/console errors; 2D/3D toggle, bypass apply, and offline corridor preview pass `typecheck` + `build` + `test:run` + `test:e2e`.

---

### Phase 4: `/crew` (`features/crew-hub/`) — Social Sharing & Editorial Group Ergonomics

* **Subphase 4A — Rich Trip Sharing & Link Previews:**
  * Read `frontend/src/components/SharePreviewModal.jsx` and `PothikLinkPreview.jsx`.
  * Port to `apps/web/src/components/sharing/SharePreviewModal.tsx` (lazy) and `PothikLinkPreview.tsx`, wired into `CrewHubPage.tsx` and `TripStudioPage.tsx` alongside the V3 Room-Join QR plate (`168x168px` `#FFFFFF` quiet zone).
* **Subphase 4B — Editorial Polish of All 5 Crew Hub Segments:**
  * Upgrade `CrewHubPage.tsx` segment switcher with refined `21st.dev` segmented tabs (`layoutId`).
  * Harmonize `CrewRosterPanel.tsx`, `CrewChecklistPanel.tsx` (preserving `>= 56px` swipe-to-check), `StopVotingPanel.tsx` (`F32`), `ExpenseLedgerPanel.tsx`, `UpiSettleSheet.tsx` (`F25` `224x224px` QR + `MonoMetric` INR), and `FairMeetupPanel.tsx` (`F06`) to the softened `#FFFFFF` + `#E2DACB` surface system.
* **Phase 4 Gate:** Offline sync queue, swipe-to-check, stop voting, UPI QR, and Share Preview Modal pass `typecheck` + `build` + `test:run` + `test:e2e`.

---

### Phase 5: `/permits`, `/vault`, & OG Trust / Wellness Pages

* **Subphase 5A — Permit Desk (`/permits`) Polish:**
  * Align `PermitDeskPage.tsx` (`F28`) with `EditorialSpotlightCard.tsx` for active permit requirements, crisp non-Aadhaar ID warning banners (Muga Gold / Vermilion semantics), interactive checklists, closure calendars, and Rangpo/Melli handoff cards.
* **Subphase 5B — Offline Vault (`/vault`) & Wellness Care Integration:**
  * Align `OfflineVaultPage.tsx` (`DeadZoneCapsuleCard.tsx`, `FieldDossierCard.tsx`, `FieldDossierSheet.tsx`, `HillUtilitiesPanel.tsx`, `MicroWaypointsPanel.tsx`, `HillPhrasebookPanel.tsx`, `EmergencySosPanel.tsx`) to the V3.1 editorial surface system.
  * Keep `SurvivalModePanel.tsx` strictly pure-black `#000000` OLED with zero animations and oversized `#B83227` `112` dial buttons.
  * Port `frontend/src/components/WellnessCareSection.jsx` into `apps/web/src/features/offline-vault/WellnessCareSection.tsx` and integrate cleanly into `/vault`.
* **Subphase 5C — OG Trust & Utility Footer Routes (Lazy-Loaded):**
  * Port `AboutHelpPages.jsx`, `LegalPages.jsx`, and `StatusPages.jsx` into `apps/web/src/features/info/` as `React.lazy()` routes (`/about`, `/help`, `/privacy`, `/terms`, `/status`) in `AppRouter.tsx`, linked from `MountainFooter.tsx` (with `/status` reading live Render `/api/health`).
* **Phase 5 Gate:** All 10 routes render cleanly on `1440x900` and `360x800`; `@media print` `#FFFFFF` A4 dossier verified; initial JS `< 120 KB` gz; `test:run` + `test:e2e` green.

---

### Phase 6: Automated Unslop, Motion & Accessibility Quality Audits

* **Subphase 6A — Anti-Slop Audit (`unslop-ui`):**
  * Run `unslop-ui` across `apps/web/src/features/` and `apps/web/src/components/` against `.unslop-ui/taste.md`. Strip any leaked AI buzzwords, generic filler copy, fake badges, or dark-mode classes.
* **Subphase 6B — Motion Audit (`design-motion-principles`):**
  * Run `design-motion-principles` in Audit mode: verify zero `scale(0)` springs, zero `transition-all`, zero `hover:scale-105` spam, clean `gsap.context()` / `Vanta.destroy()` / `Lenis.destroy()` lifecycles, and 100% static fallbacks in Trail Mode & `prefers-reduced-motion`.
* **Subphase 6C — Component & WCAG Contrast Audit (`21st.dev` + `ui-ux-pro-max`):**
  * Run `21st check src/ --fix` and `ui-ux-pro-max` contrast checks across Default, High-Contrast Sunlight, and Elderly Large-Text modes.
* **Phase 6 Gate:** Zero critical audit findings; `typecheck` + `build` + `test:run` + `test:e2e` green.

---

### Phase 7: Final Release Gate, Capacitor 7 Sync & V3.1.0 Production Cutover

* **Subphase 7A — Full Automated CI & Bundle Verification:**
  * `npm --prefix apps/web run typecheck`
  * `npm --prefix apps/web run build` (verify initial JS entry `< 120 KB` gz; verify `gsap`, `lenis`, `three`, `vanta`, and `/about`..`/status` are strictly code-split lazy chunks; verify zero legacy V1.5 hexes and zero emojis).
  * `npm --prefix apps/web run test:run` (all 293+ Vitest tests green).
  * `npm --prefix apps/web run test:e2e` (all Playwright `360x800` & `1440x900` journeys green).
  * `.\.venv\Scripts\pytest.exe backend` (zero backend regressions).
* **Subphase 7B — Capacitor 7 Android Web Asset Sync:**
  * Run `npm --prefix apps/web run cap:sync:android` and verify clean Android asset sync with intact hardware back-button (`overlayBackStack.ts`), GPS, PDF share, and UPI Intent hooks.
* **Subphase 7C — Visual Sign-Off & Production Cutover (`v3.1.0`):**
  * Final visual walkthrough on `v3.1-ui-overhaul` Vercel Preview across all 10 routes and all 4 Field Display Modes.
  * Merge `v3.1-ui-overhaul` -> `main`, tag `v3.1.0`, confirm **Vercel -> Root Directory** is `apps/web`, and pass the 4/4 live Render + Vercel production smoke check.

---

## 7. Quick-Reference Verification Commands (Run at Every Phase Gate)

```powershell
Set-Location D:\Pothik
npm --prefix apps/web run typecheck
npm --prefix apps/web run build
npm --prefix apps/web run test:run
npm --prefix apps/web run test:e2e
```