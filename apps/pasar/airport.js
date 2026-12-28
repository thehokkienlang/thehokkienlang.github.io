// The arrivals hall at Taoyuan Airport (TPE): the passport desk on the left, then the information desk, the MRT ticket
// counter and the escalator down to the MRT. It is squeezed to fit. The high-speed rail has its own station (hsr.js).
// game.js passes in its drawing tools as `t`.
const PASAR_AIRPORT = {
  start: { x: 170, y: 1010 },
  // The barrier past the passport desk, which opens once the officer lets you through.
  gate: [716, 770, 744, 930],
  paint(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, person, stand, sign } = t;
    const ink = "#2f3b4c";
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
    solids.push([1330, 440, 1590, 540]);
    put(540, `<g role="button" tabindex="0" data-person="down" aria-label="Go down to the MRT"><rect class="halo" x="1326" y="250" width="268" height="296" rx="12"/>` + rect(1336, 262, 248, 278, "#46525f")
      + each(9, i => rect(1372 + i * 4, 312 + i * 25, 176 - i * 8, 13, i % 2 ? "#7f8b96" : "#98a4ae")) + `<path d="M1336 540V300l40-14v254zM1584 540V300l-40-14v254z" fill="#c9d2d8"/>` + line("M1356 540V300M1564 540V300", "#2b2136", 7)
      + `<path d="M1460 350v64m-22-22l22 24 22-24" fill="none" stroke="#ffd75e" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g>` + sign("mrt", 1460, 176, { colour: "#743691", rail: "down", width: 250, height: 74 }));
    // Toilets
    solids.push([2005, 440, 2265, 540]);
    put(540, rect(2015, 250, 240, 290, "#dbe5ea") + [2075, 2195].map((x, i) => rect(x - 44, 300, 88, 240, i ? "#c65d7b" : "#3b78b5") + `<circle cx="${x}" cy="356" r="13" fill="#fff"/><path d="${i ? `M${x} 374l24 52h-48z` : `M${x - 17} 374h34v52h-34z`}" fill="#fff"/>`).join("") + sign("toilet", 2135, 176, { colour: "#3b5f8a", width: 220, height: 74 }));

    // Flights to Singapore, as big as the train counters
    counter(2440, "singapore", "#1f6f8f", "departures", rect(2276, 300, 118, 140, "#a9d8ee") + rect(2276, 410, 118, 30, "#9aa3a8") + `<g transform="translate(2335 392) scale(.36)"><path d="M-150 0Q-132-30-60-30H80Q140-24 150 0 140 22 80 26H-60Q-136 24-150 0z" fill="#fff"/><path d="M-138-14L-176-82h34l54 54z" fill="#d9452f"/><path d="M-20 6L-84 66h44L52 8z" fill="#cfd9df"/></g>` + rect(2270, 296, 130, 8, "#7d8f9b")
      + rect(2490, 300, 116, 96, "#243240", 'rx="6"') + each(4, i => rect(2502, 314 + i * 19, 40 + (i * 23) % 34, 8, i ? "#9fd0c0" : "#ffd75e") + rect(2584, 314 + i * 19, 12, 8, "#9fd0c0")));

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

    // Luggage carousel
    solids.push([860, 960, 1210, 1080]);
    put(1080, oval(1035, 1050, 186, 46, "#1d2a3a33") + rect(860, 990, 350, 72, "#59656f", 'rx="36"') + rect(860, 972, 350, 72, "#39424b", 'rx="36"') + rect(908, 994, 254, 28, "#c9d2d8", 'rx="14"')
      + [[900, 1006, "#c8372b"], [986, 990, "#2f6f9f"], [1080, 990, "#e0a22e"], [1166, 1008, "#4d8a5a"]].map(([x, y, colour]) => rect(x - 22, y - 44, 44, 44, colour, 'rx="7"') + rect(x - 9, y - 54, 18, 10, "none", 'stroke="#2b2136" stroke-width="4"') + rect(x - 12, y - 44, 4, 44, "#00000026") + rect(x + 8, y - 44, 4, 44, "#00000026")).join("")
      + sign("luggage", 1035, 1066, { colour: "#33475b", width: 190, height: 58 }));
    solids.push([940, 1062, 1130, 1126]);

    // Information desk
    solid(1460, 806, 280, 74);
    put(782, stand("info", true));
    put(806, `<g data-talk="info">` + `<path d="M1320 742q140-34 280 0v44q-140 40-280 0z" fill="#1f8a86"/><path d="M1312 738q148-38 296 0-148 34-296 0z" fill="#f4f7f9"/><circle cx="1460" cy="780" r="17" fill="#fff"/><path d="M1460 777v13m0-22v3" stroke="#1f8a86" stroke-width="6" stroke-linecap="round"/></g>`);

    // Seats, plants, columns and other travellers
    const seats = (cx, base) => { solid(cx, base, 250, 44); for (let i = 0; i < 4; i++) t.sit(cx - 91 + i * 60, base + 4, { base }); put(base, oval(cx, base, 136, 12, "#1d2a3a2e") + rect(cx - 120, base - 14, 240, 6, "#7d8890") + each(4, i => rect(cx - 118 + i * 60, base - 74, 54, 42, "#2f7f92", 'rx="8"') + rect(cx - 118 + i * 60, base - 36, 54, 20, "#3f9db3", 'rx="6"'))); };
    seats(1840, 960); seats(1840, 1130); seats(2300, 960);
    for (const [x, y] of [[800, 560], [2560, 1190]]) { solid(x, y, 56, 24); put(y, oval(x, y, 34, 9, "#1d2a3a33") + rect(x - 22, y - 38, 44, 38, "#e6e9ea", 'rx="6"') + each(5, i => `<path d="M${x} ${y - 36}q${-46 + i * 23}-24 ${-40 + i * 20}-74 ${24 - i * 6} 30 ${40 - i * 20} 74z" fill="${i % 2 ? "#4d9a5c" : "#2f7a47"}"/>`)); }
    for (const x of [1270, 1650, 2090]) { solid(x, 1190, 54, 30); put(1190, oval(x, 1190, 44, 11, "#1d2a3a33") + rect(x - 25, 760, 50, 430, "#dfe6ea") + rect(x - 25, 760, 14, 430, "#f3f6f8") + rect(x - 29, 1168, 58, 22, "#9aa7b0"), [x, 42, 400]); }
    const bag = (x, y, colour) => rect(x - 14, y - 46, 28, 42, colour, 'rx="5"') + line(`M${x - 7} ${y - 46}v-20h14v20`, "#4c5660", 4) + oval(x - 8, y - 3, 4, 4, "#2b2136") + oval(x + 8, y - 3, 4, 4, "#2b2136");
    for (const [x, y, shirt, hair, view, colour] of [[2080, 700, "#7c9a4d", "#2b2136", "back", "#c8372b"], [2560, 860, "#c65d7b", "#5b3a29", "side", "#2f6f9f"], [1180, 860, "#e0a22e", "#b9b9c3", "side", "#4d8a5a"], [300, 1130, "#5b7fb0", "#2b2136", "side", "#e0a22e"]]) { solid(x + 14, y, 84, 16); put(y, at(x, y, traveller(shirt, hair), view) + bag(x + 42, y, colour)); }

    // The walls, the windows and the floor
    const plane = (x, y, size) => `<g transform="translate(${x} ${y}) scale(${size})"><path d="M-150 0Q-132-30-60-30H80Q140-24 150 0 140 22 80 26H-60Q-136 24-150 0z" fill="#fff"/><path d="M-138-14L-176-82h34l54 54z" fill="#d9452f"/><path d="M-20 6L-84 66h44L52 8z" fill="#cfd9df"/>${each(9, i => oval(-52 + i * 17, -10, 5, 6, "#4d7f9c"))}<path d="M112-20q18 4 28 14h-30z" fill="#4d7f9c"/></g>`;
    const hall = rect(0, 0, 2640, 476, "#f3f6f8") + rect(0, 0, 2640, 120, "#dde5ea") + each(22, i => rect(20 + i * 122, 44, 84, 18, "#fffdf0", 'rx="9"')) + rect(0, 116, 2640, 8, "#b5c2ca")
      + rect(30, 150, 650, 290, "#a9d8ee") + `<path d="M30 372q110-70 210-24 90-60 190-6 120-56 250 10v88H30z" fill="#7fb58a"/>` + rect(30, 400, 650, 40, "#9aa3a8") + plane(330, 352, .95) + each(4, i => rect(26 + i * 217, 146, 10, 298, "#7d8f9b")) + rect(26, 146, 662, 8, "#7d8f9b") + rect(26, 438, 662, 8, "#7d8f9b")
      + rect(0, 446, 2640, 30, "#c3ced5")
      + `<text x="1460" y="100" font-size="40" font-weight="800" fill="${ink}" text-anchor="middle" letter-spacing="6">TAOYUAN AIRPORT · TPE</text>`;
    const floor = rect(0, 476, 2640, 924, "url(#terrazzo)") + rect(0, 476, 2640, 30, "#1d2a3a14") + rect(760, 870, 1840, 16, "#f0c419", 'opacity=".8"') + each(24, i => rect(790 + i * 76, 874, 26, 8, "#fff6cf")) + rect(1452, 560, 16, 310, "#f0c419", 'opacity=".8"') + rect(0, 1290, 2640, 110, "#c3ced5") + rect(0, 1290, 2640, 8, "#94a3ad");
    return hall + floor;
  },
};
