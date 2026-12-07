"""Publish only reviewed dictionary data, preserving local work and remote edits."""
from __future__ import annotations

import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from contextlib import redirect_stdout
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlsplit

from assign_dictionary_entry_ids import _atomic_write
from dictionary_editor_service import (
    DATA_FILES, MAIN, REGISTRY, CATEGORIES, DEFUNCT, DictionaryEditorService, EditorError,
    fingerprint, read_table, table_bytes,
)
from dictionary_schema import is_comment_record, next_entry_id, canonical_entry_headword
from dictionary_ranking import lookup_key, reading_base
from sort_dictionary_tsv import sort_tsv
from validate_dictionary_tsv import validate
from node_runtime import node_environment

BASELINE = 'tests/fixtures/dictionary-baseline.json'
DATA_BASELINES = (BASELINE, 'tests/fixtures/adaptive-static-menu-baseline.json',
                  'tests/fixtures/adaptive-static-desktop-baseline.json')
READING_DEFAULTS = 'tests/fixtures/static-reading-defaults.json'


def retire_default_expectations(repo):
    """Remove historical expectations only for records deliberately made defunct."""
    archive = repo / 'data' / DEFUNCT
    fixture = repo / READING_DEFAULTS
    if not archive.exists() or not fixture.exists():
        return
    archived = read_table(archive.read_bytes())[1]
    active = [row for row in read_table((repo / 'data' / MAIN).read_bytes())[1] if not is_comment_record(row)]
    ids = {row['entry_id'] for row in archived}
    retired_words = {canonical_entry_headword(row['hanri']) for row in archived}
    retired_words -= {canonical_entry_headword(row['hanri']) for row in active}
    def override_key(value):
        # Apostrophes distinguish separate overrides; tone notation does not.
        return '’'.join(reading_base(part) for part in value.replace("'", '’').split('’'))
    retired_overrides = {override_key(row['hanri']) for row in archived
                         if row['entry_type'] == 'hangul_override'}
    retired_overrides -= {override_key(row['hanri']) for row in active
                          if row['entry_type'] == 'hangul_override'}
    defaults = json.loads(fixture.read_text(encoding='utf-8'))
    for field in ('defaults', 'hangulDefaults'):
        defaults[field] = [row for row in defaults[field] if row.get('id') not in ids]
    defaults['desktopMixedDefaults'] = [row for row in defaults['desktopMixedDefaults']
                                        if row['key'] not in retired_words]
    defaults['desktopAudioReadingDefaults'] = {key: value for key, value in defaults['desktopAudioReadingDefaults'].items()
                                              if override_key(key) not in retired_overrides}
    _atomic_write(fixture, (json.dumps(defaults, ensure_ascii=False, indent=2) + '\n').encode('utf-8'))


def changed_lookup_sources(before, after):
    def definitions(raw):
        return {row['entry_id']: tuple(row[field] for field in ('hanri', 'reading', 'corrected', 'entry_type'))
                for row in read_table(raw)[1] if not is_comment_record(row)}
    old, new = definitions(before[MAIN]), definitions(after[MAIN])
    return sorted(identity for identity in old.keys() | new.keys() if old.get(identity) != new.get(identity))

