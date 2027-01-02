// 阿媽's flat in Jurong West: an older HDB flat, drawn after homes in Channel 8 dramas (see docs/pasar-prototype.md). From left
// to right: the front door, the altar, a bedroom, the TV with the sofa facing it and an armchair on each side, then a wall with a way through to the kitchen, where the dining table is.
const PASAR_FLAT = (() => {
  "use strict";
  const LEFT = 480, RIGHT = 2160, KITCHEN = 1660, FRONT = 980, DINE = 1962;
  const start = { x: 600, y: 650 };
  const SCREEN = { x: 1127, y: 262, width: 306, height: 172 }; // the TV's, high enough that nobody walking past covers it
  const DARK = "#2b2136", TEAK = "#8a5530", TEAK_DARK = "#5f3820", OLIVE = "#8a7a45", OLIVE_DARK = "#5f5430", RED = "#8f2a22", GOLD = "#e3b04b";

  function paint(t) {
    const { rect, oval, line, each, put, solid, solids, stand, here, tv, ruby } = t;
    const shadow = (cx, base, rx) => oval(cx, base, rx, 9, "#2b213633");
    const frame = (x, y, w, h, colour, inside) => rect(x, y, w, h, colour, `rx="3" stroke="${DARK}" stroke-width="1.500"`) + rect(x + 5, y + 5, w - 10, h - 10, "#f3ead6") + inside;
    solids.push([0, 0, LEFT, 1400], [RIGHT, 0, 2640, 1400], [0, 440, 2640, 540], [0, FRONT, 2640, 1400]);

    // ---- The front door, open onto the corridor, with its metal gate pushed back
    const door = rect(518, 236, 164, 304, TEAK_DARK) + rect(528, 246, 144, 294, "#bfe0ee")
      + rect(528, 330, 144, 120, "#e9e2d2") + each(3, r => each(5, i => rect(534 + i * 28, 338 + r * 36, 18, 20, "#8fb0bf"))) + rect(528, 446, 144, 60, "#d8cbb0") + rect(528, 440, 144, 10, "#f3ead6") + rect(528, 506, 144, 34, "#b9ad95")
      + `<path d="M518 236l-34 22v296l34-14z" fill="${TEAK}" stroke="${TEAK_DARK}" stroke-width="2"/>` + oval(492, 404, 4, 5, GOLD)
      + `<path d="M682 236l30 20v300l-30-16z" fill="#2f7a74" opacity=".25"/>` + line("M682 236l30 20v300l-30-16z", "#2f7a74", 5) + each(7, i => line(`M682 ${276 + i * 38}l30 ${18 + i}`, "#2f7a74", 3)) + line("M697 246v302", "#2f7a74", 3);
    // Shoes and slippers by the door, on a rack
    solid(752, 562, 70, 20);
    put(562, shadow(752, 562, 44) + each(3, i => rect(718, 494 + i * 24, 68, 5, TEAK)) + rect(716, 490, 5, 72, TEAK_DARK) + rect(783, 490, 5, 72, TEAK_DARK)
      + [["#c8372b", 0, 0], ["#33587a", 1, 0], ["#f0c419", 0, 1], ["#46506b", 1, 1], ["#d98fa6", 0, 2], ["#6f9b46", 1, 2]].map(([colour, i, r]) => `<path d="M${724 + i * 32} ${494 + r * 24}v-9q8-5 13 2l10 3v4z" fill="${colour}"/>`).join(""));

    // ---- The altar: a framed picture, red lamps, oranges, tea and joss sticks
    solid(872, 562, 154, 30);
    put(562, shadow(872, 562, 86) + rect(800, 224, 144, 216, RED, `rx="4" stroke="${GOLD}" stroke-width="4"`) + rect(814, 238, 116, 150, "#b5382b") + `<circle cx="872" cy="292" r="36" fill="#f6d27a"/><circle cx="872" cy="292" r="27" fill="#fbe7b0"/>`
      + `<path d="M846 376q2-62 26-66 24 4 26 66z" fill="#f7f4ea"/><path d="M858 376q2-34 14-38 12 4 14 38z" fill="#dfe8ec"/><circle cx="872" cy="292" r="12" fill="#f0c9a0"/><path d="M860 290q0-17 12-17t12 17q-12-7-24 0z" fill="${DARK}"/>` + rect(814, 396, 116, 6, GOLD) + rect(792, 212, 160, 14, "#6f1f19")
      + rect(792, 440, 160, 14, "#a5372c") + rect(798, 454, 148, 106, RED) + [804, 876].map(x => rect(x, 462, 64, 88, "#7a221b", `stroke="${GOLD}" stroke-width="2"`) + oval(x + 32, 506, 12, 12, "none", `stroke="${GOLD}" stroke-width="2.500"`)).join("")
      + [806, 938].map(x => rect(x - 2, 424, 4, 16, GOLD) + `<path d="M${x - 9} 424q9-34 18 0z" fill="#ff5a3c"/>` + oval(x, 412, 16, 18, "#ff8a5a", 'opacity=".25"')).join("")
      + rect(858, 424, 28, 16, "#c99a35", 'rx="4"') + [864, 872, 880].map(x => line(`M${x} 424v-22`, "#8a3a22", 2) + `<circle cx="${x}" cy="401" r="2" fill="#ff7a3c"/>`).join("") + [866, 878].map((x, i) => `<circle class="steam" cx="${x}" cy="394" r="4" fill="#fff" style="animation-delay:${i}s"/>`).join("")
      + [[824, 434], [838, 434], [831, 423]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7.500" fill="#f08a24"/><circle cx="${x + 1}" cy="${y - 6}" r="1.800" fill="#4d8a4a"/>`).join("") + [902, 914, 926].map(x => rect(x - 4, 432, 8, 8, "#fff", 'rx="2" stroke="#8fb0bf"')).join(""));

    // ---- A bedroom door
    const bedroom = rect(984, 256, 112, 284, TEAK_DARK) + rect(992, 264, 96, 276, "#b98a5a") + [[1002, 276, 76, 96], [1002, 386, 76, 138]].map(([x, y, w, h]) => rect(x, y, w, h, "none", `stroke="${TEAK}" stroke-width="3"`)).join("") + oval(1078, 402, 5, 6, GOLD)
      + `<g role="button" tabindex="0" data-sign="fortune" aria-label="Sign: hork, good fortune"><path d="M1040 286L1080 326 1040 366 1000 326z" fill="#d0342c" stroke="${GOLD}" stroke-width="3"/>${ruby("sign.fortune", 1040, 340, 27, { fill: "#ffe08a" })}<rect class="halo" x="998" y="284" width="84" height="84" rx="10"/></g>`;

    // ---- The TV on its console, under the family photographs
    const face = (x, y, hair, shirt, size = 1) => `<g transform="translate(${x} ${y}) scale(${size})"><path d="M-10 18q0-13 10-13t10 13z" fill="${shirt}"/><circle r="7" fill="#e2ac80"/><path d="M-7.500 0q0-9 7.500-9t7.500 9q-7-4-15 0z" fill="${hair}"/></g>`;
    const photos = frame(1148, 196, 62, 48, TEAK, face(1168, 218, "#b9b9c3", "#a35d8c") + face(1190, 218, "#d9d9de", "#46506b")) + frame(1222, 182, 90, 66, "#c99a35", face(1244, 210, "#b9b9c3", "#a35d8c") + face(1267, 206, DARK, "#33587a") + face(1290, 210, DARK, "#d9833f")) + frame(1324, 196, 50, 58, TEAK, face(1349, 222, DARK, "#2f9e8f", 1.2));
    solid(1280, 562, 330, 30);
    put(562, `<g role="button" tabindex="0" data-person="tv" aria-label="Television">` + shadow(1280, 562, 172) + rect(1118, 470, 324, 88, TEAK, `rx="5" stroke="${TEAK_DARK}" stroke-width="3"`) + each(3, i => rect(1130 + i * 102, 484, 94, 60, i === 1 ? "#3a2417" : "#9c6438", `rx="3" stroke="${TEAK_DARK}" stroke-width="2"`)) + rect(1244, 516, 72, 14, "#26242a", 'rx="2"') + `<circle cx="1306" cy="523" r="2" fill="${tv ? "#7fe08a" : "#d9452f"}"/>` + [1206, 1354].map(x => oval(x, 514, 4, 4, GOLD)).join("")
      + rect(1250, 436, 60, 28, "#26242a") + rect(1216, 462, 128, 8, "#26242a", 'rx="3"') + rect(SCREEN.x - 10, SCREEN.y - 10, SCREEN.width + 20, SCREEN.height + 22, "#1b1a20", 'rx="7"')
      // Off, on (game.js lays the clip over it) or spoiled
      + (tv === "spoiled" ? `<g class="static">${rect(SCREEN.x, SCREEN.y, SCREEN.width, SCREEN.height, "#8d9096")}${each(420, i => rect(SCREEN.x + (i * 97) % (SCREEN.width - 9), SCREEN.y + (i * 61) % (SCREEN.height - 3), 9, 3, ["#eef1f2", "#3f424a", "#c4c8cc", "#1b1a20"][(i * 7) % 4]))}</g>` : rect(SCREEN.x, SCREEN.y, SCREEN.width, SCREEN.height, tv ? "#000" : "#33343d") + (tv ? "" : `<path d="M${SCREEN.x + 26} ${SCREEN.y + SCREEN.height}l74-${SCREEN.height}h40l-74 ${SCREEN.height}z" fill="#fff" opacity=".08"/>`))
      // The telephone on its doily
      + `<path d="M1128 470q22-9 48 0l-5 9h-38z" fill="#fff"/>` + rect(1134, 450, 36, 18, "#c8372b", 'rx="5"') + `<path d="M1130 450q0-10 9-10h26q9 0 9 10z" fill="#a52a20"/>`
      + `<rect class="halo" x="1106" y="246" width="348" height="316" rx="12"/></g>`);
    const clock = `<circle cx="1406" cy="222" r="20" fill="#fff" stroke="${TEAK}" stroke-width="5"/>` + line("M1406 222v-12M1406 222l8 5", DARK, 3) + rect(1112, 200, 26, 34, "#fff", 'stroke="#c8372b" stroke-width="2"') + rect(1112, 200, 26, 9, "#c8372b") + `<text x="1125" y="228" font-size="16" font-weight="800" fill="#c8372b" text-anchor="middle">8</text>`;

    // ---- The living room window: grilles, the block across the road, and long gold curtains
    const window = rect(1470, 214, 158, 198, "#bfe3f2") + rect(1484, 262, 130, 150, "#f1e6d2") + rect(1484, 262, 130, 9, "#e08a3e") + each(5, r => each(5, i => rect(1490 + i * 25, 278 + r * 27, 17, 15, "#8fb0bf") + rect(1488 + i * 25, 294 + r * 27, 21, 3, "#d3c4a6")))
      + each(4, i => line(`M${1502 + i * 32} 214v198`, "#fbfaf4", 3)) + [262, 312, 362].map(y => line(`M1470 ${y}h158`, "#fbfaf4", 3)).join("") + each(3, i => `<circle cx="${1518 + i * 32}" cy="287" r="9" fill="none" stroke="#fbfaf4" stroke-width="3"/>`) + rect(1466, 210, 166, 206, "none", `stroke="${TEAK}" stroke-width="7"`)
      + [[1444, 40], [1614, 40]].map(([x, w]) => rect(x, 200, w, 330, "#d3a64a") + each(3, i => rect(x + 5 + i * 13, 200, 5, 330, "#b98a34"))).join("") + rect(1434, 192, 230, 11, TEAK_DARK, 'rx="5"');

    // ---- The coffee table and the teak sofa, which faces the TV and is near enough to see all of it. `see` is where the view
    // settles while you sit there.
    const moved = (dy, svg, dx = 0) => `<g transform="translate(${dx} ${dy})">${svg}</g>`;
    solid(1280, 674, 176, 40);
    put(674, moved(-62, shadow(1280, 736, 98) + rect(1196, 700, 8, 36, TEAK_DARK) + rect(1356, 700, 8, 36, TEAK_DARK) + `<path d="M1186 702l14-30h160l14 30z" fill="#a86a3c" stroke="${TEAK_DARK}" stroke-width="2"/>` + rect(1186, 700, 188, 9, TEAK_DARK, 'rx="3"') + rect(1296, 680, 40, 8, DARK, 'rx="3"') + `<path d="M1212 692l7-13h42l5 13z" fill="#fff" stroke="#b9ad92"/>` + line("M1222 688h32M1223 684h28", "#8d989e", 2) + oval(1274, 684, 14, 6, "#c8372b") + oval(1274, 682, 10, 3.5, "#8a5a30")));
    solid(1280, 780, 340, 46);
    for (const x of [1182, 1281, 1380]) t.sit(x, 770, { base: 779, view: "back", from: [x, 724], see: [1280, 500] }); // facing the TV, so the sofa hides all but your head
    put(780, moved(-92, shadow(1280, 872, 182) + [1118, 1434].map(x => rect(x, 790, 14, 82, TEAK, `rx="4" stroke="${TEAK_DARK}" stroke-width="2"`) + rect(x - 7, 784, 28, 11, TEAK, `rx="5" stroke="${TEAK_DARK}" stroke-width="2"`)).join("") + each(3, i => rect(1134 + i * 99, 764, 96, 74, "#c9a227", `rx="13" stroke="#8f7016" stroke-width="2"`) + rect(1142 + i * 99, 772, 80, 8, "#ddbb4a", 'rx="4"')) + rect(1128, 800, 306, 12, TEAK, `stroke="${TEAK_DARK}" stroke-width="2"`) + rect(1128, 842, 306, 12, TEAK, `stroke="${TEAK_DARK}" stroke-width="2"`) + each(13, i => rect(1144 + i * 22.5, 812, 6, 30, TEAK)) + `<path d="M1352 762q24-10 50 0l-3 40h-44z" fill="#d98fa6"/>` + each(4, i => line(`M${1360 + i * 10} 763v36`, "#c06f88", 2))));

    // ---- An armchair on each side of the coffee table, to match the sofa
    for (const [cx, way] of [[1122, 1], [1438, -1]]) {
      solid(cx, 696, 74, 26);
      put(696, shadow(cx, 696, 46) + `<g transform="translate(${cx} 696) scale(${way} 1)">` + [-34, 26].map(x => rect(x, -36, 8, 36, TEAK_DARK)).join("") + `<path d="M-40-92q-2-8 8-8h10q8 0 9 8l6 52h-24z" fill="${TEAK}" stroke="${TEAK_DARK}" stroke-width="2"/><path d="M-26-92q12-6 16 4l5 46h-15z" fill="#c9a227" stroke="#8f7016" stroke-width="2"/>` + rect(-22, -44, 58, 16, "#c9a227", 'rx="7" stroke="#8f7016" stroke-width="2"') + rect(-36, -30, 72, 8, TEAK, `stroke="${TEAK_DARK}" stroke-width="2"`) + "</g>");
      put(699, `<g transform="translate(${cx} 696) scale(${way} 1)">` + rect(24, -60, 7, 34, TEAK, `stroke="${TEAK_DARK}" stroke-width="1.500"`) + rect(-28, -64, 64, 9, TEAK, `rx="4" stroke="${TEAK_DARK}" stroke-width="2"`) + "</g>"); // the near arm, in front of whoever sits there
      t.sit(cx, 690, { base: 697, view: "side", way, from: [cx - way * 68, 700] });
    }

    // ---- The dining table in the kitchen, with rattan chairs and a cover over the food
    const chair = (cx, base, way) => { solid(cx, base, 46, 16); put(base, `<g transform="translate(${cx} ${base}) scale(${way} 1)">` + oval(0, 0, 30, 7, "#2b213633") + line("M-20 0v-40M18 0v-40M-20-40v-46", "#8a5a2e", 6) + `<path d="M-24-38h46v-9h-46z" fill="#c08a4a"/><path d="M-24-46q-9-48 5-52 12 2 9 52z" fill="#d3a05c" stroke="#8a5a2e" stroke-width="3"/>` + each(3, i => line(`M-23 ${-58 - i * 12}h13`, "#8a5a2e", 2)) + "</g>"); };
    chair(DINE - 104, 862, 1); chair(DINE + 108, 862, -1);
    t.sit(DINE - 104, 854, { base: 862, view: "side" }); t.sit(DINE + 108, 854, { base: 862, view: "side", way: -1 });
    solid(DINE, 890, 176, 56);
    put(890, moved(90, shadow(1575, 800, 86) + rect(1565, 736, 20, 60, TEAK_DARK) + oval(1575, 796, 44, 9, TEAK_DARK) + oval(1575, 736, 96, 27, TEAK_DARK) + oval(1575, 730, 96, 27, "#b8763f") + oval(1575, 728, 82, 21, "#c98a50")
      + `<path d="M1530 728q3-46 45-46t45 46q-45 13-90 0z" fill="#ff9db5" opacity=".72" stroke="#d65f80" stroke-width="2"/>` + line("M1553 731q2-38 22-48M1597 731q-2-38-22-48M1534 712q41 11 82 0", "#d65f80", 1.5) + `<circle cx="1575" cy="680" r="4" fill="#d65f80"/>` + oval(1638, 728, 13, 5, "#fff") + `<path d="M1628 726q0-13 10-13t10 13z" fill="#dfeef2" stroke="#8fb0bf"/>`, DINE - 1575));
    solid(DINE, 962, 50, 16);
    put(962, moved(84, oval(1575, 878, 32, 7, "#2b213633") + line("M1555 878v-40M1595 878v-40", "#8a5a2e", 6) + `<path d="M1549 842q-3-60 26-60t26 60z" fill="#d3a05c" stroke="#8a5a2e" stroke-width="3"/>` + each(3, i => line(`M${1562 + i * 13} 788v52`, "#a87238", 2)) + line("M1552 814h46", "#a87238", 2), DINE - 1575));

    // ---- The kitchen: olive cabinets, white tiles, bottles on the shelf, and washing on the bamboo poles outside
    const tiles = rect(KITCHEN, 110, RIGHT - KITCHEN, 430, "#f3f6f2") + each(13, i => line(`M${KITCHEN + i * 40} 110v430`, "#d7e0da", 2)) + each(11, i => line(`M${KITCHEN} ${130 + i * 40}h${RIGHT - KITCHEN}`, "#d7e0da", 2));
    const cupboard = (x, y, w, h) => rect(x, y, w, h, OLIVE, `stroke="${OLIVE_DARK}" stroke-width="3"`) + rect(x + 7, y + 7, w - 14, h - 14, "#9c8c55", `stroke="${OLIVE_DARK}" stroke-width="1.500"`) + oval(x + w - 13, y + h / 2, 3, 5, GOLD);
    const bottles = (x, y, list) => list.map(([colour, h], i) => rect(x + i * 15, y - h, 10, h, colour, 'rx="2"') + rect(x + 2 + i * 15, y - h - 6, 6, 7, "#f3ead6")).join("");
    const kitchen = rect(1830, 236, 128, 144, "#bfe3f2") + line("M1836 262h116M1836 276h116", "#c9a86a", 4) + [["#c8372b", 1842, 34], ["#fff", 1868, 40], ["#33587a", 1896, 30], ["#f0c419", 1920, 38]].map(([colour, x, h]) => `<path d="M${x} 262h20v${h}h-20z" fill="${colour}" stroke="#b9ad92"/>`).join("") + each(3, i => line(`M${1862 + i * 32} 236v144`, "#fbfaf4", 3)) + rect(1828, 234, 132, 148, "none", 'stroke="#aeb5b9" stroke-width="6"')
      + cupboard(1976, 190, 86, 90) + cupboard(2064, 190, 86, 90) + rect(1976, 284, 174, 66, "#6b6038") + rect(1976, 344, 174, 7, OLIVE_DARK) + bottles(1986, 344, [["#3a2417", 40], ["#8a3a22", 34], ["#d9a441", 38], ["#3a2417", 32], ["#c8372b", 36]]) + [[2076, "#d9a441"], [2100, "#c8372b"], [2124, "#efe2c4"]].map(([x, colour]) => rect(x, 318, 19, 26, "#dfeef2", 'rx="3" stroke="#8fb0bf"') + rect(x + 2, 328, 15, 14, colour) + rect(x + 1, 313, 17, 6, "#c8372b")).join("");
    solids.push([KITCHEN + 24, 440, RIGHT, 572]);
    put(572, shadow(1744, 572, 48) + rect(1698, 306, 92, 262, "#e6ecec", 'rx="8" stroke="#8d989e" stroke-width="3"') + line("M1698 392h92", "#8d989e", 3) + rect(1777, 340, 5, 36, "#8d989e") + rect(1777, 406, 5, 60, "#8d989e") + [[1712, 412, "#c8372b"], [1728, 420, "#f0c419"], [1714, 436, "#33587a"], [1736, 442, "#6f9b46"]].map(([x, y, colour]) => rect(x, y, 13, 13, colour, 'rx="3"')).join("") + rect(1710, 326, 44, 54, "#fff", 'stroke="#b9ad92"') + each(4, i => line(`M1716 ${338 + i * 10}h${32 - i * 5}`, "#8d989e", 2))
      + rect(1796, 462, 360, 12, "#c9c2ae") + each(4, i => cupboard(1798 + i * 89, 474, 88, 94))
      // The sink, the wok on its stove, and the rice cooker
      + rect(1850, 456, 84, 8, "#aeb5b9") + line("M1892 458v-28q0-9 9-9h9v8", "#8d989e", 5) + rect(1966, 450, 104, 13, "#33343d", 'rx="3"') + `<path d="M1978 436h80q-6 22-40 22t-40-22z" fill="#26242a"/>` + line("M2056 438l24-9", TEAK, 6) + oval(2018, 436, 40, 5, "#4a4852") + oval(2018, 436, 28, 3, "#d9a441") + [2008, 2028].map((x, i) => `<circle class="steam" cx="${x}" cy="426" r="6" fill="#fff" style="animation-delay:${i * .8}s"/>`).join("")
      + rect(2094, 424, 50, 38, "#f7f4ea", 'rx="9" stroke="#b9ad92" stroke-width="2"') + `<path d="M2094 428q25-18 50 0z" fill="#d98fa6"/>` + oval(2119, 446, 5, 5, "#c8372b"));

    // ---- The wall between the two rooms, seen from its end. You walk through the gap, and the near part is cut low to see over.
    solids.push([KITCHEN - 16, 540, KITCHEN + 16, 640], [KITCHEN - 16, 856, KITCHEN + 16, FRONT]);
    const end = (top, base) => rect(KITCHEN - 16, top, 32, base - top, "#e3d3ab") + rect(KITCHEN + 2, top, 14, base - top, "#cfbd92") + rect(KITCHEN - 16, base - 14, 32, 14, TEAK);
    put(640, end(110, 640) + rect(KITCHEN - 20, 110, 40, 12, "#d9c79c") + rect(KITCHEN - 10, 372, 20, 26, "#fffaf0", 'rx="3" stroke="#b9ad92" stroke-width="2"') + rect(KITCHEN - 5, 378, 4, 12, "#c9c2ae") + rect(KITCHEN + 1, 378, 4, 12, "#c9c2ae"));
    put(FRONT, end(776, FRONT) + rect(KITCHEN - 20, 768, 40, 12, "#f7efd8", 'stroke="#c6b48a" stroke-width="1.500"'));

    here().filter(who => who === "ama").forEach(who => { solid(1900, 690, 40, 14); stand(who); });

    // ---- Walls, floor and ceiling fan. The living room has terrazzo and the kitchen small tiles.
    const floor = rect(LEFT, 540, KITCHEN - LEFT, FRONT - 540, "#ddd2bb") + each(11, i => line(`M${LEFT + i * 118} 540v${FRONT - 540}`, "#c6b999", 2)) + each(4, i => line(`M${LEFT} ${640 + i * 100}h${KITCHEN - LEFT}`, "#c6b999", 2)) + each(230, i => rect(LEFT + 6 + (i * 379) % (KITCHEN - LEFT - 16), 552 + (i * 163) % (FRONT - 566), 4 + i % 4, 3 + i % 3, ["#a5583f", "#5f7f6a", "#8d7f66", "#f3ead6"][i % 4], 'rx="1.500"'))
      + rect(KITCHEN, 540, RIGHT - KITCHEN, FRONT - 540, "#cfe0d2") + each(9, r => each(13, i => (i + r) % 2 ? rect(KITCHEN + i * 40, 540 + r * 50, Math.min(40, RIGHT - KITCHEN - i * 40), Math.min(50, FRONT - 540 - r * 50), "#9dbfa6") : ""));
    const fan = rect(1276, 60, 8, 52, "#8d989e") + oval(1280, 116, 20, 10, "#f7f3e8") + `<path d="M1262 116l-104-9q-7 9 0 16zM1298 116l104-9q7 9 0 16z" fill="${TEAK}"/>`;
    const threshold = rect(KITCHEN - 16, 640, 32, 216, "#b98a5a") + rect(KITCHEN - 16, 640, 32, 216, "none", `stroke="${TEAK_DARK}" stroke-width="2"`);
    return rect(0, 0, 2640, 1400, "#26242f") + rect(LEFT, 60, RIGHT - LEFT, 50, "#f7f3e8") + rect(LEFT, 110, KITCHEN - LEFT, 430, "#efe0bd") + rect(LEFT, 110, KITCHEN - LEFT, 12, "#d9c79c") + tiles + rect(LEFT, 526, KITCHEN - LEFT, 14, TEAK)
      + floor + threshold + rect(LEFT, 540, RIGHT - LEFT, 10, "#2b213622") + rect(LEFT - 16, 60, 16, FRONT - 44, "#cbbb92") + rect(RIGHT, 60, 16, FRONT - 44, "#c3cfc6") + rect(LEFT - 16, FRONT, RIGHT - LEFT + 32, 20, "#cbbb92")
      + door + bedroom + photos + clock + window + kitchen + fan;
  }
  // ---- 阿媽's bedroom: her bed, a teak wardrobe, a dressing table, her old sewing machine and a wedding photograph
  const bedroom = {
    start: { x: 1000, y: 650 },
    paint(t) {
      const { rect, oval, line, each, put, solid, solids } = t, L = 900, R = 1760, FRONT_WALL = 920;
      const shadow = (cx, base, rx) => oval(cx, base, rx, 9, "#2b213633");
      solids.push([0, 0, L, 1400], [R, 0, 2640, 1400], [0, 440, 2640, 540], [0, FRONT_WALL, 2640, 1400]);
      const door = rect(934, 246, 132, 294, TEAK_DARK) + rect(944, 256, 112, 284, "#efe0bd") + rect(944, 440, 112, 100, "#ddd2bb") + rect(962, 300, 76, 60, "#b8d8e4", `stroke="${TEAK}" stroke-width="4"`) + `<path d="M934 246l-26 20v290l26-14z" fill="${TEAK}" stroke="${TEAK_DARK}" stroke-width="2"/>`;
      // The wardrobe, with a suitcase and biscuit tins on top
      solid(1170, 566, 160, 30);
      put(566, shadow(1170, 566, 90) + rect(1092, 250, 156, 312, TEAK, `rx="5" stroke="${TEAK_DARK}" stroke-width="3"`) + [1100, 1173].map(x => rect(x, 262, 67, 224, "#9c6438", `rx="3" stroke="${TEAK_DARK}" stroke-width="2"`)).join("") + rect(1110, 274, 47, 200, "#dfeef2", `rx="3" stroke="${TEAK_DARK}" stroke-width="2"`) + `<path d="M1116 466l28-184h9l-28 184z" fill="#fff" opacity=".6"/>` + [1100, 1173].map(x => rect(x, 494, 67, 56, "#9c6438", `rx="3" stroke="${TEAK_DARK}" stroke-width="2"`) + oval(x + 33, 522, 5, 4, GOLD)).join("") + oval(1180, 378, 4, 7, GOLD)
        + rect(1104, 216, 80, 34, "#33587a", 'rx="5"') + rect(1134, 209, 20, 9, "none", 'stroke="#22405a" stroke-width="4"') + rect(1194, 222, 44, 28, "#c8372b", 'rx="4"') + rect(1194, 230, 44, 9, GOLD));
      // The dressing table: a round mirror, talcum powder, medicated oil and a comb
      solid(1322, 562, 112, 26);
      put(562, shadow(1322, 562, 64) + `<circle cx="1322" cy="368" r="52" fill="${TEAK}"/><circle cx="1322" cy="368" r="44" fill="#dfeef2"/><path d="M1296 396l34-62h12l-34 66z" fill="#fff" opacity=".7"/>` + rect(1264, 440, 116, 14, TEAK, 'rx="4"') + rect(1270, 454, 104, 40, "#9c6438", `stroke="${TEAK_DARK}" stroke-width="2"`) + oval(1322, 474, 6, 4, GOLD) + [1272, 1362].map(x => rect(x, 494, 10, 66, TEAK_DARK)).join("") + rect(1276, 416, 18, 24, "#f7d9e2", 'rx="3"') + rect(1279, 409, 12, 8, "#d98fa6") + rect(1302, 422, 10, 18, "#4d8a5a", 'rx="2"') + rect(1304, 416, 6, 7, GOLD) + rect(1336, 434, 30, 6, DARK, 'rx="2"'));
      // The window over the bed, with a calendar and the wedding photograph beside it
      const window = rect(1436, 214, 150, 160, "#bfe3f2") + rect(1450, 262, 122, 112, "#f1e6d2") + each(4, r => each(5, i => rect(1456 + i * 23, 272 + r * 26, 15, 14, "#8fb0bf"))) + each(4, i => line(`M${1466 + i * 30} 214v160`, "#fbfaf4", 3)) + [262, 312].map(y => line(`M1436 ${y}h150`, "#fbfaf4", 3)).join("") + rect(1432, 210, 158, 168, "none", `stroke="${TEAK}" stroke-width="7"`) + [1408, 1576].map(x => rect(x, 200, 38, 200, "#d98fa6") + each(3, i => rect(x + 5 + i * 12, 200, 4, 200, "#c4728c"))).join("") + rect(1398, 192, 226, 11, TEAK_DARK, 'rx="5"');
      const photo = rect(1644, 206, 90, 112, GOLD, 'rx="4"') + rect(1652, 214, 74, 96, "#f3ead6") + `<path d="M1660 306q2-42 19-44 17 2 18 44z" fill="#33363d"/><path d="M1692 306q0-46 17-46 16 2 17 46z" fill="#fff"/>` + `<circle cx="1679" cy="250" r="10" fill="#e2ac80"/><circle cx="1709" cy="250" r="10" fill="#e2ac80"/><path d="M1669 249q0-13 10-13t10 13q-10-6-20 0zM1699 251q-2-16 10-16t10 16q-10-9-20 0z" fill="${DARK}"/>`;
      // The bed, with a flowered blanket. You can sit on its near side.
      solid(1580, 700, 330, 128);
      put(700, oval(1580, 698, 184, 14, "#2b213633") + rect(1412, 440, 14, 256, TEAK_DARK) + rect(1734, 400, 16, 296, TEAK_DARK) + rect(1424, 560, 312, 132, TEAK) + rect(1420, 540, 318, 96, "#fbf7ec", 'rx="10"') + rect(1660, 516, 72, 54, "#fff", 'rx="14" stroke="#d9d3c6" stroke-width="2"') + rect(1660, 562, 72, 46, "#f7d9e2", 'rx="14" stroke="#c4728c" stroke-width="2"')
        + `<path d="M1420 546q0-10 10-10h210q12 0 12 12v116q0 8-8 8H1428q-8 0-8-8z" fill="#8fc1b5" stroke="#5d9a8a" stroke-width="2"/>` + each(14, i => { const x = 1440 + (i % 5) * 46 + (i % 2) * 8, y = 556 + Math.floor(i / 5) * 40; return each(5, p => oval(x + Math.cos(p * 1.257) * 6, y + Math.sin(p * 1.257) * 6, 4.5, 4.5, i % 3 ? "#d9566f" : "#fff")) + oval(x, y, 3.5, 3.5, GOLD); }) + rect(1412, 684, 338, 12, TEAK_DARK));
      for (const x of [1470, 1560]) t.sit(x, 704, { base: 701, from: [x, 746] });
      // The treadle sewing machine, with cloth on it
      solid(1010, 800, 130, 30);
      put(800, shadow(1010, 800, 74) + line("M960 796l14-74h72l14 74M968 762h84M980 796q30-34 60 0", "#3a3d45", 6) + `<circle cx="1040" cy="752" r="22" fill="none" stroke="#3a3d45" stroke-width="5"/>` + rect(942, 706, 136, 14, TEAK, `rx="4" stroke="${TEAK_DARK}" stroke-width="2"`) + `<path d="M978 706v-40q0-12 12-12h46q12 0 12 12v14h-12v-8h-40v34z" fill="${DARK}"/>` + rect(984, 662, 40, 4, GOLD) + `<circle cx="1050" cy="674" r="11" fill="none" stroke="#8d989e" stroke-width="4"/>` + `<path d="M944 706q12-14 40-6l22 6-10 22q-30 6-52-4z" fill="#d9566f"/>`);
      const floor = rect(L, 540, R - L, FRONT_WALL - 540, "#b98a5a") + each(8, r => rect(L, 540 + r * 48, R - L, 2, "#9c7040") + each(6, i => rect(L + (r % 2) * 70 + i * 150, 540 + r * 48, 2, 48, "#9c7040"))) + `<ellipse cx="1290" cy="800" rx="170" ry="52" fill="#a5372c"/><ellipse cx="1290" cy="800" rx="150" ry="43" fill="none" stroke="${GOLD}" stroke-width="4"/>`;
      return rect(0, 0, 2640, 1400, "#26242f") + rect(L, 60, R - L, 50, "#f7f3e8") + rect(L, 110, R - L, 430, "#dfe6d6") + rect(L, 110, R - L, 12, "#bccbb0") + rect(L, 526, R - L, 14, TEAK) + floor + rect(L, 540, R - L, 10, "#2b213622") + rect(L - 16, 60, 16, FRONT_WALL - 44, "#bccbb0") + rect(R, 60, 16, FRONT_WALL - 44, "#bccbb0") + rect(L - 16, FRONT_WALL, R - L + 32, 20, "#bccbb0") + door + window + photo;
    },
  };
  return { start, DINE, SCREEN, paint, bedroom };
})();
