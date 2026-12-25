"""Automated invariant guardrail CLI for Pothik V3.

Checks enforced across the repository using Python 3.13 stdlib only:
1. Zero emojis across target source, docs, and engineering log files.
2. Zero forbidden legacy hex colors in V3 frontend and active backend engines.
3. Zero-storage VPA privacy across frontend UPI files, SQLite DDL, and Pydantic schemas.

Usage:
    python scripts/audit_invariants.py
    python scripts/audit_invariants.py --root D:/Pothik --strict-v3
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass, field
import io
from pathlib import Path
import re
import sys
import tokenize

EXCLUDED_DIRS: frozenset[str] = frozenset(
    {
        ".git",
        ".venv",
        "venv",
        "node_modules",
        "dist",
        "build",
        "__pycache__",
        ".pytest_cache",
        ".mypy_cache",
        "android",
        "ios",
        "resources",
        "archive",
    }
)

EMOJI_EXTS: frozenset[str] = frozenset(
    {".py", ".js", ".jsx", ".ts", ".tsx", ".css", ".html", ".md", ".json"}
)

LEGACY_HEX_EXTS: frozenset[str] = frozenset(
    {".js", ".jsx", ".ts", ".tsx", ".css", ".html", ".py"}
)

UPI_JS_EXTS: frozenset[str] = frozenset({".js", ".jsx", ".ts", ".tsx"})

EMOJI_ALLOWLIST_REL: frozenset[str] = frozenset(
    {
        "backend/tests/test_field_dossier_pdf.py",
        "scripts/audit_invariants.py",
    }
)

LEGACY_HEX_SKIP_REL: frozenset[str] = frozenset(
    {
        "scripts/audit_invariants.py",
        "backend/pdf_engine.py",
        "backend/logistics_pdf_engine.py",
    }
)

# Use Unicode escape sequences so this script contains strictly zero literal emojis.
EMOJI_RE: re.Pattern[str] = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF]")

# Build forbidden legacy hex tokens programmatically to avoid self-matching literals.
LEGACY_HEXES: tuple[str, ...] = tuple(
    "#" + suffix for suffix in ("FDFBF7", "2A4356", "D48822", "2E6F40", "C0392B")
)
LEGACY_HEX_RE: re.Pattern[str] = re.compile(
    "(" + "|".join(re.escape(hx) for hx in LEGACY_HEXES) + r")\b",
    re.IGNORECASE,
)

FORBIDDEN_UPI_IDENTIFIERS: tuple[str, ...] = (
    "localStorage",
    "sessionStorage",
    "indexedDB",
    "offlineStore",
)
FORBIDDEN_UPI_DOMAINS: tuple[str, ...] = (
    "api.qrserver.com",
    "chart.googleapis.com",
    "quickchart.io",
)
FORBIDDEN_UPI_ID_RE: re.Pattern[str] = re.compile(
    r"\b(" + "|".join(re.escape(tok) for tok in FORBIDDEN_UPI_IDENTIFIERS) + r")\b"
)
FORBIDDEN_UPI_DOMAIN_RE: re.Pattern[str] = re.compile(
    "(" + "|".join(re.escape(dom) for dom in FORBIDDEN_UPI_DOMAINS) + ")",
    re.IGNORECASE,
)

FORBIDDEN_VPA_NAMES: frozenset[str] = frozenset(
    {"vpa", "upi_vpa", "upi_id", "payee_vpa", "upi_uri"}
)

SQL_CONSTRAINT_KEYWORDS: frozenset[str] = frozenset(
    {"PRIMARY", "FOREIGN", "UNIQUE", "CHECK", "CONSTRAINT"}
)

CREATE_TABLE_HEAD_RE: re.Pattern[str] = re.compile(
    r"\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`\"\[]?([A-Za-z_]\w*)[`\"\]]?\s*\(",
    re.IGNORECASE,
)
SQL_COLUMN_NAME_RE: re.Pattern[str] = re.compile(
    r"^[`\"\[]?([A-Za-z_]\w*)[`\"\]]?(?:\s|$)"
)
ALTER_TABLE_ADD_RE: re.Pattern[str] = re.compile(
    r"\bALTER\s+TABLE\s+[`\"\[]?([A-Za-z_]\w*)[`\"\]]?\s+ADD\s+(?:COLUMN\s+)?[`\"\[]?([A-Za-z_]\w*)[`\"\]]?",
    re.IGNORECASE,
)
PYDANTIC_FIELD_RE: re.Pattern[str] = re.compile(
    r"^\s*(vpa|upi_vpa|upi_id|payee_vpa|upi_uri)\s*:",
    re.IGNORECASE,
)
FULL_LINE_PY_COMMENT_RE: re.Pattern[str] = re.compile(r"^(\s*)#.*$")


@dataclass
class CheckResult:
    """Outcome summary for a single invariant audit check."""

    name: str
    files_scanned: int = 0
    violations: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)

    @property
    def passed(self) -> bool:
        return len(self.violations) == 0


def _rel_posix(path: Path, root: Path) -> str:
    return path.resolve().relative_to(root).as_posix()


def _walk_files(base_dir: Path, allowed_exts: frozenset[str]) -> list[Path]:
    """Recursively list files under base_dir while pruning EXCLUDED_DIRS."""
    results: list[Path] = []
    if not base_dir.is_dir():
        return results

    stack: list[Path] = [base_dir]
    while stack:
        current = stack.pop()
        try:
            entries = sorted(current.iterdir(), key=lambda p: p.name.lower())
        except OSError:
            continue
        for entry in entries:
            if entry.is_symlink():
                continue
            if entry.is_dir():
                if entry.name in EXCLUDED_DIRS:
                    continue
                stack.append(entry)
            elif entry.is_file() and entry.suffix.lower() in allowed_exts:
                results.append(entry)

    results.sort(key=lambda p: p.as_posix().lower())
    return results


def _dedupe_paths(paths: list[Path], root: Path) -> list[Path]:
    by_rel: dict[str, Path] = {}
    for path in paths:
        if path.is_file():
            rel = _rel_posix(path, root)
            by_rel.setdefault(rel, path)
    return [by_rel[key] for key in sorted(by_rel)]


def _read_utf8(path: Path) -> str:
    return path.read_text(encoding="utf-8", errors="replace")


def _strip_js_comments(source: str) -> str:
    """Strip // and /* */ comments while preserving string literals and line numbers."""
    out: list[str] = []
    i = 0
    n = len(source)

    while i < n:
        ch = source[i]
        nxt = source[i + 1] if i + 1 < n else ""

        # Preserve escaped characters outside strings (e.g., \/ inside regex literals).
        if ch == "\\" and i + 1 < n:
            out.append(ch)
            out.append(source[i + 1])
            i += 2
            continue

        # Single-line comment
        if ch == "/" and nxt == "/":
            out.append("  ")
            i += 2
            while i < n and source[i] != "\n":
                out.append(" ")
                i += 1
            continue

        # Block comment
        if ch == "/" and nxt == "*":
            out.append("  ")
            i += 2
            while i < n:
                if source[i] == "*" and i + 1 < n and source[i + 1] == "/":
                    out.append("  ")
                    i += 2
                    break
                out.append("\n" if source[i] == "\n" else " ")
                i += 1
            continue

        # String or template literal (keep contents intact so URLs are still audited).
        if ch in ("'", '"', "`"):
            quote = ch
            out.append(ch)
            i += 1
            while i < n:
                c = source[i]
                out.append(c)
                i += 1
                if c == "\\" and i < n:
                    out.append(source[i])
                    i += 1
                    continue
                if c == quote:
                    break
                # Stop non-template quotes at newline so JSX apostrophes cannot hide later comments.
                if c == "\n" and quote != "`":
                    break
            continue

        out.append(ch)
        i += 1

    return "".join(out)


