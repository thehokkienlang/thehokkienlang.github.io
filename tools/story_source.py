"""Lossless shared story sources and rendering for the build and local editor."""
from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

from assign_dictionary_entry_ids import _atomic_write
from check_stored_sandhi_tones import non_final_open_tone4

SLUG = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*\Z')
BREAKS = {'plain': '<hr class="wp-block-separator has-alpha-channel-opacity">',
          'dots': '<hr class="wp-block-separator has-alpha-channel-opacity is-style-dots">'}
FOOTNOTE = re.compile(r'\[\^([1-9][0-9]*)\]')
# A typed paragraph's layout, for letters: the greeting starts at the margin and the sign-off sits
# on the right. The class goes beside indent-2em, which marks every story paragraph.
LAYOUTS = {'paragraph': '', 'greeting': 'letter-greeting', 'sign-off': 'letter-sign-off'}


def validate_slug(slug):
    if not isinstance(slug, str) or not SLUG.fullmatch(slug) or len(slug) > 100:
        raise ValueError('Use a story slug of lower-case ASCII letters, digits and single hyphens.')
    return slug


def import_story_html(text):
    """Keep every source character, including whitespace outside the blocks."""
    blocks, end = [], 0
    for match in re.finditer(r'<p\b[^>]*>.*?</p>|<hr\b[^>]*>', text, re.S | re.I):
        before = text[end:match.start()]
        if before.strip():
            raise ValueError('The story contains content outside paragraphs and breaks; import it manually.')
        value = match[0]
        block = {'id': f'block-{len(blocks)+1}', 'before': before}
        if value.lower().startswith('<hr'):
            style = 'dots' if 'is-style-dots' in value else 'plain'
            if value != BREAKS[style]:
                raise ValueError('An unsupported break needs a manual lossless import.')
            block.update(kind='break', style=style)
        else:
            block.update(kind='html', html=value)
        blocks.append(block)
        end = match.end()
    if text[end:].strip() or not blocks:
        raise ValueError('The story must contain paragraphs or breaks.')
    return {'blocks': blocks, 'trailing': text[end:]}


def render_story_block(block, converter=None):
    if not isinstance(block, dict):
        raise ValueError('Each story block must be an object.')
    kind = block.get('kind')
    if kind == 'html':
        value = block.get('html')
        if not isinstance(value, str) or not re.fullmatch(r'<p\b[^>]*>.*</p>', value, re.S | re.I):
            raise ValueError('An HTML block must contain one complete paragraph.')
        if len(re.findall(r'<p\b', value, re.I)) != 1:
            raise ValueError('Keep one paragraph per HTML block.')
        if block.get('visualEdit') is not None:
            from story_visual_editor import edit_html_paragraph
            if converter is None:
                from song_title_readings import phonetics
                converter = phonetics()
            return edit_html_paragraph(value, block['visualEdit'], converter)
        return value
    if kind == 'break':
        if block.get('style', 'plain') not in BREAKS:
            raise ValueError('Choose a plain or dotted break.')
        return BREAKS[block.get('style', 'plain')]
    if kind != 'tli':
        raise ValueError('Choose a TLI paragraph, preserved HTML paragraph or break.')
    text = block.get('text')
    if not isinstance(text, str) or not text.strip() or '\0' in text or len(text) > 100_000:
        raise ValueError('A TLI paragraph needs text (up to 100,000 characters).')
    if '<' in text or '>' in text:
        raise ValueError('Use a preserved HTML block for HTML markup.')
    layout = block.get('layout', 'paragraph')
    if layout not in LAYOUTS:
        raise ValueError('Choose a paragraph, letter greeting or letter sign-off layout.')
    if non_final_open_tone4(text):
        raise ValueError('Stored TLI text must keep Taipei sandhi digits; report non-final open tone 4 for review.')
    if converter is None:
        from song_title_readings import phonetics
        converter = phonetics()
    # Footnote tokens are removed before conversion so their digits cannot become tones.
    pieces, cursor = [], 0
    for match in FOOTNOTE.finditer(text):
        pieces.append(text[cursor:match.start()])
        pieces.append(f'TLIStoryFootnote{match[1]}Token')
        cursor = match.end()
    pieces.append(text[cursor:])
    converted = converter.convert_hangul_to_html(''.join(pieces), 'plain')['html']
    for number in FOOTNOTE.findall(text):
        converted = converted.replace(f'TLIStoryFootnote{number}Token',
                                      f'<a href="#_ftn{number}" id="_ftnref{number}">{superscript(number)}</a>')
    if block.get('initial'):
        # Match the complete first annotation, preserving any nowrap span the converter supplies.
        match = re.match(r'(\s*)((?:<span\b[^>]*>.*?</span>)|(?:<a\b[^>]*>.*?</a>)|(?:<ruby\b[^>]*>.*?</ruby>)|[^<])', converted, re.S)
        if match:
            # A word annotated as one ruby (such as 以前) enlarges only its first character.
            word = re.search(r'(<ruby\b[^>]*>)([^<]{2,})(?=<rt\b)', match[2])
            if word:
                big = word[1] + '<span class="story-initial">' + word[2][0] + '</span>' + word[2][1:]
                converted = converted[:match.start(2) + word.start()] + big + converted[match.start(2) + word.end():]
            else:
                converted = converted[:match.start(2)] + '<span class="story-initial">' + match[2] + '</span>' + converted[match.end(2):]
    classes = ' '.join(filter(None, ['indent-2em', LAYOUTS[layout]]))
    return f'<p class="{classes}">\n' + converted + '\n</p>'


