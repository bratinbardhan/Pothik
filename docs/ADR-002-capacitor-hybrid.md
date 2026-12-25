# ADR-002: Hybrid Web + Embedded Native Mobile Strategy (Capacitor 9)

## Status
Accepted (Target V3 Rebuild Baseline — Branch `v3-rebuild`)

## Date
2026-12-25

## Context
Pothik travelers plan itineraries on desktop or mobile browsers at home, then execute trips on Android/iOS phones inside moving cabs through weak-signal Himalayan corridors. V2.6.0 proved the core web workflows as a PWA (`sw.js`, `manifest.webmanifest`), but mobile browsers still impose real limitations: unreliable `navigator.onLine` status, poor PDF save-to-Downloads ergonomics, inconsistent `upi://` intent chooser behavior on Android 11+, lack of native haptic feedback, and no hook for the Android hardware back button to close draggable bottom sheets.

Maintaining two separate UI codebases (web React plus native React Native) would double feature, map, styling, and testing cost across `F00`-`F34`.

## Decision
Package the single compiled `apps/web/dist` bundle inside **Capacitor 9 (`@capacitor/core` `9.2.x`, Node `24+`)** located in `apps/mobile/`, shipping:
- **Web + Installable PWA:** Deployed on Vercel (`https://pothik-planner.vercel.app`).
- **Native Android APK & iOS Wrapper:** Built from `apps/mobile/` using the exact same React 19 + TypeScript (`strict: true`) + Vite 8 (`8.4.x`) + Tailwind CSS v4 codebase and `pothik_offline_v3` offline engine.

### Official Capacitor 9 Plugin Suite
All native integrations use official, zero-cost Capacitor plugins only:
1. `@capacitor/network` — Native OS reachability listener and connection status.
2. `@capacitor/geolocation` — High-accuracy GPS for SOS beacons and opt-in 50-point breadcrumb trails (`F31`).
3. `@capacitor/filesystem` — Local Field Dossier PDF persistence to device Downloads/Documents (`F26`).
4. `@capacitor/share` — Native OS Share Sheet for Field Dossier PDFs and `/crew/:roomCode` invite links.
5. `@capacitor/app-launcher` — Native `upi://pay?...` app launch (`F25`) and external tel/SMS dispatch.
6. `@capacitor/haptics` — Tactile feedback (`ImpactStyle.Light`, `NotificationType.Success`, `NotificationType.Warning`).
7. `@capacitor/status-bar` — Editorial status bar styling matching `#FBF9F4` (light ground) and safe-area integration.
8. `@capacitor/app` — Hardware back button interception and deep-link URL hydration (`/plan?...`, `/crew/:roomCode`).
9. `@capacitor/assets` — Adaptive Android/iOS icons and `#FBF9F4` Sandalwood splash screen generation.

## Native Bridge Contract
All platform checks (`Capacitor.isNativePlatform()`) are isolated inside a single typed adapter at `apps/web/src/sync/nativeBridge.ts`. Feature modules never import Capacitor plugins directly.

| Capability | Web / PWA Behavior (`apps/web`) | Native Mobile Behavior (`apps/mobile` via Capacitor 9) |
| :--- | :--- | :--- |
| **Network Status** | `navigator.onLine` plus `window` `online` / `offline` events | `@capacitor/network` (`getStatus()` + `networkStatusChange` listener) triggering `syncEngine` flushes |
| **Field Dossier PDF Save / Share** | `Blob` download (`URL.createObjectURL`) plus A4 `@media print` fallback | `@capacitor/filesystem` writes base64 PDF to device Downloads / Cache, followed by `@capacitor/share` native open/share |
| **`upi://` App Launching** | Anchor click `<a href="upi://pay?...">`, Copy UPI Link, and offline QR plate | `@capacitor/app-launcher` `openUrl({ url: upiUri })` resolved via Android 11+ `<queries>` intent declaration; falls back to Copy / QR |
| **GPS SOS Breadcrumbs** | Browser `navigator.geolocation.getCurrentPosition` / `watchPosition` | `@capacitor/geolocation` native high-accuracy GPS writing into local Dexie `breadcrumbs` (last 50 points, strictly on-device until SOS) |
| **Haptics** | Silent no-op | `@capacitor/haptics`: `Light` on toggles/votes, `Success` on sync/Capsule `5/5`, `Warning` on dusk breach or SOS trigger |
| **Status Bar** | `<meta name="theme-color" content="#FBF9F4" />` | `@capacitor/status-bar` background `#FBF9F4` with dark pine ink icons (`#132625`) |
| **Hardware Back Button** | Browser History API (`popstate`) + `Escape` dismissal for sheets | `@capacitor/app` `backButton` listener pops active `TactileBottomSheet` / modal stack first before popping React Router history (or exiting on root) |

