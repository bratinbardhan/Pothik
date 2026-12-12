# Pothik Industry UI/UX & Real-Time Engineering Standards

1. Visual Craft (Zero AI Slop):
   - Palette: Crisp Warm Ivory (#FAF8F3), Deep Himalayan Pine-Slate (#162A2C), Burnished Muga Gold (#C87D1E), Darjeeling First-Flush Green (#1F5E3B), Vermilion Alert (#B83227), Paper Surface (#F2EDE3).
   - Fonts: Fraunces (display headings & place titles), DM Sans (UI body), JetBrains Mono (tabular numbers, coordinates, km, prices).
   - Never stack multiple pastel pill badges on one card, never add thick border-l-4 stripes on rounded cards, never use cheesy white shimmer sweeps, and never write inflated AI copy ("curated escapes", "elevate your journey", "grounded reasoning").
   - Zero emojis anywhere in code, strings, comments, or logs.

2. Motion & 3D Discipline:
   - Use framer-motion for crisp, natural spring/ease transitions (180ms-320ms).
   - Always disable heavy 3D WebGL/decorative motion automatically when reduceMotion or highContrast is enabled in PreferencesContext.

3. Real-Time Grounding:
   - Never hardcode fake distances or ignore user-typed locations. Always resolve coordinates via /api/geo/search or /api/geo/reverse, compute road distances/ETAs via live OSRM, and scale budgets dynamically from real distance, days, rooms, and traveler count.
