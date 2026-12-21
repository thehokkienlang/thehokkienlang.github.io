"""Optional Playwright regression checks for mobile ruby, tones and song layout."""

import argparse
import json
from pathlib import Path


MEASURE = """() => {
  const issues = [];
  const toneSpacing = [...document.querySelectorAll('.song-entry-title .hangul-tone')].flatMap(node => {
    const range = document.createRange();
    range.selectNodeContents(node.firstChild);
    const extra = node.getBoundingClientRect().width - range.getBoundingClientRect().width;
    return extra > 0.25 ? [{base: node.firstChild.textContent, extra}] : [];
  });
  for (const ruby of document.querySelectorAll('.song-entry-title ruby, .song-entry-title .tli-ruby, .song-entry-title .hangul-tone')) {
    const reading = ruby.querySelector(':scope > rt, :scope > .tli-rt, :scope > .tone-mark');
    const base = ruby.querySelector(':scope > .tli-ruby-base') || ruby.firstChild;
    if (!reading || !base) continue;
    const range = document.createRange();
    range.selectNodeContents(base);
    const pronunciation = ruby.classList.contains('tli-reading-ruby');
    const baseBox = pronunciation ? ruby.getBoundingClientRect() : range.getBoundingClientRect();
    const readingBox = reading.getBoundingClientRect();
    const readingStyle = getComputedStyle(reading);
    const overlap = parseFloat(readingStyle.getPropertyValue('--tli-ruby-overlap'));
    const allowedOverlap = pronunciation ? overlap * parseFloat(readingStyle.fontSize) + 0.25 : 4;
    if (readingBox.bottom > baseBox.top + allowedOverlap) {
      issues.push({base: base.textContent, reading: reading.textContent,
        baseY: baseBox.top, readingBottom: readingBox.bottom});
    }
  }
  return {issues: issues.slice(0, 4), issueCount: issues.length, toneSpacing, overflow: document.documentElement.scrollWidth > innerWidth,
    entries: document.querySelectorAll('.song-entry').length,
    marks: document.querySelectorAll('.hangul-tone').length,
    composedLomari: [...document.querySelectorAll('.song-entry-lomari')]
      .every(node => node.textContent === node.textContent.normalize('NFC'))};
}"""

RUBY_GEOMETRY = """node => {
  const reading = node.querySelector(':scope > .tli-rt, :scope > .entry-headword-reading');
  const base = node.querySelector(':scope > .tli-ruby-base, :scope > .entry-headword-base');
  const style = getComputedStyle(reading);
  const size = parseFloat(style.fontSize);
  const box = node.getBoundingClientRect();
  const overlap = parseFloat(style.getPropertyValue('--tli-ruby-overlap'));
  return {ratio: size / parseFloat(getComputedStyle(node).fontSize),
    baseRatio: parseFloat(getComputedStyle(base).fontSize) / parseFloat(getComputedStyle(node).fontSize),
    bottom: parseFloat(style.bottom), expectedBottom: box.height - overlap * size,
    extraWidth: box.width - base.getBoundingClientRect().width};
}"""


def check_ruby(locator):
    for geometry in locator.evaluate_all(f"nodes => nodes.map({RUBY_GEOMETRY})"):
        assert abs(geometry['ratio'] - 0.55) < 0.002, geometry
        assert abs(geometry['baseRatio'] - 1) < 0.002, geometry
        assert abs(geometry['bottom'] - geometry['expectedBottom']) < 0.15, geometry
        assert abs(geometry['extraWidth']) < 0.25, geometry


