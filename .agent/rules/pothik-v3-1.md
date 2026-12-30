# Pothik V3.1 Antigravity Workspace Rules (Always-On)

## 1. Authoritative Context & Ignore Rules
- Primary execution spec: `context window/pothik_v3_1_ultimate_master_plan.md`
- Shipped V3.0.0 baseline: `context window/pothik_v3_0_0_production_readme.md`
- Reference only (overridden on layout and Capacitor paths by V3.1 master plan): `context window/pothik_project_specification.md` and `context window/pothik_system_workflow_architecture.md`
- STRICTLY IGNORE: `context window/archived/` (obsolete V3.0 pre-build plans). Never read or cite files from `archived/`.
- Active branch: `v3.1-ui-overhaul`. Target frontend: `apps/web/`. Capacitor 7 Android shell: `apps/web/android/`.
- Read-only visual reference: `frontend/` (OG Pothik V2.6). Never mutate `frontend/` or `backend/`.

## 2. Conflict Resolution Precedence Matrix (Priority 1 Always Wins)
1. **Priority 1 — Field Safety, Tests & Performance Gates:**
   - Initial JS entry chunk strictly `< 120 KB` gzipped.
   - Zero emojis anywhere in JSX, TS, CSS, comments, markdown, logs, or PDFs (`lucide-react` and custom Pothik SVGs only).
   - Zero VPA/UPI persistence (`ADR-003`).
   - Preserve ALL existing `data-testid` attributes, ARIA labels, and routes (`/plan`, `/live`, `/crew`, `/crew/:roomCode`, `/permits`, `/vault`).
   - Zero horizontal overflow at `360x800` mobile and clean framing at `1440x900` desktop.
   - Automatic static fallbacks in Battery-Saver Trail Mode (`[data-trail-mode="true"]`), High-Contrast Sunlight Mode, Elderly Large-Text Mode, and `prefers-reduced-motion`.
   - `SurvivalModePanel.tsx` (`<10%` battery) MUST remain pure black `#000000` OLED with zero animations and `#B83227` emergency buttons.
2. **Priority 2 — OG Pothik V2.6 Identity (`frontend/src/`):**
   - Paper-grain `#FBF9F4` Sandalwood Cream canvas with warm radial top wash.
   - Top editorial navigation bar + `PothikLogoMark` on desktop (`>= 1024px`, NO B2B left rail); thumb-reachable 5-destination bottom dock on mobile (`< 1024px`).
   - Full-bleed Himalayan Hero (`assets/hero.png`, "The hills are calling. Let's plan your escape.") with a single overlapping `#FFFFFF` floating planner card on `/plan`.
   - `MountainFooter`, `NerWaveDivider`, `HeritagePanoramaSvg`, and real regional destination photography (`placePhotos.ts`).
3. **Priority 3 — Anti-Slop & Taste (`unslop-ui`, `.unslop-ui/taste.md`, `ui-ux-pro-max`):**
   - Strip dark-mode neon/glassmorphism from any borrowed `21st.dev` or `reactbits.dev` component before merging.
   - Ban AI buzzwords ("seamless", "elevate", "curated", "smart", "unlock", "effortless"), fake pulsing live dots, and `hover:scale-105` card spam.
4. **Priority 4 — Purposeful Motion (`design-motion-principles`, `GSAP`, `Lenis`, `Vanta.js`, `ReactBits`):**
   - Dynamic-import `lenis`, `gsap`, `three`, and `vanta` strictly outside initial entry chunks.
   - `Lenis` MUST disable on `/live`, touch devices (`pointer: coarse`), Trail Mode, Reduced Motion, and pause whenever any `TactileBottomSheet` or modal opens.
   - `Vanta.js` MUST be desktop-only on `/plan` and MUST call `effect.destroy()` on unmount so `/live` (`MapLibre3DCanvas.tsx`) never loses WebGL2 context.
   - NEVER wrap `LeafletMapCanvas.tsx` or `MapLibre3DCanvas.tsx` in Motion `layout` containers.

## 3. Canonical Palette & Typography
- Canvas `#FBF9F4` (Print `#FFFFFF`) | Parchment `#F1ECE1` | Elevated Surface `#FFFFFF` | Hairline `#E2DACB`
- Primary Ink `#132625` | Muted Ink `#3B5250`
- Forest Emerald `#1B5E3F` | Muga Silk Gold `#C97A1B` (text-safe `#9A5B10`) | Himalayan Vermilion `#B83227`
- Fonts: `Newsreader` (display/editorial), `Manrope` (UI/body), `IBM Plex Mono` with `tabular-nums` (INR, elevations, coordinates, ETAs, room codes).
- Enforce zero legacy V1.5 hexes as verified by `scripts/audit_invariants.py --strict-v3`.

## 4. Execution Discipline
- Execute ONLY the single assigned phase in the active user prompt.
- Read existing target files and corresponding `frontend/src/` reference files BEFORE editing.
- Never overwrite `apps/web/public/sw.js` or `apps/web/public/manifest.webmanifest`.
- Do not run blocking shell commands when the user specifies manual PowerShell verification.
