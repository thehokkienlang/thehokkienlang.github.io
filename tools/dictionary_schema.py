"""Shared structural rules for the canonical Tangliengim dictionary TSV."""

from __future__ import annotations

import re
import csv
import unicodedata
from urllib.parse import quote


PRE_MANDARIN_COLUMNS = (
    "reading",
    "hanri",
    "priority",
    "corrected",
    "english",
    "entry_type",
    "entry_id",
    "simplified",
)

DICTIONARY_COLUMNS = (
    "hanri", "simplified", "reading", "mandarin_trad", "mandarin_simp",
    "english", "corrected", "entry_type", "entry_id",
)
DITTO = "〃"
DEFUNCT_COLUMNS = (*DICTIONARY_COLUMNS, "replacement_entry_id")
INHERITED_FIELDS = {"simplified": "hanri", "mandarin_trad": "hanri", "mandarin_simp": "mandarin_trad"}
REDIRECT_COLUMNS = ['kind', 'source', 'source_reading', 'target_entry_id', 'reason', 'sources', 'date']


def load_headword_aliases(tsv_path, records):
    """Resolve spelling aliases to existing lexical IDs, never new candidates."""
    path = tsv_path.with_name("dictionary_redirects.tsv")
    if not path.exists():
        return {}
    targets = {r['entry_id']: r for r in records if r.get('entry_type') == 'lexical'}
    headwords = {r['hanri'] for r in records}
    aliases = {}
    with path.open(encoding='utf-8', newline='') as stream:
        reader = csv.DictReader(stream, delimiter='\t')
        if reader.fieldnames != REDIRECT_COLUMNS:
            raise ValueError('Invalid headword alias header')
        for row in reader:
            if row['kind'] != 'headword':
                continue
            alias, target_id = row['source'], row['target_entry_id']
            target = targets.get(target_id)
            if not target or not alias or alias in aliases or alias in headwords:
                raise ValueError(f'Invalid or ambiguous headword alias: {alias!r}')
            # Existing segmentation consumers advance by the canonical length.
            if len(alias) != len(target['hanri']) or not all('\u3400' <= c <= '\u9fff' or '\U00020000' <= c <= '\U0002ebef' for c in alias):
                raise ValueError(f'Headword alias must be equal-length Hanri: {alias!r}')
            aliases[alias] = target_id
    return aliases


def require_dictionary_header(header) -> tuple[str, ...]:
    """Reject obsolete production layouts; explicit migration tools are separate."""
    if tuple(header or ()) != DICTIONARY_COLUMNS:
        raise ValueError("Dictionary header must be: " + "\t".join(DICTIONARY_COLUMNS))
    return DICTIONARY_COLUMNS


def is_comment_record(record) -> bool:
    return any(str(record.get(name, "")).startswith("#") for name in ("reading", "hanri"))


def is_comment_row(row, columns=DICTIONARY_COLUMNS) -> bool:
    return is_comment_record(dict(zip(columns, row)))


def resolve_dictionary_record(record) -> dict[str, str]:
    """Resolve source-only inheritance once, before any dictionary consumer."""
    resolved = dict(record)
    for name, value in resolved.items():
        if DITTO in str(value or "") and (name not in INHERITED_FIELDS or value != DITTO):
            raise ValueError(f"{name}: 〃 is allowed only as a whole inheritance field")
    for name, source in INHERITED_FIELDS.items():
        if resolved.get(name) == DITTO:
            inherited = resolved.get(source, "")
            if not inherited:
                raise ValueError(f"{name}: 〃 requires a non-empty {source}")
            resolved[name] = inherited
    if resolved.get("mandarin_simp") and not resolved.get("mandarin_trad"):
        raise ValueError("mandarin_simp requires a corresponding mandarin_trad value")
    return resolved


def inherited_storage(value: str, source: str) -> str:
    return DITTO if value and value == source else value

ENTRY_ID_REGISTRY_COLUMNS = (
    "entry_id",
    "canonical_headword",
    "redirect_entry_id",
)

# These are historical display annotations, not part of a dictionary headword.
INLINE_HEADWORD_TONE_MARKS = frozenset("ˆˋ`ˊˉꞈˎˏˍ")
ENTRY_ID_PATTERN = re.compile(
    r"(?:U\+[0-9A-F]{4,6})(?:_U\+[0-9A-F]{4,6})*_(?:0[0-9]|[1-9][0-9]+)\Z"
)
LEGACY_ENTRY_ID_PATTERN = re.compile(r"tlg-[0-9a-f]{32}\Z")


def canonical_entry_headword(value: str) -> str:
    """Return the NFC display headword used as the entry identity namespace."""
    visible = "".join(
        char for char in str(value or "")
        if char not in INLINE_HEADWORD_TONE_MARKS
    )
    return unicodedata.normalize("NFC", visible)


def entry_id_base(headword: str) -> str:
    """Encode one canonical headword as uppercase Unicode code-point labels."""
    canonical = canonical_entry_headword(headword)
    if not canonical:
        raise ValueError("entry_id headword cannot be empty")
    return "_".join(f"U+{ord(char):04X}" for char in canonical)


def make_entry_id(headword: str, suffix: int) -> str:
    if suffix < 0:
        raise ValueError("entry_id suffix cannot be negative")
    return f"{entry_id_base(headword)}_{suffix:02d}"


def next_entry_id(headword: str, historical_ids) -> str:
    """Return the next suffix after every active, retired, or aliased ID."""
    base = entry_id_base(headword)
    suffixes = [
        parsed[1]
        for value in historical_ids
        if (parsed := split_entry_id(value)) is not None and parsed[0] == base
    ]
    return make_entry_id(headword, max(suffixes, default=-1) + 1)


def split_entry_id(value: str) -> tuple[str, int] | None:
    text = str(value or "")
    if not ENTRY_ID_PATTERN.fullmatch(text):
        return None
    base, suffix = text.rsplit("_", 1)
    for label in base.split("_"):
        codepoint = int(label[2:], 16)
        if codepoint > 0x10FFFF or 0xD800 <= codepoint <= 0xDFFF:
            return None
    return base, int(suffix)


def entry_identity(value: str) -> tuple[str, int]:
    """Decode the one stored identity into its headword and ordinal."""
    parsed = split_entry_id(value)
    if parsed is None:
        raise ValueError(f"Invalid dictionary entry_id: {value!r}")
    base, ordinal = parsed
    headword = "".join(chr(int(label[2:], 16)) for label in base.split("_"))
    if entry_id_base(headword) != base:
        raise ValueError(f"Noncanonical dictionary entry_id: {value!r}")
    return headword, ordinal


def entry_public_path(value: str) -> str:
    """Derive an entry page's path from its ID (pages: tools/dictionary_pages.py)."""
    headword, ordinal = entry_identity(value)
    prefix = f"/dictionary/{quote(headword, safe='')}/"
    return prefix if ordinal == 0 else f"{prefix}{ordinal:02d}/"


def valid_entry_id(value: str) -> bool:
    return split_entry_id(value) is not None


def valid_legacy_entry_id(value: str) -> bool:
    return bool(LEGACY_ENTRY_ID_PATTERN.fullmatch(str(value or "")))


def entry_id_matches_headword(entry_id: str, headword: str) -> bool:
    parsed = split_entry_id(entry_id)
    return parsed is not None and parsed[0] == entry_id_base(headword)