def check_scaling(page, origin, screenshot):
    samples = []
    for size in (16, 20, 24, 32, 48, 64):
        samples.append(f'''<p style="font-size:{size}px;line-height:2.2">
          <ruby style="position:relative">學生<rt style="position:absolute;top:-99px;left:19px;font-size:57%">학솅ˆ-</rt></ruby>
          <span class="title-reading"><ruby class="hanri-title">學生<rt>학솅ˆ</rt></ruby></span>
          <span class="entry-headword-ruby"><span class="entry-headword-base">學生</span><span class="entry-headword-reading">학솅ˆ</span></span>
        </p>''')
    page.set_content(f'''<html><head><link rel="stylesheet" href="{origin}/assets/content-site/site.css">
      <link rel="stylesheet" href="{origin}/shared/web-title-reading.css"></head>
      <body><main class="imported-content">{''.join(samples)}
      <p><ruby style="position:relative">가<rt style="font-size:120%;position:absolute;top:-1.15em;left:0.2em">ꞈ</rt></ruby></p>
      </main><script src="{origin}/assets/content-site/site.js"></script></body></html>''')
    page.wait_for_selector('.tli-reading-ruby')
    page.evaluate('document.fonts.ready')
    assert page.locator('.imported-content .tli-reading-ruby > .tli-rt').first.inner_text() == '학솅ˆ'
    check_ruby(page.locator('.tli-reading-ruby, .entry-headword-ruby'))
    assert page.locator('.tli-tone-ruby').count() == 1
    tone = page.locator('.tli-tone-ruby > .tli-rt').evaluate('node => parseFloat(getComputedStyle(node).fontSize) / parseFloat(getComputedStyle(node.parentElement).fontSize)')
    assert abs(tone - 1.2) < 0.002, tone
    page.screenshot(path=str(screenshot), full_page=True)


def check_story_sandhi(page, url):
    page.goto(url, wait_until="domcontentloaded")
    paragraph = page.locator('p.indent-2em').first
    readings = [paragraph.locator('.tli-ruby').filter(has=page.get_by_text(base, exact=True)).first.locator('.tli-rt')
                for base in ('講', '佮', '北風')]
    menu = page.locator('.site-header .site-language-dropdown')

    def choose(mode):
        if menu.get_attribute('open') is None:
            menu.locator('summary').click()
        menu.locator(f'[data-sandhi-choice="{mode}"]').click()

    def shown():
        return [reading.inner_text() for reading in readings]

    assert shown() == ['겅ˆ', '갛ˆ', '박ˆ헝ˆ'], url
    choose('singapore')
    assert shown() == ['겅ˊ', '갛ˆ', '박ˆ헝ˆ'], url
    page.reload(wait_until="domcontentloaded")
    assert shown() == ['겅ˊ', '갛ˆ', '박ˆ헝ˆ'], url
    choose('taipei')
    assert shown() == ['겅ˆ', '갛ˆ', '박ˆ헝ˆ'], url


