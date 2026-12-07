"""Sentence cues kept outside audited song bodies; used by build and local CMS."""
from __future__ import annotations

import hashlib
import json
import math
import re
import warnings
from html.parser import HTMLParser
from urllib.parse import urlsplit


STORY_PARAGRAPH_CLASS = 'indent-2em'


class LyricParser(HTMLParser):
    """Timed lines: a song's lyric paragraphs (with Lomari), or a story's text paragraphs.

    A story paragraph (<p class="indent-2em">, tools/story_source.py) has no Lomari line, so in
    story mode each such paragraph is one line and its label is the text outside the readings.
    """
    def __init__(self, body, *, story=False):
        super().__init__(convert_charrefs=True)
        self.body = body
        self.story = story
        self.offsets = [0]
        for match in re.finditer('\n', body):
            self.offsets.append(match.end())
        self.lines, self.videos, self.stack = [], [], []
        self.skip_depth = 0
        self.current = None
        self.feed(body)

    def source_offset(self):
        line, column = self.getpos()
        return self.offsets[line - 1] + column

    def handle_starttag(self, tag, pairs):
        attrs = dict(pairs)
        if tag == 'iframe':
            url = urlsplit(attrs.get('src', ''))
            if url.hostname in ('www.youtube.com', 'www.youtube-nocookie.com', 'youtube.com'):
                match = re.fullmatch(r'/embed/([A-Za-z0-9_-]{11})', url.path)
                if match:
                    self.videos.append(match[1])
        # A column marked data-no-lyric-timing (a translation, say) is not part of the recording.
        if tag == 'div' and (self.skip_depth or 'data-no-lyric-timing' in attrs):
            self.skip_depth += 1
        if tag == 'p' and self.story and STORY_PARAGRAPH_CLASS not in (attrs.get('class') or '').split():
            self.current = None
            self.stack = []
        elif tag == 'p' and not self.skip_depth:
            self.current = {'start': self.source_offset(), 'text': [], 'label': [], 'lomari': False, 'main': None, 'foundMain': False}
            self.stack = []
        if self.current is None or tag in ('br', 'img', 'hr', 'wbr', 'input', 'source', 'meta', 'link'):
            return
        self.stack.append(tag)
        if tag == 'span':
            # Lines are marked by class since the semantic-markup migration (audit B4);
            # older or pasted markup still uses the WordPress inline styles.
            style = attrs.get('style', '')
            classes = (attrs.get('class') or '').split()
            # A few lines keep hand-sized Lomari (0.61-0.65em), so the size alone cannot identify it.
            if 'lyric-lomari' in classes or re.search(r'font-size\s*:\s*0?\.7em|font-family\s*:\s*calibri', style, re.I):
                self.current['lomari'] = True
            block = {'lyric-line', 'lyric-lomari'} & set(classes) or re.search(r'display\s*:\s*block', style)
            if block and not self.current['foundMain']:
                self.current['main'] = len(self.stack)
                self.current['foundMain'] = True

    def handle_endtag(self, tag):
        if tag == 'div' and self.skip_depth:
            self.skip_depth -= 1
        if self.current is None:
            return
        if tag == 'p':
            end = self.source_offset() + len('</p>')
            if (self.current['lomari'] or self.story) and self.current['label']:
                label = ' '.join(''.join(self.current['label']).split())
                full_text = ' '.join(''.join(self.current['text']).split())
                # A dictionary refresh can change a story's ruby without changing its base text.
                fingerprint = hashlib.sha256((label if self.story else full_text).encode()).hexdigest()
                line = {'id': f'line-{len(self.lines) + 1:03d}', 'fingerprint': fingerprint, 'label': label,
                        'html': self.body[self.current['start']:end],
                        'startOffset': self.current['start'], 'endOffset': end}
                if self.story:
                    line['legacyFingerprint'] = hashlib.sha256(full_text.encode()).hexdigest()
                self.lines.append(line)
            self.current = None
            self.stack = []
            return
        if self.current['main'] == len(self.stack) and tag == 'span':
            self.current['main'] = None
        if tag in self.stack:
            self.stack = self.stack[:len(self.stack) - 1 - self.stack[::-1].index(tag)]

    def handle_data(self, data):
        if self.current is not None:
            self.current['text'].append(data)
            in_line = self.story or (self.current['main'] is not None and not self.current['lomari'])
            if in_line and not {'rt', 'rp'} & set(self.stack):
                self.current['label'].append(data)


def song_lines(record):
    """The YouTube video and timed lines of a song page, or of a story page (one line per paragraph).

    A story record must already contain its shared text (story_presentations.assemble_story).
    """
    kind = record.get('type')
    if kind not in ('songs', 'stories'):
        raise ValueError('Lyric timing is available for song and story pages only.')
    parsed = LyricParser(record.get('body', ''), story=kind == 'stories')
    if len(parsed.videos) != 1 or not parsed.lines:
        raise ValueError('A timed story needs exactly one YouTube video and story paragraphs.' if kind == 'stories'
                         else 'A timed song needs exactly one YouTube video and lyric paragraphs with Lomari.')
    return parsed.videos[0], parsed.lines


def timing_path(root, record):
    identity = str(record.get('id', ''))
    if not re.fullmatch(r'[A-Za-z0-9_-]+', identity):
        raise ValueError('Invalid song identity.')
    return root / 'data' / 'lyric-timings' / (identity + '.json')