def superscript(number):
    return str(number).translate(str.maketrans('0123456789', '⁰¹²³⁴⁵⁶⁷⁸⁹'))


def render_story_source(source, converter=None):
    if not isinstance(source, dict) or source.get('version') != 1:
        raise ValueError('Unsupported story source version; expected version 1.')
    blocks = source.get('blocks')
    if not isinstance(blocks, list) or not blocks or len(blocks) > 2000:
        raise ValueError('A story needs between 1 and 2,000 blocks.')
    ids = [block.get('id') for block in blocks if block.get('id')]
    if len(ids) != len(set(ids)):
        raise ValueError('Story block identifiers must be unique.')
    initial = [index for index, block in enumerate(blocks) if block.get('initial')]
    first_paragraph = next((index for index, block in enumerate(blocks) if block.get('kind') != 'break'), None)
    if len(initial) > 1 or (initial and initial[0] != first_paragraph):
        raise ValueError('Only the first paragraph may be marked as the initial.')
    parts = []
    for block in blocks:
        before = block.get('before', '\n\n' if parts else '')
        if not isinstance(before, str) or before.strip():
            raise ValueError('Spacing between story blocks may contain only whitespace.')
        parts.append(before + render_story_block(block, converter))
    trailing = source.get('trailing', '\n')
    if not isinstance(trailing, str) or trailing.strip():
        raise ValueError('Trailing story spacing may contain only whitespace.')
    return ''.join(parts) + trailing


def reference_numbers(story):
    numbers = re.findall(r'\bid=["\']_ftnref([1-9][0-9]*)["\']', story)
    if len(numbers) != len(set(numbers)):
        raise ValueError('Each footnote reference must occur exactly once.')
    return set(numbers)


def stale_typed_paragraphs(source, stored, converter=None):
    """Positions of typed (TLI) paragraphs whose stored HTML differs from their current rendering.

    A dictionary edit can change the rendering of a typed paragraph. Only accept
    a stale rendering whose hash matches the last HTML written by the editor or refresh.
    """
    if render_story_source(source, converter) == stored:
        return []
    hand_edit = ValueError('HTML differs from its editor source; edit the .story.json source or re-import the HTML')
    if source.get('renderedHtmlSha256') != hashlib.sha256(stored.encode('utf-8')).hexdigest():
        raise hand_edit
    try:
        current = import_story_html(stored)
    except ValueError as error:
        raise hand_edit from error
    blocks = source['blocks']
    if len(current['blocks']) != len(blocks) or current['trailing'] != source.get('trailing', '\n'):
        raise hand_edit
    stale = []
    for index, (block, old) in enumerate(zip(blocks, current['blocks'])):
        if old['before'] != block.get('before', '\n\n' if index else ''):
            raise hand_edit
        old_html = old['html'] if old['kind'] == 'html' else BREAKS[old['style']]
        if render_story_block(block, converter) == old_html:
            continue
        if block.get('kind') != 'tli' or old['kind'] != 'html':
            raise hand_edit
        stale.append(index)
    return stale


