// 阿媽's block, Block 503A: the void deck at its foot, the lift, and the corridor outside her flat (see docs/pasar-prototype.md).
const PASAR_BLOCK = (() => {
  "use strict";
  const FLOOR = 8, HOME = 1680, LIFT_DOOR = 520; // her floor, and where her door and the lift are along the corridor
  const DARK = "#2b2136", STEEL = "#c3cbce", EDGE = "#8d989e", CREAM = "#f3e7cb", MINT = "#9dc9b6", RED = "#c9583f";

  // Shut lift doors in a tiled surround, as seen from outside.
  const liftFront = ({ rect, line, each }, cx, floor) => rect(cx - 132, 212, 264, 328, RED) + each(11, r => line(`M${cx - 132} ${240 + r * 28}h264`, "#b14b34", 2)) + each(8, i => line(`M${cx - 112 + i * 32} 212v328`, "#b14b34", 2))
    + rect(cx - 88, 310, 176, 230, STEEL) + rect(cx - 2, 310, 4, 230, "#7f888e") + [-44, 44].map(dx => rect(cx + dx - 14, 336, 28, 120, "#9fc3d2", 'rx="6"')).join("")
    + rect(cx - 106, 300, 18, 240, EDGE) + rect(cx + 88, 300, 18, 240, EDGE) + rect(cx - 106, 292, 212, 14, EDGE)
    + rect(cx + 109, 400, 18, 44, "#eef1f2", 'rx="4"') + `<circle cx="${cx + 118}" cy="${floor === 1 ? 413 : 431}" r="5" fill="#f0c419"/>`;

  // The foot of the block, in the market scene: flats above, and the open void deck with the lift, letterboxes and a stone table.
  function lobby(t, cx, width) {
    const { rect, oval, line, each, put, solid, solids } = t;
    solids.push([0, 440, width, 540]);
    const storey = (y, colour) => rect(0, y, width, 56, "#59636e") + each(3, i => rect(18 + i * 150, y + 8, 34, 48, "#a86a4a") + rect(64 + i * 150, y + 12, 58, 28, "#a9c4cf") + each(3, k => rect(64 + i * 150 + k * 20, y + 12, 3, 28, "#eef1f2")))
      + rect(0, y + 54, width, 34, colour) + rect(0, y + 50, width, 7, "#fbf7ec") + each(4, i => rect(i * 148 - 6, y - 6, 14, 96, "#fbf7ec"));
    const boxes = each(4, r => each(5, i => rect(300 + i * 23, 322 + r * 26, 20, 22, "#dfe5e6", 'stroke="#7f888e"') + rect(304 + i * 23, 327 + r * 26, 12, 3, "#59636e")));
    put(539, storey(4, "#efc3b9") + storey(98, MINT) + rect(0, 186, width + 8, 20, "#d9d3c6") + rect(0, 204, width + 8, 6, "#a89f8e")
      + rect(0, 210, width, 330, "#ece2ca") + rect(0, 446, width, 94, MINT) + each(16, i => line(`M${i * 29} 446v94`, "#86b3a0", 2)) + line(`M0 477h${width}M0 508h${width}`, "#86b3a0", 2)
      + rect(0, 210, width, 26, DARK, 'opacity=".16"') + rect(290, 222, 130, 10, "#fffdf0", 'rx="5"')
      + liftFront(t, cx, 1) + rect(cx - 72, 232, 144, 48, "#1f5f92", 'rx="7"') + `<text x="${cx}" y="265" font-size="28" font-weight="800" fill="#fff" text-anchor="middle">503A ▲</text>`
      + rect(292, 314, 126, 116, EDGE, 'rx="4"') + boxes + rect(300, 430, 8, 110, EDGE) + rect(402, 430, 8, 110, EDGE)
      + rect(296, 256, 118, 46, "#fff", `stroke="${EDGE}" stroke-width="3"`) + rect(303, 263, 30, 32, "#5b9ac2") + rect(340, 263, 30, 32, "#f0c419") + each(4, i => rect(377, 265 + i * 8, 30 - (i % 2) * 8, 4, "#b9c2c4")));
    for (const px of [266, width - 13]) { solid(px, 562, 28, 16); put(562, oval(px, 562, 24, 6, "#2b213633") + rect(px - 14, 206, 28, 356, "#f7efdc") + rect(px + 5, 206, 9, 356, "#dccfb2") + rect(px - 14, 520, 28, 42, "#c98c7b")); }
    solid(354, 632, 96, 26);
    put(632, oval(354, 632, 62, 10, "#2b213633") + rect(344, 592, 20, 38, "#b5b0a6") + oval(354, 590, 40, 13, "#8f8a80") + oval(354, 586, 40, 13, "#d9d5cb") + each(3, r => each(4, i => (i + r) % 2 ? rect(338 + i * 8, 580 + r * 4, 8, 4, "#7a7469") : "")) + [306, 402].map(sx => rect(sx - 8, 612, 16, 18, "#b5b0a6") + oval(sx, 611, 14, 6, "#d9d5cb")).join(""));
    for (const sx of [306, 402]) t.sit(sx, 639, { base: 633, way: sx < 354 ? 1 : -1, view: "side", from: [sx, 676] });
    return rect(0, 540, width + 8, 64, "#d5ccb6") + each(8, i => line(`M${i * 60} 540v64`, "#c0b69e", 2)) + rect(0, 602, width + 8, 6, "#a89f8e");
  }

  const corridor = {
    start: { x: HOME, y: 650 },
    paint(t) {
      const { rect, oval, line, each, put, solid, solids, stand, here, ruby } = t, LEFT = 380, RIGHT = 2260, FRONT = 800;
      solids.push([0, 0, LEFT, 1400], [RIGHT, 0, 2640, 1400], [0, 440, 2640, 540], [0, FRONT, 2640, 1400]);
      const plate = (cx, number) => rect(cx - 30, 226, 60, 24, "#fff", 'rx="4" stroke="#8d989e" stroke-width="2"') + `<text x="${cx}" y="244" font-size="17" font-weight="800" fill="${DARK}" text-anchor="middle">${number}</text>`;
      const louvres = x => rect(x, 290, 128, 136, "#7f8d96") + each(7, r => rect(x + 6, 297 + r * 18, 116, 12, r % 2 ? "#c7dfea" : "#b2d0de")) + rect(x + 61, 290, 6, 136, "#eef1f2") + rect(x - 5, 285, 138, 146, "none", 'stroke="#eef1f2" stroke-width="7"') + rect(x - 8, 430, 144, 9, "#dccfb2");
      const gate = (cx, colour) => rect(cx - 56, 264, 112, 276, "none", `stroke="${colour}" stroke-width="7"`) + each(6, i => rect(cx - 42 + i * 16, 264, 4, 276, colour)) + [330, 400, 470].map(y => rect(cx - 56, y, 112, 5, colour)).join("") + `<circle cx="${cx}" cy="368" r="17" fill="none" stroke="${colour}" stroke-width="4"/>`;
      const flat = (cx, number, door, bars) => rect(cx - 66, 254, 132, 286, "#8a5a3a") + rect(cx - 56, 264, 112, 276, door) + rect(cx - 42, 284, 84, 92, "none", 'stroke="#2b213644" stroke-width="3"') + rect(cx - 42, 396, 84, 122, "none", 'stroke="#2b213644" stroke-width="3"') + gate(cx, bars) + plate(cx, number);
      const pot = (cx, base, size, leaf, clay = "#b5533c") => { solid(cx, base, 34 * size, 14); put(base, `<g transform="translate(${cx} ${base}) scale(${size})">` + oval(0, 0, 24, 6, "#2b213633") + each(5, i => `<path d="M0-30q${-40 + i * 20}-20 ${-34 + i * 17}-66 ${20 - i * 5} 26 ${34 - i * 17} 66z" fill="${i % 2 ? leaf : "#4d7a4a"}"/>`) + `<path d="M-19-34h38l-6 34h-26z" fill="${clay}"/>` + rect(-21, -38, 42, 7, clay, 'rx="3"') + "</g>"); };

      // 阿媽's door stands open, with her gate pushed back and the light on
      const home = rect(HOME - 72, 246, 144, 294, "#5f3820") + rect(HOME - 62, 256, 124, 284, "#f3deb0") + rect(HOME - 62, 446, 124, 94, "#ddd2bb") + rect(HOME - 30, 300, 60, 78, "#8f2a22", 'stroke="#e3b04b" stroke-width="3"') + oval(HOME, 334, 17, 17, "#f6d27a") + rect(HOME - 38, 390, 76, 64, "#8f2a22") + [-26, 26].map(dx => oval(HOME + dx, 384, 7, 9, "#ff8a5a")).join("")
        + `<path d="M${HOME + 72} 246l34 22v290l-34-18z" fill="#2f7a74" opacity=".25"/>` + line(`M${HOME + 72} 246l34 22v290l-34-18z`, "#2f7a74", 5) + each(6, i => line(`M${HOME + 72} ${288 + i * 42}l34 ${20 + i}`, "#2f7a74", 3)) + plate(HOME, `${FLOOR}-15`)
        + `<path d="M${HOME - 134} 286l40 40-40 40-40-40z" fill="#d0342c" stroke="#e3b04b" stroke-width="3"/>` + ruby("sign.fortune", HOME - 134, 340, 26, { fill: "#ffe08a" });

      pot(820, 566, .9, "#6fa055"); pot(1036, 566, 1.1, "#5d8f47", "#33587a"); pot(1086, 572, .8, "#86b04c"); pot(1130, 566, 1, "#6fa055"); pot(1850, 566, 1, "#5d8f47", "#c99a35"); pot(1896, 570, .75, "#86b04c");
      // Shoes, a bicycle and a clothes rack
      solid(1400, 566, 120, 18);
      put(566, oval(1400, 566, 66, 7, "#2b213633") + [1366, 1434].map(wx => `<circle cx="${wx}" cy="542" r="22" fill="none" stroke="${DARK}" stroke-width="4"/>`).join("") + line("M1366 542l20-34h34l14 34M1386 508l18 34h-38M1404 542l18-34M1382 498h14M1420 508l-4-14h16", "#c8372b", 4));
      put(560, [[1564, "#33587a"], [1592, "#33587a"], [1764, "#c8372b"], [900, "#46506b"], [928, "#46506b"], [1990, "#6f9b46"], [2018, "#6f9b46"]].map(([sx, colour]) => `<path d="M${sx} 558v-9q8-5 13 2l10 3v4z" fill="${colour}"/>`).join(""));
      solid(2180, 574, 110, 18);
      put(574, oval(2180, 574, 62, 7, "#2b213633") + line("M2130 574l14-118M2230 574l-14-118M2126 456h108", EDGE, 5) + [["#fff", 2134, 58], ["#5b9ac2", 2162, 50], ["#f0c419", 2190, 62], ["#d98fa6", 2214, 46]].map(([colour, sx, h]) => `<path d="M${sx} 456h22v${h}h-22z" fill="${colour}" stroke="#b9ad92"/>`).join(""));

      here().filter(who => !t.action(who)).forEach(who => { solid(t.where(who).x, t.where(who).y, 40, 14); stand(who); });

      // The parapet on the near side, with washing out on bamboo poles, and the floors below
      put(1000, rect(LEFT, 792, RIGHT - LEFT, 14, "#fbf7ec") + rect(LEFT, 806, RIGHT - LEFT, 84, "#efc3b9") + each(13, i => rect(LEFT + i * 156.6 - 7, 792, 14, 100, "#fbf7ec")) + rect(LEFT, 890, RIGHT - LEFT, 18, "#d9d3c6")
        + [640, 1150, 1840].map((sx, k) => line(`M${sx} 822h210`, "#c9a86a", 6) + [["#fff", 14], ["#5b9ac2", 80], ["#d9833f", 146]].map(([colour, dx], i) => (i + k) % 3 === 2 ? `<path d="M${sx + dx} 822h40v62h-16l-4-40-4 40h-16z" fill="${colour}" stroke="#8d7f6a"/>`
          : `<path d="M${sx + dx + 8} 822h30l14 14-8 10-7-5v38h-28v-38l-7 5-8-10z" fill="${colour}" stroke="#8d7f6a"/>`).join("")).join(""));
      const below = each(3, f => rect(LEFT, 908 + f * 170, RIGHT - LEFT, 88, "#4c5560") + each(12, i => rect(LEFT + 30 + i * 156, 922 + f * 170, 40, 74, "#8a5f48") + rect(LEFT + 86 + i * 156, 930 + f * 170, 60, 34, "#8fa9b5")) + rect(LEFT, 992 + f * 170, RIGHT - LEFT, 86, f % 2 ? "#e3b9af" : "#92bba9"));

      const stairs = rect(2090 - 26, 220, 52, 34, "#2f7a3c", 'rx="4"') + `<text x="2090" y="243" font-size="15" font-weight="800" fill="#fff" text-anchor="middle">EXIT</text>`;
      return rect(0, 0, 2640, 1400, "#26242f") + rect(LEFT, 60, RIGHT - LEFT, 56, "#e2d8c0") + each(6, i => rect(LEFT + 130 + i * 320, 88, 120, 12, "#fffdf0", 'rx="6"')) + rect(LEFT, 116, RIGHT - LEFT, 424, CREAM) + rect(LEFT, 116, RIGHT - LEFT, 14, "#cfc3a4") + rect(LEFT, 470, RIGHT - LEFT, 70, MINT) + rect(LEFT, 466, RIGHT - LEFT, 5, "#86b3a0")
        + rect(LEFT, 540, RIGHT - LEFT, 260, "#cfc8ba") + each(13, i => line(`M${LEFT + i * 156} 540v260`, "#bcb4a4", 2)) + line(`M${LEFT} 660h${RIGHT - LEFT}`, "#bcb4a4", 2) + rect(LEFT, 540, RIGHT - LEFT, 12, "#2b213622") + each(6, i => `<path d="M${LEFT + 90 + i * 313} 800l46-120h150l-46 120z" fill="#fff6d8" opacity=".35"/>`) + rect(LEFT, 776, RIGHT - LEFT, 8, "#a79f90")
        + rect(LEFT - 16, 60, 16, 850, "#cbbb92") + rect(RIGHT, 60, 16, 850, "#cbbb92") + below
        + liftFront(t, LIFT_DOOR, FLOOR) + rect(LIFT_DOOR - 44, 232, 88, 44, "#1b1a20", 'rx="6"') + `<text x="${LIFT_DOOR}" y="264" font-size="30" font-weight="800" fill="#ff5f4a" text-anchor="middle">${FLOOR}</text>`
        + flat(740, `${FLOOR}-11`, "#b98a5a", "#6b7f8c") + louvres(860) + flat(1230, `${FLOOR}-13`, "#8a4a3a", "#b98f3a") + louvres(1330) + home + louvres(1790) + flat(2010, `${FLOOR}-17`, "#5b7f8c", "#5f6b75") + stairs;
    },
  };

  // Inside the lift. The doors are in the far wall, so you look out of them, and `moving()` slides them and passes the floors.
  const DOOR = 1280, PANEL = 1480;
  const lift = {
    start: { x: DOOR, y: 660 },
    paint(t) {
      const { rect, oval, line, each, put, solids, lift: { at, stuck } } = t, LEFT = 1060, RIGHT = 1580, FRONT = 800;
      solids.push([0, 0, LEFT, 1400], [RIGHT, 0, 2640, 1400], [0, 440, 2640, 540], [0, FRONT, 2640, 1400]);
      const leaf = way => { const x = way < 0 ? DOOR - 96 : DOOR; return `<g class="leaf" data-way="${way}">${rect(x, 262, 96, 278, "#b7c0c5", 'stroke="#7f888e" stroke-width="2"')}<svg x="${x + 32}" y="300" width="32" height="130"><rect width="32" height="130" fill="#2b2a33"/><g class="shaft">${each(5, i => rect(0, -190 + i * 95, 32, 26, "#8d989e") + rect(0, -160 + i * 95, 32, 40, "#f7e3a8"))}</g></svg></g>`; };
      const view = at === 1 ? rect(0, 0, 192, 278, "#cfe6f2") + rect(0, 60, 192, 90, "#f7d417") + rect(0, 90, 192, 60, "#9fa6a8") + rect(0, 150, 192, 128, "#cbbca2") + rect(24, 40, 20, 170, "#f7efdc") + rect(150, 40, 20, 170, "#f7efdc")
        : rect(0, 0, 192, 278, "#bfe3f2") + rect(20, 50, 152, 130, "#f1e6d2") + each(3, r => each(5, i => rect(30 + i * 28, 62 + r * 36, 18, 18, "#8fb0bf"))) + rect(0, 160, 192, 60, "#efc3b9") + rect(0, 154, 192, 9, "#fbf7ec") + rect(0, 220, 192, 58, "#cfc8ba");
      put(540, `<svg x="${DOOR - 96}" y="262" width="192" height="278">${view}<g transform="translate(${96 - DOOR} -262)">${leaf(-1)}${leaf(1)}</g></svg>` + [-110, 96].map(dx => rect(DOOR + dx, 250, 14, 290, "#8d989e")).join("") + rect(DOOR - 110, 246, 220, 16, "#8d989e"));
      put(540, `<g role="button" tabindex="0" data-person="buttons" aria-label="Lift buttons"><rect class="halo" x="${PANEL - 46}" y="280" width="92" height="196" rx="10"/>` + rect(PANEL - 36, 290, 72, 176, "#8d989e", 'rx="8"') + rect(PANEL - 30, 296, 60, 164, "#dfe4e6", 'rx="6"')
        + each(5, r => each(2, i => { const n = 9 - r * 2 + i; return `<circle cx="${PANEL - 13 + i * 26}" cy="${314 + r * 25}" r="10" fill="${n === 1 || n === FLOOR ? "#ffe9a0" : "#fff"}" stroke="#59636e" stroke-width="2"/><text x="${PANEL - 13 + i * 26}" y="${318 + r * 25}" font-size="11" font-weight="800" fill="${DARK}" text-anchor="middle">${n}</text>`; }))
        + `<circle cx="${PANEL}" cy="442" r="11" fill="#d9352b" stroke="#59636e" stroke-width="2"/><path d="M${PANEL - 5} 446q0-10 5-10t5 10z" fill="#fff"/></g>`);
      if (stuck) put(1399, rect(0, 0, 2640, 1400, "#0b0a1e", 'opacity=".66" pointer-events="none"') + oval(DOOR, 150, 300, 90, "#ff9a3c", 'opacity=".22" pointer-events="none"') + rect(DOOR - 40, 128, 80, 10, "#ffb45e", 'rx="5" pointer-events="none"'));
      const wall = rect(LEFT, 116, RIGHT - LEFT, 424, "#cdd4d7") + each(6, i => rect(LEFT + i * 88, 116, 3, 424, "#b2bbc0") + rect(LEFT + 14 + i * 88, 126, 12, 404, "#e3e8ea", 'opacity=".7"'));
      return rect(0, 0, 2640, 1400, "#1d1b24") + rect(LEFT, 60, RIGHT - LEFT, 56, "#e9edee") + rect(DOOR - 130, 80, 260, 14, stuck ? "#6b6f78" : "#fffdf0", 'rx="7"') + wall
        + rect(1082, 218, 78, 196, "#8d989e", 'rx="4"') + rect(1087, 223, 68, 186, "#dff0f6", 'rx="3"') + `<path d="M1094 400l44-170h12l-44 170z" fill="#fff" opacity=".7"/>` + rect(LEFT, 440, 104, 9, "#7f888e", 'rx="4"') + rect(RIGHT - 56, 440, 56, 9, "#7f888e", 'rx="4"')
        + rect(DOOR - 58, 194, 116, 42, "#1b1a20", 'rx="6"') + `<text id="liftFloor" x="${DOOR}" y="226" font-size="30" font-weight="800" fill="#ff5f4a" text-anchor="middle"></text>`
        + rect(PANEL - 40, 200, 80, 62, "#fff", 'rx="3" stroke="#8d989e" stroke-width="2"') + `<text x="${PANEL}" y="222" font-size="13" font-weight="800" fill="${DARK}" text-anchor="middle">13 PERSONS</text><text x="${PANEL}" y="244" font-size="13" font-weight="800" fill="#c8372b" text-anchor="middle">885 KG</text>`
        + rect(LEFT, 540, RIGHT - LEFT, FRONT - 540, "#8f7f6d") + each(5, r => each(9, i => (i + r) % 2 ? rect(LEFT + i * 58, 540 + r * 52, Math.min(58, RIGHT - LEFT - i * 58), 52, "#9d8d7a") : "")) + rect(LEFT, 540, RIGHT - LEFT, 10, "#2b213633") + rect(LEFT - 14, 60, 14, FRONT - 46, "#59636e") + rect(RIGHT, 60, 14, FRONT - 46, "#59636e") + rect(LEFT - 14, FRONT, RIGHT - LEFT + 28, 14, "#59636e");
    },
  };
  // The doors stand `gap` open (0 to 1), and the lift is `risen` floors above the ground.
  function moving(gap, risen, arrow) {
    document.querySelectorAll("#world .leaf").forEach(leaf => leaf.setAttribute("transform", `translate(${leaf.dataset.way * 92 * gap} 0)`));
    document.querySelectorAll("#world .shaft").forEach(shaft => shaft.setAttribute("transform", `translate(0 ${(risen * 95) % 95})`));
    const floor = document.getElementById("liftFloor"), text = `${arrow}${Math.round(risen) + 1}`;
    if (floor && floor.textContent !== text) floor.textContent = text;
  }
  return { FLOOR, HOME, LIFT_DOOR, DOOR, PANEL, lobby, corridor, lift, moving };
})();