def check_spacing_puzzle(page, origin):
    page.goto(origin + '/learn/tone-sandhi/spaces/#practice', wait_until='domcontentloaded')
    question = page.locator('.exercise:visible')
    joints = question.locator('.slot')
    first = question.locator('.piece .lesson-ruby').first
    first.scroll_into_view_if_needed()
    page.evaluate('document.fonts.ready')

    def pull(dx, index=0):
        pieces = question.locator('.piece')
        box = pieces.nth(index).locator('.lesson-ruby').bounding_box()
        x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + dx, y, steps=5)
        assert pieces.evaluate_all(
            "els => els.map(el => el.classList.contains('snap'))"
        ) == [i == index for i in range(pieces.count())]
        page.mouse.up()
        assert not question.locator('.piece.snap').count()

    # Start apart, join the first pair, then pull them apart again.
    def check_defaults():
        modes = page.locator('#exercises .exercise').evaluate_all(
            "qs => qs.map(q => Array.from(q.querySelectorAll('.slot'), b => b.dataset.mode).join(''))"
        )
        assert modes == ['11', '1', '110', '110', '10111'], modes
        glosses = page.locator('#exercises .exercise').evaluate_all(
            "qs => qs.map(q => Array.from(q.querySelectorAll('.piece-gloss'), g => g.textContent))"
        )
        assert glosses == [
            ['table', 'very', 'tall'], ['table', 'top'], ['know', 'things'],
            ['photocopy', 'things'], ['I', 'know', 'his', 'name'],
        ], glosses

    def fills():
        return question.locator('.piece .piece-outline').evaluate_all(
            "els => els.map(el => getComputedStyle(el).fill)"
        )

    def highlighted():
        return question.locator('.piece .piece-outline').evaluate_all(
            "els => els.map(el => getComputedStyle(el).stroke === 'rgb(211, 74, 85)')"
        )

    check_defaults()
    assert first.text_content() == '桌돟'
    citation_id = first.get_attribute('data-id')
    page.mouse.move(0, 0)
    citation = fills()[0]
    assert fills() == [citation] * 3
    pull(28)
    page.mouse.move(0, 0)
    sandhi = fills()[0]
    assert sandhi != citation
    assert fills() == [sandhi, citation, citation]
    assert first.text_content() == '桌돟ˆ'
    assert first.get_attribute('data-id') != citation_id
    assert joints.first.get_attribute('data-mode') == '0'
    question.locator('summary').click()
    question.locator('.retry').wait_for()
    # 桌真 懸 has a missing space after 桌 and an extra one after 真.
    assert highlighted() == [True, True, False]
    assert fills() == [sandhi, citation, citation]
    pull(-28)
    page.mouse.move(0, 0)
    assert highlighted() == [False, False, False]
    assert fills() == [citation] * 3
    assert first.text_content() == '桌돟'
    assert first.get_attribute('data-id') == citation_id
    assert joints.first.get_attribute('data-mode') == '1'
    question.locator('summary').click()
    question.locator('.retry').wait_for()
    assert highlighted() == [False, True, False]
    assert question.locator('summary').inner_text() == 'Next question →'
    assert not question.locator('.apostrophe').count()
    pull(-28, index=1)
    pull(-28)
    assert not question.locator('details[open]').count()

    back = page.locator('#quiz-progress #quiz-back')
    assert back.is_hidden()
    question.locator('summary').click()
    question.locator('summary', has_text='Next question').click()
    back.wait_for()
    centres = page.locator('#quiz-progress > *').evaluate_all(
        'els => els.map(el => {const r = el.getBoundingClientRect(); return r.top + r.height / 2})'
    )
    assert len(centres) == 3 and max(centres) - min(centres) < 1
    assert page.locator('#q2').is_visible()
    assert page.locator('#quiz-nav').is_hidden()
    back.click()
    assert page.locator('#q1').is_visible()
    assert back.is_hidden()

    # Complete all five questions, including the neutral-tone apostrophe.
    onward = page.locator('#later')
    for modes in ('10', '0', '010', '000', '10121'):
        assert onward.is_hidden()
        assert joints.evaluate_all("els => els.map(el => el.dataset.mode).join('')") != modes
        token = question.locator('.apostrophe')
        assert token.count() == modes.count('2')
        if modes == '000':
            # Join 影印, push 影 towards 物件, then repeat from the opposite end.
            for dx, piece, expected in [(28, 0, '010'), (28, 0, '000'),
                                        (-28, 1, '010'), (-28, 3, '000')]:
                pull(dx, piece)
                assert joints.evaluate_all("els => els.map(el => el.dataset.mode).join('')") == expected
        for index, mode in enumerate(modes):
            joint = joints.nth(index)
            if mode == '0' and joint.get_attribute('data-mode') != '0':
                question.locator('.piece .lesson-ruby').nth(index).press('ArrowRight')
            elif mode == '2':
                token.click()
                joint.click()
                assert question.locator('.seam .apostrophe').is_visible()
                token.click()
                assert question.locator('.apostrophes .apostrophe').is_visible()
                token.click()
                joint.click()
        assert joints.evaluate_all("els => els.map(el => el.dataset.mode).join('')") == modes
        if modes == '000':
            page.evaluate("TliSandhiPreference.set('singapore')")
            assert first.text_content() == '影얄ˊ'
            singapore_id = first.get_attribute('data-id')
            page.evaluate("TliSandhiPreference.set('taipei')")
            assert first.text_content() == '影얄ˆ'
            assert first.get_attribute('data-id') != singapore_id
        if modes == '10121':
            page.mouse.move(0, 0)
            page.locator('#q5').focus()
            neutral = fills()[4]
            assert neutral not in (citation, sandhi)
            assert fills() == [citation, sandhi, citation, citation, neutral, citation]
            assert question.locator('.piece .lesson-rt').all_text_contents() == ['ˎ', '재ˉ', '얄ˋ', 'ˍ', '', '먀ˊ']
        summary = question.locator('summary')
        summary.scroll_into_view_if_needed()
        before = summary.bounding_box()
        summary.click()
        question.locator('.verdict:not(:empty)').wait_for()
        assert not question.locator('.retry').count()
        assert page.locator('#quiz-next').is_hidden()
        assert onward.is_visible() == (modes == '10121')
        assert summary.inner_text() == ('Try again ↻' if modes == '10121' else 'Next question →')
        after = summary.bounding_box()
        for key in ('x', 'y', 'width', 'height'):
            assert abs(before[key] - after[key]) < 1, (before, after)
        summary.click()
    assert page.locator('#q1').is_visible()
    assert onward.is_hidden()
    check_defaults()


