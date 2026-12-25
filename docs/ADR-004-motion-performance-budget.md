# ADR-004: Motion Choreography, Map Isolation & Performance Budgets

## Status
Accepted (Target V3 Rebuild Baseline — Branch `v3-rebuild`)

## Date
2026-12-25

## Context
Mid-range Android phones on congested 3G mountain links (Siliguri outskirts, Kurseong, Kalimpong, Gangtok) punish bloated JavaScript bundles, layout-thrashing animations, and unisolated WebGL canvases. In V2.6.0, wrapping dense legacy tabs and 2D/3D maps inside heavy containers increased jank and diluted visual calm.

Pothik V3 must feel crisp, grounded, and tactile at `60-120fps` while preserving outdoor glare readability through its canonical 60-30-10 editorial palette (`#FBF9F4` canvas, `#F1ECE1` parchment, `#132625` ink, `#3B5250` muted, `#1B5E3F` emerald, `#C97A1B`/`#9A5B10` Muga gold, `#B83227` vermilion), typography (`Newsreader`, `Manrope`, `IBM Plex Mono` with `tabular-nums`), and strictly zero emojis. *(Legacy hexes `#FDFBF7`, `#2A4356`, `#D48822`, `#2E6F40`, and `#C0392B` are permanently forbidden in V3 UI and PDF code.)*

## Decision
Standardize Pothik V3 motion, map isolation, 3D atmosphere, and bundle discipline around **Motion for React v15 (`motion/react` `15.0.x`)**, **Vaul** bottom sheets, **lazy-loaded MapLibre GL JS v6 (`6.23.x`)**, and hard numeric performance budgets enforced in Vite builds, Lighthouse audits, and CI.

## Motion Choreography & GPU Rules

### 1. Engine & Global Wrapper
- Import strictly from `motion/react` (`15.0.x`).
- Wrap the application root in `<LazyMotion features={domAnimation}>` (not `domMax`, keeping the motion runtime lean) and `<MotionConfig reducedMotion="user">`.
- Standard editorial timing curve: `[0.22, 1, 0.36, 1]`.

### 2. Core Choreography Vocabulary
- **Route Glide:** Directional `AnimatePresence mode="wait"` transition using `8px` offset and `220ms` duration on editorial ease `[0.22, 1, 0.36, 1]`.
- **List Stagger:** `40ms` per-item stagger, strictly capped at `240ms` total delay so multi-day itineraries and crew lists never feel sluggish.
- **Shared-Element Indicators:** `layoutId` pills for active desktop/mobile navigation items, Crew Hub segmented tabs, and expanding control selectors (never applied to map wrappers).
- **Numeric Telemetry Rollups:** `useSpring` animated `AnimatedNumber` transitions for INR totals, split balances, Live Feasibility Gauge (`F22`) scores, and ETA deltas (`tabular-nums` prevents horizontal jitter).
- **SVG Telemetry Curves:** Animated `pathLength` stroke-drawing for the Elevation & AMS Altitude Profile (`F30`) and the 5/5 Dead-Zone Capsule Readiness Ring (`F27`).

### 3. Strict GPU-Composited Properties Only
- **Allowed:** `transform`, `opacity`, `clip-path`, and SVG `pathLength`.
- **Forbidden:** Never animate `width`, `height`, `top`, `left`, `margin`, or `padding` (these trigger CPU layout recalculation and drop frames on Android WebViews).
- **Loading States:** Replace generic spinners with warm parchment shimmer skeletons (`#F1ECE1` -> `#FBF9F4`) animating GPU-composited gradients/opacity only.

## Map Isolation & 3D Atmosphere

### 1. Strict Map Isolation Invariant
- **NEVER** wrap Leaflet (`2D`) or MapLibre GL JS v6 (`3D`) canvases inside Motion `layout` wrappers or animated dimension containers.
- On `/live`, the map canvas occupies a static `100dvh` slot (minus persistent navigation chrome).
- **Vaul `TactileBottomSheet`** floats over the map canvas with 3 velocity-aware snap detents: **`25%` peek**, **`55%` mid**, and **`90%` full** on mobile (and a calm side-drawer on desktop). Dragging or snapping the sheet never triggers map container resize, `invalidateSize` thrashing, or tile flicker.

### 2. 3D Atmosphere & WebGL2 Resilience (`MapLibre GL JS v6` `6.23.x`)
- Dynamic `setSky` and `setTerrain` atmospheric lighting adapts smoothly to corridor time-of-day and Open-Meteo weather state:
  - Crisp alpine dawn light over Kanchenjunga.
  - Warm amber `17:00 IST` winter dusk cue reinforcing dusk-cutoff alerts.
  - Monsoon mist haze paired with dashed vermilion primary vs. solid emerald bypass overlays (`F24`).
