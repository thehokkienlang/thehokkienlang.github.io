"""Tests for check_identity.py, on made-up files, so they need no build."""
from __future__ import annotations

import tempfile
import unittest
import uuid
from pathlib import Path

import check_identity as check

IDENTITY = check.load_identity()
OLD, NEW = IDENTITY["oldGuids"], IDENTITY["newGuids"]


def utf16(text: str, end: bool = False) -> bytes:
    return text.encode("utf-16-le") + (b"\0\0" if end else b"")


def built_in_code(guid: str) -> bytes:
    """A GUID as the compiler emits `*pguid = {...}`: separate constants, not one block."""
    raw = uuid.UUID(guid).bytes_le
    return b"\xc7\x00" + raw[:4] + b"\x66\xc7\x40\x04" + raw[4:6] + b"\x66\xc7\x40\x06" + raw[6:8]


def dll_bytes(*extra: bytes, complete: bool = True) -> bytes:
    """A stand-in for TLI's DLL: everything it must contain, plus `extra`. Its candidate window
    GUID is built in code, as the real one is; the others are whole blocks."""
    parts = [b"MZ\0\0 filler "]
    if complete:
        parts += [built_in_code(NEW[name]) if name == "candidateWindow" else uuid.UUID(NEW[name]).bytes_le
                  for name in IDENTITY["required"]["dll"]["guids"]]
        for entry in IDENTITY["required"]["dll"]["strings"]:
            parts.append(utf16(entry["text"], entry.get("terminated", False)))
    return b"\0".join(parts + list(extra))


def launcher_bytes(*extra: bytes) -> bytes:
    parts = [b"MZ filler"] + [entry["text"].encode() for entry in IDENTITY["required"]["launcher"]["strings"]]
    return b"\0".join(parts + list(extra))


class IdentityCheckTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)

    def write(self, name: str, data: bytes) -> Path:
        path = self.folder / name
        path.write_bytes(data)
        return path

    def outcome(self, dll: bytes | None = None, launcher: bytes | None = None):
        dlls = [self.write("a.dll", dll)] if dll is not None else []
        launchers = [self.write("l.exe", launcher)] if launcher is not None else []
        failures = 0
        for role, files in (("dll", dlls), ("launcher", launchers)):
            for path in files:
                found, missing = check.check_file(path, role, IDENTITY)
                failures += bool(found or missing)
        return failures

    def test_a_complete_tli_build_passes(self):
        self.assertEqual(self.outcome(dll=dll_bytes(), launcher=launcher_bytes()), 0)

    def test_each_of_pimes_guids_is_found_however_it_is_spelled(self):
        for name, guid in OLD.items():
            spellings = [uuid.UUID(guid).bytes_le, built_in_code(guid), guid.encode(), guid.lower().encode(),
                         ("{" + guid + "}").encode(), utf16(guid), utf16("{" + guid.lower() + "}")]
            for spelling in spellings:
                with self.subTest(guid=name, spelling=spelling[:12]):
                    self.assertEqual(self.outcome(dll=dll_bytes(spelling)), 1)

    def test_pimes_names_are_found_in_either_encoding(self):
        for entry in IDENTITY["forbidden"]["strings"]:
            end = entry.get("terminated", False)
            for data in (entry["text"].encode() + (b"\0" if end else b""), utf16(entry["text"], end)):
                with self.subTest(text=entry["text"], width=len(data)):
                    self.assertEqual(self.outcome(dll=dll_bytes(data), launcher=launcher_bytes(data)), 2)

    def test_the_install_folder_is_matched_only_as_a_whole_string(self):
        # "\PIMEx" is not PIME's folder; "\PIME" ending the string is.
        self.assertEqual(self.outcome(dll=dll_bytes(utf16("\\PIMEx", True))), 0)
        self.assertEqual(self.outcome(dll=dll_bytes(utf16("\\PIME", True))), 1)

    def test_a_missing_identifier_fails(self):
        self.assertEqual(self.outcome(dll=dll_bytes(complete=False)), 1)
        self.assertEqual(self.outcome(launcher=b"MZ nothing here"), 1)
        # TLI's own pipe in the DLL but not in the launcher means they would not meet.
        without_pipe = b"MZ " + b"TliLauncher_WatchdogMutex\0TliLauncher_QuitEvent"
        self.assertEqual(self.outcome(launcher=without_pipe), 1)

    def test_the_new_guids_are_new(self):
        self.assertTrue(set(OLD.values()).isdisjoint(NEW.values()))
        self.assertEqual(len(set(NEW.values())), 3)
        for guid in NEW.values():
            self.assertEqual(str(uuid.UUID(guid)).upper(), guid)

    def test_the_arm64_forwarder_is_only_a_stub(self):
        # No code or IDs of its own: it must forward to TLI's DLLs and carry none of PIME's names.
        stub = b"MZ forwarder\0TliTextService_arm64.DllGetClassObject\0TliTextService_x64.DllGetClassObject"
        path = self.write("f.dll", stub)
        self.assertEqual(check.check_file(path, "forwarder", IDENTITY), ([], []))
        old = self.write("old.dll", b"MZ PIMETextService_arm64.DllGetClassObject")
        found, missing = check.check_file(old, "forwarder", IDENTITY)
        self.assertTrue(found and missing)
        self.assertEqual(check.main(["--forwarder", str(path)]), 0)
        self.assertEqual(check.main(["--dll", str(self.write("a.dll", dll_bytes())), "--forwarder", str(old)]), 1)

    def test_other_mentions_are_reported_but_do_not_fail(self):
        path = self.write("a.dll", dll_bytes(b"made by the PIME developers", utf16("see PIME docs")))
        self.assertEqual(check.check_file(path, "dll", IDENTITY), ([], []))
        mentions = check.pime_mentions(path)
        self.assertTrue(any("PIME developers" in m for m in mentions))
        self.assertTrue(any("see PIME docs" in m and "utf-16" in m for m in mentions))

    def test_the_command_line(self):
        good = self.write("good.dll", dll_bytes())
        bad = self.write("bad.dll", dll_bytes(utf16("PIMETextService.dll")))
        self.assertEqual(check.main(["--dll", str(good)]), 0)
        self.assertEqual(check.main(["--dll", str(good), "--dll", str(bad)]), 1)
        self.assertEqual(check.main(["--dll", str(self.folder / "missing.dll")]), 2)


if __name__ == "__main__":
    unittest.main()