def _strip_py_comments(source: str) -> str:
    """Blank Python # comments using tokenize while preserving strings and line numbers."""
    lines = source.splitlines(keepends=True)
    if not lines:
        return source

    try:
        tokens = list(tokenize.generate_tokens(io.StringIO(source).readline))
    except (tokenize.TokenError, IndentationError):
        return "\n".join(
            FULL_LINE_PY_COMMENT_RE.sub(r"\1", line.rstrip("\r\n"))
            for line in lines
        )

    for tok in tokens:
        if tok.type != tokenize.COMMENT:
            continue
        start_row, start_col = tok.start
        end_row, end_col = tok.end
        if start_row == end_row and 1 <= start_row <= len(lines):
            line = lines[start_row - 1]
            lines[start_row - 1] = line[:start_col] + (" " * (end_col - start_col)) + line[end_col:]

    return "".join(lines)


def _split_sql_columns(body: str, body_offset: int) -> list[tuple[int, str]]:
    """Split a CREATE TABLE body into top-level comma-separated clauses with offsets."""
    clauses: list[tuple[int, str]] = []
    depth = 0
    quote: str | None = None
    clause_start = 0
    i = 0
    n = len(body)

    while i < n:
        ch = body[i]
        if quote is not None:
            if ch == quote:
                if i + 1 < n and body[i + 1] == quote:
                    i += 2
                    continue
                quote = None
            i += 1
            continue

        if ch in ("'", '"'):
            quote = ch
        elif ch == "(":
            depth += 1
        elif ch == ")" and depth > 0:
            depth -= 1
        elif ch == "," and depth == 0:
            clauses.append((body_offset + clause_start, body[clause_start:i]))
            clause_start = i + 1
        i += 1

    if clause_start < n:
        clauses.append((body_offset + clause_start, body[clause_start:]))
    return clauses


