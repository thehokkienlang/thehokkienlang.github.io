// Shuanglian MRT station (雙連站) in Taipei, on the Red Line from Taipei Station and a short walk from Ningxia Night Market.
// Drawn from photographs of its concourse and squeezed to fit: the escalator down to the trains and the fare gates on the
// left, the ticket machines, a mural of the old streets and the staff in the middle, and the two exits on the right.
// game.js passes in its drawing tools as `t`.
const PASAR_SHUANGLIAN = {
  start: { x: 420, y: 680 },
  exit: { x: 1960, y: 640 }, // just inside Exit 1
  paint(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, person, sign } = t, red = "#c9303a";
    // The escalator down to the platform
    solids.push([290, 440, 550, 540]);
    put(540, `<g role="button" tabindex="0" data-person="toMrt" aria-label="Go down to the MRT"><rect class="halo" x="286" y="250" width="268" height="296" rx="12"/>` + rect(296, 262, 248, 278, "#4c5157") + each(9, i => rect(332 + i * 4, 312 + i * 25, 176 - i * 8, 13, i % 2 ? "#7d858c" : "#9aa3aa"))
      + '<path d="M296 540V300l40-14v254zM544 540V300l-40-14v254z" fill="#d3d9dd"/>' + line("M316 540V300M524 540V300", "#2b2136", 7) + '<path d="M420 350v64m-22-22l22 24 22-24" fill="none" stroke="#ffd75e" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g>' + sign("mrt", 420, 176, { colour: red, rail: "down", width: 250, height: 74 }));

    // Ticket machines: black steel, a line map on top and a bright blue panel
    solids.push([690, 440, 1070, 540]);
    put(540, each(3, i => { const x = 700 + i * 122; return rect(x, 256, 116, 284, "#33363c") + rect(x, 256, 116, 8, "#5a5f67") + rect(x + 8, 272, 82, 52, "#fff") + line(`M${x + 14} 306h22l12-18h34M${x + 24} 282l18 30M${x + 50} 316l24-34`, red, 3) + line(`M${x + 16} 292h60`, "#2f6fb0", 3) + rect(x + 8, 334, 100, 96, "#3f9fd6", 'rx="5"') + rect(x + 16, 344, 50, 44, "#cfeedd", 'rx="3" stroke="#1d2733" stroke-width="3"') + rect(x + 76, 350, 24, 34, "#f3f6f7", 'rx="4"') + rect(x + 22, 396, 72, 22, "#e8f4fb", 'rx="3"') + rect(x + 38, 450, 40, 42, "#1d2024", 'rx="4" stroke="#6d747c" stroke-width="3"'); }));

    // The staff behind glass
    solids.push([1390, 440, 1710, 540]);
    put(540, `<g data-talk="gateStaff">` + rect(1400, 250, 300, 200, "#dfe9ee") + each(3, i => rect(1416 + i * 96, 274, 76, 56, ["#fff", "#f7e6c4", "#cfe3ec"][i], 'rx="3"')) + at(1550, 504, person("gateStaff"), "front") + rect(1400, 250, 300, 196, "#bfe0ea", 'opacity=".26"') + line("M1500 250v196M1600 250v196", "#aab6bd", 5)
      + rect(1394, 446, 312, 14, "#f3f6f7") + rect(1394, 460, 312, 80, "#aab5bb") + rect(1394, 460, 312, 10, "#00000022") + rect(1394, 500, 312, 10, red) + `<circle cx="1660" cy="${482}" r="13" fill="#fff"/><path d="M1660 480v9m0-15v2" stroke="${red}" stroke-width="5" stroke-linecap="round"/></g>`);

    // The two exits: stairs up to the street under a red sign with a yellow number
    const exit = (cx, who, number) => {
      solids.push([cx - 130, 440, cx + 130, 540]);
      put(540, `<g role="button" tabindex="0" data-person="${who}" aria-label="Exit ${number}"><rect class="halo" x="${cx - 134}" y="170" width="268" height="376" rx="12"/>` + rect(cx - 124, 252, 248, 288, "#8a7666") + rect(cx - 104, 268, 208, 272, "#1f2438") + each(3, i => `<circle cx="${cx - 60 + i * 58}" cy="${292 + i % 2 * 16}" r="4" fill="#ffd98a"/>`) + each(8, i => rect(cx - 104, 330 + i * 26, 208, 26, i % 2 ? "#9a8a7b" : "#b3a394")) + each(8, i => rect(cx - 104, 330 + i * 26, 208, 5, "#f0c419", 'opacity=".55"')) + line(`M${cx - 88} 540V350M${cx + 88} 540V350`, "#d3d9dd", 8)
        + rect(cx - 138, 172, 276, 78, red, 'stroke="#d3d9dd" stroke-width="6"') + `<path d="M${cx - 135} 175h70l-18 72h-52z" fill="#ffcf2e"/><text x="${cx - 104}" y="234" font-size="60" font-weight="900" fill="#2b2136" text-anchor="middle">${number}</text><text class="sign" lang="nan" x="${cx + 40}" y="214" font-size="38" font-weight="700" fill="#fff" text-anchor="middle">雙連</text><text x="${cx + 40}" y="238" font-size="19" font-weight="700" fill="#fff" text-anchor="middle" letter-spacing="1">SHUANGLIAN</text></g>`);
    };
    exit(1960, "exitOne", 1);
    exit(2400, "exitTwo", 2);

    // A row of fare gates to walk through, seen from the side of the platform
    for (const [i, y] of [620, 740, 860, 980, 1100].entries()) {
      solid(900, y, 190, 34);
      put(y, oval(900, y, 104, 9, "#1d2a3a2e") + `<path d="M806 ${y - 84}q4-18 24-18h140q20 0 24 18v84h-188z" fill="#c3cbd1" stroke="#7d868d" stroke-width="3"/>` + rect(812, y - 90, 176, 9, "#e6ebee", 'rx="4"') + rect(836, y - 66, 74, 50, "#ffd62e", 'rx="4"') + `<circle cx="862" cy="${y - 50}" r="7" fill="#2b2136"/><path d="M856 ${y - 40}h12l3 18h-18zM880 ${y - 42}h16m-7-7l8 7-8 7" fill="none" stroke="#2b2136" stroke-width="4"/>` + rect(930, y - 62, 34, 30, "#1d2024", 'rx="4"') + `<path d="M938 ${y - 47}h16m-6-6l7 6-7 6" fill="none" stroke="${i % 2 ? "#ff5a4a" : "#5fe07a"}" stroke-width="4"/>` + rect(966, y - 96, 18, 10, "#2f6fb0", 'rx="3"') + `<path d="M900 ${y - 34 + 34}l-14 8h28z" fill="${red}"/>`);
    }

    // Round cream columns, plants, a bench and travellers
    for (const [x, base] of [[640, 1180], [1240, 1180], [1800, 1180], [2580, 1180]]) { solid(x, base, 60, 32); put(base, oval(x, base, 50, 12, "#1d2a3a33") + rect(x - 30, base - 440, 60, 440, "#e9e0cc") + rect(x - 30, base - 440, 18, 440, "#f8f2e4") + rect(x + 16, base - 440, 14, 440, "#d3c8b0") + rect(x - 33, base - 26, 66, 26, "#8d9196"), [x, 46, 410]); }
    for (const [x, y] of [[1180, 560], [1330, 560], [2180, 560], [110, 760]]) { solid(x, y, 56, 24); put(y, oval(x, y, 34, 9, "#1d2a3a33") + rect(x - 22, y - 38, 44, 38, "#f1efe8", 'rx="6"') + each(5, i => `<path d="M${x} ${y - 36}q${-46 + i * 23}-24 ${-40 + i * 20}-74 ${24 - i * 6} 30 ${40 - i * 20} 74z" fill="${i % 2 ? "#4d9a5c" : "#2f7a47"}"/>`)); }
    solid(1500, 1000, 300, 44);
    put(1000, oval(1500, 1000, 166, 12, "#1d2a3a2e") + rect(1350, 950, 300, 18, "#b98a5a", 'rx="6"') + rect(1350, 926, 300, 12, "#c99b6b", 'rx="5"') + [1376, 1500, 1624].map(x => rect(x - 5, 966, 10, 34, "#7d868d")).join(""));
    for (const [x, y, shirt, hair, view] of [[1130, 760, "#5b7fb0", "#2b2136", "side"], [2180, 820, "#c65d7b", "#5b3a29", "back"], [600, 960, "#e0a22e", "#2b2136", "side"], [2090, 1080, "#4d8a5a", "#b9b9c3", "side"], [1760, 700, "#7a3f98", "#2b2136", "back"]]) { solid(x, y, 40, 14); put(y, at(x, y, traveller(shirt, hair), view)); }

    // The long low ceiling with its strip lights, the mural of the old streets, and the grey tiles
    const house = (x, h, w) => rect(x, 420 - h, w, h, "none", 'stroke="#8c8479" stroke-width="3"') + `<path d="M${x - 5} ${420 - h}l${w / 2 + 5}-20 ${w / 2 + 5} 20" fill="none" stroke="#8c8479" stroke-width="3"/>` + each(Math.floor(w / 26), i => rect(x + 8 + i * 26, 420 - h + 14, 12, 18, "none", 'stroke="#a39b90" stroke-width="2"')) + rect(x + w / 2 - 8, 396, 16, 24, "none", 'stroke="#a39b90" stroke-width="2"');
    return rect(0, 0, 2640, 476, "#e7ebec") + rect(0, 0, 2640, 150, "#c9cfd2") + each(3, row => each(12, i => rect(30 + i * 222 + row * 40, 24 + row * 40, 150, 12, "#fdfef8", 'rx="4"'))) + rect(0, 146, 2640, 10, "#9aa3a8")
      + rect(0, 160, 2640, 280, "#efe9dc") + each(14, i => house(20 + i * 192, 70 + (i * 37) % 70, 96 + (i * 23) % 50)) + `<text x="1240" y="214" font-size="30" font-weight="700" fill="#8c8479" text-anchor="middle" letter-spacing="3">1970</text>`
      + rect(0, 432, 2640, 14, red) + rect(0, 446, 2640, 30, "#aab2b6") + rect(0, 476, 2640, 924, "#c4cacc") + each(24, i => rect(i * 110, 476, 2, 814, "#aeb5b8")) + each(14, i => rect(0, 476 + i * 60, 2640, 2, "#aeb5b8")) + rect(0, 476, 2640, 26, "#1d2a3a18")
      + rect(1010, 676, 960, 14, "#f0c419", 'opacity=".85"') + rect(1953, 580, 14, 110, "#f0c419", 'opacity=".85"') + rect(0, 1290, 2640, 110, "#9aa3a8") + rect(0, 1290, 2640, 8, "#7d868d");
  },
};
