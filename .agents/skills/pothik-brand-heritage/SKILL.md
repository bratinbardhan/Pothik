---
name: pothik-brand-heritage
description: "Pothik unified 60-30-10 Himalayan color system, Newsreader/Manrope/IBM Plex Mono typography, anti-AI-slop editorial card rhythm, refined footer controls, and right-to-left West Bengal & NER line-art heritage skyline standards. Do not use for backend routing, pricing math, or SQLite logic."
---

# Pothik Brand, Editorial Palette & Heritage Craft

Apply when designing, styling, or refactoring React (`frontend/src/`) and Tailwind CSS v4 (`frontend/src/index.css`) components for **Pothik — Adaptive Hill & Local Travel Companion**.

## 1. Unified 60-30-10 Himalayan Editorial Palette (Zero Legacy Hex Drift)

| Share | Role | Hex / Value | Usage |
|---|---|---|---|
| 60% | Nature Surfaces | `#FBF9F4` | Warm Ivory page canvas |
| 60% | Handmade Parchment | `#F1ECE1` | Warm paper panels, subtle strips, crest backing |
| 60% | Crisp White | `#FFFFFF` | Active inputs and focused expedition plates only |
| 30% | Deep Pine-Slate | `#132625` | Primary ink, pine ledger cards, footer body |
| 30% | Muted Moss-Slate | `#3B5250` | Secondary copy, field notes, metadata |
| 30% | Hairline Borders | `rgba(19, 38, 37, 0.11)` | Card dividers, structural rules, subtle framing |
| 10% | Darjeeling First-Flush | `#1B5E3F` | Primary CTAs, active routes, Veg mark |
| 10% | Burnished Muga Gold | `#C97A1B` | Active highlights, heritage hover glow, sunrise windows |
| 10% | Vermilion | `#B83227` | SOS triggers, landslide blocks, Non-Veg mark |

- **Legacy Hex Purge:** Whenever editing UI files, replace legacy drift (`#2A4356`, `#FDFBF7`, `#F4EFE4`, `#D48822`, `#2E6F40`, `#C0392B`, `#FAF8F3`, `#F2EDE3`, `#162A2C`, `#C87D1E`, `#1F5E3B`) with the unified tokens above.

## 2. Typography, Controls & Hygiene Contract

- **Type Stack (`frontend/index.html`, `frontend/src/index.css`):**
  - `Newsreader` (`--font-display`, optical serif + `.font-display-italic`) for display headings, place titles, and brief regional field notes.
  - `Manrope` (`--font-sans`) for UI labels, controls, buttons, and body copy.
  - `IBM Plex Mono` (`--font-mono`, `tabular-nums`, `.font-mono-num`) for prices, km, elevation, durations, and coordinates.
- **Custom Selects Only:** Never use native `<select>` elements; always use `<PothikSelect />` (`frontend/src/components/PothikSelect.jsx`).
- **Copy & Hygiene Rules:** Zero emojis anywhere; zero developer telemetry strings (`API Ready`, `SQLite`, `ReportLab`, `osrm-live`, `overpass-live`, `curated-regional-fallback`); zero `"Ananya"` in defaults (use `Aarav`, `Rohan`, `Kabir`, `Meera`).
- **Semantic Marks (`SemanticBadges.jsx`):** Use authentic Indian FSSAI-style `VegMark` / `NonVegMark` SVGs and quiet `6px` `RushBadge` / `RiskBadge` status dots.

## 3. Anti-AI-Slop Section Rhythm & Nature Craft

- **Editorial Rhythm:** Break repetitive white-box grids by alternating open whitespace, warm paper panels (`.pothik-paper-panel`), ivory expedition plates (`.pothik-plate`), and deep pine ledgers (`.pothik-pine-ledger`).
- **Banned AI Patterns:** Zero `border-l-4` thick stripes on rounded cards, zero stacked pastel pills, zero nested rounded-card-inside-card clutter, and zero white diagonal button shimmer sweeps.
- **Local Craft Details:** Write concise Siliguri/Darjeeling local guidance instead of marketing cliches; incorporate `NatureAccents.jsx` (using inner clip wrappers so dropdowns keep `overflow-visible`), elevation ascent markers (`122m -> 2,042m`), and tasteful Bengali `পথিক` accents.
- **Hero & Auth Anchors:** Keep hero photo hover zoom strictly on the background image layer (`reduceMotion` guarded), render a single `Sign In` / Profile Card with in-card Confirm Sign Out, and keep `SOS` visibly accessible in top chrome and footer.

## 4. Panoramic WB & NER Heritage Footer & Refined Controls (Phase 6I)

- **No Crowded Text Cards:** Never crowd `MountainFooter.jsx` with multi-line heritage text cards.
- **Right-to-Left Fine-Line Panorama:** Render heritage as a continuous fine-line architectural & wildlife panorama (`strokeWidth="1.2"` to `"1.5"`) anchored to the bottom edge of the footer, flowing from the right edge toward the left: Royal Palace arch & Bishnupur terracotta -> Royal Bengal Tiger in Dooars reeds -> Darjeeling Toy Train -> Sevoke Coronation Bridge over Teesta -> Himalayan Monastery -> Darjeeling Tea Slopes -> One-Horned Rhino.
- **Interactive Illumination & Ribbon:** Hovering any landmark softly illuminates its strokes in Burnished Muga Gold (`#C97A1B`) and reveals a quiet minimal caption; pair above with a single uncrowded horizontal heritage ribbon (pauses on hover, halts under `reduceMotion`).
- **Refined Footer Links & Helplines:** Style circuit links, workspace shortcuts, and tap-to-call helplines with subtle pine-glass hover surfaces, left-to-right `#C97A1B` underline/tick accents, tabular monospace elevation/phone figures, `>= 44px` mobile tap targets, and GPU-only hover glides (`transform`, `opacity`).

## 5. Accessibility & Multi-Currency Contract

- **Single Currency Formatter:** Format every displayed price through `formatMoney(...)` from `usePreferences()`, keeping backend and SQLite math strictly in INR.
- **Accessibility Modes:** Respect `data-font-scale="large" | "xlarge"`, `data-high-contrast="true"` (clean `#ffffff` / `#0b131a` contrast and hidden decorative SVGs/mist), and `data-reduce-motion="true"`.
