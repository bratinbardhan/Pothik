---
name: pothik-mobile-motion-craft
description: "Mobile phone responsive ergonomics (360px-430px), touch-target sizing, table-to-card collapse, and lightweight GPU-composited Framer Motion choreography for Pothik React components. Do not use for backend APIs, pricing formulas, or PDF generation."
---

# Pothik Mobile Ergonomics & GPU Motion Craft

Apply when adapting React layouts for small phone viewports (`360px` to `430px`) or authoring Framer Motion transitions in `frontend/src/`.

## 1. Mobile Phone Viewport Ergonomics (`360px` to `430px`)

- **Zero Horizontal Overflow:** Use `overflow-x-clip` on the outer page shell (`App.jsx`); never place `overflow-x-hidden` on any ancestor of `position: sticky` navigation rails.
- **Minimum Touch Targets:** Enforce `>= 44px x 44px` hit areas (`min-h-[44px] min-w-[44px]`) on primary buttons, travelers steppers, tab controls, helpline rows, and `<PothikSelect />` triggers on phones.
- **Uncluttered `< 640px` Navbar:** Keep the phone top header focused on crest, `SOS`, and a compact menu/profile trigger; place secondary controls (Currency, Accessibility) inside a clean mobile quick-sheet instead of cramming 5 pills into one row.
- **Table-to-Card & Snap-Strip Collapse:** Collapse wide multi-column tables (such as Budget Reference Tiers) into scannable stacked cards below `sm:`. Use `snap-x snap-mandatory` horizontal strips with clear visual scroll cues for dense card rows on phones.
- **Map Chrome & Bottom Clearance:** Keep 2D/3D map overlay pills compact on narrow screens so they never collide with Leaflet/MapLibre zoom controls or attributions, and preserve `pb-24 lg:pb-12` bottom clearance above `MobileBottomNav`.

## 2. Lightweight GPU-Composited Motion Choreography

- **GPU Properties Only:** Animate strictly `transform` and `opacity` (never animate `width`, `height`, `top`, `left`, or blur keyframes on scroll).
- **Editorial Timing:** Use crisp `160ms–260ms` transitions with `cubic-bezier(0.22, 1, 0.36, 1)`; avoid bouncy overshoot springs.
- **Exit Transition Integrity:** Keep `<AnimatePresence>` mounted around conditional modals, drawers, and popovers so exit choreography plays reliably.
- **Safe Scroll Reveals:** Apply `viewport={{ once: true, amount: "some" }}` only to individual compact cards or section headers — never wrap tall multi-screen sections where cards can remain invisible.
- **Counters & Interactive Readouts:** Implement rolling numeric counters (KPIs, budget totals) and slider readout bubbles using lightweight `requestAnimationFrame` or Motion values without triggering full subtree React re-renders.

## 3. Map / 3D Isolation & Reduced Motion Contract

- **Map & WebGL Isolation:** Never apply Framer Motion `layout`, `layoutId`, or `whileInView` to any ancestor wrapping `<PothikMap />`, `<PothikMap3D />`, or `<HimalayanTerrain3D />`. Keep sliding active tab indicators strictly outside map/3D containers.
- **WebGL Cleanup:** Run full `.dispose()` cleanup on Three.js geometries, materials, textures, and `WebGLRenderer` on unmount.
- **Accessibility Shutdown (`usePreferences()`):** Wrap the app in `<MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>` and halt horizontal heritage marquees, live GPS pulse rings, parallax tilts, and decorative animations cleanly whenever `reduceMotion` or `highContrast` is active.
