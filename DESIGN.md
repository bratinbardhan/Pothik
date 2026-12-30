# Pothik V3.1 Design System Contract

## Brand Essence
Pothik is a tactile, sunlit Himalayan field journal and offline-first travel companion for Northern West Bengal, Dooars, and Sikkim. It feels like warm handmade cotton paper, Darjeeling pine slate, forest emerald trail markers, and Muga silk brass—never a dark-mode SaaS dashboard or a boxy B2B form wall.

## Canonical Surface & Color Tokens
| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Primary Canvas | `--pothik-canvas` | `#FBF9F4` | Page ground with subtle SVG paper-grain noise and top amber wash (solid `#FFFFFF` in print) |
| Secondary Paper | `--pothik-paper` | `#F1ECE1` | Quiet editorial panels, chips, sub-ribbons, footer backing |
| Elevated Card | `--pothik-surface` | `#FFFFFF` | Floating planner card, primary editorial cards, QR quiet zones |
| Hairline Border | `--pothik-hairline` | `#E2DACB` | Crisp `1px` structural dividers replacing heavy gray boxes |
| Primary Ink | `--pothik-ink` | `#132625` | Headings, primary copy, active icons |
| Muted Ink | `--pothik-muted` | `#3B5250` | Subtitles, metadata, secondary labels |
| Primary Action / Verified | `--pothik-forest` | `#1B5E3F` | Primary CTAs, verified feasibility seals, synced/offline-ready states |
| Advisory / Warm Highlight | `--pothik-gold` | `#C97A1B` / `#9A5B10` | Weather/permit advisories, queued sync indicators, spotlight tint |
| Hard Safety Alert / SOS | `--pothik-alert` | `#B83227` | Landslide closures, dusk breaches, non-Aadhaar warnings, SOS `112` only |

## Typography System
- **Display & Editorial Headings:** `'Newsreader', Georgia, 'Times New Roman', serif`
- **Interface & Body Copy:** `'Manrope', system-ui, -apple-system, sans-serif`
- **Telemetry, INR & Coordinates:** `'IBM Plex Mono', ui-monospace, monospace` with `font-variant-numeric: tabular-nums`

## Layout Architecture
- **Desktop (`>= 1024px`):** Sticky top editorial header (`PothikLogoMark` + 5 routes + Offline/Display/Profile controls), slim `TripContextBar` sub-ribbon (hidden on `/live`), centered editorial containers (`max-w-6xl`), and illustrated `MountainFooter` on scrollable routes.
- **Mobile (`360px`–`430px`):** Zero horizontal overflow, `min-h-[44px]` touch targets, `env(safe-area-inset-*)` padding, thumb-reachable 5-destination bottom dock, and Vaul `TactileBottomSheet` with pinned non-scrolling action footers.

## Field Survival Mode Overrides
- **Battery-Saver Trail Mode:** Disables paper-grain noise, `CherryBlossomBg`, `Vanta.js` mist, `Lenis`, `GSAP`, `TiltedCard` tilt, and raster hero photo (switches hero to static `#132625` Deep Pine Slate with subtle topographic SVG contours).
- **High-Contrast Sunlight Mode:** Maximizes ink/border contrast for outdoor glare.
- **Elderly Large-Text Mode:** Scales typography cleanly without breaking card grids or overlapping buttons.
- **OLED `< 10%` Survival Card (`SurvivalModePanel.tsx`):** Strictly `#000000` background, `#FFFFFF` high-contrast text, `#B83227` emergency dial controls, zero animations.

## Iconography & Copy Tone
- Strictly zero emojis anywhere. Use `lucide-react` (`1.75px` stroke) and bespoke Pothik SVGs (`PothikLogoMark`, `NerWaveDivider`, `HeritagePanoramaSvg`, `MountainFooter`).
- Calm, direct, regionally grounded phrasing. Never expose internal engineering terms (`Dexie`, `IndexedDB`, `SQLite`, `WAL`, `op_id`, `client_uuid`, `CacheStorage`, `ReportLab`) to travelers.
