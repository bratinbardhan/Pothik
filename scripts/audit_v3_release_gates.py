"""Automated V3 release-gate verifier for Pothik (Python 3 stdlib only).

Verifies six release gates before V3 production cutover:
1. Initial JS bundle budget (< 120 KB gzipped) parsed from apps/web/dist/index.html.
2. Heavy vendor and lazy-sheet deferral out of dist/index.html and presence in dist/assets/.
3. PWA service worker, web manifest, and Capacitor Android/iOS config integrity.
4. Accessibility (elderly, high-contrast, reduced-motion) and @media print CSS rules.
5. Backend modularity (main.py <= 120 lines), no schemas/ package shadow, 4 regional JSONs.
6. Strict V3 repository invariant audit delegation (scripts/audit_invariants.py).

Usage:
    python scripts/audit_v3_release_gates.py
    python scripts/audit_v3_release_gates.py --root D:/Pothik
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass, field
import gzip
from html.parser import HTMLParser
import importlib.util
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

INITIAL_JS_BUDGET_GZ_BYTES = 120 * 1024

DEFERRED_CHUNK_TOKENS: tuple[str, ...] = (
    "vendor-maplibre",
    "vendor-leaflet",
    "vendor-offline",
    "vendor-sheet",
    "nativeBridge",
    "DisplaySettingsSheet",
    "UpiSettleSheet",
    "FieldDossierSheet",
    "ProactiveBypassSheet",
    "OfflinePacksSheet",
)

REGIONAL_DATASET_FILES: tuple[str, ...] = (
    "syndicate_fares.json",
    "permit_rules.json",
    "hill_phrasebook.json",
    "corridor_waypoints.json",
)

REQUIRED_CSS_MARKERS: tuple[str, ...] = (
    'data-elderly-mode="true"',
    'data-high-contrast="true"',
    'data-reduce-motion="true"',
    "@media print",
)

WEBDIR_DIST_RE: re.Pattern[str] = re.compile(r"""webDir\s*:\s*['"]dist['"]""")


@dataclass
class GateResult:
    """Outcome record for a single V3 release gate."""

    name: str
    summary: str = ""
    errors: list[str] = field(default_factory=list)

    @property
    def passed(self) -> bool:
        return len(self.errors) == 0


class _IndexAssetParser(HTMLParser):
    """Collect initial script/link references from Vite-built dist/index.html."""

    def __init__(self) -> None:
        super().__init__()
        self.all_refs: list[str] = []
        self.initial_js_refs: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        tag_low = tag.lower()

        if tag_low == "script":
            src = attr_map.get("src", "").strip()
            script_type = attr_map.get("type", "").strip().lower()
            if src:
                self.all_refs.append(src)
                if _is_local_js_ref(src) and script_type in ("", "module"):
                    self.initial_js_refs.append(src)
            return

        if tag_low == "link":
            href = attr_map.get("href", "").strip()
            rels = {part.strip().lower() for part in attr_map.get("rel", "").split()}
            if href:
                self.all_refs.append(href)
                if "modulepreload" in rels and _is_local_js_ref(href):
                    self.initial_js_refs.append(href)


def _is_local_js_ref(raw_ref: str) -> bool:
    lowered = raw_ref.strip().lower()
    if lowered.startswith(("http://", "https://", "//", "data:")):
        return False
    parsed_path = urlsplit(raw_ref).path.lower()
    return parsed_path.endswith(".js")


def _resolve_dist_ref(dist_dir: Path, raw_ref: str) -> Path | None:
    rel_part = urlsplit(raw_ref).path.lstrip("/")
    if not rel_part:
        return None
    dist_resolved = dist_dir.resolve()
    candidate = (dist_dir / rel_part).resolve()
    try:
        candidate.relative_to(dist_resolved)
    except ValueError:
        return None
    return candidate


def _parse_dist_index(root: Path) -> tuple[_IndexAssetParser | None, str | None]:
    dist_index = root / "apps" / "web" / "dist" / "index.html"
    if not dist_index.is_file():
        return None, (
            "Missing apps/web/dist/index.html. "
            "Run 'npm run build' inside apps/web before running release gates."
        )
    parser = _IndexAssetParser()
    parser.feed(dist_index.read_text(encoding="utf-8", errors="replace"))
    return parser, None


