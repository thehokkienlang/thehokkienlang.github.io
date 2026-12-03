"""Check that a build of Tangliengim TLI's text service shares no identifier with PIME.

    python windows/pime-fork/check_identity.py --dll A.dll --dll B.dll --forwarder F.dll --launcher TliLauncher.exe

Two real installs of the same names would break each other: PIME's installer force-stops any
program called PIMELauncher.exe, and two text services with one CLSID or one pipe collide
(docs/windows-installer-plan.md, section 4). So a built file must:

- contain none of PIME's GUIDs (as bytes, or as text in either encoding) or names, and
- contain TLI's own, which the text service and launcher agree on (the pipe).

Remaining mentions of "PIME" are listed for a person to read, and do not fail the check.
Exit status 0 if it passes, 1 if not, 2 for a mistake in how it was run. Standard library only.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent


def load_identity(path: Path = HERE / "identity.json") -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def string_needles(entry: dict) -> list[tuple[str, bytes]]:
    """The byte patterns that show one string in a file, as ASCII/UTF-8 and as UTF-16 (LE).

    A terminated string must end there: `\\PIME` followed by the end of the string, which
    the text service's install folder is, but not `\\PIMEx`.
    """
    text = entry["text"]
    end = {"ascii": b"\0", "utf-16": b"\0\0"} if entry.get("terminated") else {"ascii": b"", "utf-16": b""}
    return [("ascii", text.encode("utf-8") + end["ascii"]),
            ("utf-16", text.encode("utf-16-le") + end["utf-16"])]


def guid_in(data: bytes, text: str) -> str | None:
    """How a GUID shows in a file, or None. The compiler usually stores a GUID as one 16-byte
    block, but builds some (`*pguid = { ... }`) from separate constants in the code; then the
    three leading fields are each there, and that is accepted as the GUID."""
    value = uuid.UUID(text)
    if value.bytes_le in data:
        return "struct"
    first, second, third = value.bytes_le[:4], value.bytes_le[4:6], value.bytes_le[6:8]
    if first in data and second in data and third in data:
        return "built in code"
    for form, needle in guid_needles(text)[1:]:
        if needle in data:
            return form
    return None


def guid_needles(text: str) -> list[tuple[str, bytes]]:
    """A GUID as it sits in a compiled GUID structure, and as text in any usual spelling."""
    value = uuid.UUID(text)
    needles = [("struct", value.bytes_le)]
    for spelling in {text.upper(), text.lower(), "{" + text.upper() + "}", "{" + text.lower() + "}"}:
        needles.append(("ascii", spelling.encode("ascii")))
        needles.append(("utf-16", spelling.encode("utf-16-le")))
    return needles


def check_file(path: Path, role: str, identity: dict) -> tuple[list[str], list[str]]:
    """Returns (forbidden things found, required things missing) for one built file."""
    data = path.read_bytes()
    found, missing = [], []
    for name, guid in identity["oldGuids"].items():
        form = guid_in(data, guid)
        if form:
            found.append(f"PIME's {name} GUID {guid} ({form})")
    for entry in identity["forbidden"]["strings"]:
        for form, needle in string_needles(entry):
            if needle in data:
                found.append(f"the name {entry['text']!r}{' (as a whole string)' if entry.get('terminated') else ''} ({form})")
                break
    required = identity["required"][role]
    for name in required["guids"]:
        guid = identity["newGuids"][name]
        if not guid_in(data, guid):
            missing.append(f"TLI's {name} GUID {guid}")
    for entry in required["strings"]:
        if not any(needle in data for _, needle in string_needles(entry)):
            missing.append(f"the name {entry['text']!r}{' (as a whole string)' if entry.get('terminated') else ''}")
    return found, missing


def pime_mentions(path: Path, limit: int = 30) -> list[str]:
    """Where a person should still look: every distinct spelling of 'pime' with its surroundings."""
    data = path.read_bytes()
    seen: dict[str, int] = {}
    patterns = [("ascii", re.compile(rb"[\x20-\x7e]{0,24}[Pp][Ii][Mm][Ee][\x20-\x7e]{0,24}")),
                ("utf-16", re.compile(rb"(?:[\x20-\x7e]\x00){0,24}[Pp]\x00[Ii]\x00[Mm]\x00[Ee]\x00(?:[\x20-\x7e]\x00){0,24}"))]
    for form, pattern in patterns:
        for match in pattern.finditer(data):
            raw = match.group(0)
            text = raw.decode("utf-16-le", "replace") if form == "utf-16" else raw.decode("ascii", "replace")
            seen[f"{text} ({form})"] = seen.get(f"{text} ({form})", 0) + 1
    return [f"{count}x {text!r}" for text, count in sorted(seen.items())][:limit]


def run(dlls: list[Path], launchers: list[Path], forwarders: list[Path], identity: dict,
        summary: Path | None = None) -> int:
    failures = 0
    lines: list[str] = ["### Identity check", ""]
    for role, files in (("dll", dlls), ("forwarder", forwarders), ("launcher", launchers)):
        for path in files:
            found, missing = check_file(path, role, identity)
            status = "OK" if not found and not missing else "FAILED"
            print(f"{status}  {path} ({role})")
            lines.append(f"- **{status}** `{path.name}` ({role})")
            for item in found:
                print(f"      still has {item}")
                lines.append(f"  - still has: {item}")
            for item in missing:
                print(f"      lacks {item}")
                lines.append(f"  - lacks: {item}")
            failures += bool(found or missing)
            mentions = pime_mentions(path)
            if mentions:
                print(f"      other mentions of PIME, for a person to read: {len(mentions)}")
                for mention in mentions:
                    print(f"        {mention}")
                lines.append(f"  - other mentions of PIME ({len(mentions)}): " + "; ".join(f"`{m}`" for m in mentions[:12]))
    if summary:
        with summary.open("a", encoding="utf-8") as handle:
            handle.write("\n".join(lines) + "\n")
    return 1 if failures else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--dll", action="append", default=[], type=Path, help="a built text service DLL (repeatable)")
    parser.add_argument("--forwarder", action="append", default=[], type=Path,
                        help="the ARM64X forwarder DLL: a stub with no code or IDs of its own, which only "
                             "forwards to the _arm64 and _x64 DLLs")
    parser.add_argument("--launcher", action="append", default=[], type=Path, help="the built launcher")
    parser.add_argument("--identity", type=Path, default=HERE / "identity.json")
    parser.add_argument("--summary", type=Path, help="append a report here (GitHub's step summary)")
    args = parser.parse_args(argv)
    if not (args.dll or args.launcher or args.forwarder):
        parser.error("name at least one --dll, --forwarder or --launcher")
    for path in args.dll + args.forwarder + args.launcher:
        if not path.is_file():
            print(f"No such file: {path}", file=sys.stderr)
            return 2
    return run(args.dll, args.launcher, args.forwarder, load_identity(args.identity), args.summary)


if __name__ == "__main__":
    raise SystemExit(main())
