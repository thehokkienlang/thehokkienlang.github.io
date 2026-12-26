# Translator spacing, word choice and sentence patterns

**Status:** draft. Haru has given the rules for "is", the 40 commonest words and the sentence patterns.
The spacing rules and the rest of the word list still wait for Haru's review.

When the Translator turns English into Hokkien, it decides each space from the tone groups in Lesson 7.
The rules are in `apps/translate/spacing.js`.

## Why not a list of characters

A character does not say whether it is a noun. 活 is "live", 生活 is both "life" and "to live", and 愛 is
both "love" and "to love". The English sentence usually does say, so the Translator works out the role of
each English word from its neighbours: "my love" is a noun, "I love you" is a verb.

## Rules

| After | Space? | Example |
|---|---|---|
| A noun | Yes | 桌 真懸 |
| A noun, before another noun | No, they are a compound | 咖啡店 |
| A pronoun or a time word | Yes | 今仔日 꽈 買魚 |
| A place name | Yes | 新加坡 真熱 |
| A verb, adjective, adverb, preposition or "my", "this" | No | 食飯, 紅花, 꽌朋友 |
| A verb, adjective or adverb, before "and", "but", "also", "then" and similar | Yes | 𤺪 但是歡喜 |
| A verb or adjective, before "I", "he", "she", "we" or "they" | Yes, unless the verb takes the clause | 若릐 來 꽈 煮, but 릐 希望꽈 來 |
| A syllable after an apostrophe | Yes | 이’에 名 |

Haru's own answers come first: 哪, 攏總 and 已經 take a space, and 總 joins (`FIXED`).

## "Is"

Haru's rules for "is", "am" and "are":

| English | Hokkien |
|---|---|
| The table is tall | 桌 真懸 |
| The table is not tall | 桌 𣍐懸 |
| The door is open | 門 開 |
| The door is not open | 門 無開 |

- "Is" is left out before states that are simply true or not. `STATES` lists them; "open" is Haru's example
  and the others are drafts.
- "Is very tall" has one 真, "is too tall" is 太懸 and "is not very tall" is 𣍐懸. These are drafts.
- 是 stays before a noun (이 是先生, 제 是紅花) and in a question that starts with "is".
- "Is not" is also 無 before the other states that can end or change, such as "closed" or "dead"
  (`CHANGING_STATES`); "not correct" keeps 毋是. These are drafts.

## Word choice

The dictionary often lists several words with one meaning and cannot say which is the everyday one: "house"
gave 大厝 and "people" gave 人格. `apps/translate/word-choices.js` names the word that comes first for about 980
common English words. The draft follows how often each word appears in the songs and stories, then was
corrected by hand. Haru has checked the 40 commonest words, 懸 for "tall" and 開 for "open". The rest wait
until the Translator handles whole sentences better.

The chosen reading is kept too: "up" is 上 쥴ˉ, though 上 on its own reads 셩ˉ. 會使 ("can") is not in the
dictionary, so its characters supply the reading. "The" and "a" have no Hokkien word and are left out.

For other words, an entry whose first meaning matches comes before one that lists it later or is a long
compound. "Dogs", "eats", "called" and "went" use the entry for the plain word, and "blow" finds "to blow".

This affects only English to Hokkien. It does not change the dictionary or the IME.

## Sentence patterns

`apps/translate/patterns.js` puts the English words into Hokkien order before they are translated. Haru
reviewed these patterns with 60 example sentences, which are in `tests/check_translate_spacing.cjs`.

