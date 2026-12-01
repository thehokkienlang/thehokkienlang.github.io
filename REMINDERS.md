# Reminders

- **2026-12-02, 7pm (GMT+8): bump the Windows desktop IME Pad version.** The menu now follows the
  typed sandhi (`docs/sandhi-toggle-plan.md`). The Android keyboard is already bumped to 0.74.
  Rebuild the Pad with PyInstaller, bundling `tangliengim_engine.py` and `shared/tli-sandhi.json`
  beside `hokkien_tone_marker_gui.py`, and run the full gate (`python -X utf8 tools/check_release.py`)
  with Tkinter first. Delete this entry when done.
