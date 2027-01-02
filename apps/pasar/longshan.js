// Longshan Temple MRT station (龍山寺站) in Wanhua, two stops from Taipei Station on the Blue Line, and the way to 阿公's home.
// Drawn from photographs (see docs/pasar-prototype.md) and squeezed to fit: a ceiling of brown wooden slats with long lights and round
// lamps in it, cream tiles, columns of pink granite, screens like old lattice windows, and a golden tiger by the stairs.
// The escalator down to the trains and the fare gates are on the left, and Exit 2 is on the right. game.js passes in its drawing tools as `t`.
const PASAR_LONGSHAN = {
  start: { x: 540, y: 690 },
  exit: { x: 2240, y: 640 }, // just inside Exit 2
  paint(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, sign, ruby } = t, BLUE = "#1f6fb5", GRANITE = "#c79a86", GRANITE_DARK = "#a97a68", STEEL = "#aeb5b9", WOOD = "#6b4a33";
    PASAR_ESCALATOR.draw(t, { who: "toBlue", label: "Go down to the MRT", cx: 540, up: false, way: -1 });
    put(540, sign("mrt", PASAR_ESCALATOR.middle("toBlue"), 190, { colour: BLUE, rail: "down", width: 250, height: 74 }));

    // An old lattice window: squares inside squares, joined by short bars
    const lattice = (x, y, w, h, colour) => { const size = 46, across = Math.floor(w / size), down = Math.floor(h / size); return rect(x, y, w, h, "#e9dcc0") + each(across, i => each(down, k => { const left = x + i * w / across, top = y + k * h / down, wide = w / across, high = h / down; return `<path d="M${left} ${top}h${wide}v${high}h${-wide}zM${left + wide * .28} ${top + high * .28}h${wide * .44}v${high * .44}h${-wide * .44}zM${left} ${top + high / 2}h${wide * .28}M${left + wide * .72} ${top + high / 2}h${wide * .28}M${left + wide / 2} ${top}v${high * .28}M${left + wide / 2} ${top + high * .72}v${high * .28}" fill="none" stroke="${colour}" stroke-width="5"/>`; })) + rect(x, y, w, h, "none", `stroke="${colour}" stroke-width="9"`); };

    // Ticket machines under a map of the lines, and a counter of steel
    solids.push([700, 440, 1080, 548]);
    put(540, each(3, i => { const x = 710 + i * 122; return rect(x, 262, 114, 278, "#33363c") + rect(x, 262, 114, 8, "#5a5f67") + rect(x + 9, 278, 80, 50, "#fff") + line(`M${x + 15} 304h66`, BLUE, 4) + line(`M${x + 48} 284v38`, "#c9303a", 3) + rect(x + 9, 336, 96, 94, "#3f9fd6", 'rx="5"') + rect(x + 17, 346, 48, 42, "#cfeedd", 'rx="3" stroke="#1d2733" stroke-width="3"') + rect(x + 74, 350, 22, 34, "#f3f6f7", 'rx="4"') + rect(x + 22, 397, 70, 22, "#e8f4fb", 'rx="3"') + rect(x + 32, 450, 50, 30, "#1d2024", 'rx="4" stroke="#8b959a" stroke-width="3"'); }));

    // The stairs up to the park, with the golden tiger on its blue rock in front of a carved wall
    solids.push([1390, 440, 1900, 556]);
    put(548, rect(1400, 250, 490, 298, "#d9c9b2") + rect(1400, 250, 490, 62, "#8d6f55") + each(9, i => `<path d="M${1414 + i * 54} 304q10-34 24-20t22-6" fill="none" stroke="#6d523c" stroke-width="5" stroke-linecap="round"/>`) + `<path d="M1400 548V392L1700 262h60v20l-330 148v118z" fill="#cfc4b2"/>` + each(8, i => `<path d="M${1440 + i * 36} ${414 - i * 16}v${134 + i * 16}h36v${-(150 + i * 16)}z" fill="${i % 2 ? "#b9ab97" : "#c7baa6"}"/>`) + line("M1420 352L1716 222", STEEL, 8) + each(7, i => line(`M${1436 + i * 44} ${345 - i * 19}v60`, STEEL, 4))
      + `<path d="M1752 548q-8-44 22-66 46-22 88 0 26 24 20 66z" fill="#2f8aa0" stroke="#1f6173" stroke-width="3"/><path d="M1774 510q20-20 44-8M1812 530q24-14 46-4" fill="none" stroke="#1f6173" stroke-width="4"/>`
      // It stands on its hind legs with a paw raised, looking back at whoever comes down the stairs. It is a statue, so its eyes are only hollows.
      + `<path d="M1858 474q36-4 34-44-2-26 14-34" fill="none" stroke="#8a5f12" stroke-width="18" stroke-linecap="round"/><path d="M1858 474q36-4 34-44-2-26 14-34" fill="none" stroke="#dfa52a" stroke-width="12" stroke-linecap="round"/><path d="M1889 424l12 3M1893 444l-11-4M1880 462l-6-9" stroke="#5f3f0a" stroke-width="4" stroke-linecap="round"/>`
      + `<g fill="#dfa52a" stroke="#8a5f12" stroke-width="3" stroke-linejoin="round"><path d="M1788 492q-4-16 8-20 2-46 22-72 30-16 46 14 12 40 2 78h-30l-4-22-14 22z"/><path d="M1806 436q-22 2-40-14-8-10 2-16 10-4 16 4 12 12 30 8z"/><path d="M1812 412q-22-10-30-34-2-12 8-14 10 0 12 10 6 14 22 20z"/></g><path d="M1812 470q-4-40 12-62 10 30 4 62z" fill="#f3dca0"/>`
      + `<path d="M1842 410l20-8M1846 426l20-4M1846 444l20-2M1844 462l20 0" stroke="#5f3f0a" stroke-width="5" stroke-linecap="round"/>`
      + `<g stroke="#8a5f12" stroke-width="3" fill="#dfa52a"><circle cx="1804" cy="344" r="9"/><circle cx="1846" cy="344" r="9"/><ellipse cx="1825" cy="368" rx="33" ry="30"/></g><ellipse cx="1825" cy="382" rx="17" ry="12" fill="#f3dca0"/><path d="M1819 373h12l-6 7z" fill="#5f3f0a"/><path d="M1825 380v5m-9 2q5 4 9-2 4 6 9 2" fill="none" stroke="#5f3f0a" stroke-width="2.5" stroke-linecap="round"/><path d="M1808 362q5-4 10 0M1832 362q5-4 10 0" fill="none" stroke="#5f3f0a" stroke-width="3.5" stroke-linecap="round"/><path d="M1817 343v8M1825 341v10M1833 343v8M1820 346h10M1795 364l9 3M1796 375l8 0M1855 364l-9 3M1854 375l-8 0" stroke="#5f3f0a" stroke-width="3" stroke-linecap="round"/>`);

    // Exit 2, out to Heping West Road: pillars of pink tile, steps, and a blue name sign with the yellow corner that has the number
    solids.push([2080, 440, 2400, 540]);
    put(540, `<g role="button" tabindex="0" data-person="toGong" aria-label="Exit 2"><rect class="halo" x="2076" y="150" width="328" height="396" rx="12"/>` + rect(2084, 232, 312, 308, "#d8b9a9") + each(10, r => each(2, k => rect((k ? 2356 : 2084), 234 + r * 31, 40, 2, "#c29b89"))) + rect(2124, 262, 232, 278, "#dff0f6") + rect(2124, 380, 232, 72, "#b9a78d") + each(3, i => each(3, k => rect(2136 + i * 76, 290 + k * 40, 60, 26, "#8fa9b5"))) + `<path d="M2124 452h232v88h-232z" fill="#a9a59c"/>` + each(5, i => rect(2124 - i * 2, 456 + i * 17, 232 + i * 4, 17, i % 2 ? "#8f8b83" : "#b3aea4") + rect(2124 - i * 2, 456 + i * 17, 232 + i * 4, 4, "#e9e2d2")) + [2176, 2304].map(x => line(`M${x} 540v-74`, STEEL, 6)).join("")
      + rect(2072, 156, 336, 84, BLUE, 'stroke="#d3d9dd" stroke-width="5"') + `<path d="M2322 158h84v80h-60z" fill="#ffcf2e"/><text x="2376" y="220" font-size="58" font-weight="900" fill="#2b2136" text-anchor="middle">2</text>${ruby("place.longshan", 2196, 207, 33, { fill: "#fff", room: 220 })}<text x="2196" y="230" font-size="16" font-weight="700" fill="#fff" text-anchor="middle" letter-spacing="1">LONGSHAN TEMPLE</text></g>`);

    // The fare gates, with their red flaps, seen from the side of the platform
    for (const [i, y] of [620, 740, 860, 980, 1100].entries()) {
      solid(900, y, 190, 34);
      put(y, oval(900, y, 104, 9, "#1d2a3a2e") + `<path d="M806 ${y - 84}q4-18 24-18h140q20 0 24 18v84h-188z" fill="#c3cbd1" stroke="#7d868d" stroke-width="3"/>` + rect(812, y - 90, 176, 9, "#e6ebee", 'rx="4"') + rect(830, y - 68, 40, 52, "#ffd62e", 'rx="4"') + `<path d="M884 ${y - 16}v-46q0-8 9-8 26 4 34 40l3 14z" fill="#c8303a" stroke="#8a1f28" stroke-width="2"/>` + rect(942, y - 62, 32, 30, "#1d2024", 'rx="4"') + `<path d="M948 ${y - 47}h16m-6-6l7 6-7 6" stroke="${i % 2 ? "#ff5a48" : "#5ff08c"}" stroke-width="4" fill="none"/>`);
    }

    // Columns of pink granite, plants, a long bench, and people, many of them old
    for (const [x, base] of [[640, 1180], [1200, 1180], [1980, 1180], [2560, 1180]]) { solid(x, base, 72, 34); put(base, oval(x, base, 58, 13, "#1d2a3a33") + rect(x - 36, base - 450, 72, 450, GRANITE) + rect(x - 36, base - 450, 20, 450, "#dcb5a3") + rect(x + 20, base - 450, 16, 450, GRANITE_DARK) + each(4, i => rect(x - 36, base - 350 + i * 100, 72, 3, GRANITE_DARK)) + rect(x - 40, base - 24, 80, 24, "#7d5a4c"), [x, 52, 420]); }
    for (const [x, y] of [[1230, 560], [1340, 560], [1960, 560], [2480, 560], [110, 760]]) { solid(x, y, 56, 24); put(y, oval(x, y, 34, 9, "#1d2a3a33") + `<path d="M${x - 24} ${y - 38}h48l-7 38h-34z" fill="#a5432f"/>` + each(5, i => `<path d="M${x} ${y - 36}q${-46 + i * 23}-24 ${-40 + i * 20}-74 ${24 - i * 6} 30 ${40 - i * 20} 74z" fill="${i % 2 ? "#4d9a5c" : "#2f7a47"}"/>`)); }
    solid(1560, 1000, 380, 44);
    for (const x of [1420, 1560, 1700]) t.sit(x, 989, { base: 1000 });
    put(1000, oval(1560, 1000, 206, 12, "#1d2a3a2e") + rect(1370, 950, 380, 18, "#9c6b45", 'rx="6"') + rect(1370, 926, 380, 12, "#b4835a", 'rx="5"') + [1396, 1560, 1724].map(x => rect(x - 5, 966, 10, 34, "#7d868d")).join("") + t.seated(1490, 1006, traveller("#7c9a4d", "#d9d9e0"), "front") + t.seated(1630, 1006, traveller("#8b5a7a", "#b9b9c3"), "front"));
    for (const [x, y, shirt, hair, view] of [[1130, 760, "#46506b", "#b9b9c3", "side"], [2060, 820, "#c65d7b", "#d9d9e0", "back"], [600, 960, "#d9833f", "#2b2136", "side"], [2380, 1060, "#4d8a5a", "#b9b9c3", "side"], [1820, 700, "#5b9ac2", "#5b3a29", "back"]]) { solid(x, y, 40, 14); put(y, at(x, y, traveller(shirt, hair), view)); }

    // The ceiling of wooden slats, with long lights between them and two round lamps, and the lattice screens along the wall
    const slats = rect(0, 0, 2640, 160, "#33261c") + each(53, i => `<path d="M${i * 50} 0h26l${(i - 26) * 3} 160h-26z" fill="${i % 2 ? WOOD : "#7d5a40"}"/>`) + each(9, i => `<path d="M${130 + i * 290} 0h24l${(i - 4) * 16} 150h-24z" fill="#fff6d8"/>`) + [860, 1760].map(x => oval(x, 92, 190, 46, "#c9a06a") + oval(x, 92, 158, 36, "#4a382a") + oval(x, 92, 150, 32, "#ffefc2", 'opacity=".5"')).join("");
    return slats + rect(0, 156, 2640, 12, "#2b2018") + rect(0, 168, 2640, 278, "#efe6d6") + lattice(24, 210, 150, 200, "#8a5a3c") + lattice(560, 210, 124, 200, "#8a5a3c") + lattice(1100, 210, 270, 200, "#8a5a3c") + lattice(1920, 210, 140, 200, "#8a5a3c") + lattice(2424, 210, 196, 200, "#8a5a3c")
      + rect(0, 432, 2640, 14, BLUE) + rect(0, 446, 2640, 30, GRANITE_DARK) + rect(0, 476, 2640, 924, "#e6dfd0") + each(34, i => rect(i * 78, 476, 2, 814, "#cfc6b4")) + each(13, i => rect(0, 476 + i * 64, 2640, 2, "#cfc6b4")) + rect(0, 1120, 2640, 36, GRANITE, 'opacity=".5"') + rect(0, 476, 2640, 26, "#1d2a3a18")
      + rect(1010, 676, 1240, 14, "#f0c419", 'opacity=".85"') + rect(2233, 580, 14, 110, "#f0c419", 'opacity=".85"') + rect(0, 1290, 2640, 110, "#9a8570") + rect(0, 1290, 2640, 8, "#7d6a58");
  },
};