| Pattern | English | Hokkien |
|---|---|---|
| Doing it now | I am eating rice | 꽈 咧食飯 |
| No, don't, didn't | I have no money; he did not come; I don't know | 꽈 無錢; 이 無來; 꽈 毋知 |
| Past | I bought a book | 꽈 買冊’ᄅᆤ |
| "Have" done | I have bought a book | 꽈 買’ᄅᆤ 冊 |
| Yes-or-no question | do you like coffee? are you tired? is the door open? | 릐 噉佮意咖啡? 릐 噉會𤺪? 門 噉有開? |
| When, where, what | when do you go home? where do you live? | 릐 底時 轉厝? 릐 蹛底位? |
| Time and place | I work today; I eat at home | 꽈 今仔日 做工; 꽈 佇厝內 食飯 |
| Belonging | his name; my friend's house | 이’에 名; 꽌朋友’에 厝 |
| Comparing | he is taller than me | 이 比꽈 較懸 |
| Counting | I have two dogs; three books; four friends | 꽈 有兩隻狗; 三本冊; 四个朋友 |
| Telling someone not to | don't go | 毋通去 |
| Can't: something stops you | I can't go | 꽈 𣍐當去 |
| Can't: a skill | I can't swim | 꽈 𣍐曉泅水 |
| Can't: "you", so not allowed | you can't eat meat | 릐 𣍐使食肉 |
| Won't | he won't come; it won't rain | 이 𣍐來; 𣍐落雨 |
| "When" that is not a question, said first | I am happy when you come | 릐 來’에 時陣 꽈 真歡喜 |
| This and that | this book; that shirt | 這本冊; 彼領衫 |

Counting words, also after "this" and "that". Haru ticked each example with its "also for" list:

| Word | Used for |
|---|---|
| 隻 | animals, boats |
| 本 | books |
| 个 | people |
| 台 | cars, trains, bicycles, computers, televisions, phones |
| 支 | umbrellas, pens, knives, keys |
| 條 | songs, roads, rivers, snakes, ropes |
| 尾 | fish |
| 領 | shirts, coats, trousers |
| 雙 | pairs of shoes, socks, chopsticks |
| 粒 | eggs, balls, stones, stars, apples, oranges |
| 蕊 | flowers |
| 欉 | trees |
| 杯 | cups of tea, coffee, water, beer, wine |
| 間 | houses, shops, schools, rooms; read 곙ˆ here, not 간ˆ (Haru) |
| 張 | tables, chairs, beds, photos, tickets, letters |
| 座 | mountains |

These follow from the patterns, but Haru has not reviewed them:

- 猶未 for "have not … yet", 噉有 for "did you …", 噉有咧 for "is she …-ing" and 無咧 for "is not …-ing".
- 噉食’ᄅᆤ for "have you eaten", 欲 for "is going to", and 佇 without 是 for "he is at home" and "where is he".
- 噉會 before every quality, and 인’에 for "their".
- ’ᄅᆤ is added to a past action only when it has an object that is not a pronoun, or in "went home".
- 噉 before 𣍐 or 無 for "can't you …", "won't you …" and "don't you …", and "speak" as a skill.
- "A cup of" and "a pair of" as 一杯 and 一雙. Other things keep the bare number.
- 煮食 for "cook" and 唱歌 for "sing" whenever nothing follows them, and no word for "to" in "like to eat".
- "Every day" is 每日 and "want to" is 欲, from Haru's examples.

- No word for "to" after a quality, as in "good to eat", and 會寒 for "will be cold".

Haru's rule for "it": Hokkien has no word for an "it" that stands for nothing, as in "it is raining", "it is
cold today", "it is late" or "it is hard to …", so it is left out. An "it" that means a thing stays, still in English.
"It is cold" is always taken as the weather.

Digits before something counted work like the words: "2 dogs" is 兩隻狗. Above ten the digits stay: 12 粒卵.

"Our", "these" and "those" are not covered yet.

## Evidence

- **Songs:** where the dictionary meaning is clearly a noun, 80% of words are followed by a space; where it
  clearly is not, 13% are. A noun before a non-noun has a space 90% of the time, a non-noun before a noun
  9%, and a noun before a noun 56%.
- **English roles:** on hand-labelled English that was not used to write the rules (Brown corpus), words
  that can be a noun or something else get the right role 90% of the time, against 82% when the sentence is
  ignored.

These figures do not measure the spacing of whole translations. Haru's review of sentences is for that.

## Limits

- Some English is ambiguous without more context ("dogs dream").
- Words that depend on the sentence ("light" as 光 or 輕) get one choice for now.
- Only English to Hokkien uses these rules. Hokkien that someone types keeps its own spaces.

`apps/translate/word-roles.js` lists the possible roles of the dictionary's English words. Rebuild it with
`tools/build_translator_word_roles.py` after adding many entries.
