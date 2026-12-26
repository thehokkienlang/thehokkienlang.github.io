// The Taipei night market: the MRT exit on the left, four stalls you can talk to along the back, shared tables in
// front of them and a temple gate on the right. It is invented, not a real market. game.js passes in its tools as `t`.
const PASAR_NIGHT = {
  start: { x: 250, y: 720 },
  // What each stall sells, drawn on a dish about 80 wide.
  dishes: (() => {
    const oval = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
    const plate = oval(0, 5, 40, 17, "#c9d2d8") + oval(0, 2, 40, 17, "#fff") + oval(0, 2, 31, 12, "#eef2f4");
    const slab = (x, y) => `<path d="M${x - 13} ${y - 5}l7-6h20l-5 6z" fill="#fffdf4"/><path d="M${x - 13} ${y - 5}h22v9h-22z" fill="#f3e9d2" stroke="#c98f3f" stroke-width="1.5"/><path d="M${x + 9} ${y - 5}l5-6v9l-5 6z" fill="#d9a65a"/>`;
    return {
      dou: `<path d="M-34-4h68q-4 28-34 28t-34-28z" fill="#3f86b5"/>` + oval(0, -4, 34, 13, "#5fa3cf") + oval(0, -4, 29, 10, "#c98a3a") + oval(-6, -6, 14, 6, "#fffaf0") + oval(10, -3, 12, 5, "#fff"),
      oyster: plate + `<path d="M-28 1q4-13 22-11 14-7 26 1 14 4 6 12-10 9-26 7-24 2-28-9z" fill="#f2cf72"/>` + [[-12, -3], [4, -5], [14, 1], [-3, 4]].map(([x, y]) => oval(x, y, 5, 3.5, "#8d9aa0", 'stroke="#5f6d74"')).join("") + '<path d="M-20 0q14 8 26 0t18 3" fill="none" stroke="#d9452f" stroke-width="4" stroke-linecap="round"/><path d="M-8-8l5 4M9-9l3 5" stroke="#4d8a3a" stroke-width="3"/>',
      chicken: `<path d="M-24-22h48l-8 42h-32z" fill="#f7e6c4" stroke="#c9a66a" stroke-width="2"/>` + [[-13, -22], [1, -27], [14, -21], [-5, -17], [8, -15]].map(([x, y]) => oval(x, y, 9, 7, "#c9822f", 'stroke="#8f5518" stroke-width="1.5"')).join("") + '<path d="M-4-31l5-8M9-29l7-6" stroke="#4d8a3a" stroke-width="4" stroke-linecap="round"/>',
      kway: plate + slab(-14, 2) + slab(12, -1) + slab(2, 9),
    };
  })(),
  paint(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, person, sign, table, string, lantern } = t;
    const stalls = [["dou", 700, "#2f7a9e"], ["oyster", 1110, "#b8372b"], ["chicken", 1520, "#c9791e"], ["kway", 1930, "#3f7d4a"]];
    const glow = (cx, cy, rx, ry, colour = "#ffcf7a") => oval(cx, cy, rx, ry, colour, 'opacity=".17"') + oval(cx, cy, rx * .6, ry * .6, colour, 'opacity=".2"');
    const wares = {
      dou: cx => rect(cx - 120, 392, 70, 60, "#b8c4ca", 'rx="8"') + oval(cx - 85, 394, 35, 9, "#fffaf0") + each(3, i => at(cx + 40 + i * 40, 440, PASAR_NIGHT.dishes.dou, "front", .5)),
      oyster: cx => rect(cx - 150, 424, 130, 26, "#3a383e") + at(cx - 112, 420, PASAR_NIGHT.dishes.oyster, "front", .6) + at(cx - 52, 420, PASAR_NIGHT.dishes.oyster, "front", .6) + each(4, i => oval(cx + 60 + i * 24, 440, 12, 9, "#f7e3c0", 'stroke="#d9b98a"')),
      chicken: cx => rect(cx - 150, 400, 110, 50, "#8d969c", 'rx="6"') + oval(cx - 95, 402, 52, 10, "#d9a33a") + each(3, i => at(cx + 56 + i * 36, 442, PASAR_NIGHT.dishes.chicken, "front", .55)),
      kway: cx => rect(cx - 150, 424, 130, 26, "#3a383e") + at(cx - 112, 420, PASAR_NIGHT.dishes.kway, "front", .6) + at(cx - 52, 420, PASAR_NIGHT.dishes.kway, "front", .6) + each(3, i => rect(cx + 50 + i * 30, 414 - i * 4, 26, 36 + i * 4, "#f3e9d2", 'stroke="#c9b48a"')),
    };
    for (const [who, cx, colour] of stalls) {
      solids.push([cx - 180, 440, cx + 180, 540]);
      put(540, `<g data-talk="${who}">` + rect(cx - 172, 250, 344, 200, "#4a3a44") + rect(cx - 172, 250, 344, 200, "#ffcf7a", 'opacity=".28"') + at(cx + 8, 506, person(who), "front") + wares[who](cx)
        + rect(cx - 172, 446, 344, 14, "#eef1f2") + rect(cx - 172, 460, 344, 80, colour) + rect(cx - 172, 460, 344, 9, "#00000030") + each(8, i => rect(cx - 164 + i * 43, 484, 27, 44, "#ffffff22", 'rx="4"'))
        + each(8, i => `<path d="M${cx - 184 + i * 46} 250h46v26q-23 20-46 0z" fill="${i % 2 ? "#fff3dc" : colour}"/>`) + rect(cx - 188, 240, 376, 14, "#5b4636") + [-110, 0, 110].map(dx => line(`M${cx + dx} 270v20`, "#2b2136", 2) + `<circle cx="${cx + dx}" cy="298" r="9" fill="#fff2b8"/><circle cx="${cx + dx}" cy="298" r="24" fill="#ffe9a0" opacity=".25"/>`).join("") + "</g>"
        + sign(who, cx, 158, { colour, width: 300, height: 74, bare: true }));
    }

    // The MRT exit and the temple gate at either end
    solids.push([90, 440, 420, 540]);
    put(540, `<g role="button" tabindex="0" data-person="station" aria-label="MRT station"><rect class="halo" x="88" y="150" width="334" height="396" rx="12"/>` + rect(100, 250, 310, 290, "#59656f") + rect(130, 300, 250, 240, "#dfe9ef") + each(7, i => rect(140 + i * 4, 330 + i * 30, 230 - i * 8, 16, i % 2 ? "#aebac2" : "#c9d3d9")) + rect(92, 238, 326, 18, "#39424b") + sign("mrt", 255, 160, { colour: "#2f6fb0", width: 250, height: 70 }) + "</g>");
    solids.push([2210, 440, 2290, 540], [2490, 440, 2570, 540]);
    put(540, [2250, 2530].map(x => rect(x - 22, 230, 44, 310, "#b8372b") + rect(x - 28, 516, 56, 24, "#cfc4b4") + rect(x - 26, 230, 52, 12, "#e2b93b")).join("") + `<path d="M2170 190Q2200 200 2214 160H2566Q2580 200 2610 190 2600 236 2570 230H2210Q2180 236 2170 190z" fill="#e58a2c" stroke="#5b2c23" stroke-width="4"/><path d="M2250 160Q2270 158 2280 120H2500Q2510 158 2530 160z" fill="#f0a63a" stroke="#5b2c23" stroke-width="4"/>` + line("M2310 118q18-26 36-8 20-18 44 0 24-18 44 0 18-18 36 8", "#3f8f7a", 9) + [2310, 2390, 2470].map(x => lantern(x, 236)).join(""));

    // Shared tables; one has a free seat
    const look = (shirt, hair) => traveller(shirt, hair);
    table(900, 830, "orange", [[0, "front", look("#c65d7b", "#2b2136")], [2, "back", look("#5b7fb0", "#5b3a29")]]);
    solid(1390, 846, 200, 76);
    put(790, oval(1390, 846, 110, 26, "#00000040") + `<g role="button" tabindex="0" data-person="diner" aria-label="Talk to the person at the table"><rect class="halo" x="1296" y="678" width="80" height="120" rx="16"/>` + at(1336, 806, person("diner"), "front") + "</g>");
    put(846, rect(1330, 790, 10, 52, "#aab2b7") + rect(1440, 790, 10, 52, "#aab2b7") + `<path d="M1300 792l14-36h152l14 36z" fill="#2f62c9"/>` + rect(1300, 792, 180, 7, "#1f2c50") + at(1336, 776, PASAR_NIGHT.dishes.oyster, "front", .45) + oval(1430, 812, 24, 9, "#20468f") + oval(1430, 808, 24, 9, "#2f62c9") + rect(1426, 812, 8, 34, "#aab2b7"));
    table(1840, 830, "orange", [[1, "front", look("#7c9a4d", "#2b2136")], [0, "back", look("#a35d8c", "#b9b9c3")]]);

    // Two carts on the near side, seen from behind, and people out for the evening
    const cart = (cx, colour, goods) => { solid(cx, 1120, 260, 56); put(1120, oval(cx, 1120, 146, 16, "#00000045") + [-96, 96].map(dx => `<circle cx="${cx + dx}" cy="1104" r="17" fill="#26242a"/><circle cx="${cx + dx}" cy="1104" r="7" fill="#aab2b7"/>`).join("") + goods + rect(cx - 126, 1034, 252, 60, colour) + rect(cx - 126, 1034, 252, 8, "#00000030") + rect(cx - 122, 880, 7, 160, "#aab2b7") + rect(cx + 115, 880, 7, 160, "#aab2b7") + each(6, i => `<path d="M${cx - 150 + i * 50} 872h50v22q-25 18-50 0z" fill="${i % 2 ? "#fff3dc" : colour}"/>`), [cx, 130, 250]); };
    cart(1110, "#8a4a9c", each(6, i => `<circle cx="${1010 + i * 40}" cy="1022" r="17" fill="${["#e2504a", "#f0a63a", "#86b04c"][i % 3]}"/>`));
    cart(1660, "#2f8a86", each(5, i => rect(1562 + i * 44, 996, 22, 38, ["#e8b04a", "#d9584a", "#8a5a34"][i % 3], 'rx="4"') + rect(1570 + i * 44, 984, 4, 16, "#fff")));
    for (const [x, y, shirt, hair, view] of [[560, 700, "#e0a22e", "#2b2136", "back"], [1660, 640, "#5b7fb0", "#2b2136", "back"], [2140, 700, "#c8372b", "#5b3a29", "side"], [2320, 900, "#4d8a5a", "#b9b9c3", "side"], [620, 1010, "#7a3f98", "#2b2136", "side"], [2060, 1080, "#d9641e", "#2b2136", "front"]]) { solid(x, y, 40, 14); put(y, at(x, y, look(shirt, hair), view)); }
    solid(2440, 1130, 130, 22);
    put(1130, oval(2440, 1130, 74, 10, "#00000045") + `<circle cx="2396" cy="1112" r="18" fill="#26242a"/><circle cx="2486" cy="1112" r="18" fill="#26242a"/><path d="M2384 1096q10-34 44-30l10 22h26l12-46h14l4 50-20 18h-76z" fill="#e8f0f2"/><path d="M2410 1062h40v10h-40z" fill="#2b2136"/><path d="M2470 1044l26-8" stroke="#2b2136" stroke-width="6"/><circle cx="2492" cy="1060" r="6" fill="#ffe9a0"/>`);
    // Lights and lanterns between the stall roofs, above everyone's heads
    put(541, [[418, 512], [888, 922], [1298, 1332], [1708, 1742], [2118, 2228]].map(([from, to]) => string(from, 262, to, 262, [.5], 16)).join(""));

    // The sky, the buildings and the wet road
    const block = (x, top, width, colour) => rect(x, top, width, 476 - top, colour) + each(Math.floor(width / 34), i => each(Math.floor((400 - top) / 44), j => rect(x + 10 + i * 34, top + 16 + j * 44, 18, 24, (i * 7 + j * 5 + x) % 3 ? "#2a2647" : "#ffd98a", 'opacity=".85"')));
    return rect(0, 0, 2640, 476, "url(#nightsky)") + each(40, i => `<circle cx="${(i * 197) % 2640}" cy="${(i * 53) % 150}" r="${1 + i % 2}" fill="#fff" opacity=".6"/>`) + `<circle cx="2060" cy="70" r="34" fill="#fff4d0"/>`
      + block(0, 90, 240, "#3a3560") + block(240, 40, 270, "#322d55") + block(510, 110, 330, "#3d3766") + block(840, 60, 260, "#322d55") + block(1100, 120, 360, "#3a3560") + block(1460, 70, 250, "#322d55") + block(1710, 130, 330, "#3d3766") + block(2040, 160, 200, "#322d55") + block(2560, 120, 90, "#3a3560")
      + rect(0, 476, 2640, 924, "url(#asphalt)") + rect(0, 476, 2640, 26, "#00000040") + stalls.map(([, cx, colour]) => glow(cx, 610, 230, 60) + oval(cx, 640, 120, 26, colour, 'opacity=".2"')).join("") + glow(255, 610, 190, 50, "#bfe0ff") + glow(2390, 620, 230, 60, "#ff9a6a")
      + glow(1390, 860, 320, 90) + glow(900, 850, 230, 60) + glow(1840, 850, 230, 60) + rect(0, 1276, 2640, 10, "#f0c419", 'opacity=".7"') + rect(0, 1296, 2640, 104, "#2a2736");
  },
};
