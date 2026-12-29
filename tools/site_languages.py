"""Public language routes and shared navigation labels."""

from urllib.parse import urlencode

LANGUAGES = ("en", "zh-Hant", "zh-Hans")
PREFIXES = {"en": "", "zh-Hant": "/zh-hant", "zh-Hans": "/zh-hans"}
LANGUAGE_NAMES = {"en": "English", "zh-Hant": "繁體中文", "zh-Hans": "简体中文"}
LABELS = {
    "en": ("Home", "Learn", "Songs", "Dictionary", "IME", "About", "Introduction", "Spelling", "Tone sandhi", "Romanisation", "The Egg", "Tale of the Lychee Mirror", "Literature", "Stories", "Open IME", "Skip to content", "Learn Tangliengim", "Search", "Translate", "Explore", "Tools", "Type Hokkien (IME)", "Translator", "Invite only",
        "Vowels", "Consonants", "Final consonants", "Tones", "Where the spaces go", "Tone patterns", "Typing TLI", "Jamo letter order", "Game"),
    "zh-Hant": ("主頁", "學習", "歌曲", "詞典", "輸入法", "關於", "使用說明", "拼寫原則", "變調規則", "羅馬字", "卵", "荔鏡記", "文學", "故事", "開啟輸入法", "跳至內容", "學習東寧音", "搜尋", "翻譯", "探索", "工具", "閩南語輸入法", "翻譯器", "僅限受邀",
        "母音", "起始子音", "結尾子音", "五個聲調", "空格的用法", "變調對照表", "輸入東寧音", "字母排序", "遊戲"),
    "zh-Hans": ("主页", "学习", "歌曲", "词典", "输入法", "关于", "使用说明", "拼写规范", "变调规则", "罗马字", "卵", "荔镜记", "文学", "故事", "打开输入法", "跳至内容", "学习东宁音", "搜索", "翻译", "探索", "工具", "闽南语输入法", "翻译器", "仅限受邀",
        "元音", "起始辅音", "结尾辅音", "五个声调", "空格的用法", "变调对照表", "输入东宁音", "字母排序", "游戏"),
}
# Lessons authored locally in each language, outside the WordPress manifest.
NATIVE_LESSONS = ("/learn/vowels/", "/learn/consonants/", "/learn/finals/", "/learn/tones/",
                      "/learn/tone-sandhi/spaces/", "/learn/tone-sandhi/patterns/", "/learn/typing/", "/learn/letter-order/")
LOCAL_PATHS = ("/", "/about/", "/learn/", "/learn/introduction/", "/learn/spelling/", "/learn/tone-sandhi/", "/learn/romanisation/", "/songs/", "/stories/", "/search/") + NATIVE_LESSONS
CHINESE_PAGES = (
    (6645, "zh-Hant", "pages", "home", "/", "主頁"),
    (9433, "zh-Hant", "pages", "about", "/about/", "關於我"),
    (581, "zh-Hant", "guides", "introduction", "/learn/introduction/", "東寧音使用說明"),
    (9613, "zh-Hant", "guides", "spelling", "/learn/spelling/", "東寧音拼寫原則"),
    (8873, "zh-Hant", "guides", "tone-sandhi", "/learn/tone-sandhi/", "閩南語的變調規則"),
    (10853, "zh-Hant", "guides", "romanisation", "/learn/romanisation/", "東寧音羅馬字"),
    (7647, "zh-Hant", "stories", "the-egg", "/stories/the-egg/", "卵"),
    (8952, "zh-Hans", "pages", "home", "/", "主页"),
    (10885, "zh-Hans", "pages", "about", "/about/", "关于我"),
    (3478, "zh-Hans", "guides", "introduction", "/learn/introduction/", "东宁音使用说明"),
    (9635, "zh-Hans", "guides", "spelling", "/learn/spelling/", "东宁音拼写规范"),
    (8935, "zh-Hans", "guides", "tone-sandhi", "/learn/tone-sandhi/", "闽南语的变调规则"),
    (10869, "zh-Hans", "guides", "romanisation", "/learn/romanisation/", "东宁音罗马字"),
)


def language_for_route(route):
    return next((lang for lang, prefix in PREFIXES.items() if prefix and route.startswith(prefix + "/")), "en")


def base_route(route):
    return route[len(PREFIXES[language_for_route(route)]):]


STORY_LANGUAGES = None


def configure_story_languages(records):
    global STORY_LANGUAGES
    STORY_LANGUAGES = {}
    for record in records:
        if record.get('type') == 'stories':
            STORY_LANGUAGES.setdefault(base_route(record['route']), set()).add(record['language'])


def language_url(route, language):
    base = base_route(route)
    if base in LOCAL_PATHS:
        return PREFIXES[language] + base
    if base.startswith('/stories/'):
        if STORY_LANGUAGES is not None and language not in STORY_LANGUAGES.get(base, set()):
            return None
        return PREFIXES[language] + base
    return base + ("?" + urlencode({"lang": language}) if language != "en" else "")


def text(key, language):
    if key == "Typing":
        return "Typing"
    return LABELS[language][LABELS["en"].index(key)]