def _extract_create_table_columns(sql_source: str) -> list[tuple[int, str, str]]:
    """Return (line_no, table_name, column_name) tuples from CREATE TABLE statements."""
    found: list[tuple[int, str, str]] = []
    n = len(sql_source)

    for match in CREATE_TABLE_HEAD_RE.finditer(sql_source):
        table_name = match.group(1)
        open_idx = match.end() - 1
        depth = 0
        quote: str | None = None
        close_idx = -1
        i = open_idx

        while i < n:
            ch = sql_source[i]
            if quote is not None:
                if ch == quote:
                    if i + 1 < n and sql_source[i + 1] == quote:
                        i += 2
                        continue
                    quote = None
                i += 1
                continue

            if ch in ("'", '"'):
                quote = ch
            elif ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
                if depth == 0:
                    close_idx = i
                    break
            i += 1

        if close_idx == -1:
            continue

        body_offset = open_idx + 1
        body = sql_source[body_offset:close_idx]
        for clause_offset, raw_clause in _split_sql_columns(body, body_offset):
            stripped_leading = raw_clause.lstrip()
            if not stripped_leading:
                continue
            lead_ws = len(raw_clause) - len(stripped_leading)
            col_offset = clause_offset + lead_ws
            line_no = sql_source.count("\n", 0, col_offset) + 1

            # Ignore SQLite table-level constraints.
            first_word = stripped_leading.split(None, 1)[0].rstrip("(").upper()
            if first_word in SQL_CONSTRAINT_KEYWORDS:
                continue

            col_match = SQL_COLUMN_NAME_RE.match(stripped_leading)
            if col_match:
                found.append((line_no, table_name, col_match.group(1)))

    return found


