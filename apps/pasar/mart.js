// The supermarket on the ground floor of Block 503, reached from the void deck. The real block has one too; its name here is made up, and its inside is
// put together from photos of several supermarkets in Singapore (https://commons.wikimedia.org/wiki/Category:Interiors_of_supermarkets_in_Singapore).
const PASAR_MART = (() => {
  "use strict";
  const LEFT = 520, RIGHT = 2160, FRONT = 1080, DOOR = 700, NAME = "HAPPY BASKET";
  const KIOSKS = [600, 710, 820], kiosk = x => KIOSKS.reduce((best, at) => Math.abs(at - x) < Math.abs(best - x) ? at : best);
  const start = { x: DOOR, y: 660 };
  const COLOURS = ["#d9584a", "#f0c419", "#3b78b5", "#5d9a3f", "#e8792b", "#8a5a94", "#f3ecdd"];

  // The front of the shop, in the void deck: glass, sliding doors, baskets and posters. cx is the middle of the doors.
  const front = ({ rect, each }, cx) => rect(cx - 150, 232, 300, 308, "#e9f2ef") + each(3, r => each(13, i => rect(cx - 140 + i * 22, 318 + r * 62, 17, 34, COLOURS[(i * 3 + r) % 7])) + rect(cx - 144, 353 + r * 62, 288, 5, "#b9c2c4"))
    + rect(cx - 150, 232, 300, 308, "#bfe0ea", 'opacity=".28"') + rect(cx - 58, 296, 116, 244, "#f7faf8") + each(4, i => rect(cx - 50 + i * 27, 330, 20, 150, COLOURS[i], 'opacity=".55"')) + rect(cx - 58, 296, 116, 244, "none", 'stroke="#66727a" stroke-width="6"') + [-62, 56].map(dx => rect(cx + dx, 296, 6, 244, "#8d989e")).join("")
    + [[-138, "#f0c419", "$1.95"], [76, "#d9584a", "2 FOR $5"]].map(([dx, colour, text]) => rect(cx + dx, 382, 62, 72, colour, 'rx="3"') + rect(cx + dx + 6, 388, 50, 34, "#fff") + `<text x="${cx + dx + 31}" y="442" font-size="12" font-weight="800" fill="#2b2136" text-anchor="middle">${text}</text>`).join("")
    + each(4, i => rect(cx + 84, 520 - i * 10, 50, 14, "#d9352b", 'rx="4" stroke="#a5281e" stroke-width="1.500"')) + rect(cx - 160, 166, 320, 72, "#1f8a4a", 'rx="4"') + rect(cx - 160, 226, 320, 12, "#f0c419") + `<g fill="#fff" text-anchor="middle" font-weight="800"><text x="${cx}" y="198" font-size="29">${NAME}</text><text x="${cx}" y="219" font-size="16" letter-spacing="5">SUPERMARKET</text></g>`;

  function paint(t) {
    const { rect, oval, line, each, put, solid, solids } = t;
    solids.push([0, 0, LEFT, 1400], [RIGHT, 0, 2640, 1400], [0, 440, 2640, 540], [0, FRONT, 2640, 1400]);
    const words = (x, y, size, text, colour = "#fff") => `<text x="${x}" y="${y}" font-size="${size}" font-weight="800" fill="${colour}" text-anchor="middle">${text}</text>`;
    const price = (x, y, text) => rect(x, y, 34, 14, "#ffd92e", 'rx="1.500"') + words(x + 17, y + 11, 10, text, "#2b2136");
    // Goods stand on a shelf in blocks of the same thing, three or four side by side, as in the shops.
    const PACKS = [
      (x, y, colour) => rect(x, y - 23, 14, 23, colour, 'rx="3"') + rect(x, y - 23, 14, 3, "#d6dadb", 'rx="1.500"') + rect(x, y - 15, 14, 8, "#ffffffcc"),
      (x, y, colour) => rect(x, y - 30, 15, 30, colour, 'rx="1"') + rect(x + 2, y - 26, 11, 9, "#fff") + rect(x + 2, y - 10, 11, 3, "#ffffff99"),
      (x, y, colour) => rect(x + 4, y - 32, 6, 8, "#fffdf6") + rect(x + 1, y - 26, 12, 26, colour, 'rx="4"') + rect(x + 1, y - 17, 12, 8, "#ffffffcc"),
      (x, y, colour) => `<path d="M${x} ${y}q2-13 0-26l3 2 3-2 3 2 3-2 3 2q-2 12 0 24z" fill="${colour}"/>` + oval(x + 7, y - 12, 5, 5, "#fff6d8"),
    ];
    const facings = (x, y, w, row) => each(Math.floor(w / 17), i => { const block = Math.floor(i / 4) + row * 6; return PACKS[(block + (row >> 1)) % 4](x + i * 17, y, COLOURS[(block * 3 + row) % 7]); });
    const tags = (x, y, w) => rect(x, y, w, 7, "#e9edec") + each(Math.floor(w / 68), i => rect(x + 12 + i * 68, y - 1, 20, 9, "#ffd92e", 'rx="1"'));
    const board = (x, w, colour, text) => rect(x, 204, w, 40, colour, 'rx="3"') + words(x + w / 2, 232, 22, text);

    // ---- Along the back wall: the way out, vegetables, the fish counter, the chilled shelves and the freezers
    const out = rect(DOOR - 78, 236, 156, 304, "#cfe6d8") + rect(DOOR - 78, 400, 156, 140, "#d5ccb6") + rect(DOOR - 40, 300, 14, 170, "#f7efdc") + rect(DOOR - 84, 230, 168, 310, "none", 'stroke="#66727a" stroke-width="10"') + rect(DOOR - 60, 180, 120, 38, "#2f8f5b", 'rx="5"') + words(DOOR, 206, 22, "EXIT");
    // An open fridge: a dark back, a light under the canopy, sloping shelves and a deep white tray at the bottom.
    const chiller = (x, w, back, shelf) => rect(x, 244, w, 296, "#e4e9ea", 'rx="6"') + rect(x + 12, 256, w - 24, 226, back) + rect(x + 12, 256, w - 24, 6, "#fffef0") + each(3, r => shelf(x + 18, 326 + r * 62, w - 36, r) + tags(x + 12, 326 + r * 62, w - 24)) + rect(x + 12, 472, w - 24, 26, back) + shelf(x + 18, 496, w - 36, 3) + rect(x, 496, w, 44, "#f4f7f7", 'rx="5"') + rect(x, 510, w, 6, "#2f8f5b") + each(3, i => price(x + 34 + i * (w - 100) / 2, 520, ["$2", "$1", "$3"][i]));
    const leafy = (x, y, colour) => `<path d="M${x} ${y}q-3-24 8-28 4-6 9 0 11 4 7 28z" fill="${colour}"/>` + line(`M${x + 11} ${y}v-20M${x + 11} ${y - 8}l-6-7M${x + 11} ${y - 10}l6-7`, "#e6f2cf", 2);
    const produce = (x, y, w, r) => r === 1 ? each(Math.floor(w / 17), i => oval(x + 9 + i * 17, y - 9, 8.500, 9, i % 15 < 5 ? "#d9352b" : i % 15 < 10 ? "#e8a02c" : "#7a4a8a") + (i % 2 ? "" : oval(x + 17 + i * 17, y - 22, 8.500, 8, i % 15 < 5 ? "#e4503f" : i % 15 < 10 ? "#f0b64a" : "#93609f")))
      : r === 2 ? each(Math.floor(w / 13), i => `<path d="M${x + i * 13} ${y - 28}h9l-3 28h-3z" fill="${i % 12 < 6 ? "#e2703a" : "#f3ecdd"}"/>` + rect(x + 2 + i * 13, y - 34, 5, 7, "#5d9a3f")) : each(Math.floor(w / 24), i => leafy(x + i * 24, y, ["#4f9a3c", "#7cb850", "#3a7a35"][(Math.floor(i / 3) + r) % 3]));
    const greens = board(870, 280, "#3a7a35", "VEGETABLES") + chiller(870, 280, "#1f3b2a", produce);
    const chilled = board(1530, 270, "#1f5f92", "MILK") + chiller(1530, 270, "#dfeef6", (x, y, w, r) => r === 1 ? each(Math.floor(w / 32), i => rect(x + i * 32, y - 20, 28, 20, "#fffaf0", 'stroke="#c9d6dc" stroke-width="1.500" rx="2"') + rect(x + 4 + i * 32, y - 15, 20, 9, i % 6 < 3 ? "#5d9a3f" : "#3b78b5")) + "" : r === 3 ? each(Math.floor(w / 24), i => oval(x + 11 + i * 24, y - 8, 9, 7, "#fff4dc") + rect(x + i * 24, y - 6, 22, 6, "#b9c8cf")) : each(Math.floor(w / 18), i => `<path d="M${x + i * 18} ${y}v-24l7-8 7 8v24z" fill="#fff" stroke="#b9c8cf"/>` + rect(x + i * 18, y - 16, 14, 9, ["#3b78b5", "#d9584a", "#5d9a3f"][Math.floor(i / 4 + r) % 3])));
    const frozen = board(1826, 316, "#33689a", "FROZEN") + rect(1826, 244, 316, 296, "#c9d3d8", 'rx="6"') + each(3, i => rect(1834 + i * 102, 254, 96, 266, "#eaf5fb") + each(4, r => each(5, k => rect(1839 + i * 102 + k * 17.500, 282 + r * 62, 15, 30, COLOURS[(i * 2 + r + Math.floor(k / 3)) % 7], 'rx="2"')) + rect(1836 + i * 102, 312 + r * 62, 92, 5, "#b9c8cf")) + rect(1834 + i * 102, 254, 96, 266, "#bfe0ea", 'opacity=".28" stroke="#66727a" stroke-width="5"') + line(`M${1846 + i * 102} 400l44-120`, "#ffffff88", 6) + rect(1920 + i * 102, 360, 5, 62, "#66727a", 'rx="2"'));
    // Behind the fish counter: blue tiles and tanks of live fish.
    const fish = (x, y, colour, size = 1) => `<path transform="translate(${x} ${y}) scale(${size})" d="M-20 0q16-10 32 0l9-7v14l-9-7q-16 10-32 0z" fill="${colour}"/>`;
    const tank = (x, colour) => rect(x, 258, 128, 96, "#3f7f9b", 'rx="3"') + rect(x + 5, 270, 118, 79, "#7cc4dc") + each(5, i => fish(x + 26 + (i % 3) * 38, 290 + Math.floor(i / 3) * 30, i % 2 ? colour : "#5b6f7c", .8)) + each(6, i => `<circle cx="${x + 108}" cy="${340 - i * 12}" r="${2 + i % 2}" fill="#eafaff"/>`) + rect(x, 258, 128, 96, "none", 'stroke="#2f4a5a" stroke-width="5"');
    const fishWall = rect(1166, 244, 348, 296, "#d8ebf1") + each(8, r => line(`M1166 ${280 + r * 36}h348`, "#b4d3de", 2)) + each(9, i => line(`M${1204 + i * 38} 244v296`, "#b4d3de", 2)) + board(1166, 348, "#1f5f92", "FISH") + tank(1178, "#d9704a") + tank(1374, "#8fa7b4");
    put(500, out + `<g data-talk="martGreens">${greens}</g>` + fishWall + `<g data-talk="martFridge">${chilled}</g>` + frozen);
    const counter = rect(1166, 446, 348, 94, "#eef3f4", 'rx="4"') + rect(1166, 490, 348, 10, "#1f5f92") + `<path d="M1172 450l14-30h308l14 30z" fill="#f4fbfd" stroke="#c3d8df" stroke-width="2"/>` + each(26, i => `<circle cx="${1192 + (i * 47) % 300}" cy="${428 + (i * 7) % 18}" r="4" fill="${i % 2 ? "#dcedf3" : "#fff"}"/>`) + each(8, i => fish(1212 + (i % 4) * 32, 431 + Math.floor(i / 4) * 12, i % 2 ? "#7f9db3" : "#e08c7a")) + each(10, i => `<path d="M${1398 + (i % 5) * 14} ${430 + Math.floor(i / 5) * 11}q8-7 11 2" fill="none" stroke="#e8875f" stroke-width="5" stroke-linecap="round"/>`)
      + rect(1468, 398, 36, 24, "#aab6bb", 'rx="3"') + rect(1474, 390, 24, 8, "#dfe6e9") + rect(1475, 404, 22, 11, "#1c2f22") + words(1486, 413, 9, "1.2", "#7dff9a") + each(3, i => price(1196 + i * 104, 456, ["$8", "$6", "$9"][i]));
    put(540, `<g data-talk="martFish">${counter}</g>`);

    // ---- The aisles: white shelves with a board on top
    const shelves = (cx, base, w, label, who, high = 176) => { solid(cx, base, w, 44); put(base, `<g data-talk="${who}">` + oval(cx, base, w / 2 + 16, 11, "#1d2a3a2e") + rect(cx - w / 2, base - high, w, high, "#dfe4e3", 'rx="3"') + each(4, r => facings(cx - w / 2 + 9, base - high + 43 + r * 41, w - 16, r + (cx + base) % 5) + tags(cx - w / 2, base - high + 43 + r * 41, w)) + rect(cx - w / 2, base - 10, w, 10, "#aeb8b9") + [-w / 2 - 5, w / 2 - 3].map(dx => rect(cx + dx, base - high - 4, 8, high + 4, "#f7f9f8", 'rx="2"')).join("") + rect(cx - 78, base - high - 34, 156, 32, "#1f8a4a", 'rx="3"') + words(cx, base - high - 12, 18, label) + "</g>", [cx, w / 2, 200]); };
    shelves(1370, 836, 330, "NOODLES", "martNoodles"); shelves(1800, 836, 330, "BISCUITS", "martBiscuits"); shelves(1370, 1044, 330, "DRINKS", "martDrinks");
    // Sacks of rice on a pallet, trays of eggs, and cartons on offer
    solid(1800, 1040, 260, 46);
    put(1040, `<g data-talk="martRice">` + oval(1800, 1040, 146, 11, "#1d2a3a2e") + rect(1670, 1026, 260, 14, "#b98a5a") + each(5, i => rect(1680 + i * 54, 1032, 22, 8, "#8a6238")) + each(3, r => each(4 - r % 2, i => rect(1674 + r % 2 * 32 + i * 64, 990 - r * 34, 62, 36, (i + r) % 2 ? "#f7f2e3" : "#efe0b4", 'rx="10" stroke="#c9b58a" stroke-width="2"') + oval(1705 + r % 2 * 32 + i * 64, 1008 - r * 34, 15, 10, (i + r) % 3 ? "#d9352b" : "#2f7a3c"))) + rect(1794, 868, 12, 56, "#8d989e") + rect(1740, 852, 120, 32, "#5d9a3f", 'rx="3"') + words(1800, 875, 19, "RICE") + "</g>", [1800, 130, 190]);
    solid(2084, 840, 110, 40);
    put(840, `<g data-talk="martEggs">` + oval(2084, 840, 68, 10, "#1d2a3a2e") + rect(2028, 720, 112, 120, "#d9b98a", 'rx="3"') + each(3, r => rect(2028, 752 + r * 34, 112, 5, "#a87c4c") + each(3, i => rect(2032 + i * 36, 738 + r * 34, 32, 14, "#b9b1a4", 'rx="2"') + each(3, k => oval(2038 + i * 36 + k * 10, 738 + r * 34, 5, 6, r % 2 ? "#f7efe0" : "#d9a271")))) + rect(2040, 684, 88, 30, "#e8792b", 'rx="3"') + words(2084, 706, 18, "EGGS") + price(2067, 822, "$3") + "</g>", [2084, 60, 160]);
    solid(2070, 1040, 120, 40);
    put(1040, oval(2070, 1040, 76, 10, "#1d2a3a2e") + each(3, r => each(3 - r, i => rect(2012 + r * 20 + i * 40, 1004 - r * 36, 38, 34, "#c99a62", 'stroke="#9c7140" stroke-width="2"') + rect(2012 + r * 20 + i * 40, 1016 - r * 36, 38, 7, i % 2 ? "#d9352b" : "#3b78b5"))) + rect(2030, 894, 80, 34, "#ffd92e", 'rx="3"') + words(2070, 917, 17, "2 FOR $5", "#c22b22"), [2070, 60, 160]);

    // ---- By the way out: trolleys pushed into each other, baskets, the till with its belt, and machines to pay at yourself
    solid(574, 640, 90, 70);
    put(640, oval(574, 640, 56, 10, "#1d2a3a2e") + each(4, i => line(`M${534 + i * 18} 566h34l-5 40h-24z`, "#8d989e", 3) + line(`M${540 + i * 18} 580h26M${542 + i * 18} 593h22`, "#aab6bb", 2) + line(`M${538 + i * 18} 606l-2 24h30`, "#8d989e", 3) + rect(528 + i * 18, 560, 12, 6, "#d9352b", 'rx="3"')) + [540, 594, 612].map(x => `<circle cx="${x}" cy="634" r="6" fill="#26242a"/>`).join(""));
    solid(828, 566, 60, 24);
    put(566, oval(828, 566, 38, 7, "#1d2a3a2e") + each(6, i => rect(800, 546 - i * 9, 56, 16, "#d9352b", 'rx="4" stroke="#a5281e" stroke-width="1.500"')) + line("M804 498q24-22 48 0", "#a5281e", 4));
    const { x: tx } = t.where("cashier");
    solid(tx + 20, 830, 330, 60);
    put(832, oval(tx + 20, 832, 176, 11, "#1d2a3a2e") + rect(tx - 144, 764, 328, 68, "#f4f7f7", 'rx="6"') + rect(tx - 144, 790, 328, 12, "#1f8a4a") + rect(tx - 148, 750, 336, 18, "#d5dcde", 'rx="5"') + rect(tx + 46, 753, 136, 10, "#2f3b4c") + each(4, i => rect(tx + 62 + i * 28, 728 - i % 2 * 6, 22, 26 + i % 2 * 6, COLOURS[i + 1], 'rx="3"')) + rect(tx - 6, 752, 34, 12, "#1b1a20") + rect(tx - 128, 700, 62, 44, "#2f3b4c", 'rx="4"') + rect(tx - 122, 706, 50, 30, "#7fd0ff") + rect(tx - 102, 742, 10, 9, "#2f3b4c")
      + line(`M${tx + 176} 750v-124`, "#8d989e", 5) + rect(tx + 150, 596, 54, 36, "#2f8f5b", 'rx="5"') + words(tx + 177, 622, 24, "1") + rect(tx + 96, 772, 70, 14, "#ffd92e") + words(tx - 84, 824, 17, "TILL 1", "#1f8a4a"));
    for (const x of KIOSKS) { solid(x, 1030, 74, 30); put(1030, `<g role="button" tabindex="0" data-person="selfPay" aria-label="Self-checkout"><rect class="halo" x="${x - 48}" y="850" width="96" height="188" rx="12"/>` + oval(x, 1030, 46, 8, "#1d2a3a2e") + rect(x - 36, 950, 72, 80, "#e4e9ea", 'rx="5"') + rect(x - 36, 966, 72, 8, "#1f8a4a") + rect(x - 28, 886, 52, 58, "#2f3b4c", 'rx="5"') + rect(x - 23, 891, 42, 44, "#7fd0ff") + rect(x - 18, 897, 32, 8, "#fff") + rect(x - 18, 910, 14, 18, "#ffd92e") + rect(x + 1, 910, 14, 18, "#7ddf9a") + rect(x - 8, 984, 30, 20, "#26242a", 'rx="2"') + line(`M${x + 30} 950v-86`, "#8d989e", 4) + `<circle cx="${x + 30}" cy="858" r="8" fill="${x === 710 ? "#f08a24" : "#5dd879"}"/></g>`, [x, 40, 170]); }
    const staff = t.where("martStaff");
    solid(staff.x, staff.y, 40, 14); put(staff.y - 1, oval(staff.x, staff.y, 26, 7, "#2b213633"));
    // Shoppers with baskets
    for (const [x, y, shirt, hair, view] of [[1130, 850, "#8a5a94", "#5b3a29", "side"], [1575, 700, "#e0a22e", "#b9b9c3", "back"], [2000, 620, "#5b7fa6", "#2b2136", "back"], [1100, 1010, "#c9607a", "#2b2136", "front"]]) {
      solid(x, y, 36, 14); put(y, oval(x, y, 26, 7, "#2b213633") + t.at(x, y, t.traveller(shirt, hair), view) + rect(x + 14, y - 46, 32, 18, "#d9352b", 'rx="4"') + line(`M${x + 18} ${y - 46}q12-18 24 0`, "#a5281e", 3));
    }
    t.here().filter(who => ["cashier", "martFish", "martStaff"].includes(who)).forEach(who => t.stand(who));

    // A white ceiling with bright panels, the shop's green band, and a floor that shines
    return rect(0, 0, 2640, 1400, "#26242f") + rect(LEFT, 60, RIGHT - LEFT, 480, "#f4f1e6") + rect(LEFT, 60, RIGHT - LEFT, 84, "#e9ecea") + each(17, i => line(`M${LEFT + i * 100} 60v84`, "#d0d6d3", 2)) + line(`M${LEFT} 102h${RIGHT - LEFT}`, "#d0d6d3", 2) + each(8, i => rect(LEFT + 56 + i * 200, 70, 90, 26, "#fffef4") + rect(LEFT + 6 + i * 200, 108, 90, 26, "#fffef4"))
      + rect(LEFT, 144, RIGHT - LEFT, 34, "#1f8a4a") + rect(LEFT, 178, RIGHT - LEFT, 7, "#f0c419") + each(3, i => words(LEFT + 480 + i * 480, 169, 22, NAME)) + rect(LEFT, 540, RIGHT - LEFT, FRONT - 540, "#e9ecea") + each(17, i => line(`M${LEFT + i * 100} 540v${FRONT - 540}`, "#d6dbd8", 2)) + each(6, i => line(`M${LEFT} ${620 + i * 90}h${RIGHT - LEFT}`, "#d6dbd8", 2)) + each(8, i => oval(LEFT + 100 + i * 206, 600 + (i % 3) * 170, 78, 12, "#ffffff", 'opacity=".75"'))
      + rect(LEFT - 16, 60, 16, FRONT - 44, "#8d9a9b") + rect(RIGHT, 60, 16, FRONT - 44, "#8d9a9b") + rect(LEFT - 16, FRONT, RIGHT - LEFT + 32, 18, "#8d9a9b");
  }
  return { start, front, paint, DOOR, kiosk };
})();
