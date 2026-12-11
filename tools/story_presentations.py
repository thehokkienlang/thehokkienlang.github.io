"""Shared story presentation without altering archived or audited source bodies."""

import html
import json
import re
from html.parser import HTMLParser

from simplified_lookup import simplified_headword
from song_title_readings import FirstHeading, phonetics, song_title

STORY_MARKER_RE = re.compile(r'<!--\s*story:([a-z0-9]+(?:-[a-z0-9]+)*)\s*-->')
STORY_ROUTE_RE = re.compile(r'/(?:zh-hant/|zh-hans/)?(?:read/)?stories/([a-z0-9]+(?:-[a-z0-9]+)*)/')


def story_slug(record):
    markers = STORY_MARKER_RE.findall(record.get('body', ''))
    if markers:
        if len(markers) != 1:
            raise ValueError(f"{record.get('route')}: the story marker must appear exactly once")
        return markers[0]
    match = STORY_ROUTE_RE.fullmatch(record.get('route', ''))
    if not match:
        raise ValueError(f"Invalid story route: {record.get('route')}")
    return match[1]


def story_settings(root, slug):
    settings = json.loads((root / 'content/stories' / f'{slug}.story.json').read_text(encoding='utf-8'))
    settings['titleText'] = visible_story_title(settings['title'])
    return settings


def visible_story_title(source, converter=None):
    converter = converter or phonetics()
    # Preserve spaces and apostrophes outside explicit Hanri/reading brackets.
    parts = re.split(r"(\[[^\]]*\]|\s+|['’])", source)
    return ''.join(
        part if part.isspace() or part in {"'", '’'}
        else converter.visible_source_for_lomari_next_line(part)
        for part in parts if part
    ).strip()


def localized(values, language, default=''):
    value = values.get(language) if isinstance(values, dict) else values
    if value is None and language == 'zh-Hans' and isinstance(values, dict):
        value = values.get('zh-Hant', default)
        parser = SimplifiedHTML()
        parser.feed(str(value))
        value = ''.join(parser.parts)
    return default if value is None else value


def assemble_story(record, root):
    """Resolve exactly one marker, retaining all surrounding author markup."""
    body = record.get('body')
    if not isinstance(body, str) or '<!-- story:' not in body:
        return record
    slug = story_slug(record)
    markers = list(STORY_MARKER_RE.finditer(body))
    if len(markers) != 1 or body.count('<!-- story:') != 1:
        raise ValueError(f"{record.get('route')}: the story marker must appear exactly once")
    story = (root / 'content/stories' / f'{slug}.story.html').read_text(encoding='utf-8').rstrip()
    return {**record, 'body': STORY_MARKER_RE.sub(lambda _: story, body, count=1)}


class SoundCloudPlayer(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.lines = [0] + [match.end() for match in re.finditer('\n', source)]
        self.players = []
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        src = dict(attrs).get('src', '')
        if tag == 'iframe' and src.startswith('https://w.soundcloud.com/player/'):
            line, column = self.getpos()
            start = self.lines[line - 1] + column
            self.players.append((start, self.get_starttag_text(), src))


def soundcloud_source(body):
    players = SoundCloudPlayer(body).players
    if len(players) != 1:
        raise ValueError('A recorded story must have exactly one SoundCloud player')
    return players[0][2]


def shared_soundcloud(body, src):
    players = SoundCloudPlayer(body).players
    if len(players) != 1:
        raise ValueError('A recorded story must have exactly one SoundCloud player')
    start, tag, _ = players[0]
    replacement, count = re.subn(r'\bsrc=("[^"]*"|\x27[^\x27]*\x27)',
                                lambda _: 'src="' + html.escape(src, quote=True) + '"', tag)
    if count != 1:
        raise ValueError('SoundCloud iframe has no unique source attribute')
    return body[:start] + replacement + body[start + len(tag):]


class SimplifiedHTML(HTMLParser):
    """Simplify Mandarin notes while preserving Hokkien paragraphs and ruby."""
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.parts = []
        self.protected = []

    def handle_starttag(self, tag, attrs):
        self.parts.append(self.get_starttag_text())
        attributes = dict(attrs)
        # Story paragraphs are Hokkien: class indent-2em, or the older inline text-indent.
        hokkien_paragraph = tag == 'p' and (
            'indent-2em' in (attributes.get('class') or '').split()
            or re.search(r'(?:^|;)\s*text-indent\s*:\s*2em\s*(?:;|$)', attributes.get('style') or '', re.I))
        hokkien_language = attributes.get('lang', '').lower().split('-')[0] == 'nan'
        if tag in {'script', 'style', 'ruby', 'rt', 'rp', 'code', 'pre'} or hokkien_paragraph or hokkien_language:
            self.protected.append(tag)

    def handle_startendtag(self, tag, attrs):
        self.parts.append(self.get_starttag_text())

    def handle_endtag(self, tag):
        self.parts.append(f'</{tag}>')
        if self.protected and self.protected[-1] == tag:
            self.protected.pop()

    def handle_data(self, data):
        if self.protected:
            self.parts.append(data)
            return
        # Mainland Simplified retains 著 in the publishing sense (著作/原著).
        simplified = simplified_headword(data) or data
        self.parts.append(simplified.replace('原着', '原著'))

    def handle_entityref(self, name):
        self.parts.append(f'&{name};')

    def handle_charref(self, name):
        self.parts.append(f'&#{name};')

    def handle_comment(self, data):
        self.parts.append(f'<!--{data}-->')


def simplified_story(traditional):
    parser = SimplifiedHTML()
    parser.feed(traditional['body'])
    parser.close()
    return {**traditional, 'language': 'zh-Hans', 'route': '/zh-hans/stories/' + story_slug(traditional) + '/',
            'title': localized({'zh-Hant': traditional.get('title', '')}, 'zh-Hans'),
            'body': ''.join(parser.parts),
            'derivedFrom': {'route': traditional['route'], 'language': 'zh-Hant',
                            'conversion': 'tw2s-mandarin-text'}}


def story_presentation(record, settings):
    converter = phonetics()
    title = visible_story_title(settings['title'], converter)
    title_html = converter.convert_hangul_to_html(settings['title'], 'plain')['html']
    first = FirstHeading(record['body'])
    header = '<h2>' + title_html + '</h2>'
    authored_body = record['body']
    if first.end is not None:
        authored_body = authored_body[:first.start] + header + authored_body[first.end:]
    else:
        authored_body = header + authored_body
    heading, body = song_title({**record, 'title': title, 'body': authored_body})
    subtitle = localized(settings.get('subtitles', {}), record['language'])
    source = settings.get('recording') or ''
    # A YouTube recording is embedded in each language record, as on song pages.
    if source.startswith('https://w.soundcloud.com/'):
        body = shared_soundcloud(body, source)
    elif not source and SoundCloudPlayer(body).players:
        raise ValueError('This story has a player but no shared recording setting')
    return heading, (f'<h2 class="story-subtitle">{html.escape(subtitle)}</h2>' if subtitle else '') + body
