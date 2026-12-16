(function (root) {
  'use strict';
  // Song search: one index and one matcher, used by the /songs/ filter and (next) the song-page
  // search box. The index is public/data/song-search-index.json, written by the build; matching
  // follows the shared rule in web-site-search-variants.js.

  let indexRequest = null;
  function loadIndex(url) {
    indexRequest ||= fetch(url || '/public/data/song-search-index.json', {cache: 'no-cache'}).then(response => {
      if (!response.ok) throw new Error(`Song search index request failed: ${response.status}`);
      return response.json();
    });
    return indexRequest;
  }

  const RANK = Object.freeze({all: 0, title: 0, titleStart: 1, titleContains: 2, mandarin: 3, lyrics: 4});

  // index: the parsed song-search-index.json; hanriFold: from TliSiteSearchVariants.loadHanriFold().
  function createMatcher(index, hanriFold) {
    const {normalise, contains} = root.TliSiteSearchVariants;
    const prepared = index.songs.map(song => {
      const lines = song.lines.map(([main, lomari, search, mainHtml]) => ({main, lomari, mainHtml, text: normalise(search, hanriFold)}));
      const titleText = normalise(song.search, hanriFold);
      const mandarinText = normalise(song.mandarinSearch, hanriFold);
      return {song, lines, titleText, mandarinText, text: [titleText, mandarinText, ...lines.map(line => line.text)].join(' ')};
    });
    return {
      // Songs matching `query` (everything when it is empty). Title matches come before lyric
      // matches, closest first: the whole title, then a title that starts with the query, then
      // one that contains it, then the Mandarin title, then lyrics. Songs of equal rank keep index
      // order. Each result gives its `rank`, whether the match is in the Mandarin title only, and
      // the first matching lyric line.
      // `sound` and `mood` (ids, both optional) narrow the songs first; they combine with the query.
      search(query, {sound = '', mood = ''} = {}) {
        const needle = normalise(query, hanriFold);
        const results = [];
        prepared.forEach((item, order) => {
          if (sound && item.song.sound !== sound) return;
          if (mood && !(item.song.moods || []).includes(mood)) return;
          if (needle && !contains(item.text, needle)) return;
          const rank = !needle ? RANK.all
            : contains(item.titleText, needle, {whole: true}) ? RANK.title
              : contains(item.titleText, needle, {start: true}) ? RANK.titleStart
                : contains(item.titleText, needle) ? RANK.titleContains
                  : contains(item.mandarinText, needle) ? RANK.mandarin
                    : RANK.lyrics;
          results.push({
            song: item.song,
            rank,
            order,
            mandarinMatch: Boolean(needle && contains(item.mandarinText, needle) && !contains(item.titleText, needle)),
            lineMatch: needle ? item.lines.find(line => contains(line.text, needle)) || null : null,
          });
        });
        return results.sort((a, b) => a.rank - b.rank || a.order - b.order);
      },
    };
  }

  root.TliSongSearch = {loadIndex, createMatcher};
})(typeof window !== 'undefined' ? window : globalThis);
