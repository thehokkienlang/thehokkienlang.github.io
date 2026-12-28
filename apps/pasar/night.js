// Ningxia Night Market (寧夏夜市) in Taipei, drawn from photographs and squeezed to fit: the street to Shuanglian Station and the
// glowing pillar on the left, stalls under blue tarpaulins along the back, folding tables down the middle of the brick-paved street, pinball
// machines and a cart on the near side, and the red neon name between the trees on the right. The dishes are sold there, but the
// stalls and people are invented. game.js passes in its tools as `t`.
const PASAR_NIGHT = {
  start: { x: 250, y: 720 },
  // What each stall sells, drawn on a dish about 80 wide.
  dishes: (() => {
    const oval = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
    const plate = oval(0, 5, 40, 17, "#c9d2d8") + oval(0, 2, 40, 17, "#fff") + oval(0, 2, 31, 12, "#eef2f4");
    const ball = (x, y) => oval(x, y, 14, 12.5, "#c9822f", 'stroke="#8f5518" stroke-width="1.5"') + oval(x - 4, y - 5, 5, 3, "#e8b062");
    return {
      dou: `<path d="M-34-4h68q-4 28-34 28t-34-28z" fill="#3f86b5"/>` + oval(0, -4, 34, 13, "#5fa3cf") + oval(0, -4, 29, 10, "#c98a3a") + oval(-6, -6, 14, 6, "#fffaf0") + oval(10, -3, 12, 5, "#fff"),
      oyster: plate + `<path d="M-28 1q4-13 22-11 14-7 26 1 14 4 6 12-10 9-26 7-24 2-28-9z" fill="#f2cf72"/>` + [[-12, -3], [4, -5], [14, 1], [-3, 4]].map(([x, y]) => oval(x, y, 5, 3.5, "#8d9aa0", 'stroke="#5f6d74"')).join("") + '<path d="M-20 0q14 8 26 0t18 3" fill="none" stroke="#d9452f" stroke-width="4" stroke-linecap="round"/><path d="M-8-8l5 4M9-9l3 5" stroke="#4d8a3a" stroke-width="3"/>',
      chicken: `<path d="M-24-22h48l-8 42h-32z" fill="#f7e6c4" stroke="#c9a66a" stroke-width="2"/>` + [[-13, -22], [1, -27], [14, -21], [-5, -17], [8, -15]].map(([x, y]) => oval(x, y, 9, 7, "#c9822f", 'stroke="#8f5518" stroke-width="1.5"')).join("") + '<path d="M-4-31l5-8M9-29l7-6" stroke="#4d8a3a" stroke-width="4" stroke-linecap="round"/>',
      // Fried taro balls, one cut open on its salted egg yolk
      taro: plate + ball(-17, -5) + ball(3, -10) + ball(-6, 6) + oval(20, 1, 14, 12.5, "#8f5518") + oval(20, 1, 12, 10.5, "#b9a0b5") + oval(20, 1, 6, 5.5, "#f0932b"),
    };
  })(),
  paint(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, person, sign, string, seated, characters } = t;
    const stalls = [["dou", 700, "#2f7a9e"], ["oyster", 1110, "#c8372b"], ["chicken", 1520, "#d9861e"], ["taro", 1930, "#7a4a8c"]];
    const glow = (cx, cy, rx, ry, colour = "#ffcf7a") => oval(cx, cy, rx, ry, colour, 'opacity=".17"') + oval(cx, cy, rx * .6, ry * .6, colour, 'opacity=".2"');
    const hanri = (x, y, size, text, fill, more = "") => `<text class="sign" lang="nan" x="${x}" y="${y}" font-size="${size}" font-weight="700" fill="${fill}" text-anchor="middle" ${more}>${text}</text>`;
    const wares = {
      dou: cx => rect(cx - 120, 392, 70, 60, "#b8c4ca", 'rx="8"') + oval(cx - 85, 394, 35, 9, "#fffaf0") + each(3, i => at(cx + 40 + i * 40, 440, PASAR_NIGHT.dishes.dou, "front", .5)),
      oyster: cx => rect(cx - 150, 424, 130, 26, "#3a383e") + at(cx - 112, 420, PASAR_NIGHT.dishes.oyster, "front", .6) + at(cx - 52, 420, PASAR_NIGHT.dishes.oyster, "front", .6) + each(4, i => oval(cx + 60 + i * 24, 440, 12, 9, "#f7e3c0", 'stroke="#d9b98a"')),
      chicken: cx => rect(cx - 150, 400, 110, 50, "#8d969c", 'rx="6"') + oval(cx - 95, 402, 52, 10, "#d9a33a") + each(3, i => at(cx + 56 + i * 36, 442, PASAR_NIGHT.dishes.chicken, "front", .55)),
      // A wok of oil with taro balls in it, and a tray of them ready to fry
      taro: cx => `<path d="M${cx - 158} 414h120q-8 36-60 36t-60-36z" fill="#3a383e"/>` + oval(cx - 98, 414, 60, 12, "#d9a33a") + each(5, i => oval(cx - 136 + i * 19, 412 + i % 2 * 4, 9, 7, "#c9822f")) + rect(cx + 42, 430, 118, 18, "#dfe6ea", 'rx="4"') + each(10, i => oval(cx + 54 + (i % 5) * 23, 430 - Math.floor(i / 5) * 12, 10, 8, "#c9b3c4", 'stroke="#9a8296"')),
    };
    // The stalls: steel carts with a lit sign, white tubes and a numbered plate
    stalls.forEach(([who, cx, colour], i) => {
      solids.push([cx - 180, 440, cx + 180, 540]);
      put(540, `<g data-talk="${who}">` + rect(cx - 172, 250, 344, 200, "#3a3448") + rect(cx - 172, 250, 344, 200, "#fff6dc", 'opacity=".34"') + each(5, k => rect(cx - 160 + k * 66, 318, 56, 40, ["#fff3b8", "#f7c6b0", "#fff", "#ffe08a", "#f3d9d0"][(k + i) % 5], 'rx="3" opacity=".8"')) + at(cx + 8, 506, person(who), "front") + wares[who](cx)
        + rect(cx - 172, 446, 344, 14, "#f3f6f7") + rect(cx - 172, 460, 344, 80, "#aab5bb") + rect(cx - 172, 460, 344, 9, "#00000030") + each(4, k => rect(cx - 164 + k * 84, 476, 76, 54, "#c3ccd1", 'rx="3" stroke="#8d989e" stroke-width="2"') + rect(cx - 140 + k * 84, 484, 28, 5, "#7d888f")) + rect(cx - 60, 470, 120, 66, colour, 'rx="4"') + each(3, k => rect(cx - 48, 482 + k * 16, 96 - k * 18, 7, "#ffffff66"))
        + [-112, 64].map(dx => rect(cx + dx, 286, 104, 7, "#fff") + rect(cx + dx - 8, 280, 120, 20, "#f4fbff", 'opacity=".3" rx="10"')).join("") + [-184, 176].map(dx => rect(cx + dx, 236, 8, 304, "#9aa5ab")).join("")
        + `<circle cx="${cx + 160}" cy="402" r="17" fill="#fff" stroke="#c8372b" stroke-width="4"/><text x="${cx + 160}" y="409" font-size="20" font-weight="800" fill="#c8372b" text-anchor="middle">${i + 1}</text></g>`
        + sign(who, cx, 124, { colour, width: 300, height: 74, bare: true }));
    });
    // One blue tarpaulin after another, tied between the poles
    put(541, each(4, i => { const x = 508 + i * 410; return `<path d="M${x - 6} 232l34-20h340l34 20v34q-51 22-102 4t-102 4-102-4-102-4z" fill="#27407f"/><path d="M${x - 6} 232l34-20h340l34 20z" fill="#3b5bab"/>` + each(3, k => line(`M${x + 88 + k * 102} 214l${(k - 1) * 8} 50`, "#1d3166", 3)); }));

    // The side street to Shuanglian Station, and the pillar that marks the market: red on top, then a lit yellow panel for
    // each character
    solids.push([90, 440, 420, 540]);
    put(540, `<g role="button" tabindex="0" data-person="toShuanglian" aria-label="Walk to Shuanglian Station"><rect class="halo" x="88" y="150" width="334" height="396" rx="12"/>` + rect(100, 236, 310, 304, "#1c2036") + '<path d="M100 236h60l60 150v90L100 540zM410 236h-60l-60 150v90l120 64z" fill="#3b3550"/>' + each(3, i => `<path d="M${112 + i * 34} ${290 + i * 34}l22 ${16 + i * 4}v34l-22-8z" fill="#ffdf9a"/><path d="M${398 - i * 34} ${290 + i * 34}l-22 ${16 + i * 4}v34l22-8z" fill="${["#ff9a80", "#ffdf9a", "#8fd0ec"][i]}"/>`)
      + '<path d="M100 540l120-64h70l120 64z" fill="#4a4358"/>' + each(4, i => `<path d="M${196 - i * 16} ${490 + i * 13}h${118 + i * 32}l4 6h-${126 + i * 32}z" fill="#fff" opacity=".55"/>`) + each(2, i => line(`M${180 + i * 150} 430V300q0-14 ${i ? -16 : 16}-14`, "#8d989e", 5) + `<circle cx="${196 + i * 118}" cy="290" r="8" fill="#fff2b8"/>`) + rect(248, 392, 14, 40, "#c9303a") + sign("shuanglian", 255, 160, { colour: "#c9303a", width: 250, height: 74 }) + "</g>");
    const pillar = (x, base) => { solid(x, base, 62, 30); put(base, oval(x, base, 48, 10, "#00000050") + rect(x - 36, base - 26, 72, 26, "#4a4448") + rect(x - 27, base - 396, 54, 372, "#7a2018") + rect(x - 24, base - 392, 48, 84, "#d9281e") + oval(x, base - 300, 32, 32, "#8f2a20") + oval(x, base - 300, 26, 26, "#fff3dc") + `<path d="M${x - 15} ${base - 312}l3-12 8 7h8l8-7 3 12q4 20-15 24-19-4-15-24z" fill="#e58a2c"/>` + [-6, 6].map(dx => `<circle cx="${x + dx}" cy="${base - 304}" r="2.4" fill="#2b2136"/>`).join("")
      + characters("place.night").map(([word, sound], i) => rect(x - 23, base - 262 + i * 58, 46, 54, "#ffe14a") + hanri(x, base - 246 + i * 58, 13, sound, "#b8372b") + hanri(x, base - 216 + i * 58, 29, word, "#b8372b")).join("") + oval(x, base - 150, 74, 150, "#ffe14a", 'opacity=".1"')); };
    pillar(464, 560);

    // The way in on the right: the name in red neon, strung between two poles in front of the trees
    solids.push([2190, 440, 2226, 540]);
    const leaves = (x, y, r, fill) => oval(x, y, r, r * .72, fill);
    put(539, [[2250, 250, 120, "#1f3a2c"], [2400, 190, 150, "#25452f"], [2560, 240, 140, "#1c3528"], [2330, 300, 110, "#2b5236"], [2490, 310, 120, "#27492f"]].map(tree => leaves(...tree)).join("") + rect(2392, 320, 26, 220, "#3f3226") + rect(2180, 470, 460, 70, "#2a2d3a") + each(12, i => rect(2184 + i * 39, 430, 5, 110, "#4a5566")) + rect(2180, 440, 460, 6, "#4a5566"));
    put(540, rect(2202, 190, 12, 350, "#8d989e") + rect(2612, 190, 12, 350, "#8d989e") + line("M2208 214Q2412 236 2618 214M2208 330Q2412 350 2618 330", "#6d767c", 3)
      + characters("place.night").map(([word, sound], i) => { const x = 2268 + i * 96; return rect(x - 42, 214, 84, 114, "#2b1a1ecc", 'stroke="#5b4636" stroke-width="3"') + hanri(x, 242, 22, sound, "#ff8a70") + hanri(x, 312, 62, word, "none", 'stroke="#ff2a1a" stroke-width="9" opacity=".3"') + hanri(x, 312, 62, word, "#4a1410", 'stroke="#ff5238" stroke-width="2.500"'); }).join(""));
    pillar(2150, 1010);

    // Folding tables and red plastic stools; one has a free seat
    const look = (shirt, hair) => traveller(shirt, hair);
    const stool = (x, y) => oval(x, y + 2, 20, 6, "#00000040") + `<path d="M${x - 14} ${y - 28}h28l5 28h-7l-3-18h-18l-3 18h-7z" fill="#b8231c"/>` + oval(x, y - 28, 17, 7, "#e2352b");
    const legs = (cx, base) => line(`M${cx - 66} ${base}l40-52M${cx - 26} ${base}l-40-52M${cx + 26} ${base}l40-52M${cx + 66} ${base}l-40-52`, "#8d989e", 5);
    const board = (cx, base) => `<path d="M${cx - 92} ${base - 48}l14-34h156l14 34z" fill="#e8edf0"/>` + rect(cx - 92, base - 48, 184, 7, "#b3bdc3");
    const folding = (cx, base, diners) => {
      solids.push([cx - 96, base - 60, cx + 96, base + 22]);
      for (const dx of [-52, 52]) if (!diners.some(d => d[0] === dx && d[2])) t.sit(cx + dx, base + 22, { view: "back" });
      put(base + 22, oval(cx, base + 4, 116, 24, "#00000040") + [-52, 52].map(dx => stool(cx + dx, base - 40)).join("") + diners.filter(d => !d[2]).map(([dx, dressed]) => seated(cx + dx, base - 38, dressed, "front")).join("") + legs(cx, base) + board(cx, base)
        + diners.map(([dx], i) => at(cx + dx, base - 64, PASAR_NIGHT.dishes[["dou", "taro", "oyster"][i % 3]], "front", .42)).join("") + [-52, 52].map(dx => stool(cx + dx, base + 20)).join("") + diners.filter(d => d[2]).map(([dx, dressed]) => seated(cx + dx, base + 22, dressed, "back")).join(""));
    };
    folding(900, 830, [[-52, look("#c65d7b", "#2b2136")], [52, look("#5b7fb0", "#5b3a29"), true]]);
    folding(1840, 830, [[52, look("#7c9a4d", "#2b2136")], [-52, look("#a35d8c", "#b9b9c3"), true]]);
    solid(1390, 846, 200, 76);
    t.sit(1430, 860, { base: 846, view: "back" });
    put(790, oval(1390, 846, 116, 26, "#00000040") + `<g role="button" tabindex="0" data-person="diner" aria-label="Talk to the person at the table"><rect class="halo" x="1296" y="678" width="80" height="120" rx="16"/>` + at(1336, 806, person("diner"), "front") + "</g>");
    put(846, legs(1390, 842) + board(1390, 842) + at(1336, 778, PASAR_NIGHT.dishes.oyster, "front", .45) + stool(1430, 858));

    // The near side: a row of pinball machines under a wall of prizes, and a steaming cart under an umbrella
    solid(1110, 1120, 330, 60);
    put(1120, oval(1110, 1120, 184, 16, "#00000045") + rect(948, 876, 324, 128, "#5a3a78") + each(24, i => `<circle cx="${968 + (i % 8) * 40}" cy="${898 + Math.floor(i / 8) * 40}" r="15" fill="${["#ff6b8a", "#ffd23f", "#5fc3e4", "#8ed36b", "#ff9a3c"][(i * 3 + Math.floor(i / 8)) % 5]}"/><circle cx="${963 + (i % 8) * 40}" cy="${893 + Math.floor(i / 8) * 40}" r="4" fill="#fff" opacity=".7"/>`)
      + rect(944, 868, 332, 10, "#fff") + [946, 1266].map(x => rect(x, 868, 8, 250, "#8d989e")).join("") + each(4, i => { const x = 990 + i * 80, colour = i % 2 ? "#3f9a4a" : "#d9352b"; return `<path d="M${x - 32} 1034h64l8 46h-80z" fill="${colour}"/><path d="M${x - 25} 1040h50l5 32h-60z" fill="#dff3ff"/>` + each(6, k => `<circle cx="${x - 16 + (k % 3) * 16}" cy="${1049 + Math.floor(k / 3) * 13}" r="2.6" fill="#b8372b"/>`) + rect(x - 30, 1080, 6, 38, "#59656f") + rect(x + 24, 1080, 6, 38, "#59656f") + rect(x - 32, 1012, 64, 24, "#ffd23f", 'stroke="#b8372b" stroke-width="2"'); }), [1110, 170, 250]);
    for (const x of [990, 1070, 1230]) { solid(x, 1012, 34, 12); put(1012, stool(x, 1012)); t.sit(x, 1013, { base: 1012, from: [x, 974] }); }
    solid(1660, 1120, 260, 56);
    put(1120, oval(1660, 1120, 146, 16, "#00000045") + [-96, 96].map(dx => `<circle cx="${1660 + dx}" cy="1104" r="17" fill="#26242a"/><circle cx="${1660 + dx}" cy="1104" r="7" fill="#aab2b7"/>`).join("") + rect(1534, 1034, 252, 60, "#aab5bb") + rect(1534, 1034, 252, 8, "#00000030") + each(3, i => rect(1544 + i * 82, 1048, 72, 38, "#c3ccd1", 'rx="3" stroke="#8d989e" stroke-width="2"'))
      + each(2, i => `<path d="M${1560 + i * 104} 1010h84q-4 26-42 26t-42-26z" fill="#59656f"/>` + oval(1602 + i * 104, 1010, 42, 9, i ? "#8a5a34" : "#d9a33a") + each(3, k => `<circle class="steam" cx="${1584 + i * 104 + k * 18}" cy="996" r="8" fill="#fff" style="animation-delay:${k * .6 + i * .3}s"/>`)) + rect(1656, 850, 8, 184, "#8d989e")
      + each(6, i => `<path d="M1660 822L${1520 + i * 47} 890Q${1543 + i * 47} 902 ${1567 + i * 47} 890z" fill="${i % 2 ? "#2f4f9e" : "#d9352b"}"/>`) + `<circle cx="1660" cy="822" r="6" fill="#fff"/>`, [1660, 145, 270]);
    for (const [x, y, shirt, hair, view] of [[560, 700, "#e0a22e", "#2b2136", "back"], [1660, 640, "#5b7fb0", "#2b2136", "back"], [2060, 690, "#c8372b", "#5b3a29", "side"], [2380, 900, "#4d8a5a", "#b9b9c3", "side"], [620, 1010, "#7a3f98", "#2b2136", "side"], [1950, 1080, "#d9641e", "#2b2136", "front"], [2300, 660, "#3a3b46", "#2b2136", "back"]]) { solid(x, y, 40, 14); put(y, at(x, y, look(shirt, hair), view)); }
    for (const x of [2400, 2520]) { solid(x, 1130, 100, 22); put(1130, `<g transform="translate(${x - 2440} 0)">` + oval(2440, 1130, 74, 10, "#00000045") + `<circle cx="2396" cy="1112" r="18" fill="#26242a"/><circle cx="2486" cy="1112" r="18" fill="#26242a"/><path d="M2384 1096q10-34 44-30l10 22h26l12-46h14l4 50-20 18h-76z" fill="${x === 2400 ? "#e8f0f2" : "#c8372b"}"/><path d="M2410 1062h40v10h-40z" fill="#2b2136"/><path d="M2470 1044l26-8" stroke="#2b2136" stroke-width="6"/><circle cx="2492" cy="1060" r="6" fill="#ffe9a0"/></g>`); }
    // Bulbs from the last stall to the entrance
    put(541, string(2118, 262, 2204, 214, [], 16));

    // Old apartment blocks with balconies, air conditioners and lit signs hanging over the street. The signs have no words.
    const block = (x, top, width, colour, storeys) => rect(x, top, width, 476 - top, colour) + each(storeys, j => { const y = top + 14 + j * 62; return rect(x, y + 48, width, 6, "#00000038") + each(Math.floor(width / 62), i => rect(x + 12 + i * 62, y, 42, 36, (i * 5 + j * 3 + x) % 4 ? "#23203a" : "#ffdf9a", 'stroke="#00000040" stroke-width="3"') + ((i + j) % 3 ? "" : rect(x + 36 + i * 62, y + 24, 22, 15, "#aab2b7"))); });
    const hanging = (x, y, h, colour) => rect(x, y, 34, h, colour, 'rx="3" stroke="#fff" stroke-width="2"') + each(Math.floor(h / 30), i => rect(x + 9, y + 10 + i * 30, 16, 18, "#ffffffcc", 'rx="3"')) + oval(x + 17, y + h / 2, 44, h * .7, colour, 'opacity=".14"');
    return rect(0, 0, 2640, 476, "url(#nightsky)") + `<circle cx="1290" cy="46" r="26" fill="#fff4d0"/>`
      + block(-10, 60, 250, "#4a4250", 7) + block(240, 20, 270, "#5a4a44", 8) + block(510, 84, 330, "#463f55", 6) + block(840, 30, 260, "#5b4b48", 7) + block(1100, 96, 360, "#4a4250", 6) + block(1460, 40, 250, "#564852", 7) + block(1710, 100, 330, "#5a4a44", 6) + block(2040, 70, 190, "#463f55", 7) + rect(2230, 160, 410, 316, "#1c2233")
      + [[486, 96, 130, "#d9352b"], [826, 70, 150, "#e0a22e"], [892, 110, 100, "#2f8a86"], [1236, 60, 140, "#2f6fb0"], [1300, 100, 110, "#d9352b"], [1700, 64, 150, "#3f9a4a"], [1760, 104, 100, "#e0a22e"], [2036, 66, 150, "#d9352b"]].map(spot => hanging(...spot)).join("")
      + rect(0, 476, 2640, 924, "url(#hall)") + rect(0, 476, 2640, 924, "#2a1f38", 'opacity=".62"') + rect(0, 476, 2640, 26, "#00000040") + stalls.map(([, cx, colour]) => glow(cx, 610, 240, 64, "#fff0c4") + oval(cx, 640, 130, 26, colour, 'opacity=".22"')).join("") + glow(255, 610, 190, 50, "#bfe0ff") + glow(464, 600, 110, 34, "#ffe14a") + glow(2412, 640, 260, 74, "#ff5a40")
      + glow(1390, 860, 320, 90) + glow(900, 850, 230, 60) + glow(1840, 850, 230, 60) + glow(1110, 1080, 240, 60, "#e08aff") + glow(1660, 1080, 200, 54) + rect(0, 1276, 2640, 10, "#f0c419", 'opacity=".7"') + rect(0, 1296, 2640, 104, "#2a2736");
  },
};
