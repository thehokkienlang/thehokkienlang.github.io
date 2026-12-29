// 阿媽's block, Block 503, drawn from photographs of the real one: white brick, pink and green balconies, and Lift A in a grey and cream tower.
// This has the void deck at its foot, the lift, and the corridor outside her flat (see docs/pasar-prototype.md).
const PASAR_BLOCK = (() => {
  "use strict";
  const FLOOR = 4, HOME = 1680, LIFT_DOOR = 520; // her floor, and where her door and the lift are along the corridor
  const DARK = "#2b2136", STEEL = "#c3cbce", EDGE = "#8d989e", MINT = "#9ad3b5", PINK = "#f3c9c2", PANEL_CREAM = "#e6d08a", GREEN = "#63b48f";

  const brick = ({ rect, line, each }, x, y, w, h, colour = "#f7f6f2", joint = "#e4e1d9") => rect(x, y, w, h, colour) + line(each(Math.floor(h / 11), k => `M${x} ${y + 11 + k * 11}h${w}`), joint, 1.5) + line(each(Math.floor(h / 11), k => each(Math.floor(w / 30), i => `M${x + 12 + i * 30 + (k % 2) * 15} ${y + k * 11}v11`)), joint, 1.2);
  // Shut lift doors at the foot of the tower or on a floor, as seen from outside: ribbed grey walls with a cream panel above.
  const liftFront = ({ rect, line, each }, cx, floor) => rect(cx - 132, 116, 264, 424, "#e9ebea") + each(18, i => line(`M${cx - 126 + i * 15} 116v424`, "#d3d7d8", 2)) + rect(cx - 132, 146, 264, 60, PANEL_CREAM) + each(17, i => line(`M${cx - 120 + i * 15} 146v60`, "#d5bd74", 1.5)) + rect(cx - 132, 136, 264, 12, "#8f969a") + rect(cx - 132, 204, 264, 12, "#8f969a")
    + rect(cx - 88, 310, 176, 230, STEEL) + rect(cx - 2, 310, 4, 230, "#7f888e") + [-44, 44].map(dx => rect(cx + dx - 14, 336, 28, 120, "#9fc3d2", 'rx="6"')).join("")
    + rect(cx - 106, 300, 18, 240, EDGE) + rect(cx + 88, 300, 18, 240, EDGE) + rect(cx - 106, 292, 212, 14, EDGE)
    + rect(cx + 109, 400, 18, 44, "#eef1f2", 'rx="4"') + `<circle cx="${cx + 118}" cy="${floor === 1 ? 413 : 431}" r="5" fill="#f0c419"/>`;

  // The left end of the block, in the market scene: four storeys under a tiled roof, with the way in to the void deck at `cx`, and the tower
  // of Lift A joined to it on the right, from `width` to TOWER. The rest of the block goes on behind the market.
  const TOWER = 560;
  function lobby(t, cx, width) {
    const { rect, line, each, put, solid, solids } = t, HIGH = 77, FIRST = 34, CEILING = FIRST + HIGH * 3;
    solids.push([0, 440, TOWER, 540]);
    const storey = f => { const y = FIRST + f * HIGH; return rect(0, y, width, 46, "#59636e") + each(4, i => rect(16 + i * 112, y + 6, 28, 40, ["#a86a4a", "#6f7f8c", "#8a4a3a", "#a86a4a"][i]) + rect(54 + i * 112, y + 10, 44, 24, "#a9c4cf") + each(3, k => rect(54 + i * 112 + k * 15, y + 10, 2.5, 24, "#eef1f2")))
      + rect(0, y + 44, width, 28, f % 2 ? MINT : PINK) + line(each(2, k => `M0 ${y + 54 + k * 9}h${width}`), "#2b213614", 1.5) + rect(0, y + 41, width, 5, "#fbf7ec") + rect(0, y + 72, width, 6, "#e7e2d6") + each(5, i => brick(t, i * 110 - 7, y, 14, HIGH)); };
    const roof = `<path d="M0 36V8H${width + 6}L${width + 6} 36z" fill="#a9553f"/>` + each(24, i => line(`M${i * 19} 8v27`, "#8a4231", 2)) + rect(0, 32, width, 5, "#7d3b2b");
    const inside = rect(0, CEILING, width, 540 - CEILING, "#8f8a7c") + rect(0, CEILING, width, 34, "#4a4550") + [[40, 90], [180, 90], [320, 90]].map(([x, w]) => rect(x, CEILING + 20, w, 9, "#fffdf0", 'rx="4"')).join("") + rect(0, 330, width, 120, "#c9d9c0") + rect(0, 390, width, 60, "#8fb27d") + rect(0, 450, width, 90, "#b9b09c") + each(6, i => line(`M${i * 84} 540L${70 + i * 62} 450`, "#a49b86", 2));
    // Lift A: ribbed grey with cream panels, white at the foot, and its name in green
    const left = width - 4, wide = TOWER - left, mid = left + wide / 2;
    const tower = rect(left, 0, wide, 540, "#eceeed") + each(9, i => line(`M${left + 8 + i * 13} 0v300`, "#d3d7d8", 2)) + [28, 118, 208].map(y => rect(left + 8, y, wide - 16, 52, PANEL_CREAM) + each(7, i => line(`M${left + 20 + i * 13} ${y}v52`, "#d5bd74", 1.5)) + rect(left, y + 60, wide, 11, "#8f969a")).join("") + rect(left, 0, wide, 10, "#8f969a") + rect(left, 292, wide, 12, "#8f969a") + brick(t, left, 304, wide, 236, "#f4f4f1", "#e8e6e0") + rect(left, 0, 5, 540, "#2b21361c") + rect(left, 528, wide, 12, "#b9b2a4")
      + `<g fill="${GREEN}" text-anchor="middle"><text x="${mid}" y="352" font-size="38" font-weight="700">503</text><text x="${mid + 16}" y="430" font-size="80" font-weight="800">A</text><text x="${mid - 34}" y="428" font-size="16" font-weight="700">LIFT</text></g>`;
    put(539, inside + each(3, storey) + roof + [28, 194].map(x => rect(x - 9, 300, 18, 240, "#d8cfb6")).join("") + rect(cx - 82, 296, 164, 42, "#1f5f92", 'rx="7"') + `<text x="${cx}" y="326" font-size="26" font-weight="800" fill="#fff" text-anchor="middle">Blk 503</text>`
      + brick(t, 228, CEILING, 212, 540 - CEILING) + rect(228, 462, 212, 78, PINK) + rect(246, 346, 160, 88, "#fff", `stroke="${EDGE}" stroke-width="4"`) + rect(256, 356, 42, 30, "#5b9ac2") + rect(256, 392, 42, 32, "#f0c419") + rect(306, 356, 42, 68, "#e8a79a") + each(7, i => rect(356, 358 + i * 9, 40 - (i % 3) * 8, 4, "#b9c2c4")) + tower);
    for (const px of [212, width - 13]) { solid(px, 562, 28, 16); put(562, pillar(t, px, 562, 562 - CEILING)); }
    return rect(0, 540, TOWER, 64, "#d5ccb6") + each(10, i => line(`M${i * 60} 540v64`, "#c0b69e", 2)) + rect(0, 602, TOWER, 6, "#a89f8e");
  }
  const pillar = ({ rect, oval }, x, base, height) => oval(x, base, 24, 6, "#2b213633") + rect(x - 14, base - height, 28, height, "#f7efdc") + rect(x + 5, base - height, 9, height, "#dccfb2") + rect(x - 14, base - 42, 28, 42, "#c98c7b");

  // The void deck: open to the air at the back, with the lift at DECK_LIFT, the supermarket at DECK_MART and the way to the hawker centre at DECK_OUT.
  const DECK_LIFT = 640, DECK_OUT = 2070, DECK_MART = 1642;
  const deck = {
    start: { x: DECK_OUT, y: 650 },
    paint(t) {
      const { rect, oval, line, each, put, solid, solids } = t, LEFT = 380, RIGHT = 2260, FRONT = 1040;
      solids.push([0, 0, LEFT, 1400], [RIGHT, 0, 2640, 1400], [0, 440, 2640, 540], [0, FRONT, 2640, 1400]);
      // What you see between the walls: the lawn, a footpath and the next block
      const view = rect(LEFT, 116, RIGHT - LEFT, 424, "#cfe6f2") + each(3, b => { const x = 1130 + b * 330; return rect(x, 176, 270, 234, "#f7f6f2") + `<path d="M${x - 10} 180l18-26h254l18 26z" fill="#8f4a38"/>` + each(3, f => rect(x, 190 + f * 58, 270, 24, "#5b646d") + each(5, i => rect(x + 52 + i * 54, 190 + f * 58, 12, 48, "#f7f6f2")) + rect(x, 214 + f * 58, 270, 20, (f + b) % 2 ? PINK : MINT)) + rect(x, 364, 270, 46, "#4a4550") + each(5, i => rect(x + 4 + i * 54, 360, 48, 14, ["#c9452f", "#e8b92b", "#e5702b"][(i + b) % 3])); })
        + rect(LEFT, 400, RIGHT - LEFT, 140, "#93bf76") + rect(LEFT, 470, RIGHT - LEFT, 26, "#d9cfb8") + [1190, 1290, 1440, 1835, 1930].map((x, i) => rect(x - 5, 350, 10, 74, "#8a5a34") + oval(x, 330 + (i % 2) * 14, 48, 44, "#4d8a4a") + oval(x - 14, 316 + (i % 2) * 14, 24, 20, "#6fae5c")).join("") + each(20, i => oval(1130 + i * 52, 530, 34, 18, i % 2 ? "#5d9a4f" : "#6fae5c"));
      const wall = (x, w, band = PINK) => brick(t, x, 116, w, 340) + rect(x, 456, w, 84, band) + line(each(7, k => `M${x} ${467 + k * 11}h${w}`), "#2b213614", 1.5) + rect(x, 450, w, 8, "#fbf7ec") + rect(x, 116, w, 20, DARK, 'opacity=".12"');
      const boxes = each(6, r => each(8, i => rect(918 + i * 23, 306 + r * 21, 21, 18, "#dfe5e6", 'stroke="#7f888e"') + rect(922 + i * 23, 310 + r * 21, 12, 3, "#59636e")));
      const board = rect(396, 262, 96, 128, "#fff", `stroke="${EDGE}" stroke-width="4"`) + rect(406, 274, 34, 44, "#5b9ac2") + rect(448, 274, 34, 44, "#f0c419") + rect(406, 326, 34, 52, "#e8a79a") + each(6, i => rect(448, 328 + i * 9, 34 - (i % 3) * 7, 4, "#b9c2c4"));
      // The block and lift, painted on the wall in green, as on the real one
      const name = `<g fill="${GREEN}" font-weight="700"><text x="808" y="258" font-size="34" text-anchor="middle">503</text><text x="808" y="344" font-size="84" font-weight="800" text-anchor="middle">A</text><text x="809" y="376" font-size="20" letter-spacing="2" text-anchor="middle">LIFT</text></g>`;
      const shop = PASAR_MART.front(t, DECK_MART);
      const out = brick(t, 1960, 116, 300, 424) + rect(DECK_OUT - 92, 246, 184, 294, "#cfe6f2") + rect(DECK_OUT - 92, 300, 184, 80, "#f7d417") + rect(DECK_OUT - 92, 292, 184, 12, "#a9553f") + `<text x="${DECK_OUT}" y="352" font-size="40" font-weight="900" fill="#2a2a26" text-anchor="middle">505</text>` + rect(DECK_OUT - 92, 380, 184, 90, "#7f7a70") + each(4, i => rect(DECK_OUT - 84 + i * 46, 388, 34, 60, ["#e8792b", "#d9584a", "#3b78b5", "#5d9a4f"][i])) + rect(DECK_OUT - 92, 470, 184, 70, "#cbbca2")
        + [-106, 92].map(dx => rect(DECK_OUT + dx, 236, 14, 304, EDGE)).join("") + rect(DECK_OUT - 106, 232, 212, 14, EDGE) + `<path d="M${DECK_OUT - 150} 164l26-40h248l26 40z" fill="#a9553f"/>` + each(14, i => line(`M${DECK_OUT - 118 + i * 18} 124l${(i - 6.500) * 2.600} 40`, "#8a4231", 2)) + rect(DECK_OUT - 150, 162, 300, 7, "#7d3b2b");
      put(539, wall(LEFT, 740) + board + liftFront(t, DECK_LIFT, 1) + rect(DECK_LIFT - 30, 236, 60, 44, "#1b1a20", 'rx="6"') + `<text x="${DECK_LIFT}" y="268" font-size="30" font-weight="800" fill="#ff5f4a" text-anchor="middle">1</text>` + name
        + rect(908, 296, 204, 144, EDGE, 'rx="4"') + boxes + rect(930, 236, 160, 40, "#fff", `stroke="${EDGE}" stroke-width="3"`) + `<text x="1010" y="263" font-size="18" font-weight="800" fill="${DARK}" text-anchor="middle">LETTERBOXES</text>` + wall(1496, 292, MINT) + shop + out);
      for (const x of [860, 1140, 1476, 1808, 1944]) { solid(x, 562, 28, 16); put(562, pillar(t, x, 562, 446)); }

      const table = (cx, base) => {
        solid(cx, base, 96, 26);
        put(base, oval(cx, base, 74, 12, "#2b213633") + rect(cx - 12, base - 42, 24, 40, "#b5b0a6") + oval(cx, base - 44, 48, 16, "#8f8a80") + oval(cx, base - 49, 48, 16, "#d9d5cb") + each(4, r => each(6, i => (i + r) % 2 ? rect(cx - 24 + i * 8, base - 58 + r * 4.500, 8, 4.500, "#7a7469") : "")) + [-60, 60].map(dx => rect(cx + dx - 9, base - 20, 18, 18, "#b5b0a6") + oval(cx + dx, base - 21, 17, 7, "#d9d5cb")).join(""));
        for (const way of [1, -1]) t.sit(cx - way * 60, base + 7, { base: base + 1, way, view: "side", from: [cx - way * 60, base + 46] });
      };
      table(1010, 760); table(1610, 800);
      const bench = cx => { solid(cx, 960, 230, 30); for (const dx of [-66, 0, 66]) t.sit(cx + dx, 951, { base: 960 }); put(960, oval(cx, 960, 124, 10, "#2b213633") + [-86, 86].map(dx => rect(cx + dx - 12, 926, 24, 34, "#a89f8e")).join("") + rect(cx - 114, 908, 228, 20, "#c98c7b", 'rx="5"') + rect(cx - 114, 908, 228, 7, "#dba596", 'rx="3"')); };
      bench(1300); bench(1900);
      // 阿媽, resting after the shopping
      if (t.here().includes("ama")) put(961, `<g role="button" tabindex="0" data-person="ama" aria-label="Talk to 阿媽"><rect class="halo" x="1326" y="830" width="80" height="130" rx="16"/>${t.sitter(1366, 951, t.person("ama"), "front")}</g>`);
      // Red chairs and folded tables, left from a wedding or a wake
      solid(470, 640, 120, 30);
      put(640, oval(470, 640, 74, 10, "#2b213633") + [440, 500].map(x => each(6, i => `<path d="M${x - 22} ${606 - i * 9}h44l4 34h-7l-3-22h-32l-3 22h-7z" fill="${i % 2 ? "#d9352b" : "#c22b22"}"/>`) + rect(x - 20, 524, 40, 34, "#d9352b", 'rx="6"')).join(""));
      solid(1230, 590, 150, 18);
      put(590, oval(1230, 590, 84, 8, "#2b213633") + line("M1150 590v-34h160v34", EDGE, 5) + [[1190, "#2f6f9f"], [1262, "#3f8f6a"]].map(([x, colour]) => [-26, 26].map(dx => `<circle cx="${x + dx}" cy="566" r="21" fill="none" stroke="${DARK}" stroke-width="4"/>`).join("") + line(`M${x - 26} 566l18-32h30l12 32M${x - 8} 534l16 32h-34M${x + 8} 566l14-32M${x - 14} 526h14M${x + 18} 520h12`, colour, 4)).join(""));
      solid(2196, 760, 62, 24);
      put(760, oval(2196, 760, 40, 9, "#2b213633") + rect(2166, 676, 60, 82, "#2f7fc4", 'rx="6"') + rect(2162, 668, 68, 14, "#26659c", 'rx="5"') + rect(2180, 692, 32, 8, "#1b1a20", 'rx="4"') + `<text x="2196" y="738" font-size="30" fill="#fff" text-anchor="middle">♻</text>`);

      // The kerb and the drain on the near side, with the lawn beyond
      put(1100, rect(LEFT, FRONT, RIGHT - LEFT, 16, "#fbf7ec") + rect(LEFT, FRONT + 16, RIGHT - LEFT, 12, "#8f8a80") + each(47, i => rect(LEFT + 6 + i * 40, FRONT + 18, 28, 7, "#59636e")));
      const lawn = rect(0, FRONT + 28, 2640, 360, "#86b96a") + rect(0, 1190, 2640, 74, "#d9cfb8") + each(22, i => line(`M${i * 120} 1190v74`, "#c4b99f", 2)) + each(30, i => oval(LEFT + 20 + i * 66, FRONT + 62, 42, 24, i % 2 ? "#5d9a4f" : "#6fae5c"));
      const lamps = each(6, i => rect(LEFT + 120 + i * 310, 84, 150, 12, "#fffdf0", 'rx="6"'));
      return rect(0, 0, 2640, 1400, "#26242f") + lawn + view + rect(LEFT, 60, RIGHT - LEFT, 56, "#e2d8c0") + rect(LEFT, 112, RIGHT - LEFT, 8, "#a89f8e") + lamps
        + rect(LEFT, 540, RIGHT - LEFT, FRONT - 540, "#cfc8ba") + each(25, i => line(`M${LEFT + i * 78} 540v${FRONT - 540}`, "#bfb7a6", 2)) + each(7, i => line(`M${LEFT} ${612 + i * 72}h${RIGHT - LEFT}`, "#bfb7a6", 2)) + rect(LEFT, 540, RIGHT - LEFT, 12, "#2b213622") + rect(DECK_LIFT - 132, 540, 264, 70, "#a9adae", 'opacity=".5"')
        + rect(0, 0, LEFT, 1040, "#26242f") + rect(RIGHT, 0, 380, 1040, "#26242f") + rect(LEFT - 16, 60, 16, 1008, "#cbbb92") + rect(RIGHT, 60, 16, 1008, "#cbbb92");
    },
  };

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
        + `<path d="M${HOME + 72} 246l34 22v290l-34-18z" fill="#2f7a74" opacity=".25"/>` + line(`M${HOME + 72} 246l34 22v290l-34-18z`, "#2f7a74", 5) + each(6, i => line(`M${HOME + 72} ${288 + i * 42}l34 ${20 + i}`, "#2f7a74", 3)) + plate(HOME, "C")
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
      put(1000, rect(LEFT, 792, RIGHT - LEFT, 14, "#fbf7ec") + rect(LEFT, 806, RIGHT - LEFT, 84, PINK) + each(13, i => rect(LEFT + i * 156.6 - 7, 792, 14, 100, "#fbf7ec")) + rect(LEFT, 890, RIGHT - LEFT, 18, "#d9d3c6")
        + [640, 1150, 1840].map((sx, k) => line(`M${sx} 822h210`, "#c9a86a", 6) + [["#fff", 14], ["#5b9ac2", 80], ["#d9833f", 146]].map(([colour, dx], i) => (i + k) % 3 === 2 ? `<path d="M${sx + dx} 822h40v62h-16l-4-40-4 40h-16z" fill="${colour}" stroke="#8d7f6a"/>`
          : `<path d="M${sx + dx + 8} 822h30l14 14-8 10-7-5v38h-28v-38l-7 5-8-10z" fill="${colour}" stroke="#8d7f6a"/>`).join("")).join(""));
      const below = each(3, f => rect(LEFT, 908 + f * 170, RIGHT - LEFT, 88, "#4c5560") + each(12, i => rect(LEFT + 30 + i * 156, 922 + f * 170, 40, 74, "#8a5f48") + rect(LEFT + 86 + i * 156, 930 + f * 170, 60, 34, "#8fa9b5")) + rect(LEFT, 992 + f * 170, RIGHT - LEFT, 86, f % 2 ? PINK : MINT));

      const stairs = rect(2090 - 26, 220, 52, 34, "#2f7a3c", 'rx="4"') + `<text x="2090" y="243" font-size="15" font-weight="800" fill="#fff" text-anchor="middle">EXIT</text>`;
      return rect(0, 0, 2640, 1400, "#26242f") + rect(LEFT, 60, RIGHT - LEFT, 56, "#e2d8c0") + each(6, i => rect(LEFT + 130 + i * 320, 88, 120, 12, "#fffdf0", 'rx="6"')) + brick(t, LEFT, 116, RIGHT - LEFT, 424) + rect(LEFT, 116, RIGHT - LEFT, 14, "#dcd8cd")
        + rect(LEFT, 540, RIGHT - LEFT, 260, "#cfc8ba") + each(13, i => line(`M${LEFT + i * 156} 540v260`, "#bcb4a4", 2)) + line(`M${LEFT} 660h${RIGHT - LEFT}`, "#bcb4a4", 2) + rect(LEFT, 540, RIGHT - LEFT, 12, "#2b213622") + each(6, i => `<path d="M${LEFT + 90 + i * 313} 800l46-120h150l-46 120z" fill="#fff6d8" opacity=".35"/>`) + rect(LEFT, 776, RIGHT - LEFT, 8, "#a79f90")
        + rect(LEFT - 16, 60, 16, 850, "#cbbb92") + rect(RIGHT, 60, 16, 850, "#cbbb92") + below
        + liftFront(t, LIFT_DOOR, FLOOR) + rect(LIFT_DOOR - 44, 232, 88, 44, "#1b1a20", 'rx="6"') + `<text x="${LIFT_DOOR}" y="264" font-size="30" font-weight="800" fill="#ff5f4a" text-anchor="middle">${FLOOR}</text>`
        + flat(740, "A", "#b98a5a", "#6b7f8c") + louvres(860) + flat(1230, "B", "#8a4a3a", "#b98f3a") + louvres(1330) + home + louvres(1790) + flat(2010, "D", "#5b7f8c", "#5f6b75") + stairs;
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
        : rect(0, 0, 192, 278, "#bfe3f2") + rect(20, 50, 152, 130, "#f1e6d2") + each(3, r => each(5, i => rect(30 + i * 28, 62 + r * 36, 18, 18, "#8fb0bf"))) + rect(0, 160, 192, 60, PINK) + rect(0, 154, 192, 9, "#fbf7ec") + rect(0, 220, 192, 58, "#cfc8ba");
      put(540, `<svg x="${DOOR - 96}" y="262" width="192" height="278">${view}<g transform="translate(${96 - DOOR} -262)">${leaf(-1)}${leaf(1)}</g></svg>` + [-110, 96].map(dx => rect(DOOR + dx, 250, 14, 290, "#8d989e")).join("") + rect(DOOR - 110, 246, 220, 16, "#8d989e"));
      put(540, `<g role="button" tabindex="0" data-person="buttons" aria-label="Lift buttons"><rect class="halo" x="${PANEL - 46}" y="280" width="92" height="196" rx="10"/>` + rect(PANEL - 36, 290, 72, 176, "#8d989e", 'rx="8"') + rect(PANEL - 30, 296, 60, 164, "#dfe4e6", 'rx="6"')
        + each(2, r => each(2, i => { const n = 3 - r * 2 + i; return `<circle cx="${PANEL - 13 + i * 26}" cy="${334 + r * 34}" r="12" fill="#fff" stroke="#59636e" stroke-width="2"/><text x="${PANEL - 13 + i * 26}" y="${339 + r * 34}" font-size="14" font-weight="800" fill="${DARK}" text-anchor="middle">${n}</text>`; }))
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
  return { FLOOR, HOME, LIFT_DOOR, DOOR, PANEL, DECK_LIFT, DECK_OUT, DECK_MART, lobby, deck, corridor, lift, moving };
})();
