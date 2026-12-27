// A Mazu temple in Tainan: a courtyard in front, three doors, and the hall behind them, whose front wall and roof fade
// when you walk in. You go in by the right-hand door and out by the left; the middle one is kept shut for the gods.
// It is invented, not a real temple. game.js passes in its drawing tools as `t`.
const PASAR_TEMPLE = {
  start: { x: 1440, y: 1190 },
  room: { left: 560, right: 2080, front: 900 },
  gates: { left: [680, 866, 840, 906], right: [1800, 866, 1960, 906] }, // game.js shuts one or the other (templeDoors)
  paint(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, stand, sign, lantern, busStop } = t;
    const { left, right, front } = PASAR_TEMPLE.room, wide = right - left, DOORS = [760, 1320, 1880];
    const gold = "#e2b93b", red = "#b8372b", dark = "#7d1f18";
    // Walls: solid except for the left-hand and right-hand doors
    solids.push([left, 440, right, 540], [left - 10, 440, left + 14, front + 6], [right - 14, 440, right + 10, front + 6], [left, front - 34, 680, front + 6], [840, front - 34, 1800, front + 6], [1960, front - 34, right, front + 6]);

    // Mazu's altar, with a place in front for the offerings
    solids.push([1150, 530, 1490, 600]);
    put(560, rect(1130, 230, 380, 330, dark) + rect(1146, 246, 348, 300, "#5b1712") + `<path d="M1110 236q30-6 46-46h328q16 40 46 46-20 20-60 12h-300q-40 8-60-12z" fill="${gold}" stroke="#8a5a1c" stroke-width="4"/>` + each(9, i => rect(1162 + i * 36, 252, 20, 10, gold))
      + oval(1320, 372, 74, 86, gold, 'opacity=".35"') + `<path d="M1262 520q4-104 58-104t58 104z" fill="#c8372b" stroke="${gold}" stroke-width="5"/><path d="M1300 420q20 34 40 0l8 100h-56z" fill="#2f7a9e"/>` + `<circle cx="1320" cy="378" r="33" fill="#e8b48c"/><path d="M1284 356h72v-12h-72z" fill="${gold}"/><path d="M1280 346h80l-8-22h-64z" fill="#c8372b" stroke="${gold}" stroke-width="3"/>` + each(8, i => line(`M${1290 + i * 8.6} 356v15`, "#fff3c9", 2.5) + `<circle cx="${1290 + i * 8.6}" cy="373" r="3" fill="${gold}"/>`)
      + '<path d="M1307 383h7M1326 383h7M1314 395q6 4 12 0" stroke="#5b2c23" stroke-width="2.5" fill="none" stroke-linecap="round"/>' + [1180, 1460].map(x => rect(x - 11, 410, 22, 110, gold) + oval(x, 404, 17, 20, "#fff2b8") + oval(x, 404, 34, 36, "#ffe9a0", 'opacity=".25"')).join(""));
    put(600, rect(1150, 520, 340, 14, "#d9a65a") + rect(1150, 534, 340, 66, red) + each(6, i => `<path d="M${1160 + i * 55} 540h45v40q-22 14-45 0z" fill="${gold}" opacity=".8"/>`) + `<path d="M1292 488h56l-7 32h-42z" fill="${gold}" stroke="#8a5a1c" stroke-width="3"/>` + each(3, i => line(`M${1310 + i * 10} 490V458`, "#8e2219", 3) + `<circle class="steam" cx="${1310 + i * 10}" cy="452" r="5" fill="#fff"/>`)
      + `<g id="placed-altar" class="placed">${oval(1220, 516, 34, 8, "#fff")}${[[1204, 504], [1222, 502], [1240, 504], [1213, 490], [1231, 490]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="#f08a24"/>`).join("")}</g>`);

    // A long table on the left for the flowers, and the incense stand on the right
    solid(800, 690, 260, 60);
    put(690, oval(800, 690, 140, 12, "#1d1b2244") + rect(684, 640, 12, 50, dark) + rect(904, 640, 12, 50, dark) + `<path d="M672 640l16-30h224l16 30z" fill="#c98f4c"/>` + rect(672, 640, 256, 16, red) + rect(730, 596, 34, 26, "#fff") + rect(842, 600, 40, 20, "#9fd0c0")
      + `<g id="placed-table" class="placed">${rect(788, 588, 28, 34, "#5fa3cf", 'rx="6"')}${[[784, 572, "#e2504a"], [802, 562, "#f7c6d9"], [820, 572, "#f0c419"], [793, 556, "#fff"], [813, 554, "#e2504a"]].map(([x, y, c]) => line(`M802 590L${x} ${y}`, "#4d8a3a", 3) + `<circle cx="${x}" cy="${y}" r="10" fill="${c}"/>`).join("")}</g>`);
    solid(1810, 640, 110, 34);
    put(640, `<g transform="translate(50 0)">` + oval(1760, 640, 62, 9, "#1d1b2244") + rect(1712, 580, 96, 60, dark) + rect(1706, 572, 108, 12, gold) + each(9, i => line(`M${1724 + i * 9} 574V528`, i % 2 ? "#c8372b" : "#e8a04a", 4)) + rect(1716, 552, 88, 24, "#d9a65a", 'rx="5"') + "</g>");
    for (const x of [1060, 1580]) column2(x, 770);
    function column2(x, base) { solid(x, base, 48, 26); put(base, oval(x, base, 36, 9, "#1d1b2244") + rect(x - 19, base - 420, 38, 420, red) + rect(x - 19, base - 420, 11, 420, "#d9594a") + `<path d="M${x - 19} ${base - 60}q38-34 0-90 60-40 38-110-44-30-20-90" fill="none" stroke="${gold}" stroke-width="7"/>` + rect(x - 26, base - 20, 52, 20, "#cfc4b4"), [x, 38, 400]); }
    put(870, `<g id="placed-doorway" class="placed">${oval(1782, 868, 22, 6, "#1d1b2255")}${rect(1779, 776, 6, 90, "#5b2c23")}${rect(1766, 862, 32, 7, "#5b2c23")}${lantern(1782, 776, 24)}</g>`);

    stand("uncle"); stand("granny"); stand("helper");
    solid(1560, 1010, 40, 14); solid(1690, 640, 40, 14); solid(1150, 740, 40, 14);
    // What is still waiting to be set out, beside the helper
    solid(1230, 748, 60, 26);
    put(748, rect(1200, 712, 60, 36, "#a8713c") + rect(1200, 712, 60, 7, "#8a5a34") + `<g id="waiting">${oval(1216, 706, 8, 8, "#f08a24")}${oval(1232, 706, 8, 8, "#f08a24")}${oval(1247, 700, 8, 10, "#d9352b")}</g>`);

    // The front wall, the doors and the roof
    const guardian = x => rect(x, 716, 62, 184, "#2f6f5c") + `<circle cx="${x + 31}" cy="768" r="15" fill="#e8b48c"/><path d="M${x + 14} 756q17-26 34 0z" fill="${gold}"/><path d="M${x + 12} 884q2-90 19-96 17 6 19 96z" fill="#c8372b" stroke="${gold}" stroke-width="3"/>`;
    const door = (x, shut) => rect(x - 86, 700, 172, 200, dark) + (shut ? guardian(x - 66) + guardian(x + 4) : rect(x - 70, 716, 140, 184, "#2a1512") + rect(x - 70, 716, 140, 184, "#ffb45a", 'opacity=".22"') + rect(x - 92, 716, 22, 184, "#2f6f5c") + rect(x + 70, 716, 22, 184, "#2f6f5c")) + rect(x - 92, 890, 184, 12, "#a9a298");
    const ridge = (x, y, size) => line(`M${x - 150 * size} ${y}q${40 * size}-${40 * size} ${80 * size}-${12 * size} ${30 * size}-${46 * size} ${70 * size}-${10 * size} ${40 * size}-${36 * size} ${70 * size} ${10 * size} ${40 * size}-${28 * size} ${80 * size} ${12 * size}`, "#3f8f7a", 13 * size) + `<circle cx="${x}" cy="${y - 34 * size}" r="${15 * size}" fill="#e8593c"/>`;
    put(front, `<g id="roof">` + rect(left - 6, 0, wide + 12, 476, "url(#sky)") + `<path d="M${left - 14} 570V486l46-26h${wide - 64}l46 26v84z" fill="#c9701c" stroke="#5b2c23" stroke-width="5"/>` + rect(left, 640, wide, 260, "#c9553f") + rect(left, 640, wide, 24, dark) + each(24, i => rect(left + 10 + i * 64, 644, 44, 14, gold)) + rect(left, 868, wide, 32, "#b9b1a4")
      + [990, 1560].map(x => rect(x, 716, 130, 130, "#e7d9b8", `stroke="${dark}" stroke-width="6"`) + `<circle cx="${x + 65}" cy="781" r="44" fill="none" stroke="#2f7a9e" stroke-width="7"/>` + each(5, i => line(`M${x + 33 + i * 16} 745v72`, "#2f7a9e", 5))).join("") + door(DOORS[0], false) + door(DOORS[1], true) + door(DOORS[2], false)
      + `<path d="M${left - 90} 640q70-14 100-96H${right - 10}q30 82 100 96-50 34-120 18H${left + 30}q-70 16-120-18z" fill="#e58a2c" stroke="#5b2c23" stroke-width="5"/>` + each(24, i => line(`M${left + 20 + i * 63} 552l${i - 12} 96`, "#c9701c", 5))
      + `<path d="M${left + 330} 544q50-12 74-78h${wide - 808}q24 66 74 78z" fill="#f0a63a" stroke="#5b2c23" stroke-width="5"/>` + each(12, i => line(`M${left + 430 + i * 60} 474l${(i * 1.7 - 10).toFixed(1)} 64`, "#d98a22", 5)) + ridge(1320, 462, 1.5) + ridge(left + 130, 540, .8) + ridge(right - 130, 540, .8)
      + sign("temple", 1320, 580, { colour: dark, ink: "#f7d774", width: 270, height: 80, bare: true }) + [640, 900, 1190, 1450, 1740, 2000].map(x => lantern(x, 676, 19)).join("") + "</g>");

    // The courtyard
    solid(1320, 1090, 170, 50);
    put(1090, oval(1320, 1090, 100, 16, "#1d1b2244") + each(3, i => rect(1256 + i * 56, 1050, 16, 40, "#6d5526")) + `<path d="M1236 1000h168q-4 62-84 62t-84-62z" fill="#a8842f"/>` + rect(1226, 990, 188, 16, "#c9a540") + [1232, 1408].map(x => `<path d="M${x - 9} 990v-34h18v34" fill="none" stroke="#c9a540" stroke-width="7"/>`).join("") + each(9, i => line(`M${1268 + i * 13} 992l${(i - 4) * 2}-46`, "#c8372b", 3)) + [1290, 1322, 1352].map((x, i) => `<circle class="steam" cx="${x}" cy="944" r="8" fill="#fff" style="animation-delay:${i * .7}s"/>`).join(""));
    for (const [x, flip] of [[620, 1], [1700, -1]]) { solid(x, 966, 90, 34); put(966, `<g transform="translate(${x} 966) scale(${flip} 1)">` + oval(0, 0, 58, 10, "#1d1b2244") + rect(-46, -34, 92, 34, "#b9b1a4") + `<path d="M-30-34q-10-52 14-66 6-30 34-24 26 6 20 34 12 30-6 56z" fill="#cfc8bc" stroke="#9a9286" stroke-width="3"/><circle cx="24" cy="-104" r="4" fill="#4a443c"/><path d="M18-90q10 6 18 0" stroke="#4a443c" stroke-width="3" fill="none"/>${each(4, i => `<circle cx="${-14 + i * 9}" cy="${-104 - (i % 2) * 8}" r="8" fill="#bdb5a8"/>`)}</g>`); }
    for (const [x, y] of [[300, 720], [2360, 760]]) { solid(x, y, 80, 30); put(y, oval(x, y, 120, 20, "#1d4a2c44") + `<path d="M${x - 18} ${y}q10-120-16-210h70q-30 90-14 210z" fill="#7a5638"/>` + [[-80, -260, 90, 66], [70, -270, 96, 70], [-10, -330, 110, 80], [0, -240, 100, 56]].map(([dx, dy, rx, ry], i) => oval(x + dx, y + dy, rx, ry, i % 2 ? "#4d9a5c" : "#3b7f4a")).join("") + each(7, i => line(`M${x - 90 + i * 30} ${y - 230}v${44 + i % 3 * 18}`, "#6b5a3a", 3)), [x, 100, 330]); }
    const festive = (x, y) => { solid(x, y, 190, 50); put(y, oval(x, y, 106, 12, "#1d1b2244") + rect(x - 86, y - 46, 8, 46, "#8a5a34") + rect(x + 78, y - 46, 8, 46, "#8a5a34") + `<path d="M${x - 98} ${y - 46}l12-26h172l12 26z" fill="#d9452f"/>` + rect(x - 98, y - 46, 196, 18, red) + each(3, i => oval(x - 52 + i * 52, y - 60, 21, 7, "#fff") + oval(x - 52 + i * 52, y - 66, 14, 8, ["#f0a63a", "#86b04c", "#f3e9d2"][i]))); };
    festive(2240, 1080); festive(420, 1090);
    for (const [x, y, shirt, hair, view] of [[2140, 1150, "#5b7fb0", "#b9b9c3", "side"], [560, 1130, "#7c9a4d", "#2b2136", "side"], [860, 1050, "#c65d7b", "#5b3a29", "back"], [1450, 760, "#e0a22e", "#b9b9c3", "back"]]) { solid(x, y, 40, 14); put(y, at(x, y, traveller(shirt, hair), view)); }

    busStop("busTemple", "taiwan");

    // Sky, neighbours and the ground
    const house = (x, top, width, wall, tiles) => rect(x, top, width, 476 - top, wall) + `<path d="M${x - 14} ${top}l24-34h${width - 20}l24 34z" fill="${tiles}"/>` + each(Math.floor(width / 74), i => rect(x + 20 + i * 74, top + 34, 42, 56, "#7f98a3", 'stroke="#fff3dc" stroke-width="5"'));
    return rect(0, 0, 2640, 476, "url(#sky)") + oval(420, 120, 90, 26, "#fff", 'opacity=".8"') + oval(490, 104, 60, 24, "#fff", 'opacity=".8"') + oval(2180, 90, 100, 26, "#fff", 'opacity=".8"') + house(-20, 260, 280, "#d98f6c", "#8f4a38") + house(290, 220, 250, "#e8d8b4", "#a9553f") + house(2110, 240, 260, "#d9b48c", "#8f4a38") + house(2400, 210, 260, "#c97f62", "#a9553f")
      + rect(0, 440, 2640, 36, "#a88f74") + rect(0, 476, 2640, 924, "url(#paving)") + rect(left, 440, wide, front - 440, "url(#hall)") + rect(left, 0, wide, 480, "#a8402f") + rect(left, 236, wide, 12, gold) + rect(left, 462, wide, 18, dark)
      + each(6, i => i === 2 || i === 3 ? "" : `<g transform="translate(${left + 60 + i * 256} 290)">` + rect(0, 0, 150, 130, "#f0dfb4", `stroke="${gold}" stroke-width="6"`) + `<circle cx="104" cy="38" r="17" fill="#e8593c"/><path d="M8 78q34-46 62 0zM52 78q34-34 60 0z" fill="#5f9a86"/>` + each(3, row => each(6 - row % 2, k => `<path d="M${10 + row % 2 * 11 + k * 22} ${90 + row * 12}q11-12 22 0" fill="none" stroke="#2f7a9e" stroke-width="3.5"/>`)) + "</g>")
      + DOORS.filter(x => x !== 1320).map(x => rect(x - 78, front - 30, 156, 34, "#e7c98a") + rect(x - 80, front - 6, 160, 12, "#a9a298") + rect(x - 70, front + 8, 140, 330, "#c8372b", 'opacity=".5"')).join("") + rect(0, 1290, 2640, 110, "#8f8a86") + rect(0, 1284, 2640, 8, "#6d6864");
  },
};
