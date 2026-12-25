# Pothik V3 — Mobile Release & Android Build Guide

This runbook covers building, signing, verifying, and publishing the Capacitor 7 Android shell (`in.pothik.travel`, `versionName "3.0.0"`, `versionCode 30000`) for Pothik V3.

## 1. Toolchain Prerequisites

- **Node.js:** `24+` with `npm`
- **JDK:** `17+` (Temurin / OpenJDK; confirm `java -version` and `JAVA_HOME`)
- **Android SDK:** API Level `35` (`compileSdkVersion 35`, `targetSdkVersion 35`, `minSdkVersion 23` per `apps/web/android/variables.gradle`)
- **Android Studio:** Recommended for SDK Manager, device emulation, and logcat inspection (`ANDROID_HOME` configured)

## 2. Sync Web Assets & Regenerate Adaptive Icons / Splash

From `apps/web/`, build the production Vite bundle and sync into the Android project:

```powershell
cd apps/web
npm run cap:sync:android
```

To regenerate Android mipmap launcher icons and splash screen PNG densities from the canonical SVG templates in `apps/web/assets/` (`icon-only.svg`, `icon-foreground.svg`, `icon-background.svg`, `splash.svg`):

```powershell
cd apps/web
npx @capacitor/assets generate --android --iconBackgroundColor "#FBF9F4" --splashBackgroundColor "#FBF9F4"
```

After asset generation, re-run `npx cap sync android` so native resources remain synchronized.

## 3. Generate a Private Upload Keystore

Create your upload keystore **outside** the repository (for example, `$HOME\.android-keys\pothik-release.jks`). Never commit `.jks` or `.keystore` files, and never hardcode passwords in Gradle files.

```powershell
mkdir "$env:USERPROFILE\.android-keys" -Force
keytool -genkey -v `
  -keystore "$env:USERPROFILE\.android-keys\pothik-release.jks" `
  -alias pothik-upload `
  -keyalg RSA `
  -keysize 2048 `
  -validity 10000
```

Back up the keystore and its passwords securely; losing the upload key prevents signing seamless upgrades for existing installs.

## 4. Configure Release Signing Environment Variables

`apps/web/android/app/build.gradle` enables `signingConfigs.release` **only** when all four environment variables are set. Unsigned debug and CI builds stay green when they are omitted.

### PowerShell (Windows)

```powershell
$env:POTHIK_KEYSTORE_PATH = "$env:USERPROFILE\.android-keys\pothik-release.jks"
$env:POTHIK_KEYSTORE_PASSWORD = "<your-keystore-password>"
$env:POTHIK_KEY_ALIAS = "pothik-upload"
$env:POTHIK_KEY_PASSWORD = "<your-key-password>"
```

### Bash (macOS / Linux)

```bash
export POTHIK_KEYSTORE_PATH="$HOME/.android-keys/pothik-release.jks"
export POTHIK_KEYSTORE_PASSWORD="<your-keystore-password>"
export POTHIK_KEY_ALIAS="pothik-upload"
export POTHIK_KEY_PASSWORD="<your-key-password>"
```

## 5. Build Debug APK, Signed Release APK & Play Store AAB

Run Gradle from `apps/web/android/`:

```powershell
cd apps/web\android

# Unsigned debug APK for local testing
.\gradlew.bat assembleDebug

# Signed release APK (requires all 4 POTHIK_* env vars above)
.\gradlew.bat assembleRelease

# Signed Android App Bundle for Google Play Console
.\gradlew.bat bundleRelease
```

On macOS / Linux, replace `.\gradlew.bat` with `./gradlew`.

Outputs:
- Debug APK: `apps/web/android/app/build/outputs/apk/debug/app-debug.apk`
- Release APK: `apps/web/android/app/build/outputs/apk/release/app-release.apk`
- Release AAB: `apps/web/android/app/build/outputs/bundle/release/app-release.aab`

Note: When signing env vars are absent, `assembleRelease` emits `app-release-unsigned.apk` without failing.

## 6. Security & Privacy Checks

- **Strict HTTPS:** `usesCleartextTraffic` is never enabled; network calls require HTTPS (`capacitor.config.ts` sets `androidScheme: "https"` and `cleartext: false`).
- **Android 11+ Intent Visibility:** `AndroidManifest.xml` declares `<queries>` for `upi`, `https`, `tel`, and `sms` so native payment, emergency call, SMS SOS, and WhatsApp links resolve cleanly on API 30+.
- **Zero-VPA Persistence (`docs/ADR-003-zero-vpa-privacy.md`):** Receiver payment handles remain strictly in transient screen memory; never add handles to manifests, logs, Gradle configs, or exported PDFs.
- **Git Hygiene:** Root `.gitignore` excludes `*.keystore`, `*.jks`, `apps/web/android/app/build/`, `apps/web/android/.gradle/`, `apps/web/android/local.properties`, and `apps/web/android/app/src/main/assets/public/`.

## 7. Physical-Device Online & Airplane Mode QA Checklist

Verify every item on a real Android 11+ device (`360px` to `430px` portrait width) before publishing:

1. **Five Routes & Overflow:** Open `/plan`, `/live`, `/crew`, `/permits`, and `/vault`; confirm `#FBF9F4` splash/status bar with dark icons and zero horizontal scroll.
2. **Live Backend & CORS:** With mobile data/Wi-Fi enabled, confirm requests from `https://localhost` succeed against `https://pothik-bdeq.onrender.com/api/health` (`"version": "3.0.0"`).
3. **Hardware Back Button (LIFO):** Open a `TactileBottomSheet` (e.g., Display Settings or Field Dossier), press Android Back, and confirm the topmost sheet closes without leaving the route; press Back again with no sheet open to navigate history.
4. **UPI App Chooser (API 30+):** Open a Crew Hub transfer sheet, enter a temporary handle, tap **Open UPI App**, confirm Android opens installed UPI apps cleanly, close the sheet, and confirm the handle clears immediately.
5. **Deep Links:** Launch `pothik://crew/GTK-5501?guest=1` and `https://pothik-planner.vercel.app/vault` via `adb shell am start -a android.intent.action.VIEW -d "<uri>"` and confirm routing to the matching screen.
6. **Offline Field Dossier PDF:** Export an A4 Field Dossier PDF and confirm saving to device Documents (or Cache + share sheet fallback) completes cleanly with confirmation text.
7. **GPS SOS & Non-GPS Safety:** Grant location permission in Offline Vault, capture a GPS breadcrumb, and verify coordinates populate the `tel:112`, `sms:`, and WhatsApp SOS actions; verify denial shows calm guidance without crashing.
8. **Airplane Mode Reload:** Enable Airplane Mode, force-close and relaunch Pothik, and verify cached corridor map tiles, Phrasebook, Solar Calculator, Micro-Waypoints, and Crew Hub expenses remain usable offline.

## 8. Publish Signed APK to GitHub Release `v3.0.0`

Generate a SHA-256 checksum for release notes before uploading:

```powershell
Get-FileHash apps\web\android\app\build\outputs\apk\release\app-release.apk -Algorithm SHA256
```

Attach `app-release.apk` (renamed if desired, e.g., `pothik-v3.0.0-android.apk`) and its SHA-256 digest to the `v3.0.0` GitHub Release after merging `v3-rebuild` into `main` and pushing the `v3.0.0` tag.