def refresh_story_html(root: Path, slugs=None, converter=None):
    """Re-render shared HTML whose typed paragraphs changed with the dictionary; {slug: paragraphs}.

    Raises ValueError, writing nothing, when any story's HTML was edited by hand.
    """
    pending, before, refreshed = {}, {}, {}
    for source_path in sorted((root / 'content/stories').glob('*.story.json')):
        slug = source_path.name.removesuffix('.story.json')
        if slugs and slug not in slugs:
            continue
        html_path = source_path.with_suffix('.html')
        source_bytes = source_path.read_bytes()
        source = json.loads(source_bytes)
        stored = html_path.read_bytes() if html_path.is_file() else None
        try:
            stale = stale_typed_paragraphs(source, stored.decode('utf-8'), converter) if stored is not None else None
        except ValueError as error:
            raise ValueError(f'{html_path.name}: {error}') from error
        if stale != []:
            html_bytes = render_story_source(source, converter).encode('utf-8')
            source['renderedHtmlSha256'] = hashlib.sha256(html_bytes).hexdigest()
            before[html_path] = stored
            before[source_path] = source_bytes
            pending[html_path] = html_bytes
            pending[source_path] = (json.dumps(source, ensure_ascii=False, indent=2) + '\n').encode('utf-8')
            refreshed[slug] = len(stale) if stale else 0
    for path, raw in before.items():
        if (path.read_bytes() if path.exists() else None) != raw:
            raise ValueError(f'{path.name} changed during refresh. Review the edits and try again.')
    written = []
    try:
        for path, raw in pending.items():
            _atomic_write(path, raw)
            written.append(path)
    except OSError:
        for path in reversed(written):
            if before[path] is None:
                path.unlink(missing_ok=True)
            else:
                _atomic_write(path, before[path])
        raise
    return refreshed


def check_story_sources(root: Path):
    problems = []
    for path in sorted((root / 'content/stories').glob('*.story.html')):
        source = path.with_suffix('.json')
        try:
            if not source.is_file():
                raise ValueError('missing editor source; re-import the story HTML')
            stored = path.read_bytes().decode('utf-8')
            stale = stale_typed_paragraphs(json.loads(source.read_text(encoding='utf-8')), stored)
            if stale:
                raise ValueError(f'{len(stale)} typed paragraph(s) render differently with the current dictionary; '
                                 'run "python -X utf8 tools/story_source.py --refresh", '
                                 'or open and save the story in the Story Editor')
        except (ValueError, OSError, TypeError) as error:
            problems.append(f'{path.name}: {error}')
    for source in sorted((root / 'content/stories').glob('*.story.json')):
        if not source.with_suffix('.html').is_file():
            problems.append(f'{source.name}: missing rendered .story.html')
    manifest_path = root / 'migration/wordpress-map.json'
    if manifest_path.is_file():
        from story_presentations import STORY_MARKER_RE, story_slug
        manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
        for row in manifest.get('records', []):
            record = json.loads((root / row['file']).read_text(encoding='utf-8'))
            if record.get('type') != 'stories':
                continue
            try:
                body = record.get('body', '')
                markers = STORY_MARKER_RE.findall(body)
                if len(markers) != 1 or body.count('<!-- story:') != 1:
                    raise ValueError('the story marker must appear exactly once')
                slug = markers[0]
                if story_slug({'route':record['route']}) != slug:
                    raise ValueError('the marker slug does not match the story route')
                shared = (root / 'content/stories' / f'{slug}.story.html').read_text(encoding='utf-8')
                references = reference_numbers(shared)
                notes = re.findall(r'\bid=["\']_ftn([1-9][0-9]*)["\']', body)
                if references != set(notes) or len(notes) != len(set(notes)):
                    raise ValueError('footnote references and language notes must agree exactly')
            except (ValueError, OSError) as error:
                problems.append(f'{row["file"]}: {error}')
    return problems


if __name__ == '__main__':
    import sys
    root = Path(__file__).resolve().parents[1]
    if sys.argv[1:2] == ['--refresh']:
        try:
            refreshed = refresh_story_html(root, set(sys.argv[2:]) or None)
        except ValueError as error:
            print(f'No story HTML was refreshed. {error}')
            sys.exit(1)
        for slug, count in refreshed.items():
            print(f'Refreshed {slug}.story.html ({count} typed paragraph(s) changed with the dictionary).')
        print('OK: every story HTML is up to date.' if not refreshed else 'Review the story diff before committing.')
        sys.exit(0)
    problems = check_story_sources(root)
    print('\n'.join(problems) if problems else 'OK: every story source matches its shared HTML byte-for-byte.')
    sys.exit(bool(problems))
