# ADR-003: Absolute Zero-Storage VPA Privacy & Offline UPI QR Architecture

## Status
Accepted (Target V3 Rebuild Baseline — Branch `v3-rebuild`)

## Date
2026-12-25

## Context
Pothik helps friends settle shared Himalayan trip expenses in INR (`F07` greedy minimum transfers and `F25` UPI settlement). Paying via UPI requires a receiver's Virtual Payment Address (VPA, e.g., `name@okaxis`, `handle@ybl`).

Storing third-party payment handles inside a zero-account travel app introduces needless privacy exposure, breach liability on shared devices or exported PDFs, accidental leakage through third-party QR image servers, and regulatory scrutiny. In addition, travelers frequently settle tabs inside mountain dead zones where remote QR generation APIs fail completely.

## Decision
Enforce an **absolute zero-storage, client-only VPA invariant** across both Web/PWA (`apps/web`) and Native Mobile (`apps/mobile`):

1. Receiver UPI IDs (VPAs) live **strictly in transient React `useState`** inside `UpiSettleSheet` (V3) / `UpiSettleModal` (V2.6 legacy reference).
2. Autofill and keyboard history caching are explicitly disabled on the VPA input (`autoComplete="off"`, `autoCorrect="off"`, `autoCapitalize="none"`, `spellCheck={false}`, plus password-manager ignores `data-lpignore="true"` and `data-form-type="other"`).
3. The transient VPA string wipes **immediately** on:
   - Sheet close (backdrop tap, close button, `Escape`, or Android hardware back button).
   - Transfer row switch (`transferKey` change).
   - Active `roomCode` change.
   - Component unmount.
   *(Note: V2.6 `frontend/src/components/UpiSettleModal.jsx` wipes on `isOpen` and `transferKey`; V3 `UpiSettleSheet` adds `roomCode` to the reset dependency array.)*
4. Settlement QR codes are generated **100% offline in memory** via local `qrcode-svg` with zero external network calls.

## Technical Enforcement & URI Contract

### 1. Strict VPA Validation Regex
Input is trimmed and lowercased in memory (`normalizeUpiVpa`) and validated before building any URI:

```text
^[a-z0-9][a-z0-9._-]{1,63}@[a-z0-9][a-z0-9.-]{1,63}$
```

Additional guards:
- Reject any whitespace inside the raw input.
- Require exactly one `@` delimiter.
- Reject consecutive dots (`..`).

### 2. Canonical NPCI UPI URI Format
```text
upi://pay?pa=<vpa>&pn=<payee>&am=<amount.toFixed(2)>&cu=INR&tn=<note>
```

Field invariants:
- `pa`: Validated normalized VPA (in memory only).
- `pn`: Control characters stripped, whitespace collapsed, maximum `50` characters (fallback `"Crew Member"`).
- `am`: Strictly finite and `> 0`, formatted to exactly 2 decimal places (`amount.toFixed(2)`).
- `cu`: Always canonical `"INR"`, regardless of any visual display currency selected in `usePreferencesStore`.
- `tn`: Maximum `60` characters (fallback `"Pothik Trip Split"`). **All `@`-containing tokens are stripped** (`note.replace(/\S+@\S+/g, "")`) so a VPA can never leak into a transaction note or receipt label.
- Query values are URI-encoded via `encodeURIComponent`.

### 3. Offline SVG QR Rendering Contract
- Library: local `qrcode-svg` (`ecl: "M"`, `padding: 2`, deep pine-slate `#132625` modules on `#FBF9F4` canvas, `xmlDeclaration: false`, `container: "svg-viewbox"`).
- SVG Safety Filter: rejects any markup not starting with `<svg` / ending with `</svg>`, and rejects `<script>`, `javascript:`, inline `on*=` event handlers, `<foreignObject>`, `<image>`, and `<use>`.
- Encoding & Mount: ensures `xmlns="http://www.w3.org/2000/svg"`, encodes as `data:image/svg+xml;charset=utf-8,<encoded>`, and renders strictly inside an `<img src={qrDataUri} width={224} height={224} />` tag mounted on a crisp `#FFFFFF` quiet-zone plate (`224x224px`).
- Strictly **zero `dangerouslySetInnerHTML`** and **zero remote QR servers** (`api.qrserver.com`, `chart.googleapis.com`, `quickchart.io`).
- On Web/PWA, users tap `<a href={upiUri}>` or **Copy UPI Link**. On Capacitor 9 Android/iOS, `nativeBridge.ts` routes through `@capacitor/app-launcher` with the Android 11+ `<queries>` `upi` intent filter.

