# Pothik V3.0.0 Deployment & Cutover Runbook

Operational checklist for promoting `v3-rebuild` to production on Vercel (`https://pothik-planner.vercel.app`) and Render (`https://pothik-bdeq.onrender.com`), packaging Capacitor mobile builds, and rolling back safely if needed.

---

## 1. Pre-Cutover Local Release Gate Checklist

Run from repository root in PowerShell before merging or tagging `v3.0.0`:

```powershell
pytest backend/tests/ -v
cd apps/web
npx tsc --noEmit
npm run test:run
npm run build
cd ../..
python scripts/audit_v3_release_gates.py
python scripts/audit_invariants.py --strict-v3
```

Pass criteria:
- `pytest backend/tests/ -v`: `94` passed, `0` failed.
- `npx tsc --noEmit`: `0` errors.
- `npm run test:run`: `262` passed across `25` suites.
- `npm run build`: clean Vite 8 output under `apps/web/dist/`.
- `python scripts/audit_v3_release_gates.py`: all `6/6` gates `[PASS]` (initial JS `< 120 KB` gz, heavy chunks deferred, PWA/Capacitor assets valid, accessibility/print CSS present, `main.py <= 120` lines, 4 datasets valid, strict invariants clean).
- `python scripts/audit_invariants.py --strict-v3`: exits `0` with zero violations.

---

## 2. Vercel Frontend Cutover (`pothik-planner.vercel.app`)

Two supported dashboard layouts are configured identically:

- **Option A — Root Directory = `.` (recommended):** Uses root [vercel.json](../vercel.json), running `npm --prefix apps/web ci`, `npm --prefix apps/web run build`, and serving `apps/web/dist`.
- **Option B — Root Directory = `apps/web`:** Uses [apps/web/vercel.json](../apps/web/vercel.json), running `npm ci`, `npm run build`, and serving `dist`.

Required Vercel environment variables:
- `VITE_API_BASE_URL` = `https://pothik-bdeq.onrender.com`
- `VITE_WS_BASE_URL` = *(optional; automatically derived as `wss://pothik-bdeq.onrender.com`)*

Routing and header verification built into both `vercel.json` files:
- SPA rewrites send `/plan`, `/live`, `/crew/:roomCode`, `/permits`, and `/vault` to `/index.html` while excluding `/assets/*`, `/sw.js`, `/manifest.webmanifest`, and `favicon.*`.
- `/sw.js` serves `Cache-Control: no-cache, no-store, must-revalidate` and `Service-Worker-Allowed: /`.
- `/manifest.webmanifest` serves `application/manifest+json; charset=utf-8` with `max-age=3600`.
- `/assets/*` serves `Cache-Control: public, max-age=31536000, immutable`.
- Global headers enforce `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=(self)` (required for Offline Vault Emergency GPS SOS).

---

## 3. Render Backend Verification (`pothik-bdeq.onrender.com`)

Confirm the Render web service matches [render.yaml](../render.yaml):
- `rootDir`: `backend`
- `buildCommand`: `pip install -r requirements.txt`
- `startCommand`: `uvicorn main:app --host 0.0.0.0 --port $PORT`
- `healthCheckPath`: `/api/health`

Backend environment variables:
- `ALLOWED_ORIGINS`: optional comma-separated extra origins. Built-in defaults in `backend/middleware/cors.py` already permit `https://pothik-planner.vercel.app`, `https://*.vercel.app` (regex), `https://localhost`, `capacitor://localhost`, and localhost dev ports (`5173`, `4173`). Wildcard `"*"` is explicitly rejected.
- `GEMINI_API_KEY`: optional (`sync: false` in `render.yaml`; never commit keys). Deterministic engines run offline without it.
- `GEMINI_MODEL`: optional (defaults to `gemini-2.5-flash`).
- `POTHIK_DISABLE_RATE_LIMIT`: leave unset in production so sliding-window rate limits stay active (`30 req/min` on dossier export, `60 req/min` on `sync-ops` and `proactive-check`).

