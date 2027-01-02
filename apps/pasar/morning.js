// Shuanglian morning market (雙連早市) in Taipei, on the lane beside Exit 2 of Shuanglian Station. Drawn from photographs of it and
// squeezed to fit: mint-green houses with plants on their ledge, a canopy of red tiles hung with lanterns, green, blue and yellow awnings,
// carts in the middle of the lane, pink striped bags, and the park opposite. The Wenchang Temple (文昌宮), for the god of exams, is at the
// far end. The stallholders are invented. game.js passes in its drawing tools as `t`.
const PASAR_MORNING = (() => {
  "use strict";
  const start = { x: 255, y: 620 };
  // A custard apple: a green ball of bumps, as on the cart
  const apple = (x, y, r = 11) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#8fae5d" stroke="#5f7d3a" stroke-width="1.5"/>` + [[-.45, -.45], [.1, -.55], [.55, -.2], [-.6, .05], [-.05, 0], [.45, .35], [-.35, .5], [.1, .55]].map(([dx, dy]) => `<circle cx="${x + dx * r}" cy="${y + dy * r}" r="${r * .27}" fill="#a9c677"/>`).join("");
  const radish = (x, y, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-7-26q7-5 14 0 2 24-7 44-9-20-7-44z" fill="#fbfaf2" stroke="#c9c4ae" stroke-width="1.5"/><path d="M-4-28q-8-10-5-20M0-28V-52M4-28q8-10 5-20" stroke="#4d8a3a" stroke-width="5" stroke-linecap="round" fill="none"/></g>`;
  const onion = (x, y, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-6 16L-9-34M0 16V-42M6 16L10-34" stroke="#4d9a3f" stroke-width="5" stroke-linecap="round"/><path d="M-6 18L-7-4M0 18V-6M6 18L7-4" stroke="#f6f7ea" stroke-width="5" stroke-linecap="round"/><path d="M-9 4h18" stroke="#d9452f" stroke-width="3"/></g>`;
  // Water spinach: long hollow stems and pointed leaves
  const greens = (x, y, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-7 16L-11-26M0 16V-32M7 16L11-26" stroke="#8fbf6a" stroke-width="4.5" stroke-linecap="round"/><g fill="#3f8a3f" stroke="#2f6b30" stroke-width="1"><path d="M-11-18q-14-8-12-26 14 8 12 26zM-9-30q-4-14 6-24 6 14-6 24zM0-26q-9-12 0-28 9 16 0 28zM9-30q4-14-6-24-6 14 6 24zM11-18q14-8 12-26-14 8-12 26zM-3-10q-12-2-16-14 14 0 16 14zM3-10q12-2 16-14-14 0-16 14z"/></g></g>`;
  // Slabs of white radish cake, browned on the griddle
  const kueh = '<ellipse cy="6" rx="42" ry="17" fill="#c9d2d8"/><ellipse cy="3" rx="42" ry="17" fill="#fff"/><path d="M-27-6h24v13h-24zM1-9h24v13H1z" fill="#fbf4df" stroke="#c98f3a" stroke-width="3" stroke-linejoin="round"/><path d="M-23-2q6 3 15 1M6-5q6 3 14 1" stroke="#d9a24a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M-18 11q10 5 30 0" stroke="#5b2c1a" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="-7" cy="9" r="2" fill="#4d9a3f"/><circle cx="9" cy="8" r="2" fill="#4d9a3f"/>';

  function paint(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, person, sign, lantern, sit, ruby } = t;
    const shade = (x, y, rx, ry = 9) => oval(x, y, rx, ry, "#2b213630");
    // The thin plastic bags that every market in Taiwan has
    const bag = (x, y, size = 1) => `<g transform="translate(${x} ${y}) scale(${size})"><path d="M-9-34q-3-14 3-14t3 14M6-34q-3-14 3-14t3 14" fill="none" stroke="#e9859f" stroke-width="2.5"/><path d="M-13-34h26l4 32q-17 6-34 0z" fill="#f6c9d5"/><path d="M-9-34l-3 33M-3-34l-1 35M3-34l1 35M9-34l3 33" stroke="#e9859f" stroke-width="2.5"/></g>`;
    const bulb = (x, y) => line(`M${x} ${y - 30}v22`, "#3a3438", 2) + oval(x, y + 2, 34, 26, "#ffd27a", 'opacity=".28"') + `<circle cx="${x}" cy="${y}" r="9" fill="#fff3c0" stroke="#e8a83a" stroke-width="2"/>`;

    // ---- Exit 2, where the lane begins
    solids.push([110, 440, 400, 540]);
    put(540, `<g role="button" tabindex="0" data-person="toShuangTwo" aria-label="Go down into Shuanglian Station"><rect class="halo" x="104" y="150" width="302" height="396" rx="12"/>` + rect(122, 250, 266, 290, "#aeb8bd") + rect(144, 270, 222, 270, "#242a3c") + each(7, i => rect(144 + i * 9, 352 + i * 27, 222 - i * 18, 14, i % 2 ? "#59636e" : "#6d7883")) + line("M150 340L206 540M360 340L304 540", "#c9d2d6", 6)
      + rect(108, 236, 294, 18, "#8d989e") + rect(114, 156, 282, 82, "#c9303a", 'stroke="#d3d9dd" stroke-width="6"') + '<path d="M117 159h74l-20 76h-54z" fill="#ffcf2e"/><text x="152" y="220" font-size="58" font-weight="900" fill="#2b2136" text-anchor="middle">2</text>' + ruby("clip.redShuanglian", 292, 212, 33) + "</g>");
    // Bicycles for hire
    for (const x of [474, 536]) { solid(x, 566, 52, 18); put(566, shade(x, 566, 36) + `<circle cx="${x - 20}" cy="550" r="15" fill="none" stroke="#2b2b30" stroke-width="5"/><circle cx="${x + 20}" cy="550" r="15" fill="none" stroke="#2b2b30" stroke-width="5"/><path d="M${x - 20} 550l12-28h22l6 28M${x - 8} 522l10 28h-22M${x + 14} 522l-4-12h10" fill="none" stroke="#f2b632" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M${x + 12} 526h20v14h-16z" fill="#f2b632"/><path d="M${x - 15} 516h14" stroke="#26242a" stroke-width="6" stroke-linecap="round"/>`); }

    // ---- The stalls under the houses
    const counter = (cx, colour) => rect(cx - 168, 446, 336, 12, "#f3f0e6") + rect(cx - 168, 458, 336, 82, colour) + each(8, i => rect(cx - 168 + i * 42, 458, 21, 82, "#ffffff22")) + rect(cx - 168, 458, 336, 8, "#00000026");
    const inside = cx => rect(cx - 186, 318, 372, 222, "#33302f") + rect(cx - 186, 318, 372, 130, "#4a4340");
    const stall = (cx, who, colour, goods) => { solids.push([cx - 186, 440, cx + 186, 540]); put(540, `<g${who ? ` data-talk="${who}"` : ""}>` + inside(cx) + goods + "</g>"); return colour; };
    const crate = (x, y, colour, thing) => rect(x - 32, y - 14, 64, 16, colour, 'rx="2"') + rect(x - 32, y - 14, 64, 4, "#ffffff44") + thing;
    const heap = (x, y, fill, edge, n = 7) => each(n, i => `<circle cx="${x - 24 + (i % 4) * 16 + (i > 3 ? 8 : 0)}" cy="${y - 18 - (i > 3 ? 11 : 0)}" r="9" fill="${fill}" stroke="${edge}" stroke-width="1.5"/>`);
    // Vegetables
    stall(730, "veg", "", bulb(640, 366) + bulb(820, 366) + at(730, 506, person("veg"), "front") + counter(730, "#3f7d4a") + crate(600, 444, "#3b78b5", each(4, i => radish(580 + i * 14, 418, -12 + i * 8))) + crate(668, 444, "#d9452f", heap(668, 446, "#e2703a", "#a84a1c")) + crate(796, 444, "#3b78b5", each(4, i => onion(776 + i * 13, 420, -10 + i * 7))) + crate(864, 444, "#e0a22e", heap(864, 446, "#7fae4a", "#4f7a2c"))
      + sign("veg", 730, 352 - 84, { colour: "#2f6b3a", width: 190, height: 62, bare: true }));
    // Radish cake on a round griddle
    stall(1130, "kueh", "", bulb(1040, 366) + bulb(1220, 366) + at(1130, 506, person("kueh"), "front") + counter(1130, "#b8503a") + `<path d="M976 430h130q-6 16-65 16t-65-16z" fill="#26242a"/>` + oval(1041, 430, 65, 13, "#3c393f") + each(5, i => rect(992 + i * 21, 421 + (i % 2) * 5, 18, 9, "#fbf4df", 'stroke="#c98f3a" stroke-width="2"')) + each(3, i => `<circle class="steam" cx="${1016 + i * 24}" cy="410" r="8" fill="#fff" style="animation-delay:${i * .6}s"/>`) + each(3, i => rect(1168, 430 - i * 13, 96, 15, "#fdf9ec", 'rx="3" stroke="#d9cfb0" stroke-width="2"'))
      + sign("kueh", 1130, 352 - 84, { colour: "#b8372b", width: 190, height: 62, bare: true }));
    // The butcher, under red lamps, as in the photographs
    stall(1530, "", "", [1420, 1530, 1640].map(x => line(`M${x} 318v24`, "#1d1b22", 3) + `<path d="M${x - 20} 342h40l8 18h-56z" fill="#d9281e"/>` + oval(x, 392, 52, 46, "#ff6a4a", 'opacity=".24"')).join("") + line("M1362 364H1698", "#9aa3a8", 5) + each(9, i => `<path d="M${1372 + i * 38} 366v8" stroke="#9aa3a8" stroke-width="3"/>` + (i % 3 === 1 ? `<path d="M${1364 + i * 38} 374h18q5 34-2 52-8 8-15 0-7-22-1-52z" fill="#c4525f"/><path d="M${1366 + i * 38} 378q-3 26 1 46" stroke="#f9e3df" stroke-width="4" fill="none"/>` : each(3, k => oval(1373 + i * 38, 384 + k * 17, 7, 9, "#a8382e")))) + at(1530, 506, traveller("#f4f1e8", "#2b2136"), "front") + counter(1530, "#8e2b25") + each(4, i => `<path d="M${1400 + i * 62} 446q4-20 26-20t24 20z" fill="${i % 2 ? "#d9707a" : "#b8434f"}"/>`));
    // Scarves and clothes, with a pink umbrella in front
    stall(1930, "", "", line("M1752 340H2108", "#9aa3a8", 5) + each(12, i => `<path d="M${1760 + i * 29} 342q10 6 20 0l4 ${74 + (i % 3) * 12}h-28z" fill="${["#d9452f", "#3b78b5", "#e0a22e", "#7a4a8c", "#3f8f7a", "#e9a3a0"][i % 6]}"/><path d="M${1766 + i * 29} 350v${60 + (i % 3) * 12}" stroke="#ffffff66" stroke-width="3"/>`) + counter(1930, "#3b5f9a") + each(6, i => rect(1772 + i * 52, 430, 44, 18, ["#e9a3a0", "#f1cf83", "#9fd0c0", "#5b7fb0", "#d9452f", "#fff"][i], 'rx="4" stroke="#00000022" stroke-width="2"')));

    // The fruit cart with one kind of fruit, and its price on a card: a number only, as on the real one
    solid(1340, 880, 236, 54);
    put(826, `<g data-person="sakya" role="button" tabindex="0" aria-label="Talk to the custard apple seller"><rect class="halo" x="1300" y="690" width="80" height="140" rx="18"/>` + at(1340, 826, person("sakya"), "front") + "</g>");
    put(880, shade(1340, 880, 138, 13) + [1252, 1428].map(x => `<circle cx="${x}" cy="862" r="19" fill="#26242a"/><circle cx="${x}" cy="862" r="7" fill="#aab2b7"/>`).join("") + rect(1224, 800, 232, 44, "#5b5f63") + rect(1224, 800, 232, 8, "#7d868b") + `<path d="M1216 800l16-34h216l16 34z" fill="#2f5a3a"/>` + each(24, i => apple(1246 + (i % 12) * 17, 790 - Math.floor(i / 12) * 15, 11)) + each(9, i => apple(1272 + i * 17, 761, 11))
      + rect(1416, 716, 78, 42, "#fff", 'stroke="#c9c4ae" stroke-width="2"') + `<text x="1455" y="746" font-size="27" font-weight="700" fill="#33363d" text-anchor="middle">1=20</text>` + line("M1455 758v18", "#8d989e", 4) + bag(1214, 842, .9) + bag(1230, 846, .9));

    // An old farmer on a stool, with two baskets of water spinach
    solid(930, 890, 168, 44);
    put(888, `<g data-person="farmer" role="button" tabindex="0" aria-label="Talk to the farmer"><rect class="halo" x="886" y="756" width="88" height="140" rx="18"/>` + rect(912, 852, 36, 34, "#8a5a34") + t.sitter(930, 872, person("farmer"), "front") + "</g>");
    put(890, shade(930, 892, 100, 11) + [862, 998].map(x => `<path d="M${x - 30} 860h60l-8 32h-44z" fill="#b98550" stroke="#7a5230" stroke-width="3"/>` + each(3, i => line(`M${x - 28} ${868 + i * 7}h56`, "#8a5f38", 2)) + [-16, 0, 16].map((dx, i) => greens(x + dx, 848, -10 + i * 10)).join("")).join(""));
    // Bananas and oranges on a hand cart, with a row of bags
    solid(1790, 930, 200, 46);
    put(930, shade(1790, 930, 116, 12) + [1716, 1864].map(x => `<circle cx="${x}" cy="914" r="16" fill="#26242a"/>`).join("") + rect(1694, 866, 192, 38, "#3b78b5") + `<path d="M1686 866l12-26h184l12 26z" fill="#d9e7ee"/>` + each(6, i => `<circle cx="${1708 + i * 17}" cy="${852 - (i % 2) * 8}" r="11" fill="#f0932b" stroke="#c26a12" stroke-width="1.5"/>`) + each(3, i => `<path d="M${1812 + i * 24} 856q4-22 22-24-2 20-22 24z" fill="#f4cf3a" stroke="#b98a1c" stroke-width="2"/>`) + each(4, i => bag(1706 + i * 26, 914, .8)));

    // ---- The Wenchang Temple at the end, with what people bring on the table in front
    solids.push([2190, 440, 2580, 540]);
    put(540, rect(2206, 330, 360, 210, "#c8492f") + rect(2206, 330, 360, 12, "#7d1f18") + rect(2318, 372, 136, 168, "#3a1a16") + rect(2330, 384, 112, 156, "#e9b52e", 'opacity=".25"') + `<circle cx="2386" cy="434" r="17" fill="#e2ac80"/><path d="M2366 428q2-22 20-22t20 22q-20-8-40 0z" fill="#26242a"/><path d="M2352 508q2-54 34-54t34 54z" fill="#d9a12c"/><path d="M2378 446q8 30 16 0z" fill="#26242a"/>` + [2220, 2300, 2456, 2536].map(x => rect(x, 342, 18, 198, "#9c2a20") + rect(x, 342, 6, 198, "#c8503f")).join("")
      + `<path d="M2160 336q40-10 54-58h344q14 48 54 58-30 20-70 12h-312q-40 8-70-12z" fill="#e0932e" stroke="#7a4a1c" stroke-width="4"/>` + each(13, i => line(`M${2228 + i * 26} 282l${(i - 6) * 1.8} 56`, "#b46a1c", 4)) + `<path d="M2214 280q30-4 42-30h260q12 26 42 30z" fill="#eda63e" stroke="#7a4a1c" stroke-width="4"/><path d="M2250 250q12-20 30-10t30 4M2522 250q-12-20-30-10t-30 4" fill="none" stroke="#3f8f7a" stroke-width="9" stroke-linecap="round"/><circle cx="2386" cy="240" r="11" fill="#e8593c" stroke="#f2c95a" stroke-width="3"/>`
      + sign("wenchang", 2386, 300, { colour: "#5b1712", ink: "#f7d774", width: 190, height: 62, bare: true }) + lantern(2270, 372, 17) + lantern(2502, 372, 17));
    solid(2400, 640, 176, 40);
    put(640, shade(2400, 642, 102) + rect(2318, 588, 164, 12, "#c8372b") + rect(2318, 600, 164, 40, "#a82a20") + each(5, i => `<path d="M${2322 + i * 32} 602h28v22q-14 10-28 0z" fill="#e2b93b" opacity=".8"/>`) + radish(2346, 570) + onion(2380, 570) + onion(2412, 571, 8) + `<path d="M2440 586h30l-5-20h-20z" fill="#e2b93b"/>` + each(3, i => line(`M${2448 + i * 7} 568v-22`, "#8e2219", 2.5))
      + `<g id="luckyTable" class="placed">${radish(2332, 568, -8)}${onion(2396, 568, 8)}</g>`);
    t.stand("pupil"); solid(2270, 650, 40, 14);

    // ---- The park opposite: a low wall, grass and trees, with benches that look at the market
    for (const x of [620, 1120, 1700, 2240]) {
      solid(x, 1150, 190, 30);
      for (const dx of [-44, 44]) sit(x + dx, 1146, { base: 1138, view: "back", from: [x + dx, 1092] });
      put(1136, shade(x, 1152, 108) + rect(x - 94, 1106, 188, 12, "#b98a5a", 'rx="5"') + [-80, 72].map(dx => rect(x + dx, 1118, 8, 34, "#6d757a")).join(""));
      put(1150, rect(x - 94, 1074, 188, 20, "#a87848", 'rx="5"') + [-80, 72].map(dx => rect(x + dx, 1074, 8, 34, "#6d757a")).join(""), null);
    }
    for (const [x, r] of [[380, 120], [880, 140], [1420, 130], [1980, 140], [2500, 120]]) { solid(x, 1306, 60, 26); put(1306, shade(x, 1308, 90, 14) + `<path d="M${x - 15} 1306q8-120-12-210h54q-22 90-12 210z" fill="#7a5638"/>` + [[-.55, -230, .7], [.5, -240, .75], [0, -290, .8], [0, -210, .8]].map(([dx, dy, k], i) => oval(x + dx * r, 1306 + dy, r * k, r * k * .62, i % 2 ? "#5f9a4c" : "#4d8440")).join("") + each(8, i => oval(x - r * .8 + i * r * .23, 1060 + (i * 37) % 60, 9, 5, "#9cc46a")), [x, 110, 330]); }

    // Shoppers, most of them with a pink bag
    for (const [x, y, shirt, hair, view, carries] of [[640, 640, "#a35d8c", "#b9b9c3", "back", 1], [1060, 636, "#33475b", "#2b2136", "back", 0], [1580, 640, "#c8372b", "#5b3a29", "back", 1], [1880, 640, "#e8d9c0", "#2b2136", "back", 1], [1120, 780, "#4d8a5a", "#b9b9c3", "side", 1], [1560, 820, "#5b7fb0", "#2b2136", "side", 0], [660, 820, "#d9833f", "#2b2136", "side", 1], [2060, 800, "#7a3f98", "#3a2622", "side", 1], [1500, 1010, "#3a3b46", "#d9d9e0", "back", 1], [2120, 980, "#c9607a", "#2b2136", "front", 0]]) { solid(x, y, 40, 14); put(y, at(x, y, traveller(shirt, hair), view) + (carries ? bag(x + 27, y - 22, .8) : "")); }

    // ---- What stands behind: the houses, the red-tiled canopy, the awnings and the lanterns
    const house = (x, w, top, wall) => rect(x, top, w, 240 - top, wall) + rect(x, top, w, 10, "#00000014") + each(Math.floor(w / 92), i => rect(x + 20 + i * 92, top + 30, 58, 62, "#eef3f4", 'stroke="#8fa39a" stroke-width="4"') + rect(x + 24 + i * 92, top + 34, 24, 54, ["#8fb6c8", "#f3e9d2", "#7fa2b4"][(i + x) % 3]) + rect(x + 51 + i * 92, top + 34, 23, 54, "#a9cbd8") + (i % 3 === 1 ? rect(x + 26 + i * 92, top + 98, 44, 26, "#e6ebec", 'stroke="#8d989e" stroke-width="2"') : ""));
    const ledge = rect(430, 206, 1700, 8, "#9aa9a2") + each(57, i => rect(436 + i * 30, 186, 3, 22, "#9aa9a2")) + rect(430, 184, 1700, 4, "#9aa9a2") + each(26, i => { const x = 450 + i * 65, h = 18 + (i * 13) % 20; return rect(x - 13, 196, 26, 14, i % 2 ? "#b5563b" : "#d9d3c4") + oval(x, 190 - h / 2, 17, h * .7, i % 3 ? "#5f9a4c" : "#7fb35c") + (i % 4 ? "" : `<circle cx="${x + 6}" cy="${184 - h / 2}" r="4" fill="#e2504a"/>`); });
    const tiles = `<path d="M420 214h1720l14 44H406z" fill="#c8455a"/>` + each(58, i => line(`M${432 + i * 30} 216l${(i - 29) * .4} 40`, "#a83248", 3)) + each(3, r => line(`M${418 - r * 4} ${226 + r * 12}h${1726 + r * 8}`, "#dd6a7a", 2));
    const awning = each(5, i => { const x = 410 + i * 346, colour = ["#2f8f5a", "#2f6fc0", "#e0a93a", "#2f8f5a", "#2f6fc0"][i], dark = ["#226b43", "#21539a", "#b8862a", "#226b43", "#21539a"][i]; return `<path d="M${x + 10} 256h334l12 54q-29 12-58 0t-58 0-58 0-58 0-58 0-58 0z" fill="${colour}"/>` + each(6, k => `<path d="M${x + 24 + k * 56} 256l-4 52" stroke="${dark}" stroke-width="5"/>`); });
    return rect(0, 0, 2640, 476, "url(#sky)") + rect(0, 120, 440, 356, "#d9dcd6") + each(4, f => each(5, i => rect(18 + i * 86, 138 + f * 82, 54, 48, "#8fa9b5", 'stroke="#f3f5f2" stroke-width="4"'))) + rect(2130, 90, 510, 386, "#cfd8cf") + each(3, f => each(6, i => rect(2150 + i * 82, 110 + f * 74, 50, 42, "#8fa9b5", 'stroke="#f3f5f2" stroke-width="4"')))
      + house(430, 560, 44, "#a5dcc4") + house(990, 590, 24, "#b4e3cd") + house(1580, 550, 50, "#9bd3bb") + ledge + tiles + rect(430, 300, 1700, 176, "#33302f") + awning
      + line("M380 168Q1280 232 2180 168", "#6a5a4a", 2) + each(9, i => lantern(470 + i * 200, 174 + Math.round(26 * Math.sin(Math.PI * (i + .5) / 9)), 22))
      + rect(0, 476, 2640, 924, "#c3c5c2") + each(40, i => `<circle cx="${(i * 197) % 2640}" cy="${500 + (i * 83) % 560}" r="${2 + i % 3}" fill="#b1b4b1"/>`) + each(7, i => oval(300 + i * 360, 720 + (i * 67) % 240, 120, 16, "#d3d6d4", 'opacity=".7"')) + rect(0, 476, 2640, 20, "#2b213620") + rect(0, 1060, 2640, 6, "#e9ecea") + rect(0, 1066, 2640, 334, "#c9a184") + each(44, i => rect(i * 60, 1066, 2, 96, "#b48b6d")) + rect(0, 1112, 2640, 2, "#b48b6d")
      + rect(0, 1160, 2640, 14, "#b9b5aa") + rect(0, 1174, 2640, 226, "#84b65c") + each(60, i => line(`M${(i * 131) % 2640} ${1190 + (i * 53) % 190}l4-9 4 9`, "#6a9a48", 2));
  }
  return { start, paint, apple, kueh };
})();
