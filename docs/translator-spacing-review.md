# Translator spacing and word choice

**Status:** draft. Haru has given the rules for "is"; the spacing rules and the word list still wait for
Haru's review.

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

Haru's own answers come first: 哪 and 攏總 take a space, and 總 joins (`FIXED`).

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