def gate_initial_js_budget(root: Path) -> GateResult:
    """Gate 1: Initial entry JS bundle size must remain strictly under 120 KB gz."""
    result = GateResult(name="Initial JS Bundle Budget")
    parser, err = _parse_dist_index(root)
    if err or parser is None:
        result.errors.append(err or "Unable to parse dist/index.html.")
        result.summary = "dist/index.html missing"
        return result

    dist_dir = root / "apps" / "web" / "dist"
    seen: set[Path] = set()
    raw_total = 0
    gz_total = 0

    for ref in parser.initial_js_refs:
        file_path = _resolve_dist_ref(dist_dir, ref)
        if file_path is None or not file_path.is_file():
            result.errors.append(f"Referenced initial JS asset missing or invalid: {ref}")
            continue
        if file_path in seen:
            continue
        seen.add(file_path)
        data = file_path.read_bytes()
        raw_total += len(data)
        gz_total += len(gzip.compress(data, compresslevel=9))

    if not seen:
        result.errors.append("No initial JS assets found in apps/web/dist/index.html.")
        result.summary = "0 files"
        return result

    raw_kb = raw_total / 1024.0
    gz_kb = gz_total / 1024.0
    result.summary = f"{len(seen)} file(s), {raw_kb:.1f} KB raw, {gz_kb:.1f} KB gz"

    if gz_total >= INITIAL_JS_BUDGET_GZ_BYTES:
        result.errors.append(
            f"Initial JS gzipped size {gz_kb:.1f} KB exceeds budget (< 120.0 KB)."
        )
    return result


def gate_deferred_chunks(root: Path) -> GateResult:
    """Gate 2: Heavy vendor libraries and lazy sheets stay out of initial index.html."""
    result = GateResult(name="Deferred Vendor & Lazy Chunks")
    parser, err = _parse_dist_index(root)
    if err or parser is None:
        result.errors.append(err or "Unable to parse dist/index.html.")
        result.summary = "dist/index.html missing"
        return result

    for ref in parser.all_refs:
        for token in DEFERRED_CHUNK_TOKENS:
            if token.lower() in ref.lower():
                result.errors.append(
                    f"Deferred chunk '{token}' leaked into initial dist/index.html ref: {ref}"
                )

    assets_dir = root / "apps" / "web" / "dist" / "assets"
    if not assets_dir.is_dir():
        result.errors.append("Missing apps/web/dist/assets directory.")
        result.summary = "assets/ missing"
        return result

    asset_js_names = sorted(p.name for p in assets_dir.glob("*.js") if p.is_file())
    found_count = 0
    for token in DEFERRED_CHUNK_TOKENS:
        if any(token.lower() in name.lower() for name in asset_js_names):
            found_count += 1
        else:
            result.errors.append(
                f"Expected deferred chunk matching '{token}' not found in dist/assets/."
            )

    result.summary = f"{found_count}/{len(DEFERRED_CHUNK_TOKENS)} deferred chunks emitted"
    return result


def gate_pwa_and_capacitor(root: Path) -> GateResult:
    """Gate 3: Verify built sw.js, manifest.webmanifest, and capacitor.config.ts."""
    result = GateResult(name="PWA & Capacitor Artifacts")
    checks_ok = 0

    sw_path = root / "apps" / "web" / "dist" / "sw.js"
    if not sw_path.is_file():
        result.errors.append("Missing apps/web/dist/sw.js.")
    else:
        sw_text = sw_path.read_text(encoding="utf-8", errors="replace")
        if "pothik-corridor-tiles-v1" not in sw_text:
            result.errors.append(
                "apps/web/dist/sw.js is missing cache identifier 'pothik-corridor-tiles-v1'."
            )
        else:
            checks_ok += 1

    manifest_path = root / "apps" / "web" / "dist" / "manifest.webmanifest"
    if not manifest_path.is_file():
        result.errors.append("Missing apps/web/dist/manifest.webmanifest.")
    else:
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            result.errors.append(f"Invalid manifest.webmanifest JSON: {exc}")
        else:
            bg = str(manifest.get("background_color", "")).upper()
            theme = str(manifest.get("theme_color", "")).upper()
            display = str(manifest.get("display", "")).lower()
            manifest_ok = True
            if bg != "#FBF9F4":
                result.errors.append(
                    f"manifest.webmanifest background_color={bg!r}, expected '#FBF9F4'."
                )
                manifest_ok = False
            if theme != "#1B5E3F":
                result.errors.append(
                    f"manifest.webmanifest theme_color={theme!r}, expected '#1B5E3F'."
                )
                manifest_ok = False
            if display != "standalone":
                result.errors.append(
                    f"manifest.webmanifest display={display!r}, expected 'standalone'."
                )
                manifest_ok = False
            if manifest_ok:
                checks_ok += 1

    cap_path = root / "apps" / "web" / "capacitor.config.ts"
    if not cap_path.is_file():
        result.errors.append("Missing apps/web/capacitor.config.ts.")
    else:
        cap_text = cap_path.read_text(encoding="utf-8", errors="replace")
        cap_ok = True
        if WEBDIR_DIST_RE.search(cap_text) is None:
            result.errors.append(
                'apps/web/capacitor.config.ts must specify webDir: "dist".'
            )
            cap_ok = False
        if "#fbf9f4" not in cap_text.lower():
            result.errors.append(
                "apps/web/capacitor.config.ts must configure #FBF9F4 background color."
            )
            cap_ok = False
        if cap_ok:
            checks_ok += 1

    result.summary = f"{checks_ok}/3 artifact checks valid"
    return result