Verify backend readiness:
```powershell
curl.exe -i https://pothik-bdeq.onrender.com/api/health
```
Confirm HTTP `200`, `"status": "ok"`, `"journal_mode": "wal"`, `"version": "2.6.0"` (backward-compatible API baseline), and security headers plus `X-Request-ID`.

---

## 4. Post-Deploy Production Smoke Verification

1. Open and hard-refresh each SPA route directly (verifies Vercel rewrite excludes no client routes):
   - `https://pothik-planner.vercel.app/plan`
   - `https://pothik-planner.vercel.app/live`
   - `https://pothik-planner.vercel.app/crew`
   - `https://pothik-planner.vercel.app/permits`
   - `https://pothik-planner.vercel.app/vault`
2. Verify Service Worker, manifest, and security headers:
   ```powershell
   curl.exe -I https://pothik-planner.vercel.app/sw.js
   curl.exe -I https://pothik-planner.vercel.app/manifest.webmanifest
   curl.exe -I https://pothik-planner.vercel.app/plan
   ```
   Confirm `/sw.js` has `no-cache, no-store, must-revalidate`, manifest returns `application/manifest+json`, and `/plan` includes `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`.
3. Verify intelligence and PDF endpoints:
   ```powershell
   curl.exe https://pothik-bdeq.onrender.com/api/intelligence/permits/zones
   curl.exe https://pothik-bdeq.onrender.com/api/intelligence/fares/routes
   curl.exe -X POST https://pothik-bdeq.onrender.com/api/dossier/export -H "Content-Type: application/json" -d "{\"origin\":\"Siliguri\",\"destination\":\"Darjeeling\",\"days\":3,\"travelers\":2}" --output smoke-dossier.pdf
   ```
   Confirm JSON endpoints return `200` with zero emojis/rupee glyphs and `smoke-dossier.pdf` opens cleanly as a valid `%PDF-` A4 dossier (delete `smoke-dossier.pdf` after checking).
4. In browser DevTools on `/live` and `/crew`: confirm MapLibre 3D chunk loads only after clicking `3D Terrain`, Trail Mode steps calmly back to 2D Leaflet, and opening/closing the UPI QR sheet leaves zero payment handles in `localStorage`, `sessionStorage`, or IndexedDB.

---

## 5. Capacitor Mobile Packaging (`apps/web`)

The repository ships `@capacitor/core` and `@capacitor/cli` (`^7.0.0`) configured in `apps/web/capacitor.config.ts` (`appId: "in.pothik.travel"`, `webDir: "dist"`, `#FBF9F4` status bar/background).

```powershell
cd apps/web
npm run cap:sync
```

For initial native platform setup:
- **Android (Windows/macOS/Linux with Android Studio):**
  ```powershell
  npx cap add android
  npm run cap:sync
  npx cap open android
  ```
- **iOS (macOS with Xcode only):**
  ```powershell
  npx cap add ios
  npm run cap:sync
  npx cap open ios
  ```

Keep `VITE_API_BASE_URL=https://pothik-bdeq.onrender.com` set before running `npm run cap:sync` so native WebViews hit the production API over HTTPS.

---

## 6. Instant Rollback Procedure (`v2.6.0`)

Because legacy `frontend/` is kept intact and backend changes are additive/backward-compatible:

1. **Vercel Immediate Rollback (fastest):** Open the Vercel dashboard -> Deployments -> promote the previous verified `v2.6.0` production deployment.
2. **Legacy Directory Fallback:** Alternatively, set Vercel Root Directory to `frontend` and redeploy from tag `v2.6.0` (`git checkout v2.6.0` on a rollback branch if needed).
3. **Render Backend Rollback:** Re-deploy tag `v2.6.0` from the Render dashboard Events/Deploys screen only if backend rollback is required. Additive `stop_votes_json` columns remain safe to ignore on older code.
4. **Client Service Worker Refresh:** After rollback, travelers receive the previous app shell on next online reload because `/sw.js` enforces `no-cache, no-store, must-revalidate`.