def check_learn_sandhi(page, origin):
    page.goto(origin + '/learn/tones/#everyday-phrases', wait_until='domcontentloaded')
    examples = page.locator('[aria-labelledby="everyday-phrases"]')
    assert '感謝감ˆ샤ˉ' in examples.text_content()
    page.evaluate("TliSandhiPreference.set('singapore')")
    assert '感謝감ˊ샤ˉ' in examples.text_content()
    assert 'kám-siā' in examples.text_content()
    assert 'phá̰i-se' in examples.text_content()

    # New pages start with the saved choice, including tone-only ruby and split Lomari.
    page.goto(origin + '/learn/consonants/', wait_until='domcontentloaded')
    assert '마ˏ저ˎ' in page.locator('main').text_content()
    assert 'má-jòr' in page.locator('main').text_content()
    page.goto(origin + '/learn/tone-sandhi/spaces/#examples', wait_until='domcontentloaded')
    book = page.locator('strong .sound').filter(has_text='本')
    assert book.text_content() == '一짇本분ˊ冊쳏'
    assert '講겅ˊ啥샬ˊ物밓ˆ' in page.locator('main').text_content()
    assert '影얄ˊ' in page.locator('#compare').text_content()
    assert '真진ˆ' in page.locator('.prompt').first.text_content()
    assert '影얄ˊ' in page.locator('[aria-labelledby="q4"] .reading').text_content()
    with page.expect_request('**/pun4.*'):
        book.click()
    page.evaluate("TliSandhiPreference.set('taipei')")
    assert book.text_content() == '一짇本분ˆ冊쳏'
    with page.expect_request('**/pun1.mp3'):
        book.click()
    assert '影얄ˊ' not in page.locator('main').text_content()
    page.evaluate("TliSandhiPreference.set('singapore')")
    page.goto(origin + '/learn/tone-sandhi/patterns/', wait_until='domcontentloaded')
    comparisons = page.locator('.regional-readings .word').all_text_contents()
    assert comparisons == ['一짇本분ˆ冊쳏', '一짇本분ˊ冊쳏'], comparisons
    for prefix in ('zh-hant', 'zh-hans'):
        page.goto(f'{origin}/{prefix}/learn/introduction/', wait_until='domcontentloaded')
        assert '감ˊ샤ˉ' in page.locator('main').text_content()
        assert 'kám-siā' in page.locator('main').text_content()
        assert page.locator('.tli-ruby[title="kám-siā"]').count() == 1
        page.goto(f'{origin}/{prefix}/learn/spelling/', wait_until='domcontentloaded')
        assert '흐에ˏ스' in page.locator('main').text_content()
    page.goto(origin + '/search/?type=guide&q=感謝', wait_until='domcontentloaded')
    snippet = page.locator('.site-search-result').filter(has_text='Everyday phrases').locator('p')
    assert '感謝감ˊ샤ˉ' in snippet.text_content()
    assert 'kám-siā' in snippet.text_content()
    page.evaluate("TliSandhiPreference.set('taipei')")
    assert '感謝감ˆ샤ˉ' in snippet.text_content()
    assert 'kâm-siā' in snippet.text_content()