def _timing_template(record, video, lines):
    return {'schemaVersion': 1, 'songId': record['id'], 'videoId': video, 'status': 'draft',
            'cues': [{'id': line['id'], 'fingerprint': line['fingerprint'], 'start': None, 'end': None} for line in lines]}


def blank_timing(record):
    return _timing_template(record, *song_lines(record))


def cue_matches_line(cue, line):
    if not isinstance(cue, dict) or cue.get('id') != line['id']:
        return False
    fingerprint = cue.get('fingerprint')
    return isinstance(fingerprint, str) and fingerprint in (line['fingerprint'], line.get('legacyFingerprint'))


def reconcile_timing(record, data):
    """Carry authored times onto the current lyric structure without discarding them."""
    expected = blank_timing(record)
    if not isinstance(data, dict) or data.get('schemaVersion') != expected['schemaVersion'] or data.get('songId') != expected['songId']:
        raise ValueError('The timing file does not belong to this song.')
    stored = data.get('cues')
    if not isinstance(stored, list) or any(not isinstance(cue, dict) for cue in stored):
        raise ValueError('The timing file has no recoverable sentence timings.')

    unused = set(range(len(stored)))
    reconciled = []
    for index, line in enumerate(expected['cues']):
        def find(match):
            return next((candidate for candidate in sorted(unused) if match(stored[candidate])), None)

        source_index = find(lambda cue: cue.get('id') == line['id'] and cue.get('fingerprint') == line['fingerprint'])
        if source_index is None:
            source_index = find(lambda cue: cue.get('fingerprint') == line['fingerprint'])
        if source_index is None:
            source_index = find(lambda cue: cue.get('id') == line['id'])
        if source_index is None and index in unused:
            source_index = index

        source = stored[source_index] if source_index is not None else {}
        if source_index is not None:
            unused.remove(source_index)
        reconciled.append({**line, 'start': source.get('start'), 'end': source.get('end')})

    status = data.get('status') if data.get('status') in ('draft', 'reviewed') else 'draft'
    if status == 'reviewed' and any(cue['start'] is None or cue['end'] is None for cue in reconciled):
        status = 'draft'
    return {**expected, 'status': status, 'cues': reconciled}


def validate_timing(record, data):
    video, lines = song_lines(record)
    expected = _timing_template(record, video, lines)
    if not isinstance(data, dict) or any(data.get(key) != expected[key] for key in ('schemaVersion', 'songId', 'videoId')):
        raise ValueError('The timing file does not match this song/video.')
    if data.get('status') not in ('draft', 'reviewed'):
        raise ValueError('Choose draft or reviewed timing status.')
    cues = data.get('cues')
    if not isinstance(cues, list) or len(cues) != len(expected['cues']):
        raise ValueError('The lyric line count changed. Reload and review the timing assignments.')
    previous_end, complete = 0, True
    clean = {**expected, 'status': data['status'], 'cues': []}
    for cue, line, expected_cue in zip(cues, lines, expected['cues']):
        if not cue_matches_line(cue, line):
            raise ValueError('A lyric line changed. Reload and review its timing before saving.')
        start, end = cue.get('start'), cue.get('end')
        values = [value for value in (start, end) if value is not None]
        if not all(isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) for value in values):
            raise ValueError(f'{cue["id"]}: enter valid sentence times.')
        if start is None or end is None:
            complete = False
        if (any(not 0 <= value <= 86400 for value in values)
                or (start is not None and end is not None and start >= end)
                or (values and values[0] < previous_end)):
            raise ValueError(f'{cue["id"]}: times must increase, with end after start and no overlapping sentences.')
        if values:
            previous_end = values[-1]
        clean['cues'].append({**expected_cue, 'start': start, 'end': end})
    if data['status'] == 'reviewed' and not complete:
        raise ValueError('Time every lyric line before marking the song reviewed.')
    return clean


def decorate_lyrics(root, record, body):
    """Only generated markup changes; sidecars cannot contain executable HTML."""
    path = timing_path(root, record)
    if not path.is_file():
        return body
    try:
        data = validate_timing(record, json.loads(path.read_text(encoding='utf-8')))
    except ValueError as error:
        warnings.warn(f'{path.name}: synchronized lyrics omitted: {error}', stacklevel=2)
        return body
    parsed = LyricParser(body, story=record.get('type') == 'stories')
    _, original = song_lines(record)
    if len(parsed.lines) != len(original):
        raise ValueError('Song presentation changed the lyric line count.')
    for line in reversed(parsed.lines):
        pos = line['startOffset']
        # Add an attribute rather than a wrapper so paragraph/ruby layout is unchanged.
        body = body[:pos] + body[pos:].replace('<p', f'<p data-lyric-id="{line["id"]}"', 1)
    payload = json.dumps(data, ensure_ascii=False).replace('<', '\\u003c')
    # A story is read aloud, not sung, so its switch does not mention lyrics.
    follow = 'Follow along' if record.get('type') == 'stories' else 'Follow lyrics'
    return ('<div class="lyric-sync-controls" hidden><button type="button" class="lyric-play-toggle" data-lyric-toggle aria-label="Play" title="Play (space)">'
            '<svg class="icon-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>'
            '<svg class="icon-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg></button><label><input type="checkbox" role="switch" data-follow-lyrics> '
            f'<span data-site-text="{follow}">{follow}</span></label><span data-lyric-status role="status"></span></div>' + body +
            f'<script type="application/json" id="lyric-timing-data">{payload}</script>')
