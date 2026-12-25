# Translator spacing

**Status:** draft rules, waiting for Haru's review.

When the Translator turns English into Hokkien, it decides each space from the tone groups in Lesson 7.
The rules are in `apps/translate/spacing.js`.

## Why not a list of characters

A character does not say whether it is a noun. 活 is "live", 生活 is both "life" and "to live", and 愛 is
both "love" and "to love". The English sentence usually does say, so the Translator works out the role of
each English word from its neighbours: "my love" is a noun, "I love you" is a verb.

## Rules

| After | Space? | Example |
|---|---|---|
| A noun | Yes | 桌 真高 |
| A noun, before another noun | No, they are a compound | 咖啡店 |
| A pronoun or a time word | Yes | 今日 꽈 買魚 |
| A place name | Yes | 新加坡 真熱 |
| A verb, adjective, adverb, preposition or "my", "this" | No | 食飯, 紅花, 꽌朋 |
| A verb, adjective or adverb, before "and", "but", "also", "then" and similar | Yes | 𤺪 但快 |
| A verb or adjective, before "I", "he", "she", "we" or "they" | Yes, unless the verb takes the clause | 若릐 來 꽈 煮, but 릐 但願꽈 來 |
| A syllable after an apostrophe | Yes | 이’에 名 |

Haru's own answers come first: 哪 and 攏總 take a space, and 總 joins (`FIXED`).

## "Is"

Before a quality, "is", "am" and "are" are 真, not 是 (Haru): "the table is tall" is 桌 真高.

- "Is very tall" has one 真, and "is too tall" is 太高.
- 是 stays before a noun (이 是先生, 제 是紅花), in a question that starts with "is", and before states that are
  simply true or not, such as "dead", "open" or "correct" (`STATES`). Haru has not yet confirmed the states.
- "Is not tall" still gives 毋是高. It needs its own rule.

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
- Word choice is separate: "house" still gives 大厝.
- Only English to Hokkien uses these rules. Hokkien that someone types keeps its own spaces.

`apps/translate/word-roles.js` lists the possible roles of the dictionary's English words. Rebuild it with
`tools/build_translator_word_roles.py` after adding many entries.