def git(repo, *arguments, timeout=120, check=True):
    env = os.environ.copy()
    # A desktop launcher must not accidentally target another inherited Git index.
    for key in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"):
        env.pop(key, None)
    env["GIT_TERMINAL_PROMPT"] = "0"
    result = subprocess.run(["git", "-C", str(repo), *arguments], capture_output=True,
                            stdin=subprocess.DEVNULL,
                            env=env, encoding="utf-8", errors="replace", timeout=timeout,
                            creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    if check and result.returncode:
        detail = (result.stderr or result.stdout).strip()
        raise EditorError(detail or "Git operation failed.", code="git")
    return result


def revision_files(repo, ref):
    files = {}
    for name in DATA_FILES:
        result = subprocess.run(["git", "-C", str(repo), "show", f"{ref}:data/{name}"], capture_output=True,
                                stdin=subprocess.DEVNULL,
                                timeout=30, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        if result.returncode == 0:
            files[name] = result.stdout
    if MAIN not in files or REGISTRY not in files:
        raise EditorError("The selected Git version does not contain the current dictionary and ID registry.")
    return files


def merge_sources(base, local, remote, resolutions=None):
    """Merge by stable identity and individual field, independently of row order."""
    resolutions = resolutions or {}
    local = dict(local)
    local_header, local_rows = read_table(local[MAIN])
    _, remote_rows = read_table(remote[MAIN])
    base_ids = {r["entry_id"] for r in read_table(base[REGISTRY])[1]}
    remote_reserved = {r["entry_id"] for r in read_table(remote[REGISTRY])[1]}
    remote_by_id = {r["entry_id"]: r for r in remote_rows if not is_comment_record(r)}
    local_archived = read_table(local[DEFUNCT])[1] if DEFUNCT in local else []
    remote_by_id.update({r['entry_id']: r for r in read_table(remote[DEFUNCT])[1]} if DEFUNCT in remote else {})
    reg_header, reg_rows = read_table(local[REGISTRY])
    reserved = {r["entry_id"] for raw in (local[REGISTRY], remote[REGISTRY]) for r in read_table(raw)[1]}
    remapped = {}
    for row in [*local_rows, *local_archived]:
        identity = row.get("entry_id")
        other = remote_by_id.get(identity)
        if identity and identity not in base_ids and identity in remote_reserved and other != row:
            replacement = next_entry_id(row["hanri"], reserved)
            reserved.add(replacement)
            remapped[identity] = replacement
            row["entry_id"] = replacement
    if remapped:
        local[MAIN] = table_bytes(local_header, local_rows)
        if DEFUNCT in local:
            local[DEFUNCT] = table_bytes(read_table(local[DEFUNCT])[0], local_archived)
        for row in reg_rows:
            row["entry_id"] = remapped.get(row["entry_id"], row["entry_id"])
        local[REGISTRY] = table_bytes(reg_header, reg_rows)
        for name in (CATEGORIES, "dictionary_priority.tsv", "dictionary_redirects.tsv", DEFUNCT):
            if name not in local:
                continue
            header, rows = read_table(local[name])
            for row in rows:
                for column in ("entry_id", "target_entry_id", "replacement_entry_id"):
                    if column in row:
                        row[column] = remapped.get(row[column], row[column])
            local[name] = table_bytes(header, rows)
    keys = {MAIN: ("entry_id",), REGISTRY: ("entry_id",), DEFUNCT: ("entry_id",), CATEGORIES: ("category", "entry_id"),
            "dictionary_priority.tsv": ("lookup_key", "entry_id"),
            "dictionary_redirects.tsv": ("kind", "source", "source_reading")}
    merged, conflicts = {}, []

    def choose(name, key, field, b, l, r):
        if l == r or r == b:
            return l
        if l == b:
            return r
        content = [name, key, field, b, l, r]
        token = hashlib.sha256(json.dumps(content, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
        decision = resolutions.get(token)
        if decision in ("local", "remote"):
            return l if decision == "local" else r
        conflicts.append({"token": token, "file": name, "entry": key, "field": field,
                          "base": b, "local": l, "remote": r})
        return r

    for name in DATA_FILES:
        b_raw, l_raw, r_raw = (source.get(name) for source in (base, local, remote))
        if l_raw == r_raw or r_raw == b_raw:
            if l_raw is not None:
                merged[name] = l_raw
            continue
        if l_raw == b_raw:
            if r_raw is not None:
                merged[name] = r_raw
            continue
        existing = [raw for raw in (b_raw, l_raw, r_raw) if raw is not None]
        header = read_table(existing[0])[0]
        if any(read_table(raw)[0] != header for raw in existing):
            raise EditorError(f"{name}: GitHub uses a different schema. Update the application first.")
        tables = [read_table(raw)[1] if raw is not None else [] for raw in (b_raw, l_raw, r_raw)]
        maps = [{tuple(row[k] for k in keys[name]): row for row in rows if not is_comment_record(row)} for rows in tables]
        b_map, l_map, r_map = maps
        result = {}
        for key in dict.fromkeys([*r_map, *l_map, *b_map]):
            b, l, r = (mapping.get(key) for mapping in maps)
            if l is not None and r is not None:
                row = {column: choose(name, key, column, b.get(column) if b else None, l[column], r[column]) for column in header}
            else:
                row = choose(name, key, "entry", b, l, r)
            if row is not None:
                result[key] = row
        comments = [[row for row in rows if is_comment_record(row)] for rows in tables]
        chosen_comments = choose(name, "section comments", "comments", *comments)
        # Keep the chosen comment layout; sorting still owns only record slots.
        layout = tables[2] if chosen_comments == comments[2] else tables[1]
        output, seen = [], set()
        for row in layout:
            if is_comment_record(row):
                output.append(row)
                continue
            key = tuple(row[k] for k in keys[name])
            if key in result:
                output.append(result[key])
                seen.add(key)
        output.extend(row for key, row in result.items() if key not in seen)
        merged[name] = table_bytes(header, output)
    if conflicts:
        raise EditorError("Some fields changed differently locally and on GitHub. Choose which values to keep.",
                          code="conflict", details=conflicts)
    return merged, remapped


class DictionaryPublisher:
    def __init__(self, service: DictionaryEditorService, progress=None):
        self.service = service
        self.repo = service.repo
        self.progress = progress or (lambda message: None)

    def publish(self, resolutions=None):
        repo = self.repo
        self.progress("Checking local repository")
        try:
            _, release_env = node_environment()
        except FileNotFoundError as error:
            raise EditorError(str(error), code='dependency') from error
        if git(repo, "branch", "--show-current").stdout.strip() != "main":
            raise EditorError("Publish entries from the main checkout. Your saved entries are safe.")
        if git(repo, "diff", "--cached", "--name-only").stdout.strip():
            raise EditorError("There are staged changes in GitHub Desktop. Commit or unstage them before publishing entries.")
        self.progress("Fetching the latest GitHub version")
        git(repo, "fetch", "origin", "main")
        head = git(repo, "rev-parse", "HEAD").stdout.strip()
        target = git(repo, "rev-parse", "origin/main").stdout.strip()
        if git(repo, "merge-base", "--is-ancestor", head, target, check=False).returncode:
            raise EditorError("This checkout has unpublished commits. Publish those with GitHub Desktop first; saved dictionary entries are retained.")
        with self.service.locked():
            local = self.service.files()
        base = revision_files(repo, head)
        remote = revision_files(repo, target)
        merged, remapped = merge_sources(base, local, remote, resolutions)
        with tempfile.TemporaryDirectory(prefix="tangliengim-publish-") as folder:
            staging = Path(folder) / "checkout"
            self.progress("Preparing an isolated dictionary update")
            git(repo, "clone", "--local", "--no-hardlinks", "--single-branch", "--branch", "main", str(repo), str(staging), timeout=300)
            url = git(repo, "remote", "get-url", "origin").stdout.strip()
            git(staging, "remote", "set-url", "origin", url)
            git(staging, "fetch", "origin", "main")
            if git(staging, "rev-parse", "origin/main").stdout.strip() != target:
                raise EditorError("GitHub changed while preparing the update. Retry Publish; your entries are saved.", code="stale")
            git(staging, "checkout", "-B", "main", "origin/main")
            for setting in ("user.name", "user.email"):
                value = git(repo, "config", "--get", setting, check=False).stdout.strip()
                if value:
                    git(staging, "config", setting, value)
            log = self.service.state / "publish-checks.log"
            env = release_env.copy()
            env["HOKKIEN_GITHUB_REPO_PATH"] = str(staging)
            env["HOKKIEN_HANRI_DICT_PATH"] = str(staging / "data" / MAIN)
            env["PYTHONIOENCODING"] = "utf-8"
            env["PYTHONUNBUFFERED"] = "1"
            interpreter = Path(sys.executable)
            # pythonw drops console streams in nested checks; keep the window hidden below.
            if interpreter.name.lower() == 'pythonw.exe':
                interpreter = interpreter.with_name('python.exe')
                if not interpreter.is_file():
                    raise EditorError('Publishing requires python.exe beside pythonw.exe. Repair the Python installation; local entries are saved.', code='dependency')
            with log.open("w", encoding="utf-8") as output:
                baseline_checks = (
                    ((env['TANGLIENGIM_NODE'], 'tools/check_dictionary_baseline.cjs'), '--capture', 'dictionary'),
                    ((env['TANGLIENGIM_NODE'], 'tools/check_adaptive_ranking.cjs'), '--capture-static', 'Web candidate menu'),
                    ((str(interpreter), '-X', 'utf8', 'tools/check_adaptive_desktop.py'), '--capture-static', 'desktop candidate menu'),
                )
                def check(*command):
                    try:
                        result = subprocess.run(command, cwd=staging, env=env, stdout=output,
                                                stdin=subprocess.DEVNULL,
                                                stderr=subprocess.STDOUT, encoding='utf-8', timeout=300,
                                                creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
                    except subprocess.TimeoutExpired as error:
                        raise EditorError('Publication preparation timed out. Local entries are saved; see publish-checks.log for the current step.') from error
                    if result.returncode:
                        output.flush()
                        tail = '\n'.join(log.read_text(encoding='utf-8', errors='replace').splitlines()[-35:])
                        raise EditorError('Publication checks failed. Local entries are saved.\n' + tail)

                # Prove the unchanged remote code/data matches its baseline before accepting data edits.
                self.progress('Verifying the existing dictionary baseline')
                check(str(interpreter), '-X', 'utf8', 'tools/build_dictionary_json.py')
                # Freshness of the existing data snapshot is checked without replaying
                # the full candidate-event tests, which run in GitHub Actions.
                check(*baseline_checks[0][0])
                for name, raw in merged.items():
                    (staging / 'data' / name).write_bytes(raw)
                retire_default_expectations(staging)
                with redirect_stdout(io.StringIO()):
                    errors = validate(staging / 'data' / MAIN)
                    if errors:
                        raise EditorError('\n'.join(errors))
                    sort_tsv(staging / 'data' / MAIN)
                merged = {name: (staging / 'data' / name).read_bytes() for name in merged}
                self.progress('Updating the dictionary snapshot for the saved entries')
                check(str(interpreter), '-X', 'utf8', 'tools/build_dictionary_json.py')
                if (staging / 'tools/check_static_ranking.cjs').is_file():
                    self.progress('Checking reading defaults affected by the saved entries')
                    check(env['TANGLIENGIM_NODE'], 'tools/check_static_ranking.cjs', '--refresh-defaults-for',
                          json.dumps(changed_lookup_sources(remote, merged)))
                if (staging / 'tools/check_static_desktop.py').is_file():
                    check(str(interpreter), '-X', 'utf8', 'tools/check_static_desktop.py')
                for command, capture_flag, label in baseline_checks:
                    self.progress('Preparing ' + label + ' snapshot')
                    check(*command, capture_flag)
                if (staging / 'tools/story_source.py').is_file():
                    # Typed story paragraphs take their readings from the dictionary (docs/story-editor.md).
                    self.progress('Updating stories that use the saved entries')
                    check(str(interpreter), '-X', 'utf8', 'tools/story_source.py', '--refresh')
                if (staging / 'tools/check_lyric_timings.py').is_file():
                    self.progress('Checking song and story timings')
                    check(str(interpreter), '-X', 'utf8', 'tools/check_lyric_timings.py')
                self.progress('Building the updated dictionary and IME')
                if (staging / 'tools/build_redirect_log.py').is_file():
                    check(str(interpreter), '-X', 'utf8', 'tools/build_redirect_log.py')
                check(str(interpreter), '-X', 'utf8', 'tools/build_site.py')
                self.progress('Checking dictionary references')
                check(env['TANGLIENGIM_NODE'], 'tools/check_entry_references.cjs')
                self.progress('Checking generated website files')
                check(str(interpreter), '-X', 'utf8', 'tools/check_site.py')
            paths = ["data/" + name for name in DATA_FILES if name in merged]
            fixtures = [name for name in (*DATA_BASELINES, READING_DEFAULTS) if (staging / name).exists()]
            if (staging / 'docs/dictionary-redirects.md').is_file():
                fixtures.append('docs/dictionary-redirects.md')
            story_status = git(staging, "status", "--porcelain", "-z", "--untracked-files=all",
                               "--", "content/stories").stdout
            stories = [line[3:] for line in story_status.split("\0") if line.endswith((".story.html", ".story.json"))]
            git(staging, "add", "--", *paths, *fixtures, *stories)
            changed = bool(git(staging, "diff", "--cached", "--name-only").stdout.strip())
            if changed:
                git(staging, "commit", "-m", "Update dictionary entries with Tangliengim Dictionary Editor")
            commit = git(staging, "rev-parse", "HEAD").stdout.strip()
            with self.service.locked():
                if fingerprint(self.service.files()) != fingerprint(local):
                    raise EditorError("New local entries were saved during validation. Retry Publish to include them.", code="stale")
                if git(repo, "rev-parse", "HEAD").stdout.strip() != head:
                    raise EditorError("The local branch changed during publishing. Retry Publish.", code="stale")
                if git(repo, "diff", "--cached", "--name-only").stdout.strip():
                    raise EditorError("Changes were staged during publishing. Unstage them before retrying.")
                if stories and git(repo, "status", "--porcelain", "--", *stories).stdout.strip():
                    raise EditorError("A story that needs refreshing has local edits. Review and save the story before retrying.",
                                      code="stale")
                if changed:
                    self.progress("Publishing validated dictionary entries")
                    git(staging, "push", "origin", "HEAD:main")
                git(repo, "fetch", "origin", "main")
                # Preserve data in a recoverable stash while fast-forwarding the checkout.
                dirty_data = git(repo, "status", "--porcelain", "--", *paths).stdout.strip()
                stash_id = None
                if dirty_data:
                    git(repo, "stash", "push", "--include-untracked", "-m", "Tangliengim editor pre-publish backup", "--", *paths)
                    stash_id = git(repo, "rev-parse", "refs/stash").stdout.strip()
                try:
                    git(repo, "merge", "--ff-only", "origin/main")
                except EditorError as error:
                    if stash_id:
                        restore = git(repo, "stash", "apply", "--index", stash_id, check=False)
                        recovery = f" Local data backup retained in stash {stash_id}."
                        if restore.returncode:
                            recovery += " Git reported conflicts restoring the checkout. Resolve these in GitHub Desktop."
                    else:
                        recovery = ""
                    raise EditorError("Published to GitHub, but the local checkout could not be updated: " + str(error) + recovery, code="published_local_pending")
                # A racing remote update may contain more than our commit. Never overwrite it.
                if git(repo, "rev-parse", "HEAD").stdout.strip() == commit:
                    self.service.commit_files(self.service.files(), merged)
                # Retain the stash as an explicit recovery copy; never auto-delete user work.
            state = {"commit": commit, "publishedAt": time.time(), "status": "published",
                     "remappedIds": remapped}
            _atomic_write(self.service.state / "publication.json", json.dumps(state).encode())
            self.progress("Published to GitHub; checking website deployment")
            return {"ok": True, **state, "message": "Published to GitHub. Website deployment is pending."}

    def deployment_status(self):
        state_path = self.service.state / "publication.json"
        if not state_path.exists():
            return {"status": "local", "message": "Saved locally"}
        state = json.loads(state_path.read_text(encoding="utf-8"))
        try:
            payload = None
            if shutil.which('gh'):
                result = subprocess.run(["gh", "api", "--method", "GET", "repos/{owner}/{repo}/actions/runs",
                                         "-f", "head_sha=" + state["commit"], "-f", "per_page=20"],
                                        cwd=self.repo, capture_output=True, encoding="utf-8", timeout=20,
                                        stdin=subprocess.DEVNULL,
                                        creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
                if result.returncode == 0:
                    payload = json.loads(result.stdout)
            if payload is None:
                remote = git(self.repo, 'remote', 'get-url', 'origin').stdout.strip()
                if remote.startswith('git@github.com:'):
                    slug = remote.removeprefix('git@github.com:')
                elif urlsplit(remote).hostname == 'github.com':
                    slug = urlsplit(remote).path.strip('/')
                else:
                    return {**state, "status": "published", "message": "Published; check deployment in GitHub Actions."}
                parts = slug.removesuffix('.git').split('/')
                if len(parts) != 2 or any(not part or any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._' for c in part) for part in parts):
                    raise ValueError('Invalid GitHub repository name')
                request = Request('https://api.github.com/repos/' + '/'.join(parts) + '/actions/runs?head_sha=' + state['commit'] + '&per_page=20',
                                  headers={'Accept': 'application/vnd.github+json', 'User-Agent': 'Tangliengim-Dictionary-Editor'})
                with urlopen(request, timeout=15) as response:
                    payload = json.load(response)
            runs = [run for run in payload.get("workflow_runs", [])
                    if run.get("head_branch") == "main" and ("pages" in run.get("path", "").lower())]
            if runs:
                run = runs[0]
                if run.get("conclusion") == "success":
                    return {**state, "status": "deployed", "message": "Website updated", "url": run.get("html_url")}
                if run.get("status") == "completed":
                    return {**state, "status": "deployment_failed", "message": "Published, but website deployment failed.", "url": run.get("html_url")}
        except (OSError, ValueError, subprocess.SubprocessError, EditorError):
            pass
        return {**state, "message": "Published to GitHub; website deployment is not yet confirmed."}
