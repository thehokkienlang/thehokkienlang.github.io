// The supermarket on the ground floor of Block 503, reached from the void deck. The real block has one too; its name here and its inside are made up.
const PASAR_MART = (() => {
  "use strict";
  const LEFT = 520, RIGHT = 2160, FRONT = 1080, DOOR = 700, NAME = "HAPPY BASKET";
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
    const goods = (x, y, w, row, high = 34) => each(Math.floor(w / 20), i => { const h = high - (i * 5 + row * 3) % 10; return rect(x + i * 20, y - h, 16, h, COLOURS[(Math.floor(i / 3) + row * 2) % 7], 'rx="2"') + rect(x + i * 20 + 3, y - h * .62, 10, 5, "#ffffffaa"); });
    const price = (x, y, text) => rect(x, y, 34, 14, "#fff", 'stroke="#d9352b" stroke-width="1.500"') + `<text x="${x + 17}" y="${y + 11}" font-size="10" font-weight="800" fill="#d9352b" text-anchor="middle">${text}</text>`;

    // ---- Along the back wall: the way out, the fridges, the eggs, and sacks of rice
    const fridge = (x, w, label) => rect(x, 210, w, 330, "#dfe7ea", 'rx="6"') + rect(x, 210, w, 38, "#1f5f92") + `<text x="${x + w / 2}" y="236" font-size="20" font-weight="800" fill="#fff" text-anchor="middle">${label}</text>` + rect(x + 10, 256, w - 20, 250, "#f4fbff") + each(4, r => goods(x + 18, 312 + r * 62, w - 36, r, 40) + rect(x + 10, 312 + r * 62, w - 20, 6, "#b9c8cf")) + each(Math.round(w / 110) + 1, i => rect(x + 6 + i * (w - 18) / Math.round(w / 110), 252, 6, 258, "#8d989e")) + rect(x + 10, 256, w - 20, 250, "#bfe0ea", 'opacity=".2"');
    const out = rect(DOOR - 78, 236, 156, 304, "#cfe6d8") + rect(DOOR - 78, 400, 156, 140, "#d5ccb6") + rect(DOOR - 40, 300, 14, 170, "#f7efdc") + rect(DOOR - 84, 230, 168, 310, "none", 'stroke="#66727a" stroke-width="10"') + rect(DOOR - 60, 180, 120, 38, "#2f8f5b", 'rx="5"') + `<text x="${DOOR}" y="206" font-size="22" font-weight="800" fill="#fff" text-anchor="middle">EXIT</text>`;
    const eggs = rect(1420, 210, 210, 330, "#f3ead6") + rect(1420, 210, 210, 38, "#e8792b") + `<text x="1525" y="236" font-size="20" font-weight="800" fill="#fff" text-anchor="middle">EGGS</text>` + each(4, r => rect(1424, 318 + r * 62, 202, 6, "#b98a5a") + each(4, i => rect(1430 + i * 49, 296 + r * 62, 44, 20, "#c9b08a", 'rx="3"') + each(4, k => oval(1437 + i * 49 + k * 10, 296 + r * 62, 5, 7, r % 2 ? "#f7efe0" : "#d9a271"))) + price(1508, 324 + r * 62, "$3"));
    const rice = rect(1650, 210, 220, 38, "#5d9a3f") + `<text x="1760" y="236" font-size="20" font-weight="800" fill="#fff" text-anchor="middle">RICE</text>` + each(5, r => each(2, i => rect(1652 + i * 110, 488 - r * 48, 106, 50, r % 2 ? "#f7f2e3" : "#f0e2b8", 'rx="14" stroke="#c9b58a" stroke-width="2"') + oval(1705 + i * 110, 513 - r * 48, 20, 13, (r + i) % 2 ? "#d9352b" : "#2f7a3c")));
    put(539, out + fridge(880, 260, "MILK") + fridge(1150, 260, "DRINKS") + eggs + rice + fridge(1886, 260, "FROZEN"));

    // ---- Two aisles of shelves in the middle, fruit and vegetables on the left
    const shelves = (cx, base, w, label) => { solid(cx, base, w, 40); put(base, oval(cx, base, w / 2 + 16, 11, "#1d2a3a2e") + rect(cx - w / 2, base - 150, w, 150, "#c3cbce", 'rx="4"') + each(3, r => goods(cx - w / 2 + 10, base - 102 + r * 48, w - 20, r + cx % 3) + rect(cx - w / 2, base - 102 + r * 48, w, 6, "#8d989e") + each(3, i => price(cx - w / 2 + 30 + i * w / 3, base - 100 + r * 48, ["$2", "$4", "$1"][(i + r) % 3]))) + rect(cx - 80, base - 184, 160, 30, "#1f8a4a", 'rx="4"') + `<text x="${cx}" y="${base - 163}" font-size="17" font-weight="800" fill="#fff" text-anchor="middle">${label}</text>`, [cx, w / 2, 170]); };
    shelves(1130, 800, 340, "BISCUITS"); shelves(1130, 1000, 340, "NOODLES");
    const crate = (cx, base, fill, r = 9) => { solid(cx, base, 130, 40); put(base, oval(cx, base, 76, 10, "#1d2a3a2e") + rect(cx - 66, base - 58, 132, 58, "#5d9a3f", 'rx="5"') + rect(cx - 66, base - 34, 132, 5, "#4a7d32") + each(18, i => oval(cx - 54 + (i % 9) * 13.500, base - 60 - Math.floor(i / 9) * 11, r, r, fill)) + price(cx - 17, base - 26, "$2")); };
    crate(620, 860, "#e8792b"); crate(620, 980, "#d9352b"); crate(790, 980, "#6fae5c", 11);

    // ---- The till, with the cashier behind it and a queue of nobody
    const cashier = t.where("cashier");
    solid(cashier.x, 830, 300, 60);
    put(832, oval(cashier.x, 832, 160, 11, "#1d2a3a2e") + rect(cashier.x - 150, 760, 300, 72, "#1f8a4a", 'rx="6"') + rect(cashier.x - 154, 748, 308, 18, "#e9eef0", 'rx="5"') + rect(cashier.x - 140, 751, 130, 9, "#33475b") + rect(cashier.x + 62, 704, 58, 42, "#2f3b4c", 'rx="4"') + rect(cashier.x + 68, 710, 46, 28, "#7fd0ff") + rect(cashier.x + 86, 742, 10, 8, "#2f3b4c") + each(3, i => rect(cashier.x - 128 + i * 30, 728 - i * 4, 22, 24 + i * 4, COLOURS[i + 1], 'rx="3"')) + rect(cashier.x - 150, 790, 300, 8, "#f0c419") + `<text x="${cashier.x - 78}" y="822" font-size="16" font-weight="800" fill="#fff" text-anchor="middle">TILL 1</text>`);
    solid(1500, 1010, 90, 30);
    put(1010, oval(1500, 1010, 52, 9, "#1d2a3a2e") + line("M1440 920h16l16 62h66l14-50h-88", "#7f888e", 5) + rect(1468, 916, 78, 40, "#5d9a3f", 'opacity=".5"') + [1476, 1532].map(x => `<circle cx="${x}" cy="1002" r="8" fill="#26242a"/>`).join("") + each(4, i => rect(1472 + i * 18, 908, 14, 34, COLOURS[i], 'rx="3"')));
    solid(1400, 1010, 36, 14); put(1010, oval(1400, 1010, 26, 7, "#2b213633") + t.at(1400, 1010, t.traveller("#8a5a94", "#5b3a29"), "side"));
    solid(1390, 640, 36, 14); put(640, oval(1390, 640, 26, 7, "#2b213633") + t.at(1390, 640, t.traveller("#e0a22e", "#b9b9c3"), "back"));
    t.here().filter(who => who === "cashier").forEach(who => t.stand(who));

    return rect(0, 0, 2640, 1400, "#26242f") + rect(LEFT, 60, RIGHT - LEFT, 480, "#f4f1e6") + rect(LEFT, 60, RIGHT - LEFT, 60, "#d9dedd") + each(7, i => rect(LEFT + 50 + i * 230, 80, 170, 12, "#fffef0", 'rx="6"')) + rect(LEFT, 136, RIGHT - LEFT, 34, "#1f8a4a") + rect(LEFT, 170, RIGHT - LEFT, 8, "#f0c419") + each(3, i => `<text x="${LEFT + 280 + i * 560}" y="161" font-size="22" font-weight="800" fill="#fff" text-anchor="middle" letter-spacing="4">${NAME}</text>`)
      + rect(LEFT, 540, RIGHT - LEFT, FRONT - 540, "#e6e9e6") + each(17, i => line(`M${LEFT + i * 100} 540v${FRONT - 540}`, "#d3d8d4", 2)) + each(6, i => line(`M${LEFT} ${620 + i * 90}h${RIGHT - LEFT}`, "#d3d8d4", 2)) + rect(LEFT - 16, 60, 16, FRONT - 44, "#8d9a9b") + rect(RIGHT, 60, 16, FRONT - 44, "#8d9a9b") + rect(LEFT - 16, FRONT, RIGHT - LEFT + 32, 18, "#8d9a9b");
  }
  return { start, front, paint, DOOR };
})();
