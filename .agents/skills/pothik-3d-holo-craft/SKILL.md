---
name: pothik-3d-holo-craft
description: "Tactile Himalayan brass and Muga-Gold holographic foil cards, CSS 3D perspective tilt, and lazy-loaded Three.js wireframe summit and compass holograms with strict GPU disposal and reduced-motion fallbacks for Pothik. Do not use for backend APIs, Leaflet/MapLibre routing, or legal copy."
---

# Pothik 3D & Himalayan Holographic Craft Skill

## 1. Himalayan Holographic Aesthetic (Zero Neon Cyberpunk Clichés)
- Express holographic depth exclusively through Pothik's authentic expedition materials:
  - Deep Pine-Slate (`#132625`) dark ground
  - Burnished Muga Gold (`#C97A1B`) metallic foil & azimuth rings
  - Darjeeling First-Flush Emerald (`#1B5E3F`) secondary iridescent shimmer
  - Warm Ivory Mist (`#FBF9F4`) crisp highlight ticks
  - Vermilion (`#B83227`) reserved strictly for critical `500` / `503` status accents
- Avoid rainbow neon magenta/cyan gradients; model foil sheen after an embossed Survey-of-India brass compass seal and dawn light refracting across Himalayan mist.

## 2. Pointer-Tracked 3D Foil Cards (`HoloExpeditionCard.jsx`)
- Use CSS `perspective(1000px)` with restrained tilt (`rotateX` / `rotateY` capped at `<= 7deg`) and smooth reset (`transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1)` on leave).
- Update CSS custom properties (`--holo-x`, `--holo-y`, `--holo-rx`, `--holo-ry`, `--holo-opacity`) directly on the container DOM ref via `requestAnimationFrame` — zero React `setState` calls per `pointermove`.
- Layer subtle Muga-Gold/Emerald radial specular sheen + hairline topographic contour watermark (`opacity <= 0.14`) clipped inside an inner `pointer-events-none overflow-hidden rounded-[inherit]` layer so parent containers never clip popovers.
- Automatically disable 3D tilt and specular glare on coarse touch pointers (`@media (pointer: coarse)`), `reduceMotion`, or `highContrast`.
- Apply purposefully on crafted Status Pages, the About Pothik expedition crest, and the Shareable Trip Pass preview card (do not spam every regular dashboard card).

## 3. Lazy-Loaded Three.js Holographic Summit & Compass (`HolographicSummit3D.jsx`)
- Build directly on the already-installed `three` package (no React-Three-Fiber or extra WebGL dependencies).
- Always import via `React.lazy(() => import("../components/HolographicSummit3D"))` wrapped in `<Suspense>` so the main planner landing bundle pays zero extra WebGL startup cost.
- Scene composition:
  - Procedural translucent wireframe Himalayan massif (`PlaneGeometry` / ridge displacement) with subtle emissive contour grid.
  - Two concentric slowly counter-rotating brass-gold azimuth compass rings (`TorusGeometry` / `RingGeometry`) with cardinal ticks.
  - Restrained floating mist/elevation particle field (`Points` with `<= 140` vertices for smooth 60fps on integrated laptop GPUs).
- Support tonal modes via prop `tone`: `"pine-gold"` (`101`, `102`, `404`, `Offline`), `"amber"` (`400`, `401`, `403`, `429`), and `"vermilion"` (`500`, `503`).

## 4. Strict WebGL Lifecycle, StrictMode & Performance Discipline
- Cap pixel density strictly: `renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))`.
- Guard React 18 StrictMode double-mounts with `container.replaceChildren()` before appending `renderer.domElement`.
- Attach a `webglcontextlost` event listener (`e.preventDefault()`) switching seamlessly to the 2D SVG brass-compass fallback.
- Pause `requestAnimationFrame` cleanly whenever `document.hidden` is true (`visibilitychange`) and resume when visible.
- Dispose EVERY `geometry`, `material`, `ResizeObserver`, event listener, and `renderer` inside the `useEffect` cleanup and remove the canvas node cleanly.

## 5. Accessibility & Layout Isolation Contract
- Render a crisp, dignified 2D SVG Himalayan Brass Compass + Ridge fallback immediately whenever `reduceMotion` or `highContrast` is enabled in `usePreferences()`, or when WebGL initialization fails.
- Never place Framer Motion `layout`, `layoutId`, or `whileInView` transform wrappers on any ancestor holding `<HolographicSummit3D />`, `<HimalayanTerrain3D />`, `<PothikMap />`, or `<PothikMap3D />`.
- Zero emojis, zero legacy hex codes (`#2A4356`, `#162A2C`, `#FDFBF7`, `#FAF8F3`, `#D48822`, `#C87D1E`, `#2E6F40`, `#1F5E3B`, `#C0392B`), and zero developer telemetry text.
