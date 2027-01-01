// Taoyuan Airport (TPE): Terminal 1, which flights from Changi's Terminal 1 come to. It is in three rooms: passport control with the luggage behind it, the
// arrivals hall with the information desk and the way down to the MRT, and the departure hall with the counter for Singapore. They are drawn from photographs:
// a great curved roof of white slats with the daylight between them, leaning pillars of dark marble, check-in desks under timber canopies, and blue signs.
// All of it is squeezed to fit. The high-speed rail has its own station (hsr.js). game.js passes in its drawing tools as `t`.
const PASAR_AIRPORT = (() => {
  "use strict";
  // The barrier past the passport desk, which opens once the officer lets you through.
  const gate = [716, 770, 744, 930];
  const BLUE = "#1f3f8c";
  const board = ({ rect }, cx, top, width, text, size = 28) => rect(cx - width / 2, top, width, 60, BLUE, 'rx="4" stroke="#fff" stroke-width="3"') + `<text x="${cx}" y="${top + 40}" font-size="${size}" font-weight="800" fill="#fff" text-anchor="middle">${text}</text>`;
  const bag = ({ rect, line, oval }, x, y, colour) => rect(x - 14, y - 46, 28, 42, colour, 'rx="5"') + line(`M${x - 7} ${y - 46}v-20h14v20`, "#4c5660", 4) + oval(x - 8, y - 3, 4, 4, "#2b2136") + oval(x + 8, y - 3, 4, 4, "#2b2136");
  const travellers = (t, list) => { for (const [x, y, shirt, hair, view, colour] of list) { t.solid(x + 14, y, 84, 16); t.put(y, t.at(x, y, t.traveller(shirt, hair), view) + bag(t, x + 42, y, colour)); } };
  const seats = ({ rect, oval, each, put, solid, sit }, cx, base) => { solid(cx, base, 250, 44); for (let i = 0; i < 4; i++) sit(cx - 91 + i * 60, base + 4, { base }); put(base, oval(cx, base, 136, 12, "#1d2a3a2e") + rect(cx - 120, base - 14, 240, 6, "#7d8890") + each(4, i => rect(cx - 118 + i * 60, base - 74, 54, 42, "#2b3236", 'rx="8"') + rect(cx - 118 + i * 60, base - 36, 54, 20, "#454f55", 'rx="6"'))); };
  const plants = ({ rect, oval, each, put, solid }, list) => { for (const [x, y] of list) { solid(x, y, 56, 24); put(y, oval(x, y, 34, 9, "#1d2a3a33") + rect(x - 20, y - 44, 40, 44, "#f4f4f1", 'rx="4"') + each(7, i => `<path d="M${x} ${y - 42}q${-50 + i * 17}-${50 + (i % 2) * 16} ${-62 + i * 21}-${34 + (i % 3) * 14} ${34 - i * 11}-14 ${62 - i * 21} ${34 + (i % 3) * 14}z" fill="${i % 2 ? "#4d8a5a" : "#2f6b41"}"/>`)); } };
  // A pillar in the hall: pale panels with fine joints
  const column = ({ rect, oval, each, put, solid }, x, base = 1190) => { solid(x, base, 54, 30); put(base, oval(x, base, 44, 11, "#1d2a3a33") + rect(x - 25, base - 430, 50, 430, "#e9ebea") + rect(x - 25, base - 430, 14, 430, "#f8f9f8") + each(9, i => rect(x - 25, base - 392 + i * 44, 50, 2, "#c5cbcc")) + rect(x - 29, base - 22, 58, 22, "#7d868b"), [x, 42, 400]); };
  // Trolleys pushed into one another
  const trolleys = ({ rect, line, oval, each, put, solid }, x, base, count = 6) => { solid(x + count * 12, base, count * 24 + 60, 24); put(base, oval(x + count * 12, base, count * 13 + 44, 9, "#1d2a3a2e") + each(count, i => `<g transform="translate(${x + i * 24} ${base})">` + line("M-22-8H34M-22-8L-32-76M-34-74h22", "#8d9aa3", 5, 'stroke-linejoin="round"') + rect(-28, -58, 40, 22, "#f4f7f8", 'rx="3" stroke="#8d9aa3" stroke-width="2"') + rect(-24, -52, 30, 9, "#2f6fb0") + oval(-16, -4, 5, 5, "#26242a") + oval(28, -4, 5, 5, "#26242a") + "</g>")); };

  // ---- The roof and the floor they share
  // Rows of slats that come down towards the far wall, smaller and closer together as they go, with light between them
  function roof({ rect, line, each }, to = 330) {
    const edge = row => to * (1 - (1 - row / 11) ** 1.7), lean = y => (to - y) * .55;
    return rect(0, 0, 2640, to, "#ffffff") + each(11, row => { const top = edge(row), low = edge(row + 1), thick = (low - top) * .6; return each(27, i => { const x = -60 + i * 104 + (row % 2) * 30, a = (x - 1320) * (1 + (to - top) / 900) + 1320, b = (x - 1320) * (1 + (to - top - thick) / 900) + 1320; return `<path d="M${(a + lean(top) * .3).toFixed(1)} ${top.toFixed(1)}h96L${(b + 96 + lean(top + thick) * .3).toFixed(1)} ${(top + thick).toFixed(1)}h-96z" fill="${["#cdd3d6", "#c2c9cd", "#d6dbdd"][(i + row) % 3]}"/>`; }); })
      + each(15, i => line(`M${-380 + i * 240} 0L${40 + i * 184} ${to}`, "#aeb7bb", 5, 'opacity=".55"'));
  }
  const pillar = ({ rect, each }, x, side = 1) => `<g transform="translate(${x} 0) scale(${side} 1)"><path d="M-74 0H10L52 446H-40z" fill="#252b2f"/>${each(17, i => { const y = 16 + i * 26, k = y / 446; return `<path d="M${(-74 + 34 * k).toFixed(1)} ${y}L${(10 + 42 * k).toFixed(1)} ${y}" stroke="#eef1f2" stroke-width="2.5"/>`; })}<path d="M10 0h34l46 446H52z" fill="#eef1f1"/></g>`;
  const granite = ({ rect, each }) => rect(0, 446, 2640, 30, "#8d8a86") + rect(0, 476, 2640, 924, "url(#terrazzo)") + rect(0, 476, 2640, 924, "#8f8279", 'opacity=".34"') + each(4, row => each(23, i => `<path d="M${i * 118 + (row % 2) * 50} ${492 + row * 22}h64l-10 ${8 - row}h-64z" fill="#fff" opacity="${.34 - row * .07}"/>`)) + rect(0, 1290, 2640, 110, "#8d8a86") + rect(0, 1290, 2640, 8, "#6f6c68");
  const star = ({ each }, cx, cy) => `<g transform="translate(${cx} ${cy}) scale(1 .42)"><circle r="150" fill="#d9a95a" opacity=".6"/><circle r="112" fill="#e9e4da" opacity=".8"/>${each(8, i => `<path transform="rotate(${i * 45})" d="M0-${i % 2 ? 108 : 150}L${i % 2 ? 20 : 30}-34H0z" fill="#33383c"/><path transform="rotate(${i * 45})" d="M0-${i % 2 ? 108 : 150}L-${i % 2 ? 20 : 30}-34H0z" fill="#8b8f92"/>`)}<circle r="34" fill="#33383c"/></g>`;
  const plane = ({ oval, each }, x, y, size) => `<g transform="translate(${x} ${y}) scale(${size})"><path d="M-150 0Q-132-30-60-30H80Q140-24 150 0 140 22 80 26H-60Q-136 24-150 0z" fill="#fff"/><path d="M-138-14L-176-82h34l54 54z" fill="#d9452f"/><path d="M-20 6L-84 66h44L52 8z" fill="#cfd9df"/>${each(9, i => oval(-52 + i * 17, -10, 5, 6, "#4d7f9c"))}<path d="M112-20q18 4 28 14h-30z" fill="#4d7f9c"/></g>`;
  // ---- Passport control, and the luggage behind it
  function entry(t) {
    const { rect, oval, line, each, put, solid, solids, stand, sign } = t;
    // The passport desk and its barrier
    solid(470, 800, 250, 62);
    put(772, stand("officer", true));
    put(800, `<g data-talk="officer">` + rect(345, 716, 250, 14, "#f4f7f9") + rect(345, 730, 250, 70, "#2f5f8f") + rect(345, 730, 250, 9, "#00000022") + rect(372, 676, 60, 42, "#2f3b4c", 'rx="4"') + rect(396, 712, 12, 8, "#2f3b4c") + "</g>");
    put(470, sign("passport", 470, 300, { colour: "#2f5f8f", width: 250, height: 66 }) + line("M380 250V300M560 250V300", "#9aa7b0", 5));
    const glass = (top, base) => { solids.push([716, top, 744, base]); put(base, rect(718, top - 118, 24, base - top + 118, "#bfe0ea", 'opacity=".5"') + rect(716, top - 122, 28, 8, "#8b98a1") + rect(716, base - 8, 28, 8, "#8b98a1") + line(`M730 ${top - 114}V${base - 8}`, "#ffffff", 3, 'opacity=".7"'), null); };
    glass(476, 770); glass(930, 1262);
    put(930, `<g id="barrier">${rect(716, 806, 28, 124, "#6e7b85", 'rx="6"')}<path d="M722 812h16v104h-16z" fill="#e0503c"/><path d="M722 834l16-14v18l-16 14zM722 872l16-14v18l-16 14zM722 910l16-14v18l-16 14z" fill="#fff"/></g>`);
    for (const [x, y] of [[90, 720], [260, 720]]) { solid(x, y, 14, 10); put(y, rect(x - 3, y - 66, 6, 66, "#7d8890") + oval(x, y, 14, 5, "#7d8890") + oval(x, y - 66, 6, 5, "#d9b63c")); }
    put(721, line("M90 656Q175 700 260 656", "#c8372b", 6));

    // The luggage belts, going round
    const carousel = (cx, colours) => {
      solids.push([cx - 250, 850, cx + 250, 980]);
      put(980, oval(cx, 966, 266, 34, "#1d2a3a33") + rect(cx - 250, 890, 500, 84, "#59656f", 'rx="42"') + rect(cx - 250, 868, 500, 84, "#33393e", 'rx="42"') + rect(cx - 186, 894, 372, 32, "#c9d2d8", 'rx="16"') + each(18, i => line(`M${cx - 220 + i * 26} 872v20M${cx - 220 + i * 26} 930v20`, "#1d2024", 3))
        + `<svg x="${cx - 210}" y="812" width="420" height="84"><g class="belt">${each(6, i => { const at = i * 130 - 230, c = colours[i % 2]; return rect(at, 30, 52, 44, c, 'rx="7"') + rect(at + 16, 20, 20, 11, "none", 'stroke="#2b2136" stroke-width="4"') + rect(at + 10, 30, 4, 44, "#00000026") + rect(at + 38, 30, 4, 44, "#00000026"); })}</g></svg>`);
    };
    carousel(1120, ["#c8372b", "#2f6f9f"]); carousel(1820, ["#e0a22e", "#4d8a5a"]);
    solids.push([1370, 1000, 1570, 1060]);
    put(1060, sign("luggage", 1470, 980, { colour: BLUE, width: 190, height: 58 }) + line("M1400 1038V1060M1540 1038V1060", "#8b98a1", 6));
    trolleys(t, 900, 620, 8); trolleys(t, 1660, 620, 7);
    // The way out
    solids.push([2190, 440, 2470, 540]);
    put(540, `<g role="button" tabindex="0" data-person="toArrivals" aria-label="Way out">` + rect(2182, 250, 296, 296, "none", 'class="halo" rx="10"') + rect(2190, 256, 280, 284, "#7d868b") + rect(2206, 272, 248, 268, "#fff8e6") + rect(2206, 272, 248, 60, "#ffffff") + rect(2206, 272, 60, 268, "#cfe3ea", 'opacity=".8"') + rect(2394, 272, 60, 268, "#cfe3ea", 'opacity=".8"') + "</g>" + board(t, 2330, 178, 260, "ARRIVALS"));
    seats(t, 2340, 860); plants(t, [[800, 560], [2110, 560], [2560, 1190]]);
    for (const x of [1470, 2140]) column(t, x);
    travellers(t, [[300, 1130, "#5b7fb0", "#2b2136", "side", "#e0a22e"], [1290, 790, "#e0a22e", "#b9b9c3", "side", "#4d8a5a"], [1960, 1080, "#c65d7b", "#5b3a29", "back", "#2f6f9f"]]);
    // A low pale hall with a band of daylight and round lamps, and the runway outside
    return rect(0, 0, 2640, 476, "#dfe2e1") + rect(0, 0, 2640, 112, "#eef0ee") + rect(0, 46, 2640, 20, "#fff8e0") + each(22, i => oval(60 + i * 120, 88, 20, 6, "#fffdf0")) + rect(0, 112, 2640, 6, "#b9c0c1") + each(12, i => rect(760, 142 + i * 26, 1880, 2, "#c6cccc"))
      + rect(30, 150, 650, 290, "#a9d8ee") + `<path d="M30 372q110-70 210-24 90-60 190-6 120-56 250 10v88H30z" fill="#7fb58a"/>` + rect(30, 400, 650, 40, "#9aa3a8") + plane(t, 330, 352, .95) + each(4, i => rect(26 + i * 217, 146, 10, 298, "#7d8f9b")) + rect(26, 146, 662, 8, "#7d8f9b") + rect(26, 438, 662, 8, "#7d8f9b")
      + [860, 1180, 1620, 1900].map((x, i) => rect(x, 190, 230, 200, ["#3f7f8c", "#7a9f4d", "#c98a3a", "#8a5a94"][i], 'stroke="#fff" stroke-width="7"') + `<path d="M${x + 4} 384v-50q60-70 112-20 50-70 110 6v64z" fill="#00000033"/><circle cx="${x + 172}" cy="240" r="20" fill="#fff2b8"/>`).join("")
      + granite(t) + star(t, 1470, 760) + star(t, 2330, 700) + rect(760, 1080, 1700, 14, "#f0c419", 'opacity=".7"');
  }

  // ---- The arrivals hall
  function arrivals(t) {
    const { rect, oval, line, each, put, solid, solids, at, person, stand, sign } = t;
    // The back wall: a counter under a signboard, with someone behind it.
    const counter = (cx, id, colour, who, more = "") => {
      solids.push([cx - 190, 440, cx + 190, 540]);
      put(540, `<g data-talk="${who}">` + rect(cx - 180, 250, 360, 200, "#eef2f4") + more + at(cx, 504, person(who), "front")
        + rect(cx - 180, 446, 360, 14, "#fbfcfd") + rect(cx - 180, 460, 360, 80, colour) + rect(cx - 180, 460, 360, 10, "#00000022") + each(3, i => rect(cx - 160 + i * 112, 482, 96, 42, "#ffffff2e", 'rx="6"')) + "</g>" + sign(id, cx, 176, { colour, width: 340, height: 74 }));
    };
    const rack = (cx, colour) => rect(cx, 312, 74, 128, "#cfd7dc") + each(12, i => rect(cx + 7 + (i % 3) * 21, 320 + Math.floor(i / 3) * 30, 18, 25, i % 2 ? colour : "#fff"));
    counter(1080, "mrt", "#7a3f98", "mrt", rack(910, "#b98acb") + rect(1150, 312, 100, 128, "#dfe6ea") + rect(1162, 324, 76, 56, "#7a3f98") + rect(1162, 390, 76, 10, "#aab4ba"));
    // Arrivals, on a board over the vending machines
    solids.push([1650, 440, 2030, 540]);
    put(540, rect(1660, 176, 360, 150, "#243240", 'rx="8" stroke="#8b98a1" stroke-width="5"') + `<text x="1840" y="210" font-size="22" font-weight="800" fill="#ffd75e" text-anchor="middle" letter-spacing="3">ARRIVALS</text>` + ["SINGAPORE", "TOKYO", "BANGKOK"].map((city, i) => `<text x="1684" y="${244 + i * 32}" font-size="21" font-weight="700" fill="#e8f1f4">${city}</text>` + rect(1944, 228 + i * 32, 50, 16, i ? "#9fd0c0" : "#ffd75e", 'rx="4"')).join("")
      + ["#2f7f92", "#c8372b", "#4d8a5a"].map((colour, k) => rect(1664 + k * 120, 346, 112, 194, colour, 'rx="8"') + rect(1674 + k * 120, 358, 70, 120, "#e3f2f7", 'rx="4"') + each(9, i => rect(1680 + k * 120 + (i % 3) * 21, 366 + Math.floor(i / 3) * 38, 14, 28, ["#e0a22e", "#d9452f", "#3b78b5", "#7a9f4d"][(i + k) % 4], 'rx="3"')) + rect(1752 + k * 120, 392, 14, 40, "#f4f7f9") + rect(1674 + k * 120, 492, 70, 24, "#2b2136")).join(""));
    // The way down to the trains
    PASAR_ESCALATOR.machines(t, "machineAirport", [1310], 392, "#743691");
    PASAR_ESCALATOR.draw(t, { who: "down", label: "Go down to the MRT", cx: 1408, up: false, way: 1, run: 200 });
    put(540, sign("mrt", PASAR_ESCALATOR.middle("down"), 176, { colour: "#743691", rail: "down", width: 250, height: 74 }));
    // Toilets
    solids.push([2005, 440, 2265, 540]);
    put(540, rect(2015, 250, 240, 290, "#dbe5ea") + [2075, 2195].map((x, i) => rect(x - 44, 300, 88, 240, i ? "#c65d7b" : "#3b78b5") + `<circle cx="${x}" cy="356" r="13" fill="#fff"/><path d="${i ? `M${x} 374l24 52h-48z` : `M${x - 17} 374h34v52h-34z`}" fill="#fff"/>`).join("") + sign("toilet", 2135, 176, { colour: "#3b5f8a", width: 220, height: 74 }));

    // Where people come out, and the way through to the departure hall
    solids.push([130, 440, 410, 540], [2300, 440, 2580, 540]);
    put(540, rect(130, 256, 280, 284, "#7d868b") + rect(146, 272, 248, 268, "#dfe9ec") + line("M270 272V540", "#7d868b", 6) + rect(146, 400, 248, 8, "#7d868b") + board(t, 270, 178, 260, "ARRIVALS"));
    put(540, `<g role="button" tabindex="0" data-person="toDepartures" aria-label="Departure hall">` + rect(2292, 250, 296, 296, "none", 'class="halo" rx="10"') + rect(2300, 256, 280, 284, "#7d868b") + rect(2316, 272, 248, 268, "#fff3d6") + `<path d="M2316 372l248-60v52l-248 60z" fill="#9a6233"/>` + rect(2316, 470, 248, 70, "#5d3a22") + "</g>" + board(t, 2440, 178, 270, "DEPARTURES"));
    // Information desk
    solid(1460, 806, 280, 74);
    put(782, stand("info", true));
    put(806, `<g data-talk="info">` + `<path d="M1320 742q140-34 280 0v44q-140 40-280 0z" fill="#1f8a86"/><path d="M1312 738q148-38 296 0-148 34-296 0z" fill="#f4f7f9"/><circle cx="1460" cy="780" r="17" fill="#fff"/><path d="M1460 777v13m0-22v3" stroke="#1f8a86" stroke-width="6" stroke-linecap="round"/></g>`);

    seats(t, 1840, 960); seats(t, 1840, 1130); seats(t, 2300, 960); seats(t, 560, 960);
    plants(t, [[500, 560], [700, 560], [2280, 560], [2600, 1190]]);
    for (const x of [380, 1270, 1650, 2090]) column(t, x);
    trolleys(t, 560, 700, 5);
    travellers(t, [[2080, 700, "#7c9a4d", "#2b2136", "back", "#c8372b"], [2520, 860, "#c65d7b", "#5b3a29", "side", "#2f6f9f"], [1180, 860, "#e0a22e", "#b9b9c3", "side", "#4d8a5a"], [860, 1100, "#5b7fb0", "#2b2136", "side", "#e0a22e"]]);
    return roof(t, 300) + rect(0, 300, 2640, 146, "#d4d8d8") + each(5, i => rect(0, 318 + i * 26, 2640, 2, "#bcc3c4")) + rect(0, 296, 2640, 8, "#8b959a") + [620, 2130].map((x, i) => pillar(t, x, i ? -1 : 1)).join("") + `<g transform="translate(0 0)">${rect(1085, 46, 610, 62, "#1d2733", 'rx="5"')}<text x="1390" y="90" font-size="36" font-weight="800" fill="#fff" text-anchor="middle" letter-spacing="5">TAOYUAN AIRPORT · TPE</text></g>`
      + granite(t) + star(t, 820, 820) + rect(300, 870, 2200, 16, "#f0c419", 'opacity=".8"') + each(28, i => rect(330 + i * 78, 874, 26, 8, "#fff6cf")) + rect(1400, 580, 16, 290, "#f0c419", 'opacity=".8"');
  }

  // ---- The departure hall
  function departures(t) {
    const { rect, oval, line, each, put, solid, solids, at, person, sign } = t;
    // A row of check-in desks under a canopy of timber slats that leans out over them, with the belt behind
    const desks = (cx, half, inside, screens, over = "") => {
      solids.push([cx - half, 440, cx + half, 540]);
      put(540, inside(rect(cx - half, 236, half * 2, 214, "#6d4526") + each(13, i => rect(cx - half, 244 + i * 16, half * 2, 3, "#50301a")) + PASAR_TRANSPORT.belt(cx - half, 428, half * 2) + over
        + rect(cx - half, 446, half * 2, 16, "#1d1b1c") + rect(cx - half, 462, half * 2, 78, "#9a6233") + each(Math.floor(half / 30), i => rect(cx - half + 6 + i * 60, 470, 48, 62, "#a97040")) + rect(cx - half, 530, half * 2, 10, "#1d1b1c"))
        + `<path d="M${cx - half - 26} 176H${cx + half + 26}L${cx + half} 262H${cx - half}z" fill="#8a5730"/>` + each(8, i => `<path d="M${cx - half - 24 + i * 3} ${182 + i * 10}H${cx + half + 24 - i * 3}" stroke="${i % 2 ? "#5d3a1e" : "#b47a46"}" stroke-width="4"/>`) + each(Math.floor(half / 45), i => oval(cx - half + 45 + i * 90, 256, 10, 4, "#fff6cf"))
        + screens.map(dx => rect(cx + dx - 44, 270, 88, 50, "#15191f", 'rx="4"') + rect(cx + dx - 39, 275, 78, 40, "#4a3fa8") + each(2, k => rect(cx + dx - 32, 283 + k * 13, 50 - k * 14, 6, "#fff", 'opacity=".85"'))).join(""));
    };
    const quiet = svg => `<g>${svg}</g>`, clerk = (x, shirt) => at(x, 504, t.traveller(shirt, "#2b2136"), "front"), monitor = x => rect(x, 404, 46, 32, "#26343c", 'rx="3"') + rect(x + 18, 434, 10, 12, "#26343c");
    desks(740, 290, quiet, [-190, 0, 190], clerk(560, "#3b6fa5") + clerk(930, "#3b6fa5") + monitor(606) + monitor(842));
    desks(2010, 290, quiet, [-190, 0, 190], clerk(1830, "#a8453a") + clerk(2200, "#a8453a") + monitor(1876) + monitor(2112));
    desks(1380, 250, svg => `<g data-talk="departures">${svg}</g>`, [-180, 180], at(1380, 504, person("departures"), "front") + monitor(1180) + monitor(1530));
    put(541, sign("singapore", 1380, 88, { colour: BLUE, width: 340, height: 74 }));
    // Back to the arrivals hall
    solids.push([130, 440, 410, 540]);
    put(540, `<g role="button" tabindex="0" data-person="fromDepartures" aria-label="Arrivals hall">` + rect(122, 250, 296, 296, "none", 'class="halo" rx="10"') + rect(130, 256, 280, 284, "#7d868b") + rect(146, 272, 248, 268, "#eef2f3") + rect(146, 272, 248, 50, "#ffffff") + "</g>" + board(t, 270, 178, 260, "ARRIVALS"));
    // Ropes to queue along, seats and travellers
    for (const [a, b, y] of [[1130, 1290, 660], [1470, 1630, 660], [600, 880, 700], [1870, 2150, 700]]) { for (const x of [a, b]) solid(x, y, 14, 10); put(y, [a, b].map(x => rect(x - 3, y - 66, 6, 66, "#b9c0c4") + oval(x, y, 16, 5, "#8d9aa3") + oval(x, y - 66, 6, 5, "#dfe4e6")).join("") + line(`M${a} ${y - 60}Q${(a + b) / 2} ${y - 36} ${b} ${y - 60}`, "#c8372b", 7)); }
    seats(t, 480, 960); seats(t, 1060, 980); seats(t, 1700, 980); seats(t, 2340, 900);
    trolleys(t, 2400, 640, 5); plants(t, [[440, 560], [1060, 560], [1680, 560], [2560, 1190]]);
    for (const x of [780, 1380, 2000]) column(t, x);
    solid(2480, 1000, 90, 24); put(1000, oval(2480, 1000, 56, 9, "#1d2a3a33") + rect(2430, 760, 100, 236, "#1d2024", 'rx="5"') + rect(2438, 770, 84, 180, "#3d34a0") + each(7, i => rect(2446, 782 + i * 23, 40 + (i * 17) % 28, 7, i % 3 ? "#fff" : "#ffd75e")));
    travellers(t, [[700, 640, "#7c9a4d", "#2b2136", "back", "#c8372b"], [1960, 640, "#c65d7b", "#5b3a29", "back", "#2f6f9f"], [1250, 860, "#e0a22e", "#b9b9c3", "side", "#4d8a5a"], [2200, 1100, "#5b7fb0", "#2b2136", "side", "#e0a22e"]]);
    return roof(t, 330) + rect(0, 330, 2640, 116, "#33393d") + rect(0, 326, 2640, 8, "#8b959a") + [470, 2390].map((x, i) => pillar(t, x, i ? -1 : 1)).join("") + granite(t) + rect(300, 800, 2100, 14, "#1d2024", 'opacity=".35"');
  }
  return { gate, entry: { start: { x: 170, y: 1010 }, paint: entry }, start: { x: 270, y: 690 }, paint: arrivals, departures: { start: { x: 270, y: 690 }, paint: departures } };
})();
