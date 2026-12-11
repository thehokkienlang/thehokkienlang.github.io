"""One-off lossless import of existing shared story HTML into editor blocks."""
import argparse
import json
from pathlib import Path

from story_source import import_story_html, render_story_source, validate_slug


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('slug')
    parser.add_argument('--replace-blocks', action='store_true', help='Explicitly re-import blocks in an existing source')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    slug = validate_slug(args.slug)
    path = root / 'content/stories' / f'{slug}.story.json'
    source = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'version': 1}
    if source.get('blocks') and not args.replace_blocks:
        parser.error('Source already has blocks; use --replace-blocks only after reviewing the hand-edited HTML.')
    raw = path.with_suffix('.html').read_bytes()
    source.update(import_story_html(raw.decode('utf-8')))
    source.pop('renderedHtmlSha256', None)
    if source.get('allowRetype') is False:
        source['lockedHtmlIds'] = [block['id'] for block in source['blocks'] if block['kind'] == 'html']
    if render_story_source(source).encode('utf-8') != raw:
        raise ValueError('Lossless import failed; no source was written.')
    path.write_text(json.dumps(source, ensure_ascii=False, indent=2)+'\n', encoding='utf-8', newline='')
    print(f'Imported {len(source["blocks"])} blocks without changing any story HTML.')


if __name__ == '__main__':
    main()