- Smooth `flyTo` pitch/bearing camera sweeps transition between corridors and viewpoints without jarring jumps.
- Because MapLibre GL JS v6 requires WebGL2, `MapLibre3DCanvas` is strictly lazy-loaded via `React.lazy` inside `FeatureErrorBoundary`, providing an instant 1-tap fallback to 2D Leaflet (`Street` / `OpenTopoMap`) upon WebGL2 failure or context loss.

## Performance & Bundle Budgets

| Metric | Hard Target Budget | Enforcement Mechanism |
| :--- | :--- | :--- |
| Initial route JavaScript (minified) | `< 350 KB` | Vite 8 (`8.4.x`) manual chunks & build check (Phase 1A / 10A) |
| Initial route JavaScript (gzipped) | `< 120 KB` | CI bundle budget inspection (`apps/web/dist`) |
| MapLibre GL JS v6 (`6.23.x`) chunk | Strictly lazy-loaded (`React.lazy`) | Excluded from initial route graph; fetched only on 3D toggle |
| Loading shimmer palette | Warm parchment `#F1ECE1` -> `#FBF9F4` | Design-system `ShimmerSkeleton` primitive |
| Mobile viewport & safe areas | Zero overflow at `360px`-`430px`, full `env(safe-area-inset-*)` | CSS safe-area utilities & Playwright `360px` smoke tests |
| Touch target sizing | `min-h-[44px]` across interactive controls | Design-system primitives & manual/automated audit |
| Lighthouse Performance | `>= 90` | Phase 10A Chrome DevTools Lighthouse audit |
| Lighthouse Accessibility | `>= 95` | Semantic ARIA, contrast, focus rings, `reducedMotion` |
| Lighthouse Best Practices | `>= 95` | Zero console errors, security headers, no `dangerouslySetInnerHTML` |
| PWA Installability | `Installable` | Custom `sw.js` (`pothik-corridor-tiles-v1`) + `manifest.webmanifest` |

## Accessibility & Trail Mode Fallbacks
1. **OS Reduced Motion (`prefers-reduced-motion: reduce`):** `<MotionConfig reducedMotion="user">` disables positional transitions, route glides, topographic contour motion, and `flyTo` camera animations cleanly while keeping immediate state changes crisp.
2. **Battery-Saver Trail Mode (`F33`):** A 1-tap user toggle stored in `usePreferencesStore` that pauses 3D WebGL terrain/sky rendering, disables motion choreography and animated route pulses, and switches to lightweight high-contrast 2D cached tiles to conserve phone battery on multi-hour hill climbs or `< 10%` battery survival states.
3. **Calm Human Copy:** Zero internal engineering labels (`Dexie`, `IndexedDB`, `SQLite`, `WAL`, `op_id`, `client_uuid`, `CacheStorage`, `ReportLab`) appear in user-facing UI or loading copy.

## Alternatives Considered & Rejected
1. **Wrapping Map Containers in Motion `layout` Animations:** Rejected because animated resize frames force continuous Leaflet/MapLibre redraws, tile flickering, and severe GPU memory spikes on mobile WebViews.
2. **Eagerly Bundling MapLibre GL JS v6 in Initial Chunk:** Rejected because MapLibre exceeds the `< 120 KB` gzipped initial boot budget and slows first paint dramatically on weak Himalayan 3G networks.
3. **Loading Full Motion `domMax` Features Instead of `domAnimation`:** Rejected because `domAnimation` delivers transitions, springs, and `layoutId` indicators with substantially lower JS weight.
4. **Animating `width`, `height`, `top`, `left`, `margin`, or `padding`:** Rejected due to CPU layout thrashing and dropped frames.
5. **Generic Circular Spinners on White Backgrounds:** Rejected in favor of warm parchment `#F1ECE1` -> `#FBF9F4` shimmer skeletons that preserve layout stability (zero CLS) and editorial calm.

## Verification Criteria
- Root app wraps routes in `<LazyMotion features={domAnimation}>` and `<MotionConfig reducedMotion="user">`; Vitest verifies reduced-motion and Battery-Saver Trail Mode fallbacks.
- Vite 8 production build outputs initial route JS `< 350 KB` minified (`< 120 KB` gzipped) with MapLibre GL JS v6 isolated in an async lazy chunk.
- Live Cockpit drag-testing of Vaul `TactileBottomSheet` across `25%`, `55%`, and `90%` detents produces zero map container resizes or tile flicker.
- Lighthouse CI/DevTools scores meet Performance `>= 90`, Accessibility `>= 95`, Best Practices `>= 95`, and PWA Installable.
- `scripts/audit_invariants.py` exits `0`, confirming zero legacy hexes and zero emojis across `apps/web/src/`.
