# Learn pages: restructure plan

**Status** — English preview for review. Nothing in this change has been published.

The core course teaches learners to read, hear and type Hokkien in Hangul.
Organise the teaching by Hangul letters, how they combine, and where they appear in a block.
Lomari can clarify a sound. Only the Romanisation appendix groups material by Latin spelling.

The course is a series of **short lessons**, so a learner meets only a few new things at
a time. It runs through the letters, the tones, tone sandhi and typing. After Lesson 9,
learners can try reading a song. Spelling and Romanisation are independent lookups.
Review new wording, groupings, practice items and recordings in [the English review file](learn-review.md).

## What the tone sandhi lesson does

These are the habits every Learn page should share:

1. **A lesson bar**: "Learn Hokkien" back to `/learn/`, and a numbered **Contents** menu.
2. **An opening that starts with something to hear or see**, then a question, and names
   the idea in bold only at the end ("Can you hear its tone change? … This is called
   **tone sandhi**"). It has no preamble or history.
3. **One idea per page**, under a plain title that names a task for the reader:
   "Reading the spaces", "Where do the spaces go?". An `h2` starts a topic and an `h3`
   page carries it on.
4. **The rule comes first**, in one or two sentences in a rule box (`blockquote`), then one
   or two example cards, then one line on what to notice.
5. **Example cards**: ruby text, colour-coded chips with labels (Citation, Sandhi,
   Neutral), an English gloss and a **Listen** button.
6. **Every Hokkien word in the prose can be tapped** to hear it.
7. **Reading comes before writing, and recognising comes before reference.** The full
   tables come near the end.
8. **Links to real songs** where a feature turns up (↗).
9. **Try it yourself**: a last page of exercises that can be checked, with hints.
10. **A Next link** to the next Learn page.
11. **Paging**: Previous/Next, a progress bar, swipes and arrow keys. Each page can be
    linked by its `#id`. Without JavaScript every page shows in order.

## Two layouts

- **Lesson** (paged, as above): Lessons 1 to 9.
- **Reference**: Spelling and Romanisation. It uses the same bar,
  Contents menu, rule boxes, example cards and tap-to-hear, but on **one scrolling page**
  with no paging and no Previous/Next. A reference page is for looking things up: the
  reader jumps to a section, searches with Ctrl+F or links to a section. A practice page is
  optional.

## Lesson size

Each lesson should be short enough to finish in one sitting and hold in your head at once.

- **One topic per lesson**, such as vowels or final consonants, never a whole system.
- **At most six pages**, counting the opening page and the practice page.
- **At most about eight new letters on a page.** A longer group is split across pages.
- **Every lesson ends with its own short practice**: three to five items on that lesson
  only, so the learner checks each step before the next.
- **Keep readers on the page.** Lesson text does not link away unless the reader needs the
  destination to carry on, as with the Hokkien IME in 9.1. Name an earlier lesson in plain
  text; the menus and the paging bar do the linking.
- **Every lesson opens by looking back** to what it builds on ("You can read 김. Now add
  the vowels.").
- **Lessons are grouped into units**, so the nine lessons read as three parts: Reading
  the letters (1–4), Tones (5–8) and Typing (9). The units show on the Learn index, in the
  header's Learn menu and in each lesson's bar.

## Page numbers

The Learn pages are numbered the way a textbook is. Lessons are chapters with plain
numbers, and the reference pages are appendices with letters, so they do not read as the
next steps of the course. Every page or section inside them has a dotted number. A learner
can always see where they are, and anyone can say "see 4.1" or "see A.3".

| Number | Unit | Page | Its pages or sections |
|---|---|---|---|
| **Lesson 1** | Reading the letters | Introduction | 1.0 to 1.2 |
| **Lesson 2** | Reading the letters | Vowels | 2.0 to 2.4 |
| **Lesson 3** | Reading the letters | Consonants | 3.0 to 3.4 |
| **Lesson 4** | Reading the letters | Final consonants | 4.0 to 4.5 |
| **Lesson 5** | Tones | Tones | 5.0 to 5.4 |
| **Lesson 6** | Tones | Reading tone changes | 6.0 to 6.4 |
| **Lesson 7** | Tones | Where the spaces go | 7.0 to 7.6 |
| **Lesson 8** | Tones | Tone patterns | 8.0 to 8.4 |
| **Lesson 9** | Typing | Typing TLI | 9.0 to 9.2 |
| **Appendix A** | Reference | Spelling | A.1 to A.5 (A.6 if the optional check is added) |
| **Appendix B** | Reference | Romanisation | B.1 to B.7 |

Lesson 7 has seven pages because it keeps the tone sandhi lesson's five-question practice
and its worked examples together. It is the one exception to the six-page limit.

The rules:

- **Lesson numbers follow the Learn index**, top to bottom: the order to read them in.
- **Appendices take letters**, A and B, as they do at the back of a book. They are for
  looking things up and have no reading order. Adding a lesson never changes their
  letters, and adding an appendix (C) never changes a lesson number.
- **Units only group lessons; they are not numbered.** Lesson numbers run straight on from
  one unit to the next (5, then 6), so the learner never needs two numbers to find a page.
- **Typing is Lesson 9, part of the main course.** Readers who know POJ or Tâi-lô can
  consult Appendix B at any point.

- **`.0` is the opening page** of a lesson: the question before the first rule. Appendices
  have no `.0`; their opening lines sit above A.1 or B.1.
- **One level only.** A lesson's pages are numbered straight through (2.1, 2.2, 2.3…),
  even where an `h3` page carries on the `h2` topic before it. Inside a page, exercises
  stay "Question 1 of 5" and headings such as "Listen for 去" have no number.
- **Numbers are the same in every language.** 2.3 is 2.3 and A.3 is A.3 in English,
  zh-Hant and zh-Hans. The word "Appendix" is translated (附錄, 附录); the letter is not.
- **Links do not use numbers.** Anchors stay as word ids (`#reading`, `#endings`), so a
  renumbering never breaks a link. A new lesson goes at the end of its unit, and the
  lessons after it move down one. Add new pages at the end of
  a lesson where the teaching allows it.

Where the learner sees them:

- **Learn index**: the unit headings, then "Lesson 1" to "Lesson 9" and "Appendix A",
  "Appendix B" on the entries.
- **Learn menu** in the header: a small unit heading over each unit's lessons, each lesson
  with its number, then a Reference heading over Appendices A and B.
- **Lesson bar**: "Learn Hokkien · Tones · Lesson 6", or "Learn Hokkien · Appendix A".
- **Contents menu**: each page listed with its full number, replacing today's "01", "02".
- **Above each page title**: a small number label, "2.3", with the title below it. The
  number comes out of the title itself, so "1. Reading the spaces" becomes "2.1" over
  "Reading the spaces".
- **Page counter**: "2.3 · Page 3 of 4" on lesson pages, and "1.0 · Start" on the opening
  page in place of "Introduction".
- **Next links**: "Next: Lesson 2, Vowels".
- **Appendix sections**: the number (A.1, A.2…) in front of each section heading and in
  the Contents menu.

## Page plans

### Unit: Reading the letters (Lessons 1 to 4), and Lesson 5 Tones

Lesson 5 opens the Tones unit, but it was split from the same Introduction page, so its
plan stays here.

Today the Introduction is one long imported WordPress page, and the local preview makes it
one lesson of twelve pages (1.0 to 1.11). This plan splits it into five lessons. The pages
keep their content, word ids and review wording; only the lesson they belong to changes.

**Vowels come before consonants.** A block always has a vowel, and the consonant
recordings are said with ㅏ, so a learner who knows ㅏ first can hear each consonant
clearly. Silent ㅇ stays with the other initials in 3.3: it holds the initial position, so
teaching it in the Vowels lesson would bring a consonant letter into a lesson about vowels.

#### Lesson 1 · Introduction (`/learn/introduction/`)

| Code | Page | Taken from |
|---|---|---|
| 1.0 | **Can you read this?** The greeting 릐 好 and what Hanri and Hangul each do. The promise becomes "By the end of Lesson 5 you'll be able to read each block in this greeting." | Preview 1.0, with that one sentence changed. |
| 1.1 | **One block, one syllable** | Preview 1.1. |
| 1.2 | **Try it yourself** | New: three items on block positions only, such as which block combines ㄱ + ㅣ + ㅁ, and which letter is the final in 빻. |

#### Lesson 2 · Vowels (`/learn/vowels/`)

| Code | Page | Taken from |
|---|---|---|
| 2.0 | **Every block has a vowel** | New opening: 김, 장 and 빻 from 1.1 with their vowels picked out. |
| 2.1 | **Basic vowels** and the null vowel ㅡ (븡, no audio) | Preview 1.4. |
| 2.2 | **Vowel shapes and combinations** | Compare ㅏ → ㅑ, ㅓ → ㅕ, ㅔ → ㅖ, ㅗ → ㅛ and ㅜ → ㅠ by stroke shape, then combine letters starting with ㅏ or ㅑ. |
| 2.3 | **Vowels that start with ㅗ or ㅜ**, then ᅟힻ and ㅢ | Preview 1.5, its ㅗ and ㅜ groups and the last two rows. |
| 2.4 | **Try it yourself** | New: vowels only, such as which letter is ㅏ + ㅣ, and which vowel you heard. |

#### Lesson 3 · Consonants (`/learn/consonants/`)

| Code | Page | Taken from |
|---|---|---|
| 3.0 | **Hear the puff of air** | New opening: one breathy pair from 3.1, with Listen buttons. |
| 3.1 | **Consonants in pairs**: ㄱ/ㅋ, ㄷ/ㅌ, ㅂ/ㅍ, ㅈ/ㅊ | Preview 1.2. |
| 3.2 | **Voiced consonants**: ㄲ ㄸ ㅃ | Preview 1.3, first group, with footnote ². |
| 3.3 | **The other initials**: ㄴ ㅁ ㆁ, ㄹ ㅅ ㅎ, then silent ㅇ and ㅉ in loanwords | The rest of preview 1.3, with footnote ¹. |
| 3.4 | **Try it yourself** | New: initials only, such as which letter is the breathy partner of ㄱ. |

#### Lesson 4 · Final consonants (`/learn/finals/`)

| Code | Page | Taken from |
|---|---|---|
| 4.0 | **How does a block end?** | New opening: 김 and 빻 from 1.1, whose finals sound different. |
| 4.1 | **Short endings**: ㄱ ㄷ ㅂ ㅎ | Preview 1.6. These are the "checked" syllables that 8.2 relies on. |
| 4.2 | **Nasal endings**: ㄴ ㅁ ㅇ, and ㄶ ⟨-nh⟩ (no audio) | Preview 1.6, with footnote ⁴. |
| 4.3 | **Nasal vowels**: ㄹ and ㅀ | Preview 1.6, with footnote ³. |
| 4.4 | **All the letters** | Preview 1.10: the full chart, a review of Lessons 2 to 4. |
| 4.5 | **Try it yourself** | New: finals only, and one item that reads a whole block. |

#### Lesson 5 · Tones (`/learn/tones/`)

| Code | Page | Taken from |
|---|---|---|
| 5.0 | **Same block, five meanings** | New opening: 덩 in two tones from 5.1, with Listen buttons. |
| 5.1 | **The five tones** | Preview 1.7. |
| 5.2 | **Tones change in phrases** | Preview 1.8 (東 / 東方). |
| 5.3 | **Everyday phrases** | Preview 1.9. It returns to the greeting from 1.0: "Now you can read it." |
| 5.4 | **Try it yourself** | New: which tone you heard among the 덩 recordings, and what 食飽’쀄? means. |

Unchanged from the preview: Typing is Lesson 9, Romanisation is Appendix B, the Spelling
stub and WordPress contents list are dropped, and "With and without tone marks" stays
archived in [history](history/learn-tone-marks.md).

**Audio.** Use TLI syllables and dictionary audio. ㅉ plays the TLI recording 짜1, which
replaced the Wikipedia IPA clip once it was recorded. Keep the original TLI recording for ㅏㅀ. Use the
recorded loanword vowel ᅟힻ. Leave the listed unrecorded Spelling variants as text.

### Unit: Tones, continued (Lessons 6 to 8)

The tone sandhi lesson's thirteen pages become three lessons. Its text, examples and
recordings stay as they are; each lesson gets an opening page and a practice page.

#### Lesson 6 · Reading tone changes (`/learn/tone-sandhi/`)

It keeps the current address, which songs and other pages already link to.

| Code | Page | Taken from |
|---|---|---|
| 6.0 | **Tone sandhi in Hokkien** | Current 2.0, the 人 opening. |
| 6.1 | **Reading the spaces** | Current 2.1. |
| 6.2 | **Reading the apostrophe** | Current 2.2. |
| 6.3 | **Object pronouns** | Current 2.3. |
| 6.4 | **Try it yourself** | New: reading only, such as which syllable keeps its citation tone in an example you hear. |

#### Lesson 7 · Where the spaces go (`/learn/tone-sandhi/spaces/`)

| Code | Page | Taken from |
|---|---|---|
| 7.0 | **Why do these three characters need a space?** | The 桌 真懸 example and question that open current 2.4. |
| 7.1 | **Where do the spaces go?** and the rule of thumb | The rest of current 2.4. |
| 7.2 | **Inside a word or name** | Current 2.5. |
| 7.3 | **Why the ending matters** | Current 2.6. |
| 7.4 | **Follow 影 and 印** | Current 2.7. |
| 7.5 | **N and X examples** | Current 2.8. |
| 7.6 | **Try it yourself** | The current five spacing questions (2.12), unchanged. |

#### Lesson 8 · Tone patterns (`/learn/tone-sandhi/patterns/`)

| Code | Page | Taken from |
|---|---|---|
| 8.0 | **One book, two ways** | The 一本冊 Taipei and Singapore readings from current 2.10, moved up as the opening. |
| 8.1 | **The five tones** | Current 2.9, with one line saying the reader met them in 5.1. The table stays, because 8.2 and 8.3 need it. |
| 8.2 | **Taipei and Singapore patterns** | Current 2.10. |
| 8.3 | **Following the tone changes** | Current 2.11, the diagram. |
| 8.4 | **Try it yourself** | New: which tone a syllable changes to, in the reader's own pattern. |

### Unit: Typing (Lesson 9)

#### Lesson 9 · Typing TLI (`/learn/typing/`)

Teach typing through the same Hangul blocks introduced in 1.1. Use English keyboard
labels only to locate the keys. The pages on the standard Korean and Old Hangul keyboards
(once 9.2 and 9.3) were removed, with their keyboard image and shorthand.

| Code | Page | What learners do |
|---|---|---|
| 9.0 | **How do you type 김?** | Listen to 김 and identify which letter comes first. |
| 9.1 | **The TLI keyboard** | Follow ㄱ → 기 → 김. Find the letters with the IME keyboard guide. |
| 9.2 | **Try it yourself** | Build 김, 장 and 빻 with on-screen keys or a physical keyboard. Check the block, get a hint and retry. |

Use the shared Hokkien IME composer for practice. Without JavaScript, display all
three tasks with expandable answers. The final link leads to Songs.

### Appendix A · Spelling (`/learn/spelling/`): reference layout, lower priority

The page is prescriptive, so it keeps the reference layout. Each section is the question a
writer asks, with the rule in a box first and the table after it.

| Code | Section | Taken from |
|---|---|---|
| – | Opening, above A.1 | The who-for line and the paragraph on the standard variety. |
| A.1 | **Which vowel do I write?** (regional pronunciations) | The three correspondence tables, in matching columns. Each gets one rule sentence, for example "write ㅞ in 粿, 月, 未 even where you say ㅔ". |
| A.2 | **No ㄹ after ㄴ, ㅁ, ㆁ** | Section 2. |
| A.3 | **Foreign sounds** | The six `h4` subsections combined into **one table**: foreign sound, how TLI writes it, example and source word (sir, radio, zip, gym, video and live, free and face). |
| A.4 | **嚉 or 對?** | Section 4, with the two tests moved into the rule box at the top and the table after them. |
| A.5 | **Letter order** | New home for the alphabetical order and the order of finals, for sorting and the dictionary. 4.4 shows the same order for learners and links here. |
| A.6 | (Optional) **Check yourself: 嚉 or 對** | New, low priority. |

Examples can be tapped where recordings exist. Regional pronunciations without a recording
stay as text only.

### Appendix B · Romanisation (`/learn/romanisation/`)

Use one searchable scrolling page. Explain who the comparison is for above B.1.
Keep the three spellings of 대완 together in B.4. Readers can jump to the letter lessons
(2 to 4) from B.6. The optional check stays at the end.

| Code | Section | Material |
|---|---|---|
| B.1 | **Letters that change** | Table 1. A callout shows the trap: POJ *j* is Lomari *r* (ㄸ), POJ *ch* is Lomari *j* (ㅈ), and POJ *chh* is Lomari *ch* (ㅊ). |
| B.2 | **y and w at the start** | Table 2 and its footnote. |
| B.3 | **Five tones, not seven** | Table 3, read from the reader's side ("if POJ says tone 5, TLI says ④"), with the 덩 recordings. A callout on tone marks that look the same: POJ â is tone 5 but TLI â is High ①, and POJ á and à are likewise not TLI á and à. Only ā means the same tone in both. |
| B.4 | **Write the tone you say** | The paragraph on sandhi forms, the hyphen rule and the 대완 example. |
| B.5 | **Where the tone mark goes** | a → e → o → u → i → n → m, with examples from the page. |
| B.6 | **From Lomari to Hangul** | New: a short Lomari-to-Hangul chart for initials, vowels and finals, taken from the letter tables. |
| B.7 | **Check your understanding** | New. Candidate items come from the page's own tables: rewrite a POJ spelling in Lomari, and give the TLI tone of a POJ tone. |

### Learn index and path

- **Reading the letters**: Lesson 1 Introduction → 2 Vowels → 3 Consonants → 4 Final
  consonants.
- **Tones**: Lesson 5 Tones → 6 Reading tone changes → 7 Where the spaces go → 8 Tone
  patterns.
- **Typing**: Lesson 9 Typing TLI → Songs.
- **Reference**: Appendix A Spelling and Appendix B Romanisation. Both return to all Learn
  pages.
- Each lesson's Next link goes to the next lesson, across units (4 → 5, 8 → 9).
- Keep the same order in the Learn menu, index and `LEARN_PATH`. In the Learn menu, show
  the units with their lessons under them, so nine lessons do not make one long list.
- **Old links keep working.** Each page keeps its word id when it moves to a new lesson.
  The old page forwards a moved anchor to its new lesson: `/learn/introduction/#basic-vowels`
  goes to `/learn/vowels/#basic-vowels`, and `/learn/tone-sandhi/#tone-patterns` to
  `/learn/tone-sandhi/patterns/#tone-patterns`. Links inside the site are updated to point
  straight at the new pages.
- The Traditional and Simplified Chinese editions follow the same nine lessons and two
  appendices. Lesson 9 leads to Songs. Old links stay in the reader’s chosen language.

## Shared build work

1. **Shared shell.** Split `tone-sandhi-lesson.{css,js}` into:
   - `learn-lesson.{css,js}`, holding the bar, the Contents menu, paging, swipes and keys,
     example cards, chips, tap-to-hear, Listen buttons and the exercise frame (check,
     hint, progress, next);
   - `tone-sandhi-lesson.js`, keeping only what Lessons 7 and 8 need of their own: the drag-a-gap
     exercise (7), and the diagram hit areas and pattern toggle (8).
2. **Guide JSON.** Keep `"lesson"`. Add `"layout": "paged" | "reference"` and the page's
   `"number"` (1 to 9 for lessons, A or B for appendices), the lesson's `"unit"`, and
   `"movedAnchors"`, the word ids that moved to another lesson and where they went. `lesson_template()` loads the shared files, plus the
   lesson's own script if it has one.
3. **Numbers drawn by the build, not typed by hand.** The lesson file keeps plain titles
   ("Reading the spaces") and word ids. The build numbers each `.lesson-page` in order
   from the guide's `"number"` (`.0` for the opening page in a lesson). It writes the number
   label above each title, the numbers into the Contents menu and the number into the
   lesson bar. Adding or moving a page then renumbers everything at once, and no number can
   be out of step with its page. The script reads each page's number from the markup for the
   counter. The Learn index and Next links take the number from the guide JSON, and the
   build checks that the guide numbers match the Learn index order.
4. **Audio resolved when the site is built.** `tone-sandhi-lesson.js` keeps hand-written
   maps (`stems`, `plain`, `syllableIds`), and every new lesson would need its own. Instead,
   the build turns ruby readings and `data-listen` attributes into `data-tli-audio`
   segments from the dictionary and `public/audio/`, as `[[tli-listen]]` already does. A
   missing recording then fails the build instead of playing silence, and playback follows
   the Taipei/Singapore preference. The lesson's own recordings in
   `assets/audio/tone-sandhi/` stay as they are. Tone sandhi moves onto this only if its
   playback stays identical.
5. **Exercise types.** Add a multiple-choice type for Lessons 1 to 6, Lesson 8 and Romanisation,
   beside the existing drag-a-gap type. Typing adds block entry using `typing-lesson.js` and `shared/web-hangul-ime.js`.
6. **Interface text.** Previous, Next, "Page n of m", "Start", "Lesson", Check answer, Listen and the error
   messages come from a strings table chosen by the page's language.
7. **Tests and checks**:
   - Generalise the Contents-menu-matches-pages test in `tests/test_site_languages.py` to
     every lesson.
   - Update the Introduction test that reads `<article class="imported-content">`.
   - Add a test that every lesson's audio resolves.
   - Add a test that lesson numbers and appendix letters are unique and run with no gaps
     (1 to 9; A, B), that the dotted numbers inside each page run in order, and that they
     are the same in all three languages for the same page.
   - Add a test that no lesson has more pages than the size limit allows, and that every
     moved anchor forwards to a page that has that id.
   - Update the file list in `tools/check_release.py`.
8. **Search.** The build already indexes `.lesson-pages`. The reference layout uses the same
   wrapper, so it is indexed the same way. Search results show the number, for example
   "2.1 Basic vowels".

## Chinese pages

Each guide has its own lesson file under `content/zh-hant/guides/` and
`content/zh-hans/guides/`. The guide JSON points to this file and retains the original
WordPress body where one exists. The imported text remains available for comparison.

Use 母音、子音 and 注音 in Traditional Chinese, and 元音、辅音 and 拼音 in Simplified
Chinese. Preserve Hokkien Hanri, Hangul, Lomari, tone marks and song titles in both.
Mark plain Hokkien examples within Chinese tone lessons with `lang="nan"` so that
Chinese explanations such as 本調 do not trigger Hokkien playback.
Haru reviews both versions before publication.

## Review

- **Structural moves** use existing text word for word. This means splitting into pages,
  reordering, turning tables into cards and merging subsections. These are reviewed as part
  of the page preview.
- **New or reworded text** is listed, item by item, in [the review file](learn-review.md) before it is applied. This covers opening questions, rule
  sentences, letter groupings, the Romanisation callouts and exercise items.
- `learn-improvements-draft.md` is done. Items 1–4 and 6 are on the site, and item 5 is
  superseded by the lesson. It is archived in `docs/history/`.

## Phases

Each phase can be reviewed and pushed on its own. Phases take Roman numerals, so they are
not confused with lesson numbers or appendix letters.

| Phase | Work | Visible change |
|---|---|---|
| I | Shared shell, numbers, units, anchor forwarding and build-time audio | None yet |
| II | Lessons 1 to 5 (EN), split from the Introduction preview: review list → apply → audio | Five letter lessons |
| III | Lessons 6 to 8 (EN), split from the tone sandhi lesson | Three tone sandhi lessons |
| IV | Lesson 9 Typing TLI (EN) | Typing lesson and practice |
| V | Learn index units, numbers and Next links | Learn index |
| VI | Appendix A Spelling and Appendix B Romanisation (EN), reference layout | Spelling, Romanisation |
| VII | Chinese versions of the nine lessons and two appendices | zh-Hant, zh-Hans |

Each phase is previewed in the browser at desktop and mobile widths, in light and dark
mode and with JavaScript off. Then `python -X utf8 tools/check_release.py --changed --quiet`
is run.

## Decisions needed

1. **Vowels before consonants** *(recommended)*, or consonants first as in the preview.
2. **Silent ㅇ with the other initials** *(decided)*: it stays in 3.3, not in the Vowels lesson.
3. **Lesson 7 at seven pages** *(recommended, to keep its practice whole)*, or move N and X
   examples (7.5) into Lesson 8.
4. **New addresses**: `/learn/vowels/`, `/learn/consonants/`, `/learn/finals/`,
   `/learn/tones/`, `/learn/tone-sandhi/spaces/` and `/learn/tone-sandhi/patterns/`.