## Android & WebView Safeguards

### 1. Android 11+ UPI Intent Visibility (`AndroidManifest.xml`)
Android 11 (API 30) package visibility blocks apps from discovering installed UPI apps (GPay, PhonePe, Paytm, BHIM) unless explicitly declared. `apps/mobile/android/app/src/main/AndroidManifest.xml` must include:

```xml
<queries>
    <intent>
        <action android:name="android.intent.action.VIEW" />
        <data android:scheme="upi" />
    </intent>
</queries>
```

### 2. Hybrid CORS Allowlist (`ALLOWED_ORIGINS`)
Capacitor serves bundled local web assets from native WebView origins rather than the Vercel domain. On Render, `ALLOWED_ORIGINS` (consumed by `backend/main.py` `_resolve_cors_origins()`, and extracted into `backend/middleware/cors.py` in Phase 0B) must explicitly whitelist:
- `https://pothik-planner.vercel.app` (production Web + PWA)
- `https://localhost` (Capacitor Android WebView origin)
- `capacitor://localhost` (Capacitor iOS WebView origin)
- Local Vite dev/preview origins (`http://localhost:5173`, `http://127.0.0.1:5173`, etc.)

Wildcard `*` is strictly stripped and never paired with `allow_credentials=True`.

### 3. WebGL2 Safety & 2D Map Fallback
MapLibre GL JS v6 (`6.23.x`) requires WebGL2. Older or memory-constrained Android WebViews can fail to initialize WebGL2 or drop the graphics context mid-trip.
- `MapLibre3DCanvas` is strictly lazy-loaded (`React.lazy`) and mounted inside `FeatureErrorBoundary`.
- On WebGL2 unavailability or context loss, the boundary renders a calm fallback offering a 1-tap **Switch to 2D Map** transition back to 2D Leaflet (`Street` / `OpenTopoMap` cached tiles), preventing any white-screen crash.

### 4. Release Signing Hygiene
Android release keystores are never committed to Git. Gradle signing reads `POTHIK_KEYSTORE_PATH`, `POTHIK_KEYSTORE_PASSWORD`, `POTHIK_KEY_ALIAS`, and `POTHIK_KEY_PASSWORD` strictly from local or CI environment variables (documented in `docs/MOBILE_RELEASE.md` during Phase 8C).

## Alternatives Considered & Rejected
1. **Separate Expo React Native UI Codebase:** Rejected because duplicating 34 features (`F00`-`F34`), custom editorial design tokens, Motion choreography, Leaflet/MapLibre terrain overlays, and offline sync logic across two frameworks doubles maintenance burden and creates drift between web and mobile.
2. **PWA-Only Distribution:** Rejected because mobile browsers cannot guarantee native Downloads folder PDF saves, reliable Android 11+ `upi://` app choosers, accurate OS-level network reachability transitions, native haptics, or hardware back-button interception for bottom sheets.
3. **Cordova / Legacy Hybrid Wrappers:** Rejected in favor of Capacitor 9's modern TypeScript plugin bridge, active Android/iOS maintenance, and clean Vite 8 output integration.

## Verification Criteria
- `apps/mobile/capacitor.config.ts` points `webDir` to `../web/dist` and builds cleanly with Node `24+` and `@capacitor/core` `9.2.x`.
- `apps/web/src/sync/nativeBridge.ts` compiles under `tsc --noEmit` (`strict: true`) with clean browser fallbacks when `Capacitor.isNativePlatform()` is `false`.
- `AndroidManifest.xml` contains the exact `<queries>` `upi` intent filter; hardware back button closes open `TactileBottomSheet` / modals before navigating back.
- Backend CORS preflight (`OPTIONS`) tests pass for `https://pothik-planner.vercel.app`, `https://localhost`, and `capacitor://localhost` without returning `Access-Control-Allow-Origin: *` alongside `Access-Control-Allow-Credentials: true`.
- Simulated WebGL2 failure inside `MapLibre3DCanvas` triggers `FeatureErrorBoundary` and falls back to 2D Leaflet with zero unhandled crashes.