def check_song_search_sandhi(page, origin):
    page.goto(origin + '/songs/?q=kông-siàu-lién', wait_until='domcontentloaded')
    match = page.locator('[data-song-route="/songs/家後/"] .song-entry-match')
    match.wait_for()
    assert '겅ˆ' in match.text_content() and 'kông-' in match.text_content()
    page.evaluate("TliSandhiPreference.set('singapore')")
    assert '겅ˊ' in match.text_content() and 'kóng-' in match.text_content()
    page.evaluate("TliSandhiPreference.set('taipei')")


def main():
    from playwright.sync_api import sync_playwright

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8043")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--diagnose", action="store_true")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    results = []
    with sync_playwright() as playwright:
        for engine_name in ("webkit", "chromium"):
            browser = getattr(playwright, engine_name).launch()
            try:
                for width in (390, 1280):
                    context = browser.new_context(viewport={"width": width, "height": 844},
                                                  device_scale_factor=1, is_mobile=width == 390)
                    context.route("https://**/*", lambda route: route.abort())
                    page = context.new_page()
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    page.goto(args.url.rstrip("/") + "/songs/", wait_until="networkidle")
                    page.evaluate("document.fonts.ready")
                    result = page.evaluate(MEASURE)
                    result.update(engine=engine_name, width=width, errors=errors)
                    page.locator('.song-category').first.screenshot(path=str(args.output / f"{engine_name}-{width}.png"))
                    results.append(result)
                    for language, homepage in (("en", "/"), ("zh-hant", "/zh-hant/"), ("zh-hans", "/zh-hans/")):
                        page.goto(args.url.rstrip("/") + homepage, wait_until="domcontentloaded")
                        student = page.locator('.imported-content ul.wp-block-list .tli-rt').filter(has_text="학솅")
                        student.wait_for()
                        page.evaluate("document.fonts.ready")
                        if not args.diagnose:
                            expected_label = {"zh-hant": "歌單精選", "zh-hans": "歌单精选"}.get(language)
                            if expected_label:
                                assert page.locator('.home-songbook-label').inner_text() == expected_label
                            check_ruby(page.locator('.tli-reading-ruby:not(.bopomofo-title)'))
                            clearance = page.locator('.home-literature-work').evaluate("""card => {
                                const title = card.querySelector('h3');
                                return {gap: title.querySelector('.tli-rt').getBoundingClientRect().top -
                                    card.querySelector('.home-work-kind').getBoundingClientRect().bottom,
                                    required: 0.1 * parseFloat(getComputedStyle(title).fontSize)};
                            }""")
                            assert clearance['gap'] >= clearance['required'] - 0.25, clearance
                            for prefix in ("한", "당"):
                                readings = page.locator('.imported-content > p .tli-rt').filter(has_text=prefix)
                                assert readings.count() > 0, f"Missing homepage reading: {language}/{prefix}"
                        student.locator("xpath=ancestor::ul[1]").screenshot(
                            path=str(args.output / f"{engine_name}-{width}-{language}-student.png"))
                    for language, story in (("en", "/stories/the-egg/"), ("zh-hant", "/zh-hant/stories/the-egg/"), ("zh-hans", "/zh-hans/stories/the-egg/")):
                        page.goto(args.url.rstrip("/") + story, wait_until="domcontentloaded")
                        title = page.locator('h1.title-reading')
                        title.locator('.tli-rt').wait_for()
                        if not args.diagnose:
                            assert title.locator('.tli-ruby-base').inner_text() == '卵'
                            assert title.locator('.tli-rt').inner_text() == '능ˉ'
                            assert page.locator('.story-subtitle').inner_text() == ('The Egg' if language == 'en' else '蛋')
                            assert '2352652016' in page.locator('iframe[src*="w.soundcloud.com"]').get_attribute('src')
                        paragraphs = page.locator('p.indent-2em')
                        paragraphs.first.locator(".tli-ruby").first.wait_for()
                        page.evaluate("document.fonts.ready")
                        page.screenshot(path=str(args.output / f"{engine_name}-{width}-{language}-egg-header.png"))
                        spacing = paragraphs.nth(1).evaluate("""paragraph => {
                            const ruby = paragraph.querySelector('.tli-ruby');
                            return {indent: getComputedStyle(ruby).textIndent,
                                extraWidth: ruby.getBoundingClientRect().width - ruby.querySelector('.tli-ruby-base').getBoundingClientRect().width,
                                paragraphIndent: getComputedStyle(paragraph).textIndent};
                        }""")
                        if not args.diagnose:
                            assert spacing["indent"] == "0px" and abs(spacing["extraWidth"]) < 0.25, spacing
                            assert spacing["paragraphIndent"] == "48px", spacing
                            check_ruby(page.locator('.tli-reading-ruby:not(.bopomofo-title)'))
                        paragraphs.nth(1).screenshot(path=str(args.output / f"{engine_name}-{width}-{language}-egg.png"))
                        footnotes = page.locator('table').filter(has=page.locator('a#_ftn1')).first
                        colon_positions = footnotes.locator('td:first-child').evaluate_all("""cells => cells.map(cell => {
                            const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
                            let node;
                            while (node = walker.nextNode()) {
                                const index = node.textContent.indexOf(':');
                                if (index < 0) continue;
                                const range = document.createRange();
                                range.setStart(node, index); range.setEnd(node, index + 1);
                                const colon = range.getBoundingClientRect();
                                const label = cell.querySelector('i').getBoundingClientRect();
                                return colon.top < label.bottom && colon.bottom > label.top;
                            }
                            return false;
                        })""")
                        if not args.diagnose:
                            assert colon_positions and all(colon_positions), f"Wrapped footnote colon: {engine_name}/{width}/{language}"
                        footnotes.screenshot(path=str(args.output / f"{engine_name}-{width}-{language}-egg-footnotes.png"))
                    if not args.diagnose:
                        check_learn_sandhi(page, args.url.rstrip('/'))
                        check_spacing_puzzle(page, args.url.rstrip('/'))
                        check_song_search_sandhi(page, args.url.rstrip('/'))
                        for prefix in ('', '/zh-hant', '/zh-hans'):
                            check_story_sandhi(page, args.url.rstrip('/') + prefix + '/stories/the-north-wind-and-the-sun/')
                    context.close()
                context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True)
                context.route("https://**/*", lambda route: route.abort())
                page = context.new_page()
                for route in ("/songs/閣愛릐一擺/", "/stories/the-egg/"):
                    page.goto(args.url.rstrip("/") + route, wait_until="domcontentloaded")
                    page.wait_for_selector(".tli-ruby")
                    page.evaluate("document.fonts.ready")
                    remaining = page.locator('.imported-content ruby[style*="position"]').count()
                    if not args.diagnose:
                        assert remaining == 0, f"Positioned native ruby remains in {engine_name}: {route}"
                page.goto(args.url.rstrip("/") + "/zh-hant/", wait_until="domcontentloaded")
                page.wait_for_selector(".home-song-title .tli-ruby, .home-song-title .hangul-tone")
                page.evaluate("document.fonts.ready")
                page.locator(".home-songbook").screenshot(path=str(args.output / f"{engine_name}-home-songbook.png"))
                if not args.diagnose:
                    assert page.locator(".home-song-title").count() == 3
                    assert page.locator(".home-song-title ruby").count() == 0
                    assert "瀏覽歌單" in page.locator(".home-feature-songs").inner_text()
                check_scaling(page, args.url.rstrip('/'), args.output / f'{engine_name}-scaling.png')
                context.close()
            finally:
                browser.close()
    print(json.dumps(results, ensure_ascii=False, indent=2))
    (args.output / "results.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    if not args.diagnose:
        assert all(not row["issues"] and not row["toneSpacing"] and not row["overflow"] and not row["errors"] and
                   row["entries"] == 70 and row["composedLomari"] for row in results), "Content rendering regression"


if __name__ == "__main__":
    main()
