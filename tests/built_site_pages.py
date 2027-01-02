"""One build of the content pages, shared by the tests in a run that only read it."""

import atexit
import tempfile
from functools import lru_cache
from pathlib import Path

from build_content import build_content

ROOT = Path(__file__).resolve().parents[1]


@lru_cache(maxsize=1)
def built_pages() -> tuple[Path, frozenset[str]]:
    """The folder of built pages and their routes. Read them only: other tests use the same copy."""
    folder = tempfile.TemporaryDirectory()
    atexit.register(folder.cleanup)
    output = Path(folder.name)
    return output, frozenset(build_content(ROOT, output))