def audit_zero_emojis(root: Path) -> CheckResult:
    """Scan target source, docs, and log files for forbidden emoji code points."""
    result = CheckResult(name="Zero Emojis")
    target_dirs = (
        root / "backend",
        root / "apps" / "web",
        root / "docs",
        root / "scripts",
        root / "context window",
    )
    target_files = (root / "chronemics_vibe_code_1_0_log.md",)

    collected: list[Path] = []
    for target_dir in target_dirs:
        if target_dir.is_dir():
            collected.extend(_walk_files(target_dir, EMOJI_EXTS))
    for target_file in target_files:
        if target_file.is_file():
            collected.append(target_file)

    if not (root / "apps" / "web").is_dir():
        result.notes.append("apps/web not yet scaffolded")

    for path in _dedupe_paths(collected, root):
        rel = _rel_posix(path, root)
        if rel in EMOJI_ALLOWLIST_REL:
            continue
        result.files_scanned += 1
        text = _read_utf8(path)
        for line_no, line in enumerate(text.splitlines(), start=1):
            hits = sorted({f"U+{ord(ch):04X}" for ch in EMOJI_RE.findall(line)})
            if hits:
                result.violations.append(
                    f"{rel}:{line_no}: forbidden emoji code point(s) {', '.join(hits)}"
                )

    return result


def audit_zero_legacy_hexes(root: Path) -> CheckResult:
    """Scan active V3 frontend and backend engine files for banned legacy hex colors."""
    result = CheckResult(name="Zero Legacy Hexes")
    target_dirs = (
        root / "apps" / "web" / "src",
        root / "backend" / "routers",
        root / "backend" / "engines",
        root / "backend" / "middleware",
    )
    target_files = (
        root / "apps" / "web" / "index.html",
        root / "backend" / "field_dossier_engine.py",
        root / "backend" / "main.py",
    )

    collected: list[Path] = []
    for target_dir in target_dirs:
        if target_dir.is_dir():
            collected.extend(_walk_files(target_dir, LEGACY_HEX_EXTS))
    for target_file in target_files:
        if target_file.is_file() and target_file.suffix.lower() in LEGACY_HEX_EXTS:
            collected.append(target_file)

    if not (root / "apps" / "web").is_dir():
        result.notes.append("apps/web not yet scaffolded")

    for path in _dedupe_paths(collected, root):
        rel = _rel_posix(path, root)
        if rel in LEGACY_HEX_SKIP_REL or rel.startswith("frontend/"):
            continue
        result.files_scanned += 1
        text = _read_utf8(path)
        for line_no, line in enumerate(text.splitlines(), start=1):
            for match in LEGACY_HEX_RE.finditer(line):
                result.violations.append(f"{rel}:{line_no}: {match.group(1)}")

    return result


