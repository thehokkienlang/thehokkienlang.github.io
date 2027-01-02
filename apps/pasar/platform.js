// The platforms in Taiwan, one for each train the player can take. They are drawn from photographs of the real ones (see
// docs/pasar-prototype.md) and squeezed to fit: the escalator back to the station on the left, the train along the back, and
// the edge of the platform for the other direction in front. game.js moves the train (#berth) and its doors (runPlatform).
// game.js passes in its drawing tools as `t`.
const PASAR_PLATFORM = (() => {
  "use strict";
  const DARK = "#2b2136", STEEL = "#aeb5b9";
  // `station` and `at` are where the escalator comes out, which is `up` or down from here. `ride` is the train that stops
  // here, and `dir` is which way it leaves: 1 for right. `title` is the line. `name` and `to` are this
  // station and where the train goes: the line in dialogue.txt with the Hokkien, and the English.
  const PLACES = {
    airportMrt: { station: "airport", at: [1408, 690], up: true, ride: "mrtTaipei", dir: 1, kind: "airport", band: "#7a3f98", name: ["place.taoyuan", "Taoyuan Airport"], to: ["place.taipeiStation", "Taipei Station"], title: "Airport MRT" },
    taipeiAirportMrt: { station: "taipeiStation", at: [880, 690], up: true, ride: "mrtAirport", dir: 1, kind: "airport", band: "#2f5fa8", name: ["place.taipeiStation", "Taipei Station"], to: ["place.taoyuan", "Taoyuan Airport"], title: "Airport MRT" },
    taipeiRed: { station: "taipeiStation", at: [2150, 690], up: true, ride: "redShuanglian", dir: -1, kind: "red", name: ["place.taipeiStation", "Taipei Station"], to: ["place.shuanglian", "Shuanglian"], title: "Red Line" },
    shuanglian: { station: "shuanglian", at: [540, 690], up: true, ride: "redTaipei", dir: -1, kind: "red", name: ["place.shuanglian", "Shuanglian"], to: ["place.taipeiStation", "Taipei Station"], title: "Red Line" },
    taipeiBlue: { station: "taipeiStation", at: [480, 690], up: true, ride: "blueXimen", dir: -1, kind: "blue", name: ["place.taipeiStation", "Taipei Station"], to: ["place.longshan", "Longshan Temple"], via: "Ximen", title: "Blue Line" },
    ximenSouth: { station: "ximen", at: [520, 690], up: true, ride: "blueLongshan", dir: -1, kind: "blue", name: ["place.ximen", "Ximen"], to: ["place.longshan", "Longshan Temple"], title: "Blue Line" },
    ximenNorth: { station: "ximen", at: [660, 690], up: true, ride: "blueTaipei", dir: -1, kind: "blue", name: ["place.ximen", "Ximen"], to: ["place.taipeiStation", "Taipei Station"], title: "Blue Line" },
    longshan: { station: "longshan", at: [540, 690], up: true, ride: "blueBack", dir: -1, kind: "blue", name: ["place.longshan", "Longshan Temple"], to: ["place.taipeiStation", "Taipei Station"], via: "Ximen", title: "Blue Line" },
    taipeiHsr: { station: "taipeiStation", at: [1010, 690], up: true, ride: "hsrTainan", dir: -1, kind: "hsr", name: ["place.taipei", "Taipei"], to: ["place.tainan", "Tainan"], title: "High-speed rail" },
    tainanHsr: { station: "tainanStation", at: [2080, 690], up: false, ride: "hsrTaipei", dir: 1, kind: "hsr", open: true, name: ["place.tainan", "Tainan"], to: ["place.taipei", "Taipei"], title: "High-speed rail" },
  };
  // Where each train sets the player down
  const ARRIVE = { mrtTaipei: "taipeiAirportMrt", mrtAirport: "airportMrt", redShuanglian: "shuanglian", redTaipei: "taipeiRed", blueXimen: "ximenSouth", blueLongshan: "longshan", blueBack: "ximenNorth", blueTaipei: "taipeiBlue", hsrTainan: "tainanHsr", hsrTaipei: "taipeiHsr" };
  const LINES = { red: "#c9303a", blue: "#1f6fb5" };
  const DOORS = { airport: [760, 1320, 1880], red: [760, 1320, 1880], blue: [760, 1320, 1880], hsr: [900, 1740] }, UP = 300, SLIDE = 56;
  const start = { x: UP, y: 660 };

  // A pair of doors that slide apart: game.js moves everything marked `sliding`, by its data-way.
  const pair = (draw) => `<g class="sliding" data-way="-1">${draw(-1)}</g><g class="sliding" data-way="1">${draw(1)}</g>`;

  // The train, long enough that its ends are out of sight while it stands here
  function train(t, plan) {
    const { rect, each } = t, doors = DOORS[plan.kind], left = -420, right = 3060;
    const clear = (x, w) => doors.every(door => x + w < door - 74 || x > door + 74);
    const doorway = (x, colour, glass) => rect(x - 60, 268, 120, 250, "#fff1cf") + rect(x - 60, 268, 120, 26, "#fffdf0") + rect(x - 52, 420, 30, 60, "#8fb4c9", 'rx="6"') + rect(x + 22, 420, 30, 60, "#8fb4c9", 'rx="6"')
      + pair(way => { const at = way < 0 ? x - 60 : x; return rect(at, 268, 60, 250, colour, `stroke="${DARK}" stroke-width="2.500"`) + rect(at + 13, 292, 34, 108, glass, 'rx="9" stroke="#59636a" stroke-width="3"'); });
    if (plan.kind === "hsr") {
      // The same at both ends, as it leaves tail first. The windows blur into the streak at speed (`moveBerth`), or they would flicker.
      const L = -700, R = 3340, flip = svg => svg + `<g transform="translate(${L + R} 0) scale(-1 1)">${svg}</g>`, joints = [-80, 480, 1320, 2160, 2720];
      const shape = `M${L + 560} 246H${R - 560}C${R - 330} 246 ${R - 190} 300 ${R - 90} 392C${R - 30} 430 ${R} 460 ${R} 486Q${R} 518 ${R - 40} 518H${L + 40}Q${L} 518 ${L} 486C${L} 460 ${L + 30} 430 ${L + 90} 392C${L + 190} 300 ${L + 330} 246 ${L + 560} 246z`;
      const lamp = (x, colour) => `<ellipse cx="${x}" cy="424" rx="20" ry="8" fill="${colour}" stroke="${DARK}" stroke-width="2"/>`, ahead = plan.dir > 0;
      return `<clipPath id="hsrBody"><path d="${shape}"/></clipPath><path d="${shape}" fill="#f7f6f1"/><g clip-path="url(#hsrBody)">` + rect(L, 246, R - L, 12, "#fff") + rect(L, 432, R - L, 40, "#e8601c") + rect(L, 472, R - L, 16, "#26242a") + rect(L, 488, R - L, 30, "#d5d6d2") + "</g>"
        + flip(`<path d="M${R - 372} 288Q${R - 262} 314 ${R - 178} 366H${R - 300}q-60 0-72-78z" fill="#1d2733"/>`) + joints.map(x => rect(x - 3, 248, 6, 268, "#8d959a")).join("")
        + each(46, i => { const x = L + 610 + i * 62; return x < R - 650 && clear(x, 42) && joints.every(joint => x + 42 < joint - 10 || x > joint + 10) ? rect(x, 312, 42, 62, "#9cc6d6", 'rx="13" stroke="#59636a" stroke-width="3"') : ""; })
        + `<rect class="streak" x="${L + 610}" y="308" width="${R - L - 1260}" height="70" rx="12" fill="#c5d8de" opacity="0"/>` + lamp(R - 74, ahead ? "#fff3b0" : "#e0301c") + lamp(L + 74, ahead ? "#e0301c" : "#fff3b0")
        + `<path d="${shape}" fill="none" stroke="${DARK}" stroke-width="3"/>` + doors.map(x => rect(x + 72, 300, 34, 26, "#24425a", 'rx="4"') + `<text x="${x + 89}" y="319" font-size="17" font-weight="800" fill="#ffd75e" text-anchor="middle">3</text>`).join("") + doors.map(x => doorway(x, "#eceae3", "#9cc6d6")).join(""); // the doors slide open over the car numbers
    }
    const red = LINES[plan.kind], shell = red ? "#c5cbcf" : "#eef0f1", band = red ? "#2456a8" : plan.band;
    return rect(left, 236, right - left, 284, shell, `rx="24" stroke="${DARK}" stroke-width="3"`) + rect(left, 246, right - left, 14, red ? "#aab2b7" : band) + rect(left, 432, right - left, red ? 26 : 34, band) + (red ? each(6, i => rect(left, 466 + i * 9, right - left, 2, "#a9b1b6")) : rect(left, 470, right - left, 6, "#2f3b4c"))
      + each(5, i => rect(left + 480 + i * 560, 240, 14, 280, "#4a5056")) + each(16, i => { const x = left + 90 + i * 210; return clear(x, 130) ? rect(x, 296, 130, 104, red ? "#3a4a55" : "#8fb9cb", 'rx="12" stroke="#59636a" stroke-width="4"') : ""; })
      + doors.map(x => doorway(x, red ? "#b4bbbf" : "#dfe3e5", red ? "#5f7680" : "#9cc6d6")).join("");
  }

  // The gates along the edge: half-height on the Red Line and at Taipei's high-speed platform, and of full height, all glass, on
  // the Airport MRT. Tainan's platform has none.
  function gates(t, plan) {
    const { rect, line } = t, doors = DOORS[plan.kind];
    if (plan.open) return "";
    const full = plan.kind === "airport", hsr = plan.kind === "hsr", top = full ? 226 : 424, frame = hsr ? "#26242a" : full ? "#8d979d" : "#9aa1a6";
    const glass = (x, w) => w <= 0 ? "" : rect(x, top, w, 540 - top, full ? "#bfe0ea" : "#dbe5e8", `opacity="${full ? ".2" : ".5"}"`) + rect(x, 520, w, 20, frame) + rect(x, top, w, full ? 14 : 12, hsr ? "#26242a" : full ? "#c9cfd2" : LINES[plan.kind]);
    let out = "", from = 336;
    for (const x of [...doors, null]) {
      const to = x === null ? 2640 : x - 66;
      out += glass(from, to - from);
      for (let post = from; post < to; post += 150) out += rect(post, top, 8, 540 - top, frame);
      out += rect(to - 8, top, 8, 540 - top, frame);
      if (x === null) break;
      out += rect(x + 66, top, 8, 540 - top, frame) + (full ? rect(x - 74, 196, 148, 40, "#59636a", 'rx="4"') + rect(x - 64, 204, 128, 24, "#1d2733") + rect(x - 54, 213, 70, 6, "#ffb27a") + `<circle cx="${x + 46}" cy="216" r="6" fill="#7fe08a"/>` : rect(x + 142, top + 14, 62, 22, "#f0c419") + rect(x + 151, top + 22, 44, 5, DARK))
        + pair(way => { const at = way < 0 ? x - 66 : x; return rect(at, top, 66, 540 - top, full ? "#bfe0ea" : "#dbe5e8", 'opacity=".55"') + rect(at, top, 66, 540 - top, "none", `stroke="${frame}" stroke-width="6"`) + (full ? rect(at + 3, 420, 60, 10, plan.band) : ""); });
      from = x + 74;
    }
    return out + (full ? line(`M336 424H2640`, plan.band, 5, 'opacity=".55"') : "");
  }

  function paint(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, plan, ruby } = t, { kind, open } = plan, doors = DOORS[kind], hsr = kind === "hsr", red = LINES[kind]; // the Red and Blue Lines are both Taipei Metro, and differ in their colour
    solids.push([0, 0, 2640, 540], [0, 1130, 2640, 1400], [0, 540, 20, 1130], [2620, 540, 2640, 1130]);

    // The escalator back to the station
    const shell = open ? "#c9cfd2" : red ? "#7d848a" : "#d5dadd";
    const TOP = PASAR_ESCALATOR.FOOT - PASAR_ESCALATOR.RISE, stripe = red ? red : hsr ? "#e8601c" : plan.band;
    // Going up, the ceiling is open round the escalator, so you see the station hall it comes out in: its far wall, lights and pillars, and the railing round the gap.
    const hallAbove = rect(0, 132, 336, TOP - 132, "#f3eee3") + rect(0, 132, 336, 26, "#dfe3e5") + each(3, i => rect(18 + i * 112, 142, 78, 8, "#fffdf0", 'rx="4"')) + rect(0, 262, 336, 9, stripe) + [16, 150, 284].map(x => rect(x, 158, 22, TOP - 176, "#d5dadd") + rect(x, 158, 7, TOP - 176, "#eef1f2")).join("")
      + rect(0, TOP - 20, 336, 20, "#cfc8ba") + rect(0, TOP - 52, 336, 40, "#bfe0ea", 'opacity=".55"') + each(5, i => rect(i * 82, TOP - 54, 5, 44, "#8d979d")) + rect(0, TOP - 58, 336, 7, "#1f2428");
    put(540, plan.up ? rect(0, TOP, 336, 540 - TOP, shell) + hallAbove + rect(0, TOP, 336, 18, "#8d979d") + rect(0, TOP + 18, 336, 9, "#00000024") + rect(330, 132, 6, TOP - 132, "#8d979d") : rect(0, 150, 336, 390, shell) + rect(0, 150, 336, 10, "#8d979d"));
    PASAR_ESCALATOR.draw(t, { who: "platUp", label: `Go ${plan.up ? "up" : "down"} to the station`, cx: UP, up: plan.up, way: -1, run: 200, shell: "#8d979d", tall: 0 }); // the hall above is drawn already
    const over = PASAR_ESCALATOR.middle("platUp");
    put(540, rect(over - 72, 172, 144, 56, "#24425a", 'rx="7" stroke="#fff" stroke-width="3"') + `<text x="${over}" y="207" font-size="21" font-weight="800" fill="#fff" text-anchor="middle">${plan.up ? "▲" : "▼"} STATION</text>`);

    // Benches, columns, and people waiting
    // People on the benches face the train, so you see their backs, over the backrest. Between two benches there is one turned sideways, with seats on both sides.
    const wood = red ? ["#b98a5a", "#c99b6b", "#8f6a43"] : ["#7f8b96", "#98a4ae", "#626d77"], rider = ([x, y, base, shirt, hair, view, way = 1]) => put(base, way < 0 ? `<g transform="translate(${2 * x} 0) scale(-1 1)">${t.sitter(x, y, traveller(shirt, hair), view)}</g>` : t.sitter(x, y, traveller(shirt, hair), view));
    // Three seats with an armrest between each, and nobody on an armrest
    const bench = (cx, taken, shirt, hair) => {
      solid(cx, 960, 284, 40);
      put(957, oval(cx, 960, 152, 11, "#2b213633") + rect(cx - 138, 914, 276, 18, wood[0], 'rx="5"') + [-138, -50, 42, 130].map(dx => rect(cx + dx, 930, 8, 30, "#59636a")).join(""));
      for (const dx of [-92, 0, 92]) dx === taken ? rider([cx + dx, 960, 960, shirt, hair, "back"]) : t.sit(cx + dx, 960, { base: 960, view: "back" });
      put(963, [0, 1, 2].map(i => rect(cx - 138, 893 + i * 14, 276, 11, wood[1], 'rx="4"')).join("") + [-142, -50, 42, 134].map(dx => rect(cx + dx, 888, 8, 50, "#59636a", 'rx="3"')).join(""));
    };
    // Seen from its end: a tall back down the middle, with two seats on each side of it, far enough out that people sitting back to back never touch
    const sideways = (cx, taken, shirt, hair) => {
      solid(cx, 966, 184, 130);
      const BASES = [886, 956], steel = "#59636a";
      put(840, `<ellipse cx="${cx}" cy="916" rx="112" ry="56" fill="#2b213626"/>` + [-66, 58].map(dx => rect(cx + dx, 838, 8, 30, steel)).join("")
        + BASES.map(base => [-1, 1].map(way => { const x = way > 0 ? cx + 7 : cx - 85; return rect(x, base - 60, 78, 44, wood[1], 'rx="8"') + rect(x, base - 26, 78, 11, wood[2], 'rx="5"'); }).join("")).join("") + `<path d="M${cx - 8} 786q0-8 8-8t8 8V942H${cx - 8}z" fill="${wood[0]}"/><path d="M${cx - 8} 786q0-8 8-8t8 8v8H${cx - 8}z" fill="${wood[1]}"/>` + rect(cx - 8, 866, 16, 3, wood[2]));
      for (const way of [-1, 1]) for (const base of BASES) way * base === taken ? rider([cx + way * 50, base + 2, base, shirt, hair, "side", way]) : t.sit(cx + way * 50, base + 2, { base, view: "side", way, from: [cx + way * 124, base] });
      put(959, [-66, 58].map(dx => rect(cx + dx, 941, 8, 27, steel)).join("") + rect(cx - 74, 941, 148, 6, steel, 'rx="3"'));
    };
    bench(1040, 92, "#8b5a7a", "#2b2136"); bench(2220, -92, "#33587a", "#b9b9c3"); sideways(1830, 956, "#4d8a5a", "#5b3a29");
    for (const x of [600, 1610]) { solid(x, 1010, 76, 34); put(1010, oval(x, 1010, 60, 13, "#2b213633") + rect(x - 38, 540, 76, 470, open ? "#dfe3e5" : "#c9cfd2") + rect(x - 38, 540, 20, 470, "#eef1f2") + rect(x + 22, 540, 16, 470, "#aab2b7") + rect(x - 38, 700, 76, 40, red ? red : hsr ? "#d9641e" : "#7a3f98") + rect(x - 42, 988, 84, 22, "#8d979d"), [x, 50, 440]); }
    const people = { airport: [[1010, 700, "#e0a22e", "#5b3a29", "back"], [1470, 690, "#5b7fb0", "#2b2136", "back"], [2330, 760, "#c65d7b", "#2b2136", "side"]], red: [[960, 690, "#33587a", "#2b2136", "back"], [1520, 700, "#c65d7b", "#5b3a29", "back"], [2110, 700, "#6f9b46", "#b9b9c3", "back"], [2430, 820, "#46506b", "#2b2136", "side"]], blue: [[930, 700, "#7c9a4d", "#b9b9c3", "back"], [1490, 690, "#d9833f", "#2b2136", "back"], [2090, 700, "#5b9ac2", "#d9d9e0", "back"], [2440, 830, "#a35d8c", "#5b3a29", "side"]], hsr: [[1110, 700, "#7c9a4d", "#b9b9c3", "back"], [1960, 690, "#8b5a7a", "#2b2136", "back"], [2400, 780, "#5b7fb0", "#5b3a29", "side"]] }[kind];
    for (const [x, y, shirt, hair, view] of people) { solid(x, y, 40, 14); put(y, oval(x, y, 28, 8, "#2b213633") + at(x, y, traveller(shirt, hair), view) + (red ? "" : rect(x + 26, y - 50, 30, 46, "#c8372b", 'rx="5"') + line(`M${x + 34} ${y - 50}v-20h14v20`, "#4c5660", 4))); }

    // Behind the track
    const [id, english] = plan.name, colour = red ? red : hsr ? "#e8601c" : "#7a3f98";
    const nameplate = (x, top, width, back, ink) => rect(x - width / 2, top, width, 88, back, `rx="6" stroke="${ink}" stroke-width="3"`) + ruby(id, x, top + 54, 28, { fill: ink, room: width - 36 }) + `<text x="${x}" y="${top + 75}" font-size="15" font-weight="700" fill="${ink}" text-anchor="middle">${english}</text>`;
    const behind = open
      // Tainan's is in the open air: sky, the far canopy, the wires, and a ribbed fence
      ? rect(0, 0, 2640, 480, "#bfe0f0") + [[620, 190, 90], [1500, 160, 120], [2250, 200, 80]].map(([x, y, r]) => oval(x, y, r, r * .24, "#fff", 'opacity=".8"')).join("") + `<path d="M0 300q400-60 900-20t900-10 840 0v80H0z" fill="#9cc3a4"/>` + `<path d="M0 214L2640 170v26L0 244z" fill="#6f7a82"/>` + each(9, i => line(`M${160 + i * 300} 330V${236 - i * 3}l-70-36M${160 + i * 300} ${250 - i * 3}l70-44`, "#7f8b96", 9)) + line("M0 268H2640M0 282H2640", "#59636a", 2.5)
        + rect(0, 330, 2640, 160, "#b5bcc0") + each(14, i => rect(0, 336 + i * 11, 2640, 4, "#98a1a6")) + each(12, i => rect(100 + i * 230, 322, 12, 168, "#8d979d")) + [720, 1500, 2280].map(x => nameplate(x, 362, 210, "#fff", "#33404a")).join("")
      : rect(0, 0, 2640, 480, red ? "#565c63" : hsr ? "#6b6f74" : "#8e959b") + each(18, i => rect(i * 150, 130, 4, 350, "#00000030")) + each(3, i => rect(0, 220 + i * 90, 2640, 3, "#00000026")) + [560, 1100, 1660, 2240].map((x, i) => rect(x - 84, 262, 168, 108, "#fff", 'stroke="#33363c" stroke-width="5"') + rect(x - 76, 270, 152, 92, ["#8fd0e8", "#f7d36b", "#f4b6c4", "#b9dba0"][i]) + `<circle cx="${x - 30}" cy="318" r="24" fill="${["#fff", "#e0651f", "#c8372b", "#fff"][i]}"/>` + rect(x + 10, 298, 54, 8, "#ffffffcc") + rect(x + 10, 316, 40, 8, "#ffffffcc")).join("") + nameplate(510, 146, 260, colour, "#fff") + nameplate(2150, 146, 260, colour, "#fff");
    const track = rect(0, 480, 2640, 60, "#2f2b2b") + each(66, i => rect(i * 40, 492, 22, 40, open ? "#6d655c" : "#443e3c")) + rect(0, 498, 2640, 6, "#aeb5b9") + rect(0, 524, 2640, 6, "#aeb5b9");
    const ceiling = open ? "" : rect(0, 0, 2640, 130, red ? "#3a3f45" : "#dfe3e5") + (kind === "airport" ? each(44, i => rect(i * 60, 0, 34, 118, "#c99b6b")) : "") + each(8, i => rect(60 + i * 330, 92, 230, 16, "#fffef0", 'rx="8"')) + rect(0, 122, 2640, 10, "#00000033");
    // The board that says where the next train goes
    const lit = kind === "blue" ? "#7fc4ff" : red ? "#ff8f5a" : "#ffd75e", arrow = way => plan.dir === way ? `<path transform="translate(${1320 + way * 226} 189) scale(${way} 1)" d="M-14 0H12M2-11 13 0 2 11" fill="none" stroke="${lit}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : "";
    const board = [1130, 1502].map(x => rect(x, 126, 8, 20, "#59636a")).join("") + rect(1062, 144, 516, 88, "#1b1a20", `rx="7" stroke="${STEEL}" stroke-width="4"`) + ruby(plan.to[0], 1222, 208, 32, { fill: lit, room: 176 }) + `<text x="1424" y="205" font-size="23" font-weight="700" fill="${lit}" text-anchor="middle">${plan.to[1]}</text>` + arrow(-1) + arrow(1);

    // The floor: tiles, the raised yellow line, where to queue, and the far edge
    const floor = rect(0, 540, 2640, 620, red ? "#c3c6c6" : hsr ? "#b9bdbd" : "#d9d3c6") + each(23, i => rect(i * 118, 540, 2, 620, "#0000001c")) + each(8, i => rect(0, 600 + i * 72, 2640, 2, "#0000001c")) + rect(0, 540, 2640, 14, "#e9ecec") + rect(0, 584, 2640, 18, "#f0c419") + each(110, i => `<circle cx="${12 + i * 24}" cy="593" r="4" fill="#d9a90f"/>`)
      + doors.map(x => hsr ? [-46, 46].map(dx => line(`M${x + dx} 610v120`, "#e8601c", 7)).join("") + line(`M${x - 46} 730h92`, "#e8601c", 7) : `<path d="M${x} 690v-54m-18 18l18-20 18 20" fill="none" stroke="#fff" stroke-width="9"/>` + [-1, 1].map(way => `<path d="M${x + way * 96} 612v66m0 0l${-way * 20} 24" fill="none" stroke="${red ? red : plan.band}" stroke-width="7"/>`).join("")).join("")
      + rect(0, 1090, 2640, 16, "#f0c419") + rect(0, 1146, 2640, 14, "#e9ecec") + rect(0, 1160, 2640, 240, "#2f2b2b") + rect(0, 1206, 2640, 8, "#aeb5b9") + rect(0, 1286, 2640, 8, "#aeb5b9");
    const canopy = open ? `<path d="M0 0H2640V104L0 150z" fill="#59636a"/><path d="M0 128L2640 84v20L0 150z" fill="#8d979d"/>` : "";
    return behind + track + `<g id="berth" transform="translate(${-plan.dir * 4000} 0)">${train(t, plan)}</g>` + gates(t, plan) + ceiling + canopy + board + floor;
  }
  return { PLACES, ARRIVE, DOORS, SLIDE, start, paint };
})();