def gate_css_accessibility_and_print(root: Path) -> GateResult:
    """Gate 4: Confirm accessibility mode selectors and @media print exist in index.css."""
    result = GateResult(name="Accessibility & Print CSS")
    css_path = root / "apps" / "web" / "src" / "index.css"
    if not css_path.is_file():
        result.errors.append("Missing apps/web/src/index.css.")
        result.summary = "index.css missing"
        return result

    css_text = css_path.read_text(encoding="utf-8", errors="replace")
    matched = 0
    for marker in REQUIRED_CSS_MARKERS:
        if marker in css_text:
            matched += 1
        else:
            result.errors.append(
                f"apps/web/src/index.css missing required selector/rule: {marker}"
            )

    result.summary = f"{matched}/{len(REQUIRED_CSS_MARKERS)} CSS rules present"
    return result


def gate_backend_modularity_and_datasets(root: Path) -> GateResult:
    """Gate 5: Check slim main.py, absence of schemas/ shadow, and 4 regional datasets."""
    result = GateResult(name="Backend Modularity & Datasets")
    checks_ok = 0

    main_py = root / "backend" / "main.py"
    if not main_py.is_file():
        result.errors.append("Missing backend/main.py.")
    else:
        line_count = len(main_py.read_text(encoding="utf-8", errors="replace").splitlines())
        if line_count > 120:
            result.errors.append(
                f"backend/main.py has {line_count} lines (must be <= 120 lines)."
            )
        else:
            checks_ok += 1

    schemas_dir = root / "backend" / "schemas"
    if schemas_dir.exists():
        result.errors.append(
            "Forbidden backend/schemas/ directory exists (shadows backend/schemas.py)."
        )
    else:
        checks_ok += 1

    data_dir = root / "backend" / "data"
    datasets_ok = 0
    for filename in REGIONAL_DATASET_FILES:
        ds_path = data_dir / filename
        if not ds_path.is_file():
            result.errors.append(f"Missing regional dataset: backend/data/{filename}")
            continue
        try:
            parsed = json.loads(ds_path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            result.errors.append(f"Invalid JSON in backend/data/{filename}: {exc}")
            continue
        if not isinstance(parsed, (dict, list)) or len(parsed) == 0:
            result.errors.append(f"Empty regional dataset: backend/data/{filename}")
            continue
        datasets_ok += 1

    if datasets_ok == len(REGIONAL_DATASET_FILES):
        checks_ok += 1

    result.summary = f"{checks_ok}/3 checks ({datasets_ok}/{len(REGIONAL_DATASET_FILES)} JSONs)"
    return result


def gate_strict_v3_invariants(root: Path) -> GateResult:
    """Gate 6: Delegate directly to scripts/audit_invariants.py strict V3 checks."""
    result = GateResult(name="Strict V3 Invariant Audit")
    audit_path = root / "scripts" / "audit_invariants.py"
    if not audit_path.is_file():
        result.errors.append("Missing scripts/audit_invariants.py.")
        result.summary = "audit_invariants.py missing"
        return result

    if not (root / "apps" / "web").is_dir():
        result.errors.append("apps/web directory missing (--strict-v3 requirement).")
        result.summary = "apps/web missing"
        return result

    spec = importlib.util.spec_from_file_location("pothik_audit_invariants", audit_path)
    if spec is None or spec.loader is None:
        result.errors.append("Unable to load scripts/audit_invariants.py via importlib.")
        result.summary = "load error"
        return result

    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)

    sub_results = [
        module.audit_zero_emojis(root),
        module.audit_zero_legacy_hexes(root),
        module.audit_zero_vpa_privacy(root),
    ]
    total_scanned = sum(int(sub.files_scanned) for sub in sub_results)
    for sub in sub_results:
        for violation in sub.violations:
            result.errors.append(f"[{sub.name}] {violation}")

    result.summary = f"{len(sub_results)} checks, {total_scanned} file scans"
    return result


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    default_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(
        description="Run automated Pothik V3 release gates (bundle, deferral, PWA, CSS, backend, invariants)."
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=default_root,
        help="Repository root directory (default: parent of scripts/).",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    root = args.root.resolve()

    if not root.is_dir():
        print(f"[FAIL] Repository root does not exist: {root}")
        return 1

    print(f"Pothik V3 Release Gates | root={root.as_posix()}")
    print("-" * 86)

    gates = [
        gate_initial_js_budget(root),
        gate_deferred_chunks(root),
        gate_pwa_and_capacitor(root),
        gate_css_accessibility_and_print(root),
        gate_backend_modularity_and_datasets(root),
        gate_strict_v3_invariants(root),
    ]

    failed_count = 0
    for idx, gate in enumerate(gates, start=1):
        status = "PASS" if gate.passed else "FAIL"
        print(
            f"[{status}] Gate {idx}: {gate.name:<30} | {gate.summary}"
        )
        for err in gate.errors:
            print(f"       -> {err}")
        if not gate.passed:
            failed_count += 1

    print("-" * 86)
    if failed_count == 0:
        print(f"[PASS] All {len(gates)}/{len(gates)} V3 release gates passed.")
        return 0

    print(f"[FAIL] {failed_count}/{len(gates)} V3 release gate(s) failed.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