def audit_zero_vpa_privacy(root: Path) -> CheckResult:
    """Verify zero VPA persistence or external QR APIs across UPI code, DB DDL, and schemas."""
    result = CheckResult(name="Zero-Storage VPA Privacy")

    # 1. Frontend UPI source audit (both V3 apps/web/src and current V2.6 frontend/src).
    frontend_candidates: list[Path] = []
    for src_root in (root / "apps" / "web" / "src", root / "frontend" / "src"):
        if src_root.is_dir():
            for path in _walk_files(src_root, UPI_JS_EXTS):
                if "upi" in path.name.lower():
                    frontend_candidates.append(path)

    for path in _dedupe_paths(frontend_candidates, root):
        rel = _rel_posix(path, root)
        result.files_scanned += 1
        stripped = _strip_js_comments(_read_utf8(path))
        for line_no, line in enumerate(stripped.splitlines(), start=1):
            for id_match in FORBIDDEN_UPI_ID_RE.finditer(line):
                result.violations.append(
                    f"{rel}:{line_no}: forbidden storage token '{id_match.group(1)}'"
                )
            for dom_match in FORBIDDEN_UPI_DOMAIN_RE.finditer(line):
                result.violations.append(
                    f"{rel}:{line_no}: forbidden external QR domain '{dom_match.group(1)}'"
                )

    # 2. Backend SQLite schema audit (backend/db.py).
    db_file = root / "backend" / "db.py"
    if db_file.is_file():
        rel = _rel_posix(db_file, root)
        result.files_scanned += 1
        cleaned_db = _strip_py_comments(_read_utf8(db_file))
        for line_no, table_name, col_name in _extract_create_table_columns(cleaned_db):
            if col_name.lower() in FORBIDDEN_VPA_NAMES:
                result.violations.append(
                    f"{rel}:{line_no}: SQLite CREATE TABLE '{table_name}' defines forbidden column '{col_name}'"
                )
        for alter_match in ALTER_TABLE_ADD_RE.finditer(cleaned_db):
            table_name = alter_match.group(1)
            col_name = alter_match.group(2)
            if col_name.lower() in FORBIDDEN_VPA_NAMES:
                line_no = cleaned_db.count("\n", 0, alter_match.start()) + 1
                result.violations.append(
                    f"{rel}:{line_no}: SQLite ALTER TABLE '{table_name}' adds forbidden column '{col_name}'"
                )

    # 3. Backend Pydantic schema audit (backend/schemas.py and backend/schemas/*.py).
    schema_candidates: list[Path] = []
    schemas_file = root / "backend" / "schemas.py"
    schemas_dir = root / "backend" / "schemas"
    if schemas_file.is_file():
        schema_candidates.append(schemas_file)
    if schemas_dir.is_dir():
        schema_candidates.extend(_walk_files(schemas_dir, frozenset({".py"})))

    for path in _dedupe_paths(schema_candidates, root):
        rel = _rel_posix(path, root)
        result.files_scanned += 1
        cleaned_schema = _strip_py_comments(_read_utf8(path))
        for line_no, line in enumerate(cleaned_schema.splitlines(), start=1):
            field_match = PYDANTIC_FIELD_RE.match(line)
            if field_match:
                result.violations.append(
                    f"{rel}:{line_no}: Pydantic schema defines forbidden field '{field_match.group(1)}'"
                )

    return result


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    default_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(
        description="Audit Pothik V3 repository invariants (zero emojis, legacy hexes, VPA privacy)."
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=default_root,
        help="Repository root directory (default: parent of scripts/).",
    )
    parser.add_argument(
        "--strict-v3",
        action="store_true",
        default=False,
        help="Fail if apps/web/ has not been scaffolded yet (use in Phase 1+).",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    root = args.root.resolve()

    if not root.is_dir():
        print(f"[FAIL] Repository root does not exist: {root}")
        return 1

    print(f"Pothik V3 Invariant Audit | root={root.as_posix()} | strict_v3={args.strict_v3}")
    print("-" * 78)

    apps_web_missing = not (root / "apps" / "web").is_dir()
    strict_missing_fail = False
    if apps_web_missing:
        if args.strict_v3:
            print("[FAIL] apps/web missing (--strict-v3 requires apps/web/ to exist)")
            strict_missing_fail = True
        else:
            print("[SKIP] apps/web not yet scaffolded (Phase 0 mode; use --strict-v3 in Phase 1+)")

    results = [
        audit_zero_emojis(root),
        audit_zero_legacy_hexes(root),
        audit_zero_vpa_privacy(root),
    ]

    total_violations = 0
    for res in results:
        status = "PASS" if res.passed else "FAIL"
        print(
            f"[{status}] {res.name:<28} | scanned={res.files_scanned:<4} | violations={len(res.violations)}"
        )
        for violation in res.violations:
            print(f"       -> {violation}")
        total_violations += len(res.violations)

    print("-" * 78)
    if total_violations == 0 and not strict_missing_fail:
        print("[PASS] All invariant checks passed with zero violations.")
        return 0

    if strict_missing_fail:
        print(f"[FAIL] Audit failed: apps/web missing in strict mode; violations={total_violations}.")
    else:
        print(f"[FAIL] Audit failed with {total_violations} violation(s).")
    return 1


if __name__ == "__main__":
    sys.exit(main())