## Threat Model & Forbidden Sinks

| Persistence / Egress Sink | Policy | Enforcement Mechanism |
| :--- | :--- | :--- |
| `localStorage` | **FORBIDDEN** | Automated regex check in `scripts/audit_invariants.py` (comment-stripped JS/TS scan of all `*upi*` files). |
| `sessionStorage` | **FORBIDDEN** | Same automated check in `scripts/audit_invariants.py`. |
| IndexedDB (`offlineStore` / `pothik_offline_v3`) | **FORBIDDEN** | `offlineStore.ts` tables exclude payment handles; audited by `scripts/audit_invariants.py`. |
| SQLite (`backend/pothik.db`) | **FORBIDDEN** | `audit_invariants.py` parses `CREATE TABLE` and `ALTER TABLE` statements in `backend/db.py` for forbidden column names (`vpa`, `upi_vpa`, `upi_id`, `payee_vpa`, `upi_uri`). |
| URL query or hash parameters | **FORBIDDEN** | Deep-links carry only route metadata (`/plan?...`, `/crew/:roomCode`), never payment identifiers. |
| REST API payloads & Pydantic schemas | **FORBIDDEN** | `audit_invariants.py` rejects Pydantic field definitions named `vpa`, `upi_vpa`, `upi_id`, `payee_vpa`, or `upi_uri` in `backend/schemas.py` / `backend/schemas/`. |
| WebSocket frames (`/ws/rooms/{room_code}`) | **FORBIDDEN** | `ROOM_STATE_SYNC` carries room ledger amounts/names only; VPAs never leave the initiating client. |
| Server logs & correlation IDs | **FORBIDDEN** | `request_id.py` and route loggers never log request bodies containing payment identifiers. |
| Field Dossier PDFs (`field_dossier_engine.py`) | **FORBIDDEN** | Defensive sanitizer `_FORBIDDEN_PAYMENT_KEYS` strips `vpa`, `upi`, `upi_id`, `upi_vpa`, `payee_vpa`, `upi_uri`, and `qr_payload` recursively before rendering; verified by `test_zero_vpa_exposure_in_schema_and_pdf`. |
| External QR image APIs | **FORBIDDEN** | `audit_invariants.py` fails on `api.qrserver.com`, `chart.googleapis.com`, or `quickchart.io` anywhere in `*upi*` code. |

## Alternatives Considered & Rejected
1. **Storing Crew VPAs in SQLite (`trip_rooms` / `room_members`):** Rejected because persisting payment identifiers in an unauthenticated guest room creates an unnecessary PII/payment-data exposure surface and complicates compliance.
2. **Caching Recent VPAs in `localStorage` or IndexedDB:** Rejected because travelers frequently share browsers, hand phones to drivers/friends, or export diagnostic snapshots; zero persistence guarantees zero residual leakage.
3. **External QR Generator APIs (`api.qrserver.com`, `chart.googleapis.com`, `quickchart.io`):** Rejected for two reasons: sending a user's VPA to a third-party server violates privacy-by-design, and HTTP image requests fail in Himalayan cellular dead zones.
4. **Injecting Inline SVG via `dangerouslySetInnerHTML`:** Rejected in favor of sanitized `data:image/svg+xml;charset=utf-8,...` inside `<img />`, eliminating DOM XSS risk cleanly.

## Verification Criteria
- `scripts/audit_invariants.py` Check 3 exits `0` across `apps/web/src/`, `frontend/src/`, `backend/db.py`, and `backend/schemas.py` / `backend/schemas/`.
- Vitest unit tests verify VPA regex validation, whitespace and `..` rejection, `am` formatted to 2 decimals with `cu=INR`, `@` token stripping from `tn`, offline SVG generation without network calls, and state wipe on sheet close, transfer switch, and `roomCode` change.
- Backend pytest `test_zero_vpa_exposure_in_schema_and_pdf` confirms injected `vpa` / `upi_vpa` / `upi_id` keys are dropped recursively and never appear in rendered PDF text streams.
- Manual UI audit confirms the VPA input suppresses browser autofill (`autoComplete="off"`, `autoCorrect="off"`, `autoCapitalize="none"`, `spellCheck={false}`) and renders the QR on a `#FFFFFF` `224x224px` quiet-zone plate.
