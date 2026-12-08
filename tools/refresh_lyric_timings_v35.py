"""Carry lyric timings over after the v3.5 곻 → 閣 spelling change.

Only the written form of some lines changed; their order and count did not.
A cue keeps its times and takes its line's new fingerprint only when the
line IDs and count still match exactly.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from check_lyric_timings import timing_records
from lyric_timing import blank_timing, reconcile_timing, validate_timing

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    records = timing_records(ROOT)
    changed = []
    for path in sorted((ROOT / "data" / "lyric-timings").glob("*.json")):
        if path.stem not in records:
            continue
        _page, record = records[path.stem]
        data = json.loads(path.read_text(encoding="utf-8"))
        try:
            validate_timing(record, data)
            continue
        except ValueError:
            pass
        expected = blank_timing(record)
        if [cue["id"] for cue in data["cues"]] != [cue["id"] for cue in expected["cues"]]:
            raise ValueError(f"{path.name}: lines were added, removed or reordered; time it in the editor")
        clean = validate_timing(record, reconcile_timing(record, data))
        if [(c["start"], c["end"]) for c in clean["cues"]] != [(c["start"], c["end"]) for c in data["cues"]]:
            raise ValueError(f"{path.name}: times would move; time it in the editor")
        if clean["status"] != data["status"]:
            raise ValueError(f"{path.name}: status would change")
        changed.append(path.name)
        if args.apply:
            path.write_text(json.dumps(clean, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("\n".join(changed) or "No timing files needed carrying over.")


if __name__ == "__main__":
    main()
