---
name: pothik-brand-heritage
description: "Pothik editorial UI/UX, Northeast India and West Bengal heritage art direction, typography, accessibility, and anti-AI-slop rules for React and Tailwind components. Do not use for backend routing, geocoding, or database logic (use pothik-realtime-geo instead)."
---

# Pothik Brand, Editorial UI & Heritage Art Direction

Apply this guide when designing, styling, or refactoring React (`frontend/src/`) and Tailwind CSS v4 (`@tailwindcss/vite`, `frontend/src/index.css`) components for **Pothik — Adaptive Hill & Local Travel Companion** (Team CHRONEMICS').

## 1. Visual Identity & Restored Anchors

- **Hero & Top Chrome (`_ref_HeroLanding.jsx`, `frontend/src/components/HeroLanding.jsx`):**
  - Keep the open, transparent top navbar directly over the warm paper canvas (`#FAF8F3`).
  - Preserve the circular botanical mountain `pothik.` crest icon (`svg` mountain ridges paired with Darjeeling tea leaves).
  - Keep the Himalayan stupa hero image with a dark slate-pine gradient scrim and slow `group-hover:scale-[1.04]` zoom on the background photo layer only (never scale foreground text or the search card; disable zoom when `reduceMotion` is true).
  - Retain the floating search-card overlapping the hero bottom edge (`-mt-9`), decorated with the subtle translucent Darjeeling tea-steam and Himalayan pine SVG watermark.
- **Footer & Heritage Emblems (`_ref_MountainFooter.jsx`, `frontend/src/components/MountainFooter.jsx`):**
  - Keep the clean 3-layer Himalayan mountain silhouette transitioning into the deep pine-slate footer body.
  - Pair it with restrained, fine-line West Bengal heritage emblems (28px line-art icons, thin `1.5px` strokes, no heavy saturated SVG blocks):
    1. Darjeeling Himalayan Railway (UNESCO Toy Train)
    2. Royal Bengal Tiger & Dooars
    3. Darjeeling Tea Estates
    4. Teesta & Coronation Bridge

## 2. Refined Himalayan Editorial Palette

Use these exact editorial tokens for new surfaces and when harmonizing existing components (`frontend/src/index.css`):

| Role | Hex | Usage |
|---|---|---|
| Canvas | `#FAF8F3` | Warm Ivory page background |
| Paper Surface | `#F2EDE3` | Subtle elevated strips, inputs, crest badge, sidebar accents |
| Primary Ink | `#162A2C` | Deep Himalayan Pine-Slate headings, primary copy, borders (`rgba(22,42,44,0.12)`) |
| Accent Gold | `#C87D1E` | Burnished Muga Gold highlights, active indicators, warm badges |
| Forest Action | `#1F5E3B` | Darjeeling First-Flush Green primary CTAs, positive status |
| Alert | `#B83227` | Vermilion SOS actions, high-risk indicators, validation alerts |

Preserve `html[data-high-contrast="true"]` overrides in `frontend/src/index.css` so high-contrast mode remains `#ffffff` surfaces with `#0b131a` ink and crisp `2px` interactive borders.

## 3. Typography System (`frontend/index.html`, `frontend/src/index.css`)

- **Display & Headings:** `Newsreader` (`--font-display`, `font-optical-sizing: auto`, `letter-spacing: -0.022em`) for `h1`, `h2`, `h3`, `.font-display`, and place titles; use `.font-display-italic` (`font-style: italic; font-weight: 500`) for poetic and regional subhead accents.
- **Body & Controls:** `Manrope` (`--font-sans`, antialiased, `optimizeLegibility`) across `body, button, input, select, textarea` for crisp, authoritative UI labels, descriptions, and controls.
- **Data & Numerals:** `IBM Plex Mono` (`--font-mono`) with `font-variant-numeric: tabular-nums` on `.font-mono-num` for prices, `km`, elevation, durations, and coordinates.

## 4. Custom Controls, Nature Surface & Anti-AI-Slop Rules

- **Custom Controls Rule:** Never use raw browser `<select>` elements anywhere in the app; always use `<PothikSelect />` (`frontend/src/components/PothikSelect.jsx`) with keyboard navigation, badges/sublabels, and `140ms` Framer Motion reveal.
- **Nature Surface & Lightweight Motion:** Ground `body` in a tactile paper-grain canvas (`#FAF8F3` + `0.025` opacity inline SVG grain + soft warm top-edge wash, disabled in `highContrast`), use `.pothik-topo-surface` for faint topographic contour micro-patterns on featured nature panels, pair with pressed-botanical `.pothik-kpi-card` accents and `.pothik-tactile-btn` (`-1.5px` lift, `scale(0.985)` press), and restrict animations to GPU-composited `transform` and `opacity` (`140ms`–`240ms`).
- **Zero emojis** anywhere in UI copy, badges, headings, comments, or defaults.
- **Zero `border-l-4` thick stripes** on rounded cards (use clean hairline `1px` borders or subtle bottom botanical sheen).
- **Zero diagonal white light-shimmer sweeps** on buttons.
- **Zero stacked pastel pills** on a single card; keep metadata scannable with hairline dividers and quiet inline indicators.
- **Zero nested rounded-card-inside-card clutter**; favor flat paper layers and crisp `1px` rules.
- **Zero developer telemetry strings** in consumer UI (`API Ready`, `SQLite`, `ReportLab`, `osrm-live`, `overpass-live`, `curated-regional-fallback` must stay internal).
- **Zero `"Ananya"`** in sample names or placeholders; use `Aarav`, `Rohan`, `Kabir`, and `Meera`.
- **Local-knowledge copy:** Write concise, practical regional guidance (e.g., Rangpo cab handoffs, morning fog windows, Rohini vs. Pankhabari gradients) instead of generic marketing cliches.

## 5. Semantic Cultural & Status Marks (`frontend/src/components/SemanticBadges.jsx`)

- **Dietary Marks:** Render authentic Indian FSSAI-style `VegMark` (green dot inside green square) and `NonVegMark` (crimson triangle inside crimson square) SVGs instead of generic text pills.
- **Rush & Landslide Risk:** Use quiet 6px colored status dots (`RushBadge`, `RiskBadge`) paired with crisp label text (`Low`, `Moderate`, `Peak` / `High`).

## 6. Motion, Three.js & Accessibility Contract

- **Framer Motion (`framer-motion`):** Keep UI transitions concise (`180ms`–`260ms`, smooth ease-out) for tab changes, drawers, and modal sheets.
- **Three.js WebGL (`three`):** Keep any Three.js canvas strictly isolated from `framer-motion` layout/transform wrappers so WebGL buffers do not jitter or clip, and run full `.dispose()` cleanup on geometries, materials, textures, and `WebGLRenderer` on unmount.
- **Accessibility Guards (`frontend/src/context/PreferencesContext.jsx`):** Read `usePreferences()` and automatically disable Three.js WebGL canvases and decorative animations (`CherryBlossomBg`, hero zoom, swaying creepers) whenever `reduceMotion` or `highContrast` is enabled.
- **Multi-Currency Formatting:** Format every displayed price through `formatMoney(inrValue)` from `usePreferences()`, and convert user budget inputs with `convertInrToDisplay()` / `convertFromDisplayToInr()`.

## 7. Navigation & Account UX

- **Workspace Tabs (`frontend/src/components/WorkspaceNav.jsx`):** Maintain the 4 primary steps — `01 Discover` (`explore`), `02 Routes & Map` (`route`), `03 Budget & Split` (`budget`), `04 Crew & Care` (`crew`) — inside `DesktopSidebarNav` (collapsible) and `MobileBottomNav` (fixed bottom bar).
- **Auth Flow (`HeroLanding.jsx`, `AuthModal.jsx`):** Render a single `Sign In` trigger when logged out. When signed in, render a single Profile Card trigger showing account details (`name`, `email`, `home_city`) with an in-card one-time confirmation step before calling Sign Out (`onLogout`).
- **Safety Visibility:** Keep the `SOS` trigger immediately accessible in the homepage header (`HeroLanding.jsx`) and footer (`MountainFooter.jsx`).
