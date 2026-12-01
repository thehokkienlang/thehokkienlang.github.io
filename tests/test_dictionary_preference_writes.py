"""Transient Windows replacement denial must not lose the final preference update."""

import errno
import json
import os
from pathlib import Path
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from candidate_preferences import LOCK_STALE_SECONDS, FilePreferenceStore


def windows_error(code):
    error = PermissionError(errno.EACCES, "Windows file is busy")
    error.winerror = code
    return error


class PreferenceWriteTests(unittest.TestCase):
    def test_last_record_survives_transient_windows_denial(self):
        import os

        for code in (5, 32, 33):
            with self.subTest(winerror=code), tempfile.TemporaryDirectory() as directory:
                path = Path(directory) / "preferences.json"
                store = FilePreferenceStore({"A"}, path)
                replace = os.replace
                attempts = []

                def busy_once(source, target):
                    attempts.append(source)
                    if len(attempts) == 1:
                        raise windows_error(code)
                    return replace(source, target)

                with patch("candidate_preferences.os.replace", side_effect=busy_once):
                    self.assertEqual(store.record("x", "A"), 1)
                self.assertEqual(len(attempts), 2)
                self.assertFalse(store._pending)
                self.assertEqual(json.loads(path.read_text(encoding="utf-8"))["selections"]["x"]["A"], 1)

    def test_permanent_windows_denial_has_bounded_retry_and_preserves_file(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "preferences.json"
            original = b'{"version":1,"selections":{}}'
            path.write_bytes(original)
            store = FilePreferenceStore({"A"}, path)
            with patch("candidate_preferences.os.replace", side_effect=windows_error(5)) as replace, \
                 patch("candidate_preferences.time.monotonic", side_effect=[0, .1, .3]), \
                 patch("candidate_preferences.time.sleep") as sleep:
                self.assertFalse(store._save({"version": 1, "selections": {"x": {"A": 1}}}))
            self.assertEqual(replace.call_count, 2)
            sleep.assert_called_once_with(.005)
            self.assertEqual(path.read_bytes(), original)
            self.assertEqual(list(Path(directory).iterdir()), [path])

    def test_unrelated_errors_do_not_retry(self):
        with tempfile.TemporaryDirectory() as directory:
            store = FilePreferenceStore({"A"}, Path(directory) / "preferences.json")
            with patch("candidate_preferences.os.replace", side_effect=OSError("write failed")) as replace, \
                 patch("candidate_preferences.time.sleep") as sleep:
                self.assertFalse(store._save({"version": 1, "selections": {}}))
            self.assertEqual(replace.call_count, 1)
            sleep.assert_not_called()


class PreferenceLockTests(unittest.TestCase):
    """The writer lock the Windows input method's Node store takes the same way."""

    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "preferences.json"
        self.lock = self.path.with_name(self.path.name + ".lock")

    def age(self, seconds):
        then = time.time() - seconds
        os.utime(self.lock, (then, then))

    def test_lock_is_a_file_that_exists_only_while_held(self):
        store = FilePreferenceStore({"A"}, self.path)
        with store._file_lock() as held:
            self.assertTrue(held)
            self.assertTrue(self.lock.exists())
        self.assertFalse(self.lock.exists())

    def test_another_writers_fresh_lock_defers_the_write(self):
        self.lock.write_text("someone-else", encoding="ascii")
        store = FilePreferenceStore({"A"}, self.path)
        self.assertEqual(store.record("x", "A"), 1)
        self.assertFalse(self.path.exists())
        self.assertEqual(self.lock.read_text(encoding="ascii"), "someone-else")
        self.lock.unlink()
        self.assertTrue(store.flush(0))
        self.assertEqual(json.loads(self.path.read_text(encoding="utf-8"))["selections"]["x"]["A"], 1)

    def test_a_stale_lock_is_taken_over(self):
        # Also what earlier versions left behind: a one-byte .lock file they never removed.
        for age in (LOCK_STALE_SECONDS + 1, -(LOCK_STALE_SECONDS + 60)):
            with self.subTest(age=age):
                self.lock.write_bytes(b"\0")
                self.age(age)
                store = FilePreferenceStore({"A"}, self.path)
                store.record("x", "A")
                self.assertFalse(store._pending)
                self.assertFalse(self.lock.exists())
                self.assertEqual(list(self.path.parent.glob("*.stale")), [])

    def test_release_leaves_a_lock_it_no_longer_owns(self):
        store = FilePreferenceStore({"A"}, self.path)
        with store._file_lock():
            self.lock.write_text("someone-else", encoding="ascii")
        self.assertEqual(self.lock.read_text(encoding="ascii"), "someone-else")


if __name__ == "__main__":
    unittest.main()
