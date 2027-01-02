// Taoyuan Airport (TPE): Terminal 1, which flights from Changi's Terminal 1 come to. It is in five rooms: passport control upstairs, the luggage hall below it, the
// arrivals hall with the information desk and the way down to the MRT, and the departure hall with the counter for Singapore. The gate is a fourth one. They are drawn from photographs:
// a great curved roof of white slats with the daylight between them, leaning pillars of dark marble, check-in desks under timber canopies, and blue signs.
// All of it is squeezed to fit. The high-speed rail has its own station (hsr.js). game.js passes in its drawing tools as `t`.
const PASAR_AIRPORT = (() => {
  "use strict";
  // The barrier past the passport desk, which opens once the officer lets you through.
  const gate = [626, 772, 716, 800];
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
  // ---- Passport control. No photographs of the desks are published, so only the corridor's look is from photographs of this terminal: a cream ceiling lit from a
  // cove, rows of round lamps, and a star in the floor. You come in at the front, queue for a booth, and go on past it once the officer lets you through.
  const BOOTHS = [520, 900, 1280, 1660];
  function entry(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, stand, sign } = t;
    // A line of booths right across the hall, with a way through beside each. Only the one beside your officer opens.
    solids.push([0, 772, 626, 800], [716, 772, 2640, 800]);
    const booth = (cx, number, open) => rect(cx - 104, 708, 196, 14, "#f4f7f9") + rect(cx - 104, 722, 196, 78, "#2f5f8f") + rect(cx - 104, 722, 196, 9, "#00000022") + rect(cx - 92, 742, 172, 48, "#ffffff1f", 'rx="5"') + rect(cx - 90, 668, 54, 40, "#26343c", 'rx="4"') + rect(cx - 68, 704, 12, 8, "#26343c")
      + rect(cx + 52, 690, 30, 18, "#8d9aa3", 'rx="3"') + rect(cx + 58, 682, 18, 12, "#1d2024", 'rx="3"') + rect(cx - 108, 600, 7, 200, "#8b98a1") + rect(cx - 128, 566, 48, 46, BLUE, 'rx="4" stroke="#fff" stroke-width="2.5"') + `<text x="${cx - 104}" y="600" font-size="30" font-weight="800" fill="#fff" text-anchor="middle">${number}</text>` + `<circle cx="${cx - 104}" cy="622" r="6" fill="${open ? "#6fe08a" : "#ffb02e"}"/>`;
    const flap = (left, id = "") => `<g${id}>` + rect(left, 716, 90, 84, "#bfe0ea", 'opacity=".55"') + rect(left, 716, 90, 6, "#8b98a1") + `<path d="M${left + 8} 748h74v16h-74z" fill="#e0503c"/>` + [14, 38, 62].map(dx => `<path d="M${left + dx} 764l12-16h10l-12 16z" fill="#fff"/>`).join("") + "</g>";
    put(772, stand("officer", true));
    put(800, `<g data-talk="officer">${booth(520, 1, true)}</g>` + `<g id="barrier">${flap(626)}</g>`);
    BOOTHS.slice(1).forEach((cx, i) => {
      put(772, at(cx, 772, traveller(["#33475b", "#33475b", "#33475b"][i], ["#2b2136", "#5b3a29", "#b9b9c3"][i]), "front"));
      put(800, booth(cx, i + 2, i !== 1) + flap(cx + 106) + (i < 2 ? rect(cx + 196, 716, 80, 84, "#cfd9de", 'opacity=".8"') : ""));
    });
    put(800, rect(0, 716, 412, 84, "#cfd9de") + rect(0, 716, 412, 6, "#8b98a1") + rect(716, 716, 80, 84, "#cfd9de", 'opacity=".8"'));
    // The automatic gates, for people who have signed up for them
    put(800, rect(1856, 716, 60, 84, "#cfd9de") + each(5, i => { const x = 1930 + i * 118; return rect(x, 690, 34, 110, "#4c5660", 'rx="9"') + rect(x + 6, 698, 22, 30, i % 2 ? "#6fe08a" : "#8fd0f0", 'rx="4"') + (i < 4 ? rect(x + 38, 716, 36, 78, "#9fd3ea", 'opacity=".7" rx="5"') + rect(x + 78, 716, 36, 78, "#9fd3ea", 'opacity=".7" rx="5"') : ""); }) + rect(2440, 716, 200, 84, "#cfd9de"));
    // Queues, with belts between the posts. The one on the left is short, and yours.
    const queue = (xs, ys) => { for (const y of ys) { xs.forEach(x => solid(x, y, 14, 10)); put(y, xs.map(x => rect(x - 3, y - 62, 6, 62, "#b9c0c4") + oval(x, y, 15, 5, "#8d9aa3") + oval(x, y - 62, 6, 4, "#e4e9eb")).join("") + xs.slice(1).map((x, i) => rect(xs[i], y - 58, x - xs[i], 9, "#1f8a5a")).join("")); xs.slice(1).forEach((x, i) => solids.push([xs[i], y - 10, x, y])); } };
    for (const x of [420, 640]) { for (const y of [900, 1010, 1120]) solid(x, y, 14, 10); solids.push([x - 5, 890, x + 5, 1120]); put(1121, [900, 1010, 1120].map(y => rect(x - 3, y - 62, 6, 62, "#b9c0c4") + oval(x, y, 15, 5, "#8d9aa3") + oval(x, y - 62, 6, 4, "#e4e9eb")).join("") + `<path d="M${x} 842V1062" stroke="#1f8a5a" stroke-width="9"/>`); }
    queue([800, 1000, 1200, 1400, 1600, 1760], [900, 1010, 1120]);
    // The escalator down to the luggage
    PASAR_ESCALATOR.draw(t, { who: "toBags", label: "Go down to the luggage", cx: 1420, up: false, way: 1, shell: "#9aa3a8" });
    put(540, sign("luggage", PASAR_ESCALATOR.middle("toBags"), 176, { colour: BLUE, width: 260, height: 74 }) + `<g transform="translate(${PASAR_ESCALATOR.middle("toBags") + 176} 213)"><path d="M0-20V14M-16 0L0 18 16 0" fill="none" stroke="${BLUE}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></g>`);
    put(541, sign("passport", 520, 176, { colour: BLUE, width: 260, height: 74 }));
    plants(t, [[800, 560], [1960, 560], [2560, 560]]);
    travellers(t, [[900, 870, "#c65d7b", "#5b3a29", "back", "#2f6f9f"], [1280, 870, "#7c9a4d", "#b9b9c3", "back", "#c8372b"], [1660, 870, "#e0a22e", "#2b2136", "back", "#4d8a5a"], [1100, 980, "#5b7fb0", "#2b2136", "side", "#e0a22e"], [1500, 980, "#8a5a94", "#5b3a29", "side", "#2f6f9f"], [960, 1090, "#4d8a5a", "#2b2136", "side", "#c8372b"], [1340, 1090, "#d9707a", "#b9b9c3", "side", "#33475b"], [2200, 900, "#33587a", "#2b2136", "back", "#e0a22e"]]);
    const windows = rect(0, 150, 360, 290, "#a9d8ee") + `<path d="M0 372q110-70 210-24 90-60 150-6v98H0z" fill="#7fb58a"/>` + rect(0, 400, 360, 40, "#9aa3a8") + plane(t, 190, 356, .8) + each(4, i => rect(-4 + i * 120, 146, 8, 298, "#7d8f9b")) + rect(0, 146, 364, 8, "#7d8f9b");
    return rect(0, 0, 2640, 476, "#ece6da") + rect(0, 0, 2640, 112, "#f5f0e6") + rect(0, 26, 2640, 26, "#fff3cf") + `<path d="M0 52H2640V60H0z" fill="#d9cdb4"/>` + each(22, i => oval(60 + i * 120, 88, 22, 7, "#fffdf0") + oval(60 + i * 120, 88, 22, 7, "none", 'stroke="#cfc4ac" stroke-width="2"')) + rect(0, 112, 2640, 6, "#c9bea6") + windows
      + each(4, i => { const x = [730, 1010, 2040, 2320][i]; return rect(x, 190, 236, 200, ["#3f7f8c", "#7a9f4d", "#c98a3a", "#8a5a94"][i], 'stroke="#fff" stroke-width="7"') + `<path d="M${x + 4} 386v-54q60-74 114-20 52-74 114 6v68z" fill="#00000033"/><circle cx="${x + 178}" cy="242" r="20" fill="#fff2b8"/>`; }) + rect(0, 440, 2640, 36, "#b9ad96")
      + rect(0, 476, 2640, 924, "url(#terrazzo)") + rect(0, 476, 2640, 924, "#cbb791", 'opacity=".3"') + each(8, i => rect(0, 560 + i * 104, 2640, 2, "#00000014")) + star(t, 1180, 660) + star(t, 2180, 1060) + rect(440, 818, 180, 8, "#f0c419") + each(3, i => rect(800 + i * 380, 818, 200, 8, "#f0c419")) + rect(0, 1290, 2640, 110, "#b9ad96") + rect(0, 1290, 2640, 8, "#94886e");
  }

  // ---- The luggage hall, from photographs taken there in 2024: belts with steel rims and overlapping rubber slats, a box with the belt's number, a dark speckled floor
  // with broad white stripes, a band of timber over the counters, trolleys with blue handles, pillars of dark green marble, and green ropes at customs.
  function bags(t) {
    const { rect, oval, line, each, put, solid, solids, sign } = t;
    // The belt comes in from the bottom of the picture, goes round and leaves the same way. Each case rides along ROUTE (.ride in styles.css).
    const ROUTE = "M1000 1470V970Q1000 880 1090 880H1710Q1800 880 1800 970V1470", CASES = 13, LAP = 54;
    const along = (colour, width, more = "") => `<path d="${ROUTE}" fill="none" stroke="${colour}" stroke-width="${width}" ${more}/>`;
    const suitcase = i => { const w = [50, 42, 56][i % 3], h = [46, 56, 40][i % 3], c = ["#c8372b", "#2f6f9f", "#e0a22e", "#4d8a5a", "#8a5a94", "#33383c"][i % 6]; return oval(0, 10, w / 2 + 4, 7, "#00000040") + rect(-w / 2, 10 - h, w, h, c, 'rx="7"') + rect(-10, 0 - h, 20, 11, "none", 'stroke="#2b2136" stroke-width="4"') + each(3, k => rect(-w / 2 + 8 + k * (w - 20) / 2, 14 - h, 3, h - 8, "#00000030")) + rect(-w / 2 + 4, 12, 8, 5, "#1d2024") + rect(w / 2 - 12, 12, 8, 5, "#1d2024"); };
    solids.push([944, 836, 1856, 1400]);
    put(926, `<g transform="translate(0 24)">${along("#00000038", 122)}</g><g transform="translate(0 18)">${along("#7f888d", 116)}</g><g transform="translate(0 9)">${along("#a9b2b7", 116)}</g>` + along("#d5dbde", 116) + along("#f3f6f7", 110) + along("#aab3b8", 102) + along("#24282b", 92) + along("#3a4045", 92, 'class="slats" stroke-dasharray="20 6"') + along("#15181a", 92, 'class="slats" stroke-dasharray="2.5 23.5"')
      + each(CASES, i => `<g class="ride" style="offset-path:path('${ROUTE}');offset-distance:${(i * 100 / CASES).toFixed(2)}%;animation-duration:${LAP}s;animation-delay:-${(i * LAP / CASES).toFixed(2)}s">${suitcase(i)}</g>`));
    // The belt's number on a pillar, over a screen, with a sloping housing behind it
    put(1090, `<path d="M1180 1090V1010L1330 960H1480L1620 1010V1090z" fill="#efe6d6" stroke="#c9bda6" stroke-width="3"/><path d="M1180 1010L1330 960H1480L1620 1010z" fill="#fbf5ea"/>` + rect(1342, 838, 116, 236, "#17191d", 'rx="5"') + rect(1350, 846, 100, 84, BLUE, 'rx="3"') + `<text x="1400" y="912" font-size="66" font-weight="800" fill="#fff" text-anchor="middle">4</text>` + rect(1352, 942, 96, 62, "#5d7f92") + rect(1352, 980, 96, 24, "#3f5866") + each(3, i => oval(1374 + i * 26, 978, 8, 12, ["#c8d4da", "#e0a22e", "#d9e2e6"][i])) + rect(1326, 1068, 148, 12, "#26292e"));
    // Trolleys with blue handles, pushed together in rows
    const carts = (x, base, count) => { solid(x + count * 13, base, count * 26 + 70, 30); put(base, oval(x + count * 13, base, count * 14 + 50, 10, "#00000030") + each(count, i => `<g transform="translate(${x + i * 26} ${base})">` + line("M-24-10H36M-22-10L-34-82", "#c9d1d5", 5, 'stroke-linejoin="round"') + rect(-30, -62, 46, 26, "#dfe5e8", 'rx="3" stroke="#98a3a9" stroke-width="2"') + each(4, k => rect(-25 + k * 10, -60, 2, 22, "#98a3a9")) + rect(-26, -32, 40, 14, ["#c8372b", "#f4f7f8", "#2f8f5b"][i % 3]) + line("M-46-82h26", "#2456c8", 9, 'stroke-linecap="round"') + oval(-18, -5, 6, 6, "#1d2024") + oval(30, -5, 6, 6, "#1d2024") + "</g>")); };
    carts(240, 760, 12); carts(240, 880, 12); carts(240, 1000, 12); carts(1180, 640, 11); carts(1940, 1130, 6);
    // Dark green marble pillars, right up to the ceiling
    for (const x of [655, 2560]) { solid(x, 1190, 60, 32); put(1190, oval(x, 1190, 48, 11, "#00000038") + rect(x - 28, 0, 56, 1190, "#1f3a33") + rect(x - 28, 0, 14, 1190, "#2f5247") + each(11, i => `<path d="M${x - 28} ${70 + i * 104}q20 ${i % 2 ? 26 : -22} 34 6t22 ${i % 2 ? -18 : 20}" fill="none" stroke="#8fb0a4" stroke-width="2" opacity=".6"/>` + rect(x - 28, 40 + i * 108, 56, 2, "#14261f")) + rect(x - 32, 1166, 64, 24, "#d5dbde"), [x, 44, 1130]); }
    // Customs: the crest, the green ropes, and the way out past the counter
    solids.push([2190, 440, 2470, 540]);
    put(540, `<g role="button" tabindex="0" data-person="toArrivals" aria-label="Way out">` + rect(2182, 250, 296, 296, "none", 'class="halo" rx="10"') + rect(2190, 256, 280, 284, "#9aa3a8") + rect(2206, 272, 248, 268, "#fff8e6") + rect(2206, 272, 248, 60, "#ffffff") + rect(2206, 272, 60, 268, "#cfe3ea", 'opacity=".8"') + rect(2394, 272, 60, 268, "#cfe3ea", 'opacity=".8"') + rect(2220, 286, 52, 26, "#1f9d5a", 'rx="4"') + line("M2232 299h24m-9-8l9 8-9 8", "#fff", 4) + "</g>" + board(t, 2330, 178, 260, "ARRIVALS"));
    for (const x of [2170, 2490]) { for (const y of [640, 760, 880]) solid(x, y, 14, 10); solids.push([x - 5, 630, x + 5, 880]); put(881, [640, 760, 880].map(y => rect(x - 3, y - 66, 7, 66, "#c9d1d5") + oval(x, y, 17, 6, "#8d9aa3") + oval(x, y - 66, 7, 4, "#eef2f4")).join("") + `<path d="M${x} 580V818" stroke="#1f9d5a" stroke-width="9"/>`); }
    // A beagle in a green coat, who sniffs for food that isn't allowed in
    solid(2110, 720, 70, 18);
    put(720, `<g transform="translate(2110 720)">` + oval(0, 0, 40, 8, "#00000038") + `<path d="M-30-4v-22q0-14 16-14h26l10-16h16v18q0 8-8 10v24h-9v-16h-32v16h-9v-16q-4 2-4 16z" fill="#f4ead8"/><path d="M-28-34q4-8 14-8h20v18h-32z" fill="#1f8a5a"/><path d="M12-38l10-20q10-6 18 0 6 4 4 12l-6 6z" fill="#a8683a"/><path d="M20-58q-10 2-8 20 8 2 12-6z" fill="#6f4020"/><circle cx="33" cy="-52" r="2.5" fill="#2b2136"/><circle cx="44" cy="-46" r="3.5" fill="#2b2136"/><path d="M-30-30q-14-6-12-22" fill="none" stroke="#a8683a" stroke-width="6" stroke-linecap="round"/></g>`);
    // Purple seats by the wall, a few people waiting, and the moving stairs you came down
    const purple = (cx, base) => { solid(cx, base, 250, 44); for (let i = 0; i < 4; i++) t.sit(cx - 91 + i * 60, base + 4, { base }); put(base, oval(cx, base, 136, 12, "#00000030") + rect(cx - 120, base - 14, 240, 6, "#aab3b8") + each(4, i => rect(cx - 118 + i * 60, base - 74, 54, 42, "#5a3f8c", 'rx="8"') + rect(cx - 118 + i * 60, base - 36, 54, 20, "#7557ad", 'rx="6"'))); };
    purple(2330, 1040);
    travellers(t, [[1240, 780, "#e0a22e", "#b9b9c3", "front", "#4d8a5a"], [1560, 770, "#5b7fb0", "#2b2136", "front", "#c8372b"], [860, 1060, "#4d8a5a", "#2b2136", "side", "#8a5a94"], [1950, 930, "#c65d7b", "#5b3a29", "side", "#2f6f9f"], [2270, 720, "#33475b", "#2b2136", "back", "#e0a22e"]]);
    solids.push([60, 440, 470, 560]);
    put(541, rect(330, 96, 150, 96, "#26292e") + `<path d="M96 560L380 150h86L190 560z" fill="#aab3b8"/><path d="M112 546L392 150h56L172 546z" fill="#3a4045"/>` + each(15, i => line(`M${120 + i * 19} ${540 - i * 27}h52`, "#d3d9dc", 4)) + [["M94 540Q74 538 76 514Q78 490 104 490H112L390 90", "V152L112 548z"], ["M176 562Q156 560 158 536Q160 512 186 512H194L470 112", "V150L194 562z"]].map(([grip, rest]) => `<path d="${grip}${rest}" fill="#cfe8f0" opacity=".5"/>` + line(grip, "#15181b", 10, 'stroke-linejoin="round" stroke-linecap="round"')).join("") + each(5, i => line(`M${212 + i * 52} ${488 - i * 75.400}v46`, "#eef6f8", 3, 'opacity=".9"')) + rect(330, 78, 156, 20, "#d5dbde"));

    // The boards: where each flight's luggage is, with a blue arrow at the end of each row
    const info = (x, rows) => rect(x, 128, 320, 116, "#15191f", 'rx="4" stroke="#3a4045" stroke-width="4"') + rect(x + 6, 134, 308, 15, "#2f3f5c") + each(rows, i => rect(x + 12, 156 + i * 14, 46 + (i * 17) % 30, 7, "#ffb03a") + rect(x + 118, 156 + i * 14, 58, 7, "#f4f7f8") + rect(x + 196, 156 + i * 14, 40, 7, "#f4f7f8") + rect(x + 250, 153 + i * 14, 14, 11, "#f4f7f8") + `<path d="M${x + 304} ${157 + i * 14}h-20v-4l-9 7 9 7v-4h20z" fill="#5fc4ea"/>`);
    const beams = each(7, i => `<path d="M${-200 + i * 460} 0h150l230 118h-150z" fill="#f6f4ee"/><path d="M${-50 + i * 460} 0h26l230 118h-26z" fill="#c9c5bb"/>`) + each(12, i => `<path d="M${60 + i * 230} 26h86l30 16h-86z" fill="#fffef2"/>`);
    const timber = rect(0, 262, 2640, 78, "#7a4a28") + each(10, i => rect(0, 266 + i * 7.6, 2640, 4.4, i % 2 ? "#a8683a" : "#b97a46"));
    const shops = rect(0, 340, 2640, 20, "#f4f1ea") + rect(0, 360, 2640, 86, "#3a3f45") + each(9, i => { const x = 520 + i * 190; return x > 1900 ? "" : rect(x, 366, 176, 34, ["#d9569a", "#f4f7f8", "#2f9d6a", "#f4f7f8", "#3f8fc4"][i % 5]) + rect(x + 14, 376, 90, 8, ["#fff", "#c8372b", "#fff", "#2456a8", "#fff"][i % 5]) + rect(x, 404, 176, 42, "#e9e4da") + rect(x + 10, 410, 60, 20, "#9fd3ea"); });
    const stripes = each(9, i => `<path d="M${-260 + i * 380} 1290L${40 + i * 380} 476h96L${-100 + i * 380} 1290z" fill="#e9e5dc" opacity=".8"/>`);
    return rect(0, 0, 2640, 476, "#e2dfd7") + `<svg x="0" y="0" width="2640" height="118">${beams}</svg>` + rect(0, 116, 2640, 5, "#b9b4a8") + timber + shops + rect(1900, 246, 268, 200, "#f6f1e4") + `<circle cx="2034" cy="326" r="42" fill="#1f8a5a" stroke="#c9a540" stroke-width="7"/><path d="M2034 296v60M2012 314h44M2018 340q16 12 32 0" stroke="#f2d36a" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M1972 372q62 30 124 0" stroke="#c9a540" stroke-width="5" fill="none"/>`
      + [700, 1040, 1500].map(x => rect(x + 70, 116, 6, 14, "#3a4045") + rect(x + 244, 116, 6, 14, "#3a4045") + info(x, 6)).join("") + sign("customs", 2034, 166, { colour: "#1f8a5a", width: 230, height: 70 }) + sign("luggage", 1430, 262, { colour: BLUE, width: 300, height: 74 })
      + rect(0, 446, 2640, 30, "#4a4641") + rect(0, 476, 2640, 924, "#6b635b") + `<svg x="0" y="476" width="2640" height="814" viewBox="0 476 2640 814">${stripes}</svg>` + each(240, i => `<circle cx="${(i * 347) % 2640}" cy="${486 + (i * 193) % 800}" r="${1.4 + i % 3 * .5}" fill="${i % 3 ? "#a39a8e" : "#d3c9b8"}"/>`)
      + line("M918 1290V970Q918 798 1090 798H1710Q1882 798 1882 970V1290", "#f0c419", 12) + rect(0, 1290, 2640, 110, "#4a4641") + rect(0, 1290, 2640, 8, "#2f2c29");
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
    solids.push([465, 440, 845, 540]);
    put(540, `<g transform="translate(-1185 0)">` + rect(1660, 176, 360, 150, "#243240", 'rx="8" stroke="#8b98a1" stroke-width="5"') + `<text x="1840" y="210" font-size="22" font-weight="800" fill="#ffd75e" text-anchor="middle" letter-spacing="3">ARRIVALS</text>` + ["SINGAPORE", "TOKYO", "BANGKOK"].map((city, i) => `<text x="1684" y="${244 + i * 32}" font-size="21" font-weight="700" fill="#e8f1f4">${city}</text>` + rect(1944, 228 + i * 32, 50, 16, i ? "#9fd0c0" : "#ffd75e", 'rx="4"')).join("")
      + ["#2f7f92", "#c8372b", "#4d8a5a"].map((colour, k) => rect(1664 + k * 120, 346, 112, 194, colour, 'rx="8"') + rect(1674 + k * 120, 358, 70, 120, "#e3f2f7", 'rx="4"') + each(9, i => rect(1680 + k * 120 + (i % 3) * 21, 366 + Math.floor(i / 3) * 38, 14, 28, ["#e0a22e", "#d9452f", "#3b78b5", "#7a9f4d"][(i + k) % 4], 'rx="3"')) + rect(1752 + k * 120, 392, 14, 40, "#f4f7f9") + rect(1674 + k * 120, 492, 70, 24, "#2b2136")).join("") + "</g>");
    // The way down to the trains
    PASAR_ESCALATOR.machines(t, "machineAirport", [1310], 392, "#743691");
    PASAR_ESCALATOR.draw(t, { who: "down", label: "Go down to the MRT", cx: 1408, up: false, way: 1, run: 200 });
    put(540, sign("mrt", PASAR_ESCALATOR.middle("down"), 176, { colour: "#743691", rail: "down", width: 250, height: 74 }));
    // Toilets
    solids.push([1870, 440, 2130, 540]);
    put(540, rect(1880, 250, 240, 290, "#dbe5ea") + [1940, 2060].map((x, i) => rect(x - 44, 300, 88, 240, i ? "#c65d7b" : "#3b78b5") + `<circle cx="${x}" cy="356" r="13" fill="#fff"/><path d="${i ? `M${x} 374l24 52h-48z` : `M${x - 17} 374h34v52h-34z`}" fill="#fff"/>`).join("") + sign("toilet", 2000, 176, { colour: "#3b5f8a", width: 220, height: 74 }));

    // Where people come out, and the way through to the departure hall
    solids.push([130, 440, 410, 540], [2300, 440, 2580, 540]);
    put(540, rect(130, 256, 280, 284, "#7d868b") + rect(146, 272, 248, 268, "#dfe9ec") + line("M270 272V540", "#7d868b", 6) + rect(146, 400, 248, 8, "#7d868b") + board(t, 270, 178, 260, "ARRIVALS"));
    put(540, `<g role="button" tabindex="0" data-person="toDepartures" aria-label="Departure hall">` + rect(2292, 250, 296, 296, "none", 'class="halo" rx="10"') + rect(2300, 256, 280, 284, "#7d868b") + rect(2316, 272, 248, 268, "#fff3d6") + `<path d="M2316 372l248-60v52l-248 60z" fill="#9a6233"/>` + rect(2316, 470, 248, 70, "#5d3a22") + "</g>" + board(t, 2440, 178, 270, "DEPARTURES"));
    // Information desk
    solid(1460, 806, 280, 74);
    put(782, stand("info", true));
    put(806, `<g data-talk="info">` + `<path d="M1320 742q140-34 280 0v44q-140 40-280 0z" fill="#1f8a86"/><path d="M1312 738q148-38 296 0-148 34-296 0z" fill="#f4f7f9"/><circle cx="1460" cy="780" r="17" fill="#fff"/><path d="M1460 777v13m0-22v3" stroke="#1f8a86" stroke-width="6" stroke-linecap="round"/></g>`);

    seats(t, 1840, 960); seats(t, 1840, 1130); seats(t, 2300, 960); seats(t, 560, 960);
    plants(t, [[435, 560], [2215, 560], [2600, 1190]]);
    for (const x of [380, 1270, 1650, 2090]) column(t, x);
    trolleys(t, 560, 700, 5);
    travellers(t, [[2080, 700, "#7c9a4d", "#2b2136", "back", "#c8372b"], [2520, 860, "#c65d7b", "#5b3a29", "side", "#2f6f9f"], [1180, 860, "#e0a22e", "#b9b9c3", "side", "#4d8a5a"], [860, 1100, "#5b7fb0", "#2b2136", "side", "#e0a22e"]]);
    return roof(t, 300) + rect(0, 300, 2640, 146, "#d4d8d8") + each(5, i => rect(0, 318 + i * 26, 2640, 2, "#bcc3c4")) + rect(0, 296, 2640, 8, "#8b959a") + pillar(t, 1800) + `<g transform="translate(0 0)">${rect(1085, 46, 610, 62, "#1d2733", 'rx="5"')}<text x="1390" y="90" font-size="36" font-weight="800" fill="#fff" text-anchor="middle" letter-spacing="5">TAOYUAN AIRPORT · TPE</text></g>`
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
    // The way through to the gate, once you have checked in
    solids.push([2340, 440, 2600, 540]);
    put(540, `<g role="button" tabindex="0" data-person="toTpeGate" aria-label="Departure gate">` + rect(2332, 250, 276, 296, "none", 'class="halo" rx="10"') + rect(2340, 256, 260, 284, "#7d868b") + rect(2356, 272, 228, 268, "#eef2f3") + rect(2356, 272, 228, 50, "#ffffff") + each(3, i => rect(2360 + i * 100, 462, 20, 78, "#4c5660", 'rx="6"') + rect(2364 + i * 100, 468, 12, 10, "#6fe08a", 'rx="3"')) + "</g>" + board(t, 2470, 178, 270, "DEPARTURES"));
    // Ropes to queue along, seats and travellers
    for (const [a, b, y] of [[1130, 1290, 660], [1470, 1630, 660], [600, 880, 700], [1870, 2150, 700]]) { for (const x of [a, b]) solid(x, y, 14, 10); put(y, [a, b].map(x => rect(x - 3, y - 66, 6, 66, "#b9c0c4") + oval(x, y, 16, 5, "#8d9aa3") + oval(x, y - 66, 6, 5, "#dfe4e6")).join("") + line(`M${a} ${y - 60}Q${(a + b) / 2} ${y - 36} ${b} ${y - 60}`, "#c8372b", 7)); }
    seats(t, 480, 960); seats(t, 1060, 980); seats(t, 1700, 980); seats(t, 2340, 900);
    trolleys(t, 2130, 620, 4); plants(t, [[440, 560], [1060, 560], [1680, 560], [2560, 1190]]);
    for (const x of [780, 1380, 2000]) column(t, x);
    solid(2480, 1000, 90, 24); put(1000, oval(2480, 1000, 56, 9, "#1d2a3a33") + rect(2430, 760, 100, 236, "#1d2024", 'rx="5"') + rect(2438, 770, 84, 180, "#3d34a0") + each(7, i => rect(2446, 782 + i * 23, 40 + (i * 17) % 28, 7, i % 3 ? "#fff" : "#ffd75e")));
    travellers(t, [[700, 640, "#7c9a4d", "#2b2136", "back", "#c8372b"], [1960, 640, "#c65d7b", "#5b3a29", "back", "#2f6f9f"], [1250, 860, "#e0a22e", "#b9b9c3", "side", "#4d8a5a"], [2200, 1100, "#5b7fb0", "#2b2136", "side", "#e0a22e"]]);
    return roof(t, 330) + rect(0, 330, 2640, 116, "#33393d") + rect(0, 326, 2640, 8, "#8b959a") + pillar(t, 470) + granite(t) + rect(300, 800, 2100, 14, "#1d2024", 'opacity=".35"');
  }
  // ---- The gate: seats, the plane outside, and machines that sell drinks and snacks
  function boarding(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, sign } = t;
    solids.push([1950, 440, 2290, 540]);
    put(540, `<g role="button" tabindex="0" data-person="tpeGate" aria-label="Gate">` + rect(1944, 170, 352, 376, "none", 'class="halo" rx="12"') + rect(1956, 256, 328, 284, "#33393d") + rect(1970, 270, 210, 270, "#cfe3ea") + rect(1970, 432, 210, 108, "#8d9aa3") + `<path d="M1970 540l70-118h70l70 118z" fill="#6e7b85"/>` + line("M2075 270V540", "#7d868b", 7) + rect(2194, 282, 78, 66, "#15191f", 'rx="5"') + each(3, i => rect(2202, 292 + i * 18, 60 - (i * 17) % 26, 8, i ? "#9fd0c0" : "#ffd75e")) + rect(2192, 470, 86, 70, BLUE) + rect(2186, 462, 98, 10, "#fbfcfd") + at(2150, 540, traveller("#1f6f8f", "#3a2622"), "front") + "</g>");
    put(541, sign("singapore", 2120, 176, { colour: BLUE, width: 320, height: 74 }));
    solids.push([130, 440, 410, 540]);
    put(540, `<g role="button" tabindex="0" data-person="fromTpeGate" aria-label="Departure hall">` + rect(122, 250, 296, 296, "none", 'class="halo" rx="10"') + rect(130, 256, 280, 284, "#7d868b") + rect(146, 272, 248, 268, "#fff3d6") + `<path d="M146 372l248-60v52l-248 60z" fill="#9a6233"/>` + rect(146, 470, 248, 70, "#5d3a22") + "</g>" + board(t, 270, 178, 270, "DEPARTURES"));
    // The machines: drinks in the first, and crisp curls in the second. A spiral of the rack is always in the way of the name.
    solids.push([560, 440, 860, 540]);
    const drinks = ["#e0a22e", "#d9452f", "#3b78b5", "#7a9f4d"];
    put(540, rect(566, 296, 136, 244, "#2f7f92", 'rx="8"') + rect(578, 310, 88, 152, "#e3f2f7", 'rx="4"') + each(12, i => rect(585 + (i % 4) * 20, 318 + Math.floor(i / 4) * 48, 14, 36, drinks[(i * 3 + 1) % 4], 'rx="3"')) + rect(674, 350, 18, 48, "#f4f7f9") + rect(578, 486, 88, 30, "#1d2024")
      + `<g role="button" tabindex="0" data-person="snacks" aria-label="Snack machine">` + rect(712, 288, 152, 258, "none", 'class="halo" rx="10"') + rect(718, 296, 140, 244, "#c8372b", 'rx="8"') + rect(730, 310, 92, 166, "#fff6e2", 'rx="4"')
      + each(6, i => { const x = 754 + (i % 2) * 44, y = 356 + Math.floor(i / 2) * 54; return snack(x, y, .42, i % 2 ? "#4d8a3a" : "#d9452f") + rect(732 + (i % 2) * 44, y + 20, 44, 3, "#8d9aa3"); }) + rect(830, 350, 20, 50, "#f4f7f9") + rect(730, 492, 92, 28, "#1d2024") + "</g>");
    for (const [cx, base] of [[700, 800], [1020, 800], [1340, 800], [1660, 800], [700, 960], [1020, 960], [1340, 960], [1660, 960], [2260, 860]]) seats(t, cx, base);
    plants(t, [[480, 560], [920, 560], [1880, 560], [2380, 560]]);
    for (const x of [500, 1860]) column(t, x);
    travellers(t, [[1180, 660, "#c65d7b", "#5b3a29", "side", "#2f6f9f"], [2230, 690, "#7c9a4d", "#2b2136", "back", "#c8372b"], [400, 1060, "#5b7fb0", "#b9b9c3", "side", "#e0a22e"]]);
    return rect(0, 0, 2640, 476, "#e3e6e5") + rect(0, 0, 2640, 112, "#f3f5f3") + each(22, i => rect(24 + i * 120, 40, 76, 12, "#fff8e0", 'rx="6"')) + rect(0, 108, 2640, 6, "#b9c0c1")
      + [[930, 940], [2330, 310]].map(([x, w], i) => rect(x, 140, w, 300, "#a9d8ee") + `<path d="M${x} 360q${w / 4}-50 ${w / 2}-16t${w / 2}-10v46H${x}z" fill="#7fb58a"/>` + rect(x, 366, w, 74, "#a8b0b4") + plane(t, x + w * (i ? .5 : .46), 330, i ? .7 : 1.25) + each(i ? 3 : 7, k => rect(x - 4 + k * w / (i ? 2 : 6), 136, 8, 308, "#7d8f9b")) + rect(x, 136, w, 8, "#7d8f9b")).join("")
      + granite(t) + rect(0, 560, 2640, 50, "#2f5f8f", 'opacity=".18"');
  }
  // A bag of the curls: bright foil with two spirals on it, and a coil over the middle of the name, which is drawn as strokes because it is not meant to be read
  const snack = (x, y, size, colour) => `<g transform="translate(${x} ${y}) scale(${size})"><path d="M-44-46l8 6 8-6 9 6 9-6 10 6 10-6 9 6 8-6 9 6 8-6V46l-8-6-9 6-8-6-9 6-10-6-10 6-9-6-9 6-8-6-8 6z" fill="${colour}"/><path d="M-38-20h76v24h-76z" fill="#ffe27a"/><path d="M-35-16h20M-19-16V0q0 3-5 2M-33-10h8v8h-8zM-8-12h16M-6-5h12M0-17V3M17-17h14v9H17zM24-17V3M17-12.5h14M15-5h18M22-4l-6 6M26-4l6 6" fill="none" stroke="#8e1f1c" stroke-width="2.6" stroke-linejoin="round"/>${[-18, 18].map(dx => `<path d="M${dx - 14} 30q0-14 14-14t13 11-11 9-8-8 7-5" fill="none" stroke="#e9a23c" stroke-width="6" stroke-linecap="round"/>`).join("")}<path d="M-14-30q14 20 0 44M-4-32q16 22 2 48M6-30q16 20 2 44" fill="none" stroke="#aab4ba" stroke-width="7" stroke-linecap="round"/></g>`;
  return { snack, bags: { start: { x: 300, y: 660 }, paint: bags }, boarding: { start: { x: 270, y: 690 }, paint: boarding }, gate, entry: { start: { x: 530, y: 1180 }, paint: entry }, start: { x: 270, y: 690 }, paint: arrivals, departures: { start: { x: 270, y: 690 }, paint: departures } };
})();
