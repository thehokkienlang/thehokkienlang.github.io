(function (root) {
  'use strict';
  function fold(value, mapping) {
    return [...String(value || '')].map(char => mapping[char] || char).join('');
  }
  // Where term occurs in value, as {index, length} in value's own characters, or null. Folding
  // as fold() does, and a syllable written without a tone mark in term finds every tone.
  function match(value, term, mapping) {
    let folded = '';
    const starts = [], ends = [];
    let offset = 0;
    for (const char of value) {
      const part = fold(char.toLocaleLowerCase(), mapping);
      for (let i = 0; i < part.length; i++) { starts.push(offset); ends.push(offset + char.length); }
      folded += part;
      offset += char.length;
    }
    const needle = fold(term.toLocaleLowerCase(), mapping);
    if (!needle) return null;
    const found = tonePattern(needle).exec(folded);
    return found ? {index: starts[found.index], length: ends[found.index + found[0].length - 1] - starts[found.index]} : null;
  }
  // One tone can be written with several characters: the inline mark, the
  // above-syllable mark used in ruby, and the ASCII typing form. Search treats
  // them as the same tone. Keep in step with UPPER in tools/content_harmonisation.py.
  const toneMarkFold = Object.freeze({'`': 'ˋ', 'ˎ': 'ˋ', 'ꞈ': 'ˆ', 'ˏ': 'ˊ', 'ˍ': 'ˉ'});

  // Tone marks after toneMarkFold. Tone 3 has none.
  const TONE_MARKS = 'ˆˋˊˉ';
  const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7FF]/u;
  // A syllable searched without a tone mark finds it with any tone, not only tone 3 (decided
  // 2026-12-16): `당롕임` finds `당ˉ롕임ˆ`, and so does `당ˉ롕임`. A typed mark still finds only
  // that tone. needle is already folded (normalise() or fold()). The pattern lets a tone mark
  // follow each Hangul letter that the needle does not follow with a mark of its own.
  // anchor: '' anywhere, '^' at the start of the text, '^$' the whole text.
  const patterns = new Map();
  function tonePattern(needle, anchor = '') {
    const key = `${anchor}\u0000${needle}`;
    let pattern = patterns.get(key);
    if (pattern) return pattern;
    const chars = [...needle];
    const source = chars.map((char, index) => {
      const escaped = char.replace(/[.*+?^${}()|[\]\\/]/gu, '\\$&');
      const marked = index + 1 < chars.length && TONE_MARKS.includes(chars[index + 1]);
      return HANGUL.test(char) && !marked ? `${escaped}[${TONE_MARKS}]?` : escaped;
    }).join('');
    pattern = new RegExp(anchor ? `^(?:${source})${anchor === '^$' ? '$' : ''}` : source, 'u');
    if (patterns.size > 500) patterns.clear();
    patterns.set(key, pattern);
    return pattern;
  }
  // Whether folded text contains folded needle by that rule. {whole}: is the whole text;
  // {start}: starts the text.
  function contains(text, needle, {whole = false, start = false} = {}) {
    if (!needle) return true;
    return tonePattern(needle, whole ? '^$' : start ? '^' : '').test(text);
  }

  // The one matching rule for every public search box (decided 2026-11-15). Folds case,
  // Lomari diacritics, spaces, hyphens and apostrophes, writes each tone in a single form,
  // and maps Hanri variants to one spelling. Tone marks are kept: a syllable without one
  // finds every tone (`맘` finds `맘ˉ` and `맘ˆ`, `당롕임` finds `당ˉ롕임ˆ`), a syllable
  // with one finds only that tone. Compare with contains(), not String.includes().
  const SEPARATORS = /[\s\-’'‘ʼ]/u;
  function normalise(text, hanriFold) {
    const mapping = hanriFold || {};
    return [...String(text || '').normalize('NFKD').replace(/[̀-ͯ]/gu, '').toLowerCase().normalize('NFC')]
      .filter(char => !SEPARATORS.test(char))
      .map(char => toneMarkFold[char] || mapping[char] || char)
      .join('');
  }

  // The Hanri variant table (Traditional/Simplified and related spellings), shared by every
  // search box. Fetched once per page.
  let hanriFoldRequest = null;
  function loadHanriFold(url) {
    hanriFoldRequest ||= fetch(url || '/public/data/hanri-fold.json', {cache: 'no-cache'})
      .then(response => {
        if (!response.ok) throw new Error(`Hanri fold request failed: ${response.status}`);
        return response.json();
      })
      .then(data => data.hanriFold || {});
    return hanriFoldRequest;
  }
  const api = {fold, match, toneMarkFold, normalise, contains, tonePattern, loadHanriFold};
  if (typeof module !== 'undefined') module.exports = api;
  root.TliSiteSearchVariants = api;
})(typeof window !== 'undefined' ? window : globalThis);
