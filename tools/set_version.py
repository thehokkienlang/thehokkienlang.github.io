"""One version number for the TLI input methods, held in the VERSION file.

    python tools/set_version.py 0.9.1             # change it everywhere
    python tools/set_version.py --release-android # publish it on the next push to main
    python tools/set_version.py --check           # the release gate's check

The game (apps/pasar/) has its own number. The YouTube companion's is frozen.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FORMAT = r"(0|[1-9][0-9]?)\.(0|[1-9][0-9]?)\.(0|[1-9][0-9]?)"
ANDROID_RELEASE = "android/published-version.txt"


def parts(version: str) -> tuple[int, int, int]:
    match = re.fullmatch(FORMAT, version)
    if not match:
        raise SystemExit(f"Not a MAJOR.MINOR.PATCH version (each 0 to 99): {version!r}")
    major, minor, patch = map(int, match.groups())
    return major, minor, patch


def android_code(version: str) -> int:
    """Android orders updates by this integer: 0.9.0 is 900, 1.0.0 is 10000."""
    major, minor, patch = parts(version)
    return major * 10000 + minor * 100 + patch


def stamps(version: str) -> list[tuple[str, str, str]]:
    """(file, pattern whose group 1 precedes the value, value) for each copy."""
    return [
        ("android/app/build.gradle", r"(\bversionCode )[0-9]+", str(android_code(version))),
        ("android/app/build.gradle", r'(\bversionName ")[^"]*', version),
        ("windows/pime/tli/ime.json", r'("version": ")[^"]*', version),
    ]


def read(path: str) -> str:
    return (ROOT / path).read_bytes().decode("utf-8")


def write(path: str, text: str) -> None:
    (ROOT / path).write_bytes(text.encode("utf-8"))


def stamped(path: str, pattern: str, value: str) -> str:
    text, count = re.subn(pattern, lambda match: match.group(1) + value, read(path))
    if count != 1:
        raise SystemExit(f"{path}: expected one match for {pattern}, found {count}")
    return text


def problems() -> list[str]:
    version = read("VERSION").strip()
    found = [f"{path} does not match VERSION {version}"
             for path, pattern, value in stamps(version)
             if stamped(path, pattern, value) != read(path)]
    released = read(ANDROID_RELEASE).strip()
    # Releases before 0.9.0 had two-part names, so only the new format is ordered.
    if re.fullmatch(FORMAT, released) and parts(released) > parts(version):
        found.append(f"{ANDROID_RELEASE} ({released}) is ahead of VERSION {version}")
    return found


def main(arguments: list[str]) -> int:
    if arguments == ["--check"]:
        found = problems()
        for problem in found:
            print(problem)
        if found:
            print("Run: python tools/set_version.py <version>")
        return 1 if found else 0
    if arguments == ["--release-android"]:
        if found := problems():
            raise SystemExit("\n".join(found))
        write(ANDROID_RELEASE, read("VERSION").strip() + "\n")
        return 0
    if len(arguments) != 1 or arguments[0].startswith("-"):
        print(__doc__)
        return 2
    version = arguments[0]
    for path, pattern, value in stamps(version):
        write(path, stamped(path, pattern, value))
    write("VERSION", version + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
