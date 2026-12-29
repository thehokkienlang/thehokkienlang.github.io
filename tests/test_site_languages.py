"""Language equivalence, shared routes, and Chinese publication boundaries."""

import html
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from build_content import build_content, curate_home_body, split_song_notes, introduce_tli, navigation_links, home_launch, home_showcase, remove_leading_language_switcher, site_brand
from site_languages import LANGUAGES, base_route, language_for_route, language_url


class SiteLanguageTests(unittest.TestCase):
    def test_all_interfaces_share_one_brand_template(self):
        brand = site_brand(ROOT)
        self.assertIn('class="site-logo"', brand)
        self.assertIn('href="/zh-hant/"', site_brand(ROOT, "zh-Hant"))
        for app in ("dictionary", "ime"):
            source = (ROOT / "apps" / app / "index.html").read_text(encoding="utf-8")
            self.assertIn("__SITE_BRAND__", source)
            self.assertNotIn('class="site-logo"', source)
        content = (ROOT / "apps/content-site/page.html").read_text(encoding="utf-8")
        self.assertIn("__BRAND__", content)

    def test_tli_first_mention_expands_once(self):
        self.assertEqual(introduce_tli("Use Tangliengim, then Tangliengim."), "Use Tangliengim (TLI), then TLI.")
        self.assertEqual(introduce_tli("Use TLI."), "Use TLI.")

    def test_legacy_language_switcher_is_removed_without_touching_page_actions(self):
        legacy = '''\n<div class="wp-block-buttons is-layout-flex">
<div class="wp-block-button"><a href="https://hokkienlang.wordpress.com/zh-tw/">繁體中文</a></div>
<div class="wp-block-button"><a href="https://hokkienlang.wordpress.com/zh-cn/">简体中文</a></div>
</div>\n<p>Article</p>'''
        self.assertEqual(remove_leading_language_switcher(legacy), '<p>Article</p>')
        local = '''<div class="wp-block-buttons"><div class="wp-block-button"><a href="/zh-hans/">简体中文</a></div><div class="wp-block-button"><a href="/">English</a></div></div><p>文章</p>'''
        self.assertEqual(remove_leading_language_switcher(local), '<p>文章</p>')
        guide = legacy.replace("/zh-tw/", "/zh-tw-tangliengim/").replace("/zh-cn/", "/zh-cn-tangliengim/")
        self.assertEqual(remove_leading_language_switcher(guide), '<p>Article</p>')
        guide_local = local.replace('href="/zh-hans/"', 'href="/zh-hans/learn/introduction/"').replace('href="/"', 'href="/learn/introduction/"')
        self.assertEqual(remove_leading_language_switcher(guide_local), '<p>文章</p>')
        action = '<div class="wp-block-buttons"><div class="wp-block-button"><a href="/learn/">Learn</a></div></div>'
        self.assertEqual(remove_leading_language_switcher(action), action)
        egg = '<h2>능</h2><div class="wp-block-buttons"><div class="wp-block-button"><a href="/zh-hant/read/stories/the-egg/">繁體中文</a></div></div><p>Story</p>'
        self.assertEqual(remove_leading_language_switcher(egg), '<h2>능</h2><p>Story</p>')
        for path in ("content/stories/the-egg.json", "content/zh-hant/stories/the-egg.json"):
            source = json.loads((ROOT / path).read_text(encoding="utf-8"))
            cleaned = remove_leading_language_switcher(source["body"])
            self.assertNotIn('class="wp-block-buttons ', cleaned)
            self.assertIn('<h2 class="wp-block-heading">', cleaned)

    def test_home_paths_keep_language_without_exposing_a_gated_search(self):
        from html.parser import HTMLParser

        class Tags(HTMLParser):
            def __init__(self):
                super().__init__()
                self.tags = []

            def handle_starttag(self, tag, attrs):
                self.tags.append((tag, dict(attrs)))

        for language in LANGUAGES:
            parser = Tags()
            parser.feed(home_launch(language))
            self.assertFalse(any(tag == "form" for tag, _ in parser.tags))
            self.assertFalse(any(tag == "input" for tag, _ in parser.tags))
            links = [attrs["href"] for tag, attrs in parser.tags if tag == "a"]
            self.assertIn(language_url("/ime/", language), links)
            self.assertIn(language_url("/dictionary/", language), links)
            self.assertIn(language_url("/songs/", language), links)
            self.assertIn(language_url("/stories/", language), links)

    def test_home_showcase_curates_three_destinations_in_each_language(self):
        for language in LANGUAGES:
            body = home_showcase(language)
            self.assertEqual(body.count('class="home-feature '), 3)
            self.assertIn(language_url("/learn/tone-sandhi/", language), body)
            self.assertNotIn("lychee-mirror", body)
            self.assertIn("/stories/the-egg/", body)
            self.assertIn(language_url("/songs/", language), body)
            self.assertNotIn("hokkienlang.wordpress.com", body)

    def test_home_body_leads_with_the_comparison_and_ends_with_the_essay(self):
        body = ('<p>Intro</p><h2>Why</h2><p>Reason</p><h3>Same</h3><p>Take "student":</p>'
                '<ul><li>In Korean: <strong>학생</strong> (<em>hak-saeng</em>)</li>'
                '<li>In Hokkien: <strong><span style="x"><ruby>學生<rt>학솅ˆ</rt></ruby></span></strong> (<em>hak-siêng</em>)</li></ul>'
                '<p>Note</p><h2>Learn TLI</h2>')
        result = curate_home_body(body, "en", listen='<button>Listen</button>')
        self.assertLess(result.index('home-compare'), result.index('home-showcase'))
        self.assertLess(result.index('home-showcase'), result.index('home-essay'))
        self.assertEqual(result.count('<h3>Same</h3>'), 0)
        self.assertIn('<ruby>學生<rt>학솅ˆ</rt></ruby>', result)
        self.assertEqual(result.count('<button>Listen</button>'), 1)
        self.assertIn('/assets/audio/ko-haksaeng.mp3', result)
        self.assertIn('HappyMidnight', result)
        self.assertIn('https://creativecommons.org/licenses/by-sa/4.0/', result)
        self.assertTrue((ROOT / 'assets/audio/ko-haksaeng.mp3').is_file())
        self.assertLess(result.index('home-compare-hokkien'), result.index('<button>Listen</button>'))
        self.assertIn('<div class="home-essay"><p>Intro</p><h2>Why</h2><p>Reason</p>', result)

    def test_song_footnotes_show_one_language_per_page(self):
        cell = "<td>\n (中) 眼淚（俗字寫作「目屎」）。<br>\n (en) Tears.\n </td>"
        result = split_song_notes(cell)
        self.assertNotIn("(中)", result)
        self.assertNotIn("(en)", result)
        self.assertIn('<span data-content-lang="zh-Hant">眼淚（俗字寫作「目屎」）。</span>', result)
        self.assertIn('<span data-content-lang="zh-Hans">眼泪（俗字写作「目屎」）。</span>', result)
        self.assertIn('<span data-content-lang="en">Tears.</span>', result)

    def test_equivalent_pages_and_unavailable_translation(self):
        for language, prefix in (("en", ""), ("zh-Hant", "/zh-hant"), ("zh-Hans", "/zh-hans")):
            route = prefix + "/learn/spelling/"
            self.assertEqual(language_for_route(route), language)
            self.assertEqual(base_route(route), "/learn/spelling/")
            self.assertEqual(language_url(route, "zh-Hant"), "/zh-hant/learn/spelling/")
        self.assertEqual(language_url("/stories/the-egg/", "zh-Hans"), "/zh-hans/stories/the-egg/")
        self.assertEqual(language_url("/search/", "zh-Hans"), "/zh-hans/search/")
        self.assertEqual(language_url("/ime/", "zh-Hans"), "/ime/?lang=zh-Hans")
        self.assertEqual(language_url("/songs/example/", "zh-Hant"), "/songs/example/?lang=zh-Hant")

    def test_learn_path_orders_the_index_and_links_each_guide_onward(self):
        from build_content import learn_index, learn_next_link

        guides = [json.loads(path.read_text(encoding="utf-8")) for path in (ROOT / "content/guides").glob("*.json")
                  if path.stem != "lyrics-translation"]
        index = learn_index(guides, "en")
        with self.assertRaises(ValueError):
            learn_index([{**item, "number": 1} for item in guides], "en")
        self.assertIn('href="/songs/"', learn_next_link("/learn/typing/", "en", guides))
        self.assertIn("Lesson 9", index)
        self.assertIn("Appendix B", index)
        course = ("/learn/introduction/", "/learn/vowels/", "/learn/consonants/", "/learn/finals/", "/learn/tones/",
                  "/learn/tone-sandhi/", "/learn/tone-sandhi/spaces/", "/learn/tone-sandhi/patterns/", "/learn/typing/")
        positions = [index.index(f'href="{route}"') for route in course + ("/learn/letter-order/", "/learn/spelling/", "/learn/romanisation/")]
        self.assertEqual(positions, sorted(positions))
        self.assertLess(index.index("Start here"), index.index("Reference"))
        # The lessons sit under their units, in order, and are numbered straight through.
        units = [index.index(f'<h3 class="learn-unit">{unit}</h3>') for unit in ("Reading the letters", "Tones", "Typing")]
        self.assertEqual(units, sorted(units))
        # Lesson 5, Tones, opens the Tones unit with the three tone sandhi lessons.
        self.assertLess(index.index('href="/learn/finals/"'), units[1])
        self.assertLess(units[1], index.index('href="/learn/tones/"'))
        self.assertLess(index.index('href="/learn/tone-sandhi/patterns/"'), units[2])
        self.assertEqual(re.findall(r'guide-label">(Lesson \d)', index), [f"Lesson {n}" for n in range(1, 10)])
        self.assertIn('<ol class="learn-path">', index)
        self.assertIn(">Introduction to TLI</a><p>", index)
        # Lessons lead on to the next lesson and then to the songs; reference pages stay in reference.
        for current, following in zip(course, course[1:]):
            self.assertIn(f'href="{following}"', learn_next_link(current, "en", guides), current)
        self.assertIn('href="/learn/"', learn_next_link("/learn/spelling/", "en", guides))
        self.assertIn('href="/learn/"', learn_next_link("/learn/romanisation/", "en", guides))
        self.assertEqual(learn_next_link("/songs/translation-notes/", "en", guides), "")
        # A guide not yet placed on the path is still listed.
        self.assertIn('href="/learn/new/"', learn_index(guides + [{**guides[0], "route": "/learn/new/"}], "en"))

    def test_menu_translations_and_shared_destinations(self):
        nav = navigation_links("/zh-hant/learn/spelling/", variants=False)
        self.assertIn('href="/zh-hant/learn/spelling/" aria-current="page"', nav)
        self.assertIn('href="/dictionary/?lang=zh-Hant"', nav)
        self.assertIn('class="site-header-search" role="search" action="/zh-hant/search/" method="get"', nav)
        self.assertIn('id="headerSearchZhHantInput" class="tli-search-input" type="text" name="q"', nav)
        self.assertIn('class="hangul-keyboard-toggle" type="button" aria-pressed="false"', nav)
        for language, prompt in zip(LANGUAGES, ("Search", "搜尋", "搜索")):
            with self.subTest(header_language=language):
                header = navigation_links("/learn/spelling/", language=language, variants=False)
                self.assertRegex(header, rf'class="tli-search-input"[^>]*placeholder="{prompt}"')
        self.assertIn('>學習</summary>', nav)
        # Songs and Stories are links of their own between Learn and Tools; there is no Explore menu.
        self.assertNotIn('>探索</summary>', nav)
        self.assertLess(nav.index('>學習</summary>'), nav.index('href="/zh-hant/songs/">歌曲</a>'))
        self.assertLess(nav.index('href="/zh-hant/songs/">歌曲</a>'), nav.index('href="/zh-hant/stories/">故事</a>'))
        self.assertLess(nav.index('href="/zh-hant/stories/">故事</a>'), nav.index('>工具</summary>'))
        self.assertNotIn('>主頁</a>', nav)
        self.assertIn('>閩南語輸入法</a>', nav)
        self.assertLess(nav.index('href="/ime/?lang=zh-Hant">閩南語輸入法</a>'), nav.index('href="/dictionary/?lang=zh-Hant"'))
        self.assertIn('>翻譯器 <span class="invite-only-note">僅限受邀</span></a>', nav)
        english_nav = navigation_links("/", language="en", variants=False)
        self.assertIn('href="/ime/">Type Hokkien (IME)</a>', english_nav)
        self.assertIn('class="site-game-link" href="/game/?lang=zh-Hant" title="遊戲 · 僅限受邀"', nav)
        self.assertIn('data-language-choice="en"', nav)
        self.assertIn('href="/zh-hans/learn/spelling/"', nav)
        egg = navigation_links("/zh-hant/stories/the-egg/", variants=False)
        self.assertIn('data-language-choice="zh-Hans"', egg)
        self.assertIn('href="/zh-hans/stories/the-egg/"', egg)
        self.assertIn('href="/zh-hans/stories/">故事</a>', navigation_links("/zh-hans/", variants=False))
        self.assertIn('href="/zh-hant/stories/" aria-current="page">故事</a>', egg)

    def test_learn_menu_lists_every_lesson_by_number(self):
        from build_content import LEARN_PATH
        lessons = navigation_links("/learn/tone-sandhi/spaces/", "en", variants=False).split(">Learn</summary>", 1)[1].split("</div>", 1)[0]
        entries = re.findall(r'<a href="([^"]+)"([^>]*)><span class="site-nav-number">([^<]+)</span>([^<]+)</a>', lessons)
        # Every page on the Learn path, in its order, numbered 1 to 9 and then A, B and C.
        self.assertEqual([href for href, *_ in entries], [route for route, *_ in LEARN_PATH])
        self.assertEqual([number for _, _, number, _ in entries], [*"123456789", "A", "B", "C"])
        # Only the page itself is current, not Lesson 6 above it, and the appendices start a group of their own.
        self.assertEqual([href for href, attributes, *_ in entries if "aria-current" in attributes], ["/learn/tone-sandhi/spaces/"])
        self.assertEqual([number for _, attributes, number, _ in entries if "site-nav-appendix" in attributes], ["A"])
        for lang, heading, units in (("zh-hant", "學習", ["認讀字母", "聲調", "打字", "參考資料"]),
                                     ("zh-hans", "学习", ["认读字母", "声调", "打字", "参考资料"])):
            chinese = navigation_links(f"/{lang}/learn/", variants=False).split(f">{heading}</summary>", 1)[1].split("</div>", 1)[0]
            links = re.findall(r'<a href="([^"]+)"[^>]*><span class="site-nav-number">([^<]+)</span>([^<]+)</a>', chinese)
            self.assertEqual([(href, n) for href, n, _ in links],
                             [("/" + lang + href, n) for href, _, n, _ in entries])
            for _, _, label in links:
                self.assertRegex(label, "[一-鿿]")
            self.assertEqual(re.findall(r'<p class="site-nav-group">([^<]+)</p>', chinese), units)

    def test_learn_menu_and_lesson_bar_show_the_units(self):
        from build_content import LEARN_TEXT, render_lesson
        menu = navigation_links("/learn/", "en", variants=False).split(">Learn</summary>", 1)[1].split("</div>", 1)[0]
        # Each unit's heading sits right above its first lesson, and Reference above Appendix A.
        groups = re.findall(r'<p class="site-nav-group">([^<]+)</p><a href="([^"]+)"', menu)
        self.assertEqual(groups, [("Reading the letters", "/learn/introduction/"), ("Tones", "/learn/tones/"),
                                  ("Typing", "/learn/typing/"), ("Reference", "/learn/letter-order/")])
        # A lesson's bar names its unit; an appendix's bar does not.
        for slug, unit in (("vowels", "Reading the letters"), ("tone-sandhi-spaces", "Tones"), ("spelling", None)):
            record = json.loads((ROOT / f"content/guides/{slug}.json").read_text(encoding="utf-8"))
            markup = (ROOT / record["lesson"]).read_text(encoding="utf-8")
            bar = render_lesson(ROOT, record, markup, "")[0].split("</a>", 1)[0]
            label = f'{LEARN_TEXT["en"]["learn"]} · ' + (f'<span class="lesson-unit">{unit} · </span>' if unit else "")
            self.assertIn(label + "L" if unit else label + "Appendix", bar, slug)

    def test_header_has_the_sandhi_setting_in_each_language_and_every_page_loads_its_script(self):
        from build_content import SANDHI_NAV_LABELS
        script = (ROOT / "shared/web-sandhi-preference.js").read_text(encoding="utf-8")
        for language, words in SANDHI_NAV_LABELS.items():
            nav = navigation_links("/", language, variants=False)
            self.assertEqual(nav.count("data-sandhi-choice="), 2, language)
            self.assertIn('data-sandhi-choice="taipei"', nav)
            self.assertIn('data-sandhi-choice="singapore"', nav)
            self.assertIn(f'<span class="site-sandhi-label">{(words["sandhi"] + " " + words["change"]).strip()}</span>', nav)
            guide = language_url("/learn/tone-sandhi/", language)
            term = f'<a class="site-sandhi-guide" href="{guide}">{words["term"]}</a>'
            self.assertIn(words["note"].format(term=term), nav)
            # The setting sits in the language menu, after the language choices.
            self.assertLess(nav.index("data-language-choice"), nav.index("data-sandhi-choice"))
            # The words in the page header and the ones in the script are the same.
            for word in words.values():
                self.assertIn(word.format(term=words["term"]), script, f"{language}: {word!r} is missing from web-sandhi-preference.js")
        # The choices come in the Traditional and Simplified variants of the header too.
        with_variants = navigation_links("/", "en")
        self.assertEqual(with_variants.count("data-sandhi-choice="), 2 * 3)
        # The IME Pad's buttons and the Translator's menu are controls of the same preference.
        ime = (ROOT / "apps/ime/index.html").read_text(encoding="utf-8")
        self.assertIn('id="taipeiButton" class="sandhi-button active" type="button" data-sandhi-choice="taipei"', ime)
        self.assertIn('data-sandhi-choice="singapore"', ime)
        self.assertNotIn('web-sandhi-preference.js" defer', ime, "ime.js runs at the end of the body, so the preference must load first")
        translator = (ROOT / "apps/translate/index.html").read_text(encoding="utf-8")
        self.assertIn('<select id="sandhiMode" data-sandhi-select>', translator)
        for page in ("apps/content-site/page.html", "apps/dictionary/index.html", "apps/ime/index.html", "apps/translate/index.html"):
            source = (ROOT / page).read_text(encoding="utf-8")
            self.assertIn("/shared/web-sandhi-preference.js", source, page)
            self.assertLess(source.index("web-sandhi-preference.js"), source.index("web-site-language.js"), page)
        for script in ("apps/ime/ime.js", "apps/translate/translate.js"):
            self.assertIn("TliSandhiPreference", (ROOT / script).read_text(encoding="utf-8"), script)

    def test_listen_buttons_carry_singapore_clips_only_where_they_differ(self):
        from build_content import listen_button, play_button
        taipei = [{"file": "/public/audio/a/an1.wav"}]
        singapore = [{"file": "/public/audio/a/an4.wav"}]
        both = play_button("en", taipei, singapore)
        self.assertIn('data-tli-audio="[{&quot;file&quot;:&quot;/public/audio/a/an1.wav&quot;}]"', both)
        self.assertIn('data-tli-audio-singapore="[{&quot;file&quot;:&quot;/public/audio/a/an4.wav&quot;}]"', both)
        for same in (None, [], taipei):
            self.assertNotIn("data-tli-audio-singapore", play_button("en", taipei, same))
        # Entries read from the built dictionary: one that has Singapore clips and one that does not.
        entries = json.loads((ROOT / "public/data/hokkien-hanri-dict.json").read_text(encoding="utf-8"))["entries"]
        with_singapore = next(e for e in entries if (e.get("audio") or {}).get("singapore", {}).get("segments")
                              and e["audio"]["singapore"]["segments"] != e["audio"].get("segments"))
        button = listen_button(ROOT, "en", with_singapore["hanri"], with_singapore["reading"])
        self.assertIn("data-tli-audio-singapore=", button)
        # The homepage's own button (學生, a checked syllable) sounds the same in both and has no second set.
        self.assertNotIn("data-tli-audio-singapore", listen_button(ROOT, "en", "學生", "학솅1"))
        # site.js plays the clips for the preference.
        site_js = (ROOT / "apps/content-site/site.js").read_text(encoding="utf-8")
        self.assertIn("tliAudioSingapore", site_js)
        self.assertIn("TliSandhiPreference", site_js)

    def test_tone_sandhi_guide_follows_the_sandhi_preference(self):
        import image_descriptions
        from build_content import expand_listen_tokens
        for folder, language in (("content/zh-hant/guides", "zh-Hant"), ("content/zh-hans/guides", "zh-Hans")):
            body = json.loads((ROOT / folder / "tone-sandhi.json").read_text(encoding="utf-8"))["body"]
            with self.subTest(language=language):
                # Both versions of the pattern diagram are there; the page shows the one for the preference.
                self.assertEqual(body.count('data-sandhi-show="taipei"'), 1)
                self.assertEqual(body.count('data-sandhi-show="singapore"'), 1)
                self.assertEqual(len(re.findall(r"singapore-sandhi(?:-sc)?\.png", body)), 1)
                # The one example whose sandhi differs between the two (水內) is replaced by 心內, which
                # sounds the same in both, so no recording needs switching.
                self.assertNotIn("쥐래", body)
                self.assertNotIn("jûi", body.replace("û", "û"))
                self.assertIn("[[tli-listen 心內 심5래5]]", body)
                playable = expand_listen_tokens(ROOT, language, body)
                self.assertNotIn("[[tli-listen", playable)
                self.assertIn('class="tli-listen" data-tli-audio=', playable)
                self.assertNotIn("data-tli-audio-singapore", playable, "心內 sounds the same in both")
        # Lesson 8 has the one diagram, with a button for each pattern, which starts on the preference.
        lesson = (ROOT / "content/guides/tone-sandhi-patterns.lesson.html").read_text(encoding="utf-8")
        script = (ROOT / "apps/content-site/tone-sandhi-lesson.js").read_text(encoding="utf-8")
        for name in ("taipei", "singapore"):
            self.assertEqual(lesson.count(f'data-pattern="{name}"'), 1)
        self.assertIn("showPattern(preference.get())", script)
        self.assertIn("preference.onChange(showPattern)", script)
        # Lesson-specific recordings keep their original track order.
        recordings = re.findall(r'"(/(?:assets|public)/audio/[^"]+)"', script)
        self.assertTrue(recordings)
        for recording in recordings:
            self.assertTrue((ROOT / recording.lstrip("/")).is_file(), recording)
        # The Singapore diagram's text version differs from the Taipei one in one row: Falling goes to Rising.
        for language in ("en", "zh-Hant", "zh-Hans"):
            rows = dict((tone, after) for tone, _example, after in image_descriptions._SANDHI_ROWS[language])
            singapore = dict((tone, after) for tone, _example, after in image_descriptions._SANDHI_ROWS_SINGAPORE[language])
            changed = {tone for tone in rows if rows[tone] != singapore[tone]}
            self.assertEqual(len(changed), 1, language)
            (falling,) = changed
            self.assertEqual(rows[falling], next(tone for tone in rows if tone.startswith(("High", "高")) and "checked" not in tone and "入" not in tone))
            self.assertEqual(singapore[falling], next(tone for tone in rows if tone.startswith(("Rising", "升"))))
        self.assertIn("singapore-sandhi.png", image_descriptions.ALT_TEXT)
        self.assertEqual(image_descriptions.TEXT_VERSIONS["singapore-sandhi-sc.png"], "singapore")
        for name in ("singapore-sandhi.png", "singapore-sandhi-sc.png"):
            self.assertTrue((ROOT / "assets/content/wordpress" / name).is_file(), name)

    def test_build_rewrites_language_links_and_reuses_all_song_pages(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            routes = build_content(ROOT, output)
            for language, folder in (("zh-Hant", "zh-hant"), ("zh-Hans", "zh-hans")):
                home = (output / folder / "index.html").read_text(encoding="utf-8")
                self.assertIn(f'<html lang="{language}">', home)
                expected_heading = {
                    "zh-Hant": '<span class="home-heading-segment">記錄著屬於</span><wbr><span class="home-heading-segment"><span class="no-break">閩南語<small class="home-heading-region" data-region-asean="（福建話）" data-region-taiwan="（台灣話）"></small></span><wbr>的聲音。</span>',
                    "zh-Hans": '<span class="home-heading-segment">记录着属于</span><wbr><span class="home-heading-segment"><span class="no-break">闽南语<small class="home-heading-region" data-region-asean="（福建话）" data-region-taiwan="（台湾话）"></small></span><wbr>的声音。</span>',
                }[language]
                self.assertIn(expected_heading, home)
                article = home.split('<article class="imported-content">', 1)[1].split("</article>", 1)[0]
                self.assertNotIn('href="https://hokkienlang.wordpress.com/zh-', article)
                self.assertIn('class="home-showcase"', article)
                self.assertNotIn('class="wp-block-buttons', article)
                self.assertNotIn('class="source-link"', home)
                songs = (output / folder / "songs/index.html").read_text(encoding="utf-8")
                choices = json.loads((ROOT / "migration/song-urls.json").read_text(encoding="utf-8"))
                for row in choices:
                    self.assertIn(f'href="{row["new_url"]}?lang={language}"', songs)
                    self.assertNotIn(f'/{folder}{row["new_url"]}', routes)
            # Audit A9: the Songs page has a filter, and every song carries its search text.
            sounds = json.loads((ROOT / "content/song-sounds.json").read_text(encoding="utf-8"))
            moods = json.loads((ROOT / "content/song-moods.json").read_text(encoding="utf-8"))
            song_count = len(json.loads((ROOT / "migration/song-urls.json").read_text(encoding="utf-8")))
            for folder in ("", "zh-hant/", "zh-hans/"):
                songs = (output / folder / "songs/index.html").read_text(encoding="utf-8")
                with self.subTest(songs=folder):
                    self.assertIn('data-song-filter', songs)
                    filter_heading = {"": "Filter by", "zh-hant/": "篩選條件", "zh-hans/": "筛选条件"}[folder]
                    self.assertIn(f'<p class="song-filter-heading">{filter_heading}</p>', songs)
                    self.assertEqual(re.findall(r'data-song-filter-sound="([^"]*)"', songs), ["", "modern", "classic", "roots"])
                    singer_name = "陈佳" if folder == "zh-hans/" else "陳佳"
                    self.assertRegex(songs, rf'<span class="song-entry-singer"[^>]*>{singer_name}</span>')
                    band_name = "椅子乐团" if folder == "zh-hans/" else "椅子樂團"
                    self.assertRegex(songs, rf'<span class="song-entry-singer"[^>]*>{band_name}</span>')
                    # The box is the shared one, and the page carries no search data of its own:
                    # the Hanri table and the lyrics come from public/data and are cached there.
                    self.assertEqual(songs.count('data-tli-search'), 4)
                    self.assertEqual(songs.count('id="songFilterInput"'), 1)
                    self.assertEqual(songs.count('tli-search--no-toggle'), 1)
                    self.assertEqual(songs.count('class="hangul-keyboard-toggle"'), 3)
                    self.assertEqual(songs.count('class="tli-search-clear"'), 4)
                    self.assertNotIn('data-song-hanri-fold', songs)
                    self.assertNotIn('data-song-lines', songs)
                    self.assertLess(len(songs), 120_000)
                    self.assertEqual(songs.count('data-song-filter-sound='), len(sounds) + 1)
                    self.assertEqual(songs.count('data-song-filter-mood='), len(moods) + 1)
                    self.assertEqual(songs.count('<li data-song-route="'), song_count)
                    self.assertEqual(songs.count('data-song-sound="'), len(sounds))
                    self.assertIn('data-song-filter-clear', songs)
                    self.assertIn('data-song-row-mood="', songs)
                    for script in ("web-site-search-variants", "web-search-box", "web-song-search"):
                        self.assertIn(f'/shared/{script}.js', songs)
            # Lyric-only phrases and Mandarin titles are in the song search index the filter reads.
            index = json.loads((output / "public/data/song-search-index.json").read_text(encoding="utf-8"))
            by_route = {song["route"]: song for song in index["songs"]}
            self.assertEqual(len(by_route), song_count)
            self.assertTrue(any("寒天" in line[2] for line in by_route["/songs/生份에릐/"]["lines"]))
            self.assertIn("腳踏車", by_route["/songs/跤踏車/"]["mandarinSearch"])
            self.assertEqual(by_route["/songs/跤踏車/"]["mandarinTitle"], "腳踏車")
            self.assertEqual(by_route["/songs/跤踏車/"]["urls"]["zh-Hant"], language_url("/songs/跤踏車/", "zh-Hant"))
            self.assertIn(by_route["/songs/跤踏車/"]["sound"], index["sounds"])
            self.assertTrue(set(by_route["/songs/跤踏車/"]["moods"]) <= set(index["moods"]))
            self.assertEqual(by_route["/songs/跤踏車/"]["singer"], "王識賢")
            # A song with versions lists its original's singer; the Teochew song carries its badge.
            self.assertEqual(by_route["/songs/世界第一等/"]["singer"], "劉德華")
            self.assertEqual(by_route["/songs/月下煮茶/"]["dialect"], "teochew")
            for title in ("敢傻敢衝", "魚仔", "身騎白馬", "你啊你啊"):
                self.assertEqual(by_route[f"/songs/{title}/"]["dialect"], "mandarin")
                song_markup = (output / f"songs/{title}/index.html").read_text(encoding="utf-8")
                self.assertIn('class="song-dialect-badge"', song_markup)
                for label in ("Mandarin", "華語", "华语"):
                    self.assertIn(label, song_markup)
            self.assertEqual(json.loads((output / "public/data/hanri-fold.json").read_text(encoding="utf-8"))["hanriFold"]["後"], "后")
            # Each lyric match can open its song at that line: the first line of a song is line 1.
            self.assertEqual(by_route["/songs/生份에릐/"]["lines"][0][4], 1)
            # The Songs sub-header, under the main header: on every song page a breadcrumb
            # (Songs > Category) and the search box with its dropdown.
            song_page = (output / "songs/生份에릐/index.html").read_text(encoding="utf-8")
            self.assertEqual(song_page.count('class="songs-subheader"'), 1)
            self.assertLess(song_page.index("</header>"), song_page.index('class="songs-subheader"'))
            self.assertLess(song_page.index('class="songs-subheader"'), song_page.index("<main"))
            self.assertEqual(song_page.count('id="songSearchInput"'), 1)
            self.assertEqual(song_page.count('tli-search--compact'), 4)
            self.assertIn('id="songSearchResults" class="tli-search-dropdown"', song_page)
            self.assertIn('data-more-href="/songs/"', song_page)
            crumb = song_page.split('<div class="songs-breadcrumb"', 1)[1].split("</div>", 1)[0]
            self.assertIn('class="songs-breadcrumb-root" href="/songs/"', crumb)
            self.assertIn('href="/songs/?sound=', crumb)
            for name in ("Songs", "歌曲"):
                self.assertIn(name, crumb)
            # Under the title: the singer, the mood chips (links to /songs/?mood=) and, for 月下煮茶, the badge.
            self.assertRegex(song_page, '<span class="song-singer"[^>]*>椅子樂團</span>')
            self.assertIn('href="/songs/?mood=melancholy"', song_page)
            tea_page = (output / "songs/月下煮茶/index.html").read_text(encoding="utf-8")
            self.assertIn('class="song-dialect-badge"', tea_page)
            # The songs recommended under the lyrics may carry their own badges.
            own_song, related = song_page.split('<section class="related-works related-songs"', 1)
            self.assertNotIn('class="song-dialect-badge"', own_song)
            picks = re.findall(r'class="title-reading song-entry" href="([^"]+)"', related)
            self.assertTrue(1 <= len(picks) <= 3, picks)
            self.assertNotIn("/songs/生份에릐/", picks)
            # A song with versions shows each version's own singer inside its tab.
            versions_page = (output / "songs/世界第一等/index.html").read_text(encoding="utf-8")
            self.assertRegex(versions_page, '<span class="song-singer"[^>]*>劉德華</span>')
            self.assertRegex(versions_page, '<span class="song-singer"[^>]*>伍佰</span>')
            for label in ("Search songs", "搜尋歌曲", "搜索歌曲", "查看全部 {n} 筆結果", "查看全部 {n} 条结果"):
                self.assertIn(label, song_page)
            for script in ("web-site-search-variants", "web-search-box", "web-song-search"):
                self.assertIn(f'/shared/{script}.js', song_page)
            # /songs/ has the same bar with just "Songs", and its box drives the page's filter. The
            # The main header has the site-wide search, never a second song-search box.
            for folder in ("", "zh-hant/", "zh-hans/"):
                index_page = (output / folder / "songs/index.html").read_text(encoding="utf-8")
                self.assertEqual(index_page.count('class="songs-subheader"'), 1)
                self.assertIn('class="songs-breadcrumb-current" aria-current="page"', index_page)
                self.assertNotIn("songs-breadcrumb-root", index_page)
                self.assertNotIn("songSearchInput", index_page)
                header = index_page.split("</header>", 1)[0]
                self.assertEqual(header.count('class="site-header-search"'), 3)
                self.assertNotIn("songSearchInput", header)
            for other in ("about/index.html", "learn/spelling/index.html", "search/index.html"):
                self.assertNotIn("songs-subheader", (output / other).read_text(encoding="utf-8"), other)
            search_page = (output / "search/index.html").read_text(encoding="utf-8")
            search_header = search_page.split("</header>", 1)[0]
            self.assertNotIn('class="site-header-search"', search_header)
            self.assertIn('id="siteSearchForm"', search_page)
            songs = (output / "songs/index.html").read_text(encoding="utf-8")
            self.assertIn('class="song-entry-mandarin-match" hidden', songs)
            self.assertIn('class="song-entry-match" hidden', songs)
            # Only pages with real translated versions declare hreflang alternates.
            alternate = '<link rel="alternate" hreflang='
            song_page = (output / "songs/浪子回頭/index.html").read_text(encoding="utf-8")
            self.assertNotIn(alternate, song_page)
            about_page = (output / "about/index.html").read_text(encoding="utf-8")
            self.assertEqual(about_page.count(alternate), 3)
            self.assertIn('hreflang="zh-Hant" href="https://hokkienlang.org/zh-hant/about/"', about_page)
            # Audit A5: each page loads only the scripts it uses.
            def scripts(relative):
                page = (output / relative / "index.html").read_text(encoding="utf-8")
                return {name: name in page for name in ("web-ime-core.js", "web-hangul-ime.js", "web-lyric-sync.js")}
            for relative, ime, lyric in (("about", False, False), ("learn/spelling", False, False),
                                         ("zh-hant/learn/tone-sandhi", False, False), ("search", True, False),
                                         ("songs", True, False), ("songs/浪子回頭", True, True)):
                with self.subTest(scripts=relative):
                    self.assertEqual(scripts(relative), {"web-ime-core.js": ime, "web-hangul-ime.js": ime,
                                                         "web-lyric-sync.js": lyric})
            # No published page links to the archived WordPress site.
            for page in output.rglob("index.html"):
                html_text = page.read_text(encoding="utf-8")
                links = re.findall(r'href="(https?://[^"]*wordpress\.com[^"]*)"', html_text)
                relative = page.relative_to(output).parent.as_posix() + "/"
                with self.subTest(page=relative):
                    self.assertEqual(links, [])
            manifest = json.loads((output / "content-manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["languages"], list(LANGUAGES))
            # Fourteen translated pages, plus each Traditional story and the Simplified page derived from it.
            traditional_stories = [page["route"] for page in manifest["pages"]
                                   if page["route"].startswith("/zh-hant/stories/")]
            self.assertIn("/zh-hant/stories/the-egg/", traditional_stories)
            self.assertEqual(len([page for page in manifest["pages"] if page["language"] == "zh-Hant"]),
                             14 + len(traditional_stories))
            self.assertEqual(len([page for page in manifest["pages"] if page["language"] == "zh-Hans"]),
                             14 + len(traditional_stories))
            for route in traditional_stories:
                derived = next(page for page in manifest["pages"]
                               if page["route"] == route.replace("/zh-hant/", "/zh-hans/", 1))
                self.assertEqual(derived["derivedFrom"]["route"], route)
            derived = next(page for page in manifest['pages'] if page['route'] == '/zh-hans/stories/the-egg/')
            self.assertEqual(derived['derivedFrom']['route'], '/zh-hant/stories/the-egg/')
            for prefix, subtitle in (('', 'The Egg'), ('zh-hant/', '蛋'), ('zh-hans/', '蛋')):
                story = (output / prefix / 'stories/the-egg/index.html').read_text(encoding='utf-8')
                self.assertIn('<ruby class="hanri-title">卵<rt>능ˉ</rt></ruby>', story)
                self.assertIn(f'<h2 class="story-subtitle">{subtitle}</h2>', story)
                self.assertIn('2352652016', story)
                self.assertNotIn('2325470030', story)
                self.assertIn('href="/zh-hans/stories/the-egg/"', story)
                self.assertIn('href="/zh-hant/stories/the-egg/"', story)
            simplified_story = (output / 'zh-hans/stories/the-egg/index.html').read_text(encoding='utf-8')
            self.assertIn('荷属福尔摩沙', simplified_story)
            self.assertNotIn('荷屬福爾摩沙', simplified_story)
            self.assertIn('href="/zh-hans/stories/the-egg/"', (output / 'zh-hans/stories/index.html').read_text(encoding='utf-8'))
            for prefix in ("", "/zh-hant", "/zh-hans"):
                for suffix in ("", "the-egg/", "the-north-wind-and-the-sun/"):
                    legacy = prefix + "/read/" + ("stories/" + suffix if suffix else "")
                    canonical = prefix + "/stories/" + suffix
                    redirect = (output / legacy.lstrip("/") / "index.html").read_text(encoding="utf-8")
                    self.assertIn(f'<link rel="canonical" href="{canonical}">', redirect)
                    self.assertIn(f'location.replace("{canonical}" + location.search + location.hash)', redirect)
            introduction = (output / "learn/introduction/index.html").read_text(encoding="utf-8")
            self.assertIn("<title>Introduction to Tangliengim · HokkienLang</title>", introduction)
            self.assertIn("<strong>Tangliengim (TLI)</strong>", introduction)
            self.assertIn('class="lesson-pages"', introduction)
            self.assertNotIn('<article class="imported-content">', introduction)
            self.assertIn("Can you read this?", introduction)
            self.assertNotIn("With and without tone marks", introduction)
            lessons = {slug: (output / f"learn/{slug}/index.html").read_text(encoding="utf-8")
                       for slug in ("vowels", "consonants", "finals", "tones")}
            self.assertIn("<strong>ㄶ</strong> ⟨-nh⟩", lessons["finals"])
            self.assertIn("<b>ㄶ</b> ⟨-nh⟩", lessons["finals"])
            # Silent ㅇ is an initial, so it is taught with the other initials and not in the Vowels lesson.
            self.assertIn("<strong>ㅇ</strong> ∅", lessons["consonants"])
            self.assertNotIn("<strong>ㅇ</strong> ∅", lessons["vowels"])
            self.assertNotIn("Look for ㅇ", lessons["vowels"])
            # Every answer option in Lesson 1 plays a recording when it is chosen.
            practice = introduction.split('aria-labelledby="practice"', 1)[1]
            options = re.findall(r'<input type="radio"[^>]*>', practice)
            self.assertEqual(len(options), 9)
            for option in options:
                self.assertIn("data-tli-audio=", option)
            # The old Introduction and Tone sandhi anchors forward to the lessons the pages moved to.
            for slug, anchor, destination in (("introduction", "basic-vowels", "/learn/vowels/"),
                                              ("introduction", "tones", "/learn/tones/"),
                                              ("tone-sandhi", "tone-patterns", "/learn/tone-sandhi/patterns/")):
                page = (output / f"learn/{slug}/index.html").read_text(encoding="utf-8")
                moved = json.loads(html.unescape(re.search(r'data-moved-anchors="([^"]+)"', page)[1]))
                self.assertEqual(moved[anchor], destination)
                target = (output / destination.strip("/") / "index.html").read_text(encoding="utf-8")
                self.assertIn(f'id="{anchor}"', target)
            # Lessons do not send the reader elsewhere mid-page: only the IME and, in Appendix B, the first lesson are linked.
            inline = {path.name.removesuffix(".lesson.html"): re.findall(r'<a [^>]*href="([^"]+)"', path.read_text(encoding="utf-8"))
                      for path in (ROOT / "content/guides").glob("*.lesson.html")}
            self.assertEqual({slug: links for slug, links in inline.items() if links},
                             {"typing": ["/ime/"], "spelling": ["/learn/introduction/"]})
            null_row = lessons["vowels"].split("<strong>ㅡ</strong>", 1)[1].split('<div class="letter">', 1)[0]
            self.assertIn('class="lesson-ruby silent">飯<span class="lesson-rt">븡ˉ</span>', null_row)
            self.assertNotIn("data-tli-audio", null_row)
            self.assertNotIn("Listen", null_row)
            compounds = "".join(lessons["vowels"].split(f'aria-labelledby="{anchor}"', 1)[1].split("</section>", 1)[0]
                                for anchor in ("compound-vowels", "more-compound-vowels"))
            self.assertEqual(re.findall(r'<h3>(.*?)</h3>', compounds),
                             ["Add a short stroke", "Start with ㅏ", "Start with ㅑ", "Start with ㅗ", "Start with ㅜ", "ᅟힻ and ㅢ"])
            self.assertEqual(compounds.count('class="parts"'), 13)
            search = json.loads((output / "public/data/site-search-index.json").read_text(encoding="utf-8"))
            results = {row["title"]: row["url"] for row in search["languages"]["en"]}
            self.assertEqual(results["5.2 Tones change in phrases"], "/learn/tones/#tone-sandhi")
            self.assertEqual(results["2.1 Basic vowels"], "/learn/vowels/#basic-vowels")
            self.assertEqual(results["8.2 Taipei and Singapore patterns"], "/learn/tone-sandhi/patterns/#tone-patterns")
            self.assertEqual(results["9.1 The TLI keyboard"], "/learn/typing/#the-tli-keyboard")
            self.assertEqual(results["C.1 Letters that change"], "/learn/romanisation/#letters")
            self.assertEqual(results["A.1 Initials"], "/learn/letter-order/#letter-order")
            for lang, key in (("zh-Hant", "2.1 基本母音"), ("zh-Hans", "2.1 基本元音")):
                localized = {row["title"]: row["url"] for row in search["languages"][lang]}
                self.assertEqual(localized[key], f"/{lang.lower()}/learn/vowels/#basic-vowels")
            for slug, number, count in (("introduction", 1, 3), ("vowels", 2, 5), ("consonants", 3, 5), ("finals", 4, 6),
                                        ("tones", 5, 5), ("tone-sandhi", 6, 5), ("tone-sandhi-spaces", 7, 7),
                                        ("tone-sandhi-patterns", 8, 5), ("typing", 9, 3),
                                        ("letter-order", "A", 3), ("spelling", "B", 4), ("romanisation", "C", 7)):
                for prefix in ("", "zh-hant/", "zh-hans/"):
                    source = ROOT / f"content/{prefix}guides/{slug}.json"
                    guide = json.loads(source.read_text(encoding="utf-8"))
                    self.assertEqual(guide["number"], number)
                    self.assertTrue(guide.get("lesson"))
                    if prefix:
                        translated = (ROOT / guide["lesson"]).read_text(encoding="utf-8")
                        original = (ROOT / f"content/guides/{slug}.lesson.html").read_text(encoding="utf-8")
                        for pattern in (r'<rt>(.*?)</rt>', r'(?:data-(?:listen|reading|id|sound)|aria-labelledby)="([^"]+)"'):
                            self.assertEqual(re.findall(pattern, translated), re.findall(pattern, original), source)
                        for heading in re.findall(r'<h[123] id="[^"]+" tabindex="-1">([^<]+)', translated):
                            self.assertRegex(heading, "[一-鿿]", source)
                    route = base_route(guide["route"]).strip("/")
                    markup = (output / f"{prefix}{route}/index.html").read_text(encoding="utf-8")
                    if slug == "spelling":
                        self.assertNotIn('id="letter-order"', markup)
                        self.assertIn(f'&quot;letter-order&quot;: &quot;/{prefix}learn/letter-order/&quot;', markup)
                    if slug == "vowels":
                        for base, result in zip("ㅏㅓㅔㅗㅜ", "ㅑㅕㅖㅛㅠ"):
                            self.assertIn(f'class="parts">{base} → </span><strong>{result}</strong>', markup)
                            self.assertNotIn(f"ㅣ + {base}", markup)
                        self.assertIn('ㅗ + ㅣ → </span><strong>ㅚ</strong>', markup)
                    if prefix and slug == "introduction":
                        self.assertIn("下一課" if prefix == "zh-hant/" else "下一课", markup)
                    # A lesson stays short: at most six pages, or seven for Lesson 7 and its practice.
                    if isinstance(number, int):
                        self.assertLessEqual(count, 7 if slug == "tone-sandhi-spaces" else 6, slug)
                    menu = markup.split('id="book-menu"', 1)[1].split("</nav>", 1)[0]
                    pages = re.findall(r'<section class="lesson-page" aria-labelledby="([^"]+)" data-number="([^"]+)"', markup)
                    self.assertEqual(re.findall(r'href="#([^"]+)"><span>([^<]+)</span>', menu), pages)
                    start = int(isinstance(number, str))
                    expected = [f"{number}.{i}" for i in range(start, count + start)]
                    self.assertEqual([n for _, n in pages], expected)
                    self.assertEqual(re.findall(r'class="section-number">([^<]+)', markup), expected)
                    self.assertEqual('id="turns"' in markup, not start)
                    self.assertNotIn("data-listen=", markup)
                    clips = re.findall(r'data-tli-audio(?:-singapore)?="([^"]+)"', markup)
                    if slug == "letter-order":
                        self.assertIn("ㅏ ⟨a⟩", markup)
                        self.assertIn("<b>ㄶ</b> -nh", markup)
                        self.assertNotIn("</b> ⟨", markup)
                        self.assertEqual(markup.count('class="alphabet"'), 3)
                        self.assertEqual(len(re.findall(r'<button type="button" data-(?:tli-audio|clip)=', markup)), 50)
                        self.assertIn('<span><b>ㅡ</b> ∅</span>', markup)
                    if not slug.startswith("tone-sandhi"):
                        self.assertTrue(clips)
                    for encoded in clips:
                        segments = json.loads(html.unescape(encoded))
                        self.assertTrue(segments)
                        for segment in segments:
                            self.assertTrue((ROOT / segment["file"].lstrip("/")).is_file(), segment)
                    for clip in re.findall(r'data-clip="([^"]+)"', markup):
                        self.assertTrue((ROOT / clip[1:]).is_file(), clip)


if __name__ == "__main__":
    unittest.main()
