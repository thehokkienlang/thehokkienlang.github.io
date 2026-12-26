// Singapore dollars and New Taiwan dollars, as simplified drawings: the colours, sizes and themes are recognisable, but
// they are game money, not copies of the real designs. Notes are drawn 150 wide, and coins 64.
const PASAR_MONEY = (() => {
  "use strict";
  const rect = (x, y, w, h, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
  const oval = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
  const line = (d, colour, width, more = "") => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
  const each = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
  const text = (x, y, size, value, fill, more = "") => `<text x="${x}" y="${y}" font-family="system-ui, sans-serif" font-size="${size}" font-weight="800" fill="${fill}" ${more}>${value}</text>`;

  // The picture on each note, inside a 60 x 50 space.
  const book = c => `<path d="M30 16Q18 8 4 12V40Q18 36 30 44 42 36 56 40V12Q42 8 30 16z" fill="#fff" stroke="${c}" stroke-width="2.5"/>` + line("M30 16V44M11 20q8-2 13 1M11 27q8-2 13 1M36 21q6-3 13-1M36 28q6-3 13-1", c, 2);
  const garden = c => rect(27, 26, 6, 20, c) + oval(30, 18, 24, 13, c) + oval(18, 24, 13, 9, c) + oval(43, 24, 13, 9, c) + line("M6 46H54", c, 3);
  const runner = c => `<circle cx="37" cy="9" r="6" fill="${c}"/>` + line("M34 17L27 30 38 37 34 48M27 30L14 40M33 19L46 26M32 19L20 22", c, 5);
  const flower = c => each(5, i => `<ellipse cx="30" cy="13" rx="8" ry="12" fill="${c}" transform="rotate(${i * 72} 30 25)"/>`) + `<circle cx="30" cy="25" r="6" fill="#fff3b0"/>`;
  const deer = c => `<path d="M12 28q10-8 26-4l8-10 6 6-7 10 1 16h-5l-3-12H22l-3 12h-5l1-14z" fill="${c}"/>` + line("M46 14l-5-10M46 14l5-11M43 8l-5 0M49 8l5-1", c, 2.5) + each(4, i => `<circle cx="${20 + i * 5}" cy="${27 + i % 2 * 4}" r="1.6" fill="#fff"/>`);
  const pheasant = c => `<path d="M10 20q8-8 14 0 10-2 14 8 12 8 20 6-14 8-28 4-14-2-20-18z" fill="${c}"/><circle cx="13" cy="19" r="1.8" fill="#fff"/><path d="M10 20l-7 2 7 3z" fill="#e0a22e"/>` + line("M26 38v8M31 39v8", c, 2.5);

  const note = (value, unit, place, dark, mid, pale, picture) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 72">${rect(1, 1, 148, 70, pale, `rx="5" stroke="${dark}" stroke-width="2"`)}${rect(1, 1, 44, 70, mid, 'rx="5" opacity=".55"')}${each(6, i => line(`M46 ${10 + i * 11}q26-${8 + i} 52 0t52 0`, mid, 1.4, 'opacity=".55"'))}
    ${oval(23, 38, 16, 20, "#ffffff", 'opacity=".55"')}<circle cx="23" cy="33" r="7.5" fill="${dark}" opacity=".75"/><path d="M10 55q1-13 13-13t13 13z" fill="${dark}" opacity=".75"/><g transform="translate(53 14) scale(.86)">${picture(dark)}</g>${rect(47, 1, 3, 70, "#e9d9a0", 'opacity=".9"')}
    ${text(144, 26, value > 99 ? 20 : 25, value, dark, 'text-anchor="end"')}${text(6, 13, 10, value, dark)}${text(144, 64, 8, place, dark, 'text-anchor="end" letter-spacing=".6"')}${text(144, 38, 8, unit, dark, 'text-anchor="end"')}</svg>`;
  const coin = (value, rim, face, inner = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72"><circle cx="36" cy="37" r="32" fill="#00000033"/><circle cx="36" cy="35" r="32" fill="${rim}" stroke="#7d6a3a" stroke-width="1.5"/><circle cx="36" cy="35" r="24" fill="${face}" stroke="#00000030"/>${inner}${text(36, 45, 28, value, "#4a3c1c", 'text-anchor="middle"')}</svg>`;

  const MONEY = {
    $: { 1: { coin: true, art: coin("1", "#e2bf55", "#d8dcdf") },
      2: { art: note(2, "DOLLARS", "SINGAPORE", "#5b3a86", "#a98bd0", "#ece3f6", book) }, 5: { art: note(5, "DOLLARS", "SINGAPORE", "#1f6b45", "#7dbd95", "#e2f3e6", garden) }, 10: { art: note(10, "DOLLARS", "SINGAPORE", "#a3262e", "#e58d8f", "#fbe5e3", runner) } },
    NT$: { 10: { coin: true, art: coin("10", "#c9ced2", "#e6e9eb") }, 50: { coin: true, art: coin("50", "#cfa43a", "#e8c766") },
      100: { art: note(100, "YUAN", "TAIWAN", "#a5282f", "#e8898a", "#fbe3e1", flower) }, 500: { art: note(500, "YUAN", "TAIWAN", "#6d4a2c", "#c39a72", "#f3e6d6", deer) }, 1000: { art: note(1000, "YUAN", "TAIWAN", "#1f4f86", "#82abd6", "#e1ecf7", pheasant) } },
  };
  const picture = (sign, value) => `data:image/svg+xml,${encodeURIComponent(MONEY[sign][value].art)}`;
  const isCoin = (sign, value) => Boolean(MONEY[sign][value].coin);
  // An amount in the fewest notes and coins.
  function split(sign, amount) {
    const pieces = [];
    for (const value of Object.keys(MONEY[sign]).map(Number).sort((a, b) => b - a)) for (; amount >= value; amount -= value) pieces.push(value);
    return pieces;
  }
  return { picture, isCoin, split };
})();
