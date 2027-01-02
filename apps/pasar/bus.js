// Inside a bus, on the way somewhere. Singapore's is a double-decker, drawn from photographs of SBS Transit's: red seats with black handles, magenta
// poles with yellow bell boxes, a dark flecked floor, and an upper deck (see docs/pasar-prototype.md). Taiwan's has one deck. You always look at
// the side with the doors. The driver and the stairs are on the other side, so they stand at the front of the picture, cut off low. With the doors on view, the bus runs to the right in Singapore, which keeps left, and to the left in Taiwan. `state.bus` in game.js is the ride.
const PASAR_BUS = (() => {
  "use strict";
  // The aisle ends at AISLE and the near seats stand in front of it, on NEAR, so they hide the feet of whoever walks past.
  const LEFT = 330, RIGHT = 2310, FRONT = 852, AISLE = 780, NEAR = 824, DOOR = 1320, DARK = "#2b2136";
  const LOOKS = {
    singapore: { way: 1, wall: "#d9d1bf", low: "#a39c90", frame: "#c4b9a3", door: "#5f646b", pole: "#8e2a63", shine: "#c05a94", box: "#ead24a", seat: ["#b2402f", "#7d2a20", "#cf6a55"], first: ["#dba92e", "#9a7418", "#f0cf6a"], shell: "#9d988d", floor: "#3f424b", speck: "#5a5e69", ceiling: "#e6dfcf", stairs: true },
    taiwan: { way: -1, wall: "#f3ecd9", low: "#cfc6ae", frame: "#d3c8ac", door: "#2f7a9e", pole: "#e0b52e", shine: "#ffe58a", box: "#e08a2e", seat: ["#3b78b5", "#2f6494", "#7fb0da"], first: ["#1f4f8f", "#173b6b", "#5d89c2"], shell: "#dfe4e6", floor: "#9a9e9f", speck: "#aeb2b3", ceiling: "#eef0ec" },
  };
  const gate = [DOOR - 80, 440, DOOR + 80, 540]; // the closed doors in the middle
  const at = (way, far) => way > 0 ? RIGHT - far : LEFT + far; // `far` from the front of the bus
  const DRIVER = 170, ENTRANCE = 190, STAIRS = [360, 560];
  const stairs = () => at(1, (STAIRS[0] + STAIRS[1]) / 2), fellow = way => at(way, way > 0 ? 1200 : 1310); // the foot of the stairs, and the seat of the passenger you can talk to
  const bellAt = way => DOOR + way * 130;
  const start = way => ({ x: at(way, ENTRANCE), y: 640 }); // just inside the front door, beside the driver

  // What goes past outside, repeating every 800, and the stop you get off at
  const VIEWS = {
    singapore: ({ rect, oval, each }) => rect(0, -60, 800, 500, "#cfe6f2") + each(2, b => rect(30 + b * 400, 30, 270, 380, "#f7f3e8") + each(7, f => rect(30 + b * 400, 50 + f * 50, 270, 24, "#5d6872") + rect(30 + b * 400, 74 + f * 50, 270, 16, [["#f3c9c2", "#9ad3b5"], ["#e6b58a", "#9fc4c9"]][b][f % 2]) + each(5, i => rect(80 + b * 400 + i * 54, 50 + f * 50, 9, 40, "#f7f3e8"))))
      + rect(0, 408, 800, 32, "#8fbf72") + each(5, i => rect(76 + i * 160, 330, 9, 90, "#8a5a34") + oval(80 + i * 160, 318, 50, 40, i % 2 ? "#4d8a4a" : "#5d9a4f") + oval(66 + i * 160, 304, 24, 18, "#6fae5c")) + rect(0, 440, 800, 100, "#d5ccb6") + rect(0, 500, 800, 60, "#6d6f75") + each(12, i => rect(i * 70, 494, 70, 8, i % 2 ? "#e9e6dc" : "#2e2c30")),
    taiwan: ({ rect, oval, each }) => rect(0, 60, 800, 380, "#d9ebf2") + each(5, i => rect(i * 160, 214 + (i % 3) * 16, 150, 240, ["#e9dcc2", "#d9a98a", "#c9d3d6", "#f0e2b8", "#cfae94"][i]) + each(2, f => rect(i * 160 + 16, 240 + f * 58 + (i % 3) * 10, 118, 32, "#5d6872")) + rect(i * 160 + 6, 368, 138, 26, ["#d9452f", "#2f7a9e", "#5d9a3f", "#e08a2e", "#7a3f98"][i]) + rect(i * 160 + 12, 394, 126, 60, "#4a4550")) + rect(0, 454, 800, 46, "#c9b9a0") + rect(0, 500, 800, 60, "#6d6f75") + each(3, i => rect(150 + i * 270, 380, 8, 80, "#a9753f") + oval(154 + i * 270, 372, 44, 22, "#4da657")),
  };

  function paint(t, { kind = "singapore", stop, deck }) { // the other kind is Taiwan's, which no trip uses for now
    const { rect, oval, line, each, put, solid, solids, sit, seated, traveller } = t, look = LOOKS[kind], { way } = look, X = far => at(way, far), top = Boolean(deck);
    // The lower deck of a double-decker ends before the upper one, because the engine is behind it. LAST is the back row, against the wall.
    const short = look.stairs && !top, LAST = short ? 1738 : 1927, WALL = short ? X(LAST) - 54 : LEFT;
    solids.push([0, 0, WALL + 40, 1400], [RIGHT - 40, 0, 2640, 1400], [0, FRONT - 6, 2640, 1400]);
    // On the near side you can walk in between the seats, but not through the driver's cab, the stairs, or whatever else stands there
    const block = (from, to) => { const [a, b] = [X(from), X(to)].sort((p, q) => p - q); solids.push([a, AISLE, b, 1400]); };
    if (!top) block(0, 262);
    if (look.stairs) block(284, 642); else if (!top) block(616, 646);
    if (top) solids.push([0, 440, 2640, 540]); else solids.push([0, 440, DOOR - 80, 540], [DOOR + 80, 440, 2640, 540], gate);
    const BAY = 742; // where a wheelchair goes: just behind the staircase wall
    const turned = (far, y, svg) => `<g transform="translate(${X(far)} ${y}) scale(${way} 1)">${svg}</g>`; // drawn for a bus going right

    // ---- The wall and its windows, cut out so that the land shows through
    const spans = top ? [[1960, 220], [1720, 220], [1480, 220], [1240, 220], [1000, 220], [760, 220], [520, 220], [280, 240]] : [[1950, 250], [1680, 250], [1410, 250], [860, 260], [560, 260]];
    const panes = spans.map(([far, w]) => [way > 0 ? X(far) : X(far) - w, top ? 216 : 222, w, top ? 182 : 176]);
    const hole = ([x, y, w, h]) => `M${x + 12} ${y}h${w - 24}q12 0 12 12v${h - 24}q0 12-12 12h${24 - w}q-12 0-12-12v${24 - h}q0-12 12-12z`;
    const doorway = top ? "" : `M${DOOR - 80} 206v334h160V206zM${X(ENTRANCE) - 62} 206v334h124V206z`;
    const wall = `<path fill-rule="evenodd" fill="${look.wall}" d="M${LEFT} 130H${RIGHT}V540H${LEFT}z${panes.map(hole).join("")}${doorway}"/>` + `<path fill-rule="evenodd" fill="${look.low}" d="M${LEFT} 424H${RIGHT}V540H${LEFT}z${top ? "" : `M${DOOR - 80} 424v116h160V424zM${X(ENTRANCE) - 62} 424v116h124V424z`}"/>`
      + panes.map(pane => `<path d="${hole(pane)}" fill="#bfe0ea" opacity=".12"/><path d="${hole(pane)}" fill="none" stroke="${look.frame}" stroke-width="8"/><path d="M${pane[0] + 40} ${pane[1] + 150}l60-140M${pane[0] + 66} ${pane[1] + 150}l60-140" stroke="#fff" stroke-width="6" opacity=".2"/>`).join("");
    const outside = `<g transform="translate(0 ${top ? 120 : 0})"><g id="outside" transform="translate(-800 0)">${each(5, k => `<g transform="translate(${k * 800} 0)">${VIEWS[kind](t)}</g>`)}</g><g id="busStopOutside" transform="translate(3000 0)"><g transform="translate(${DOOR} 500) scale(1.15)">${PASAR_TRANSPORT.shelter(stop)}</g></g></g>`;
    const ceiling = rect(LEFT, 60, RIGHT - LEFT, 76, look.ceiling) + rect(LEFT, 128, RIGHT - LEFT, 10, look.frame) + each(6, i => rect(LEFT + 90 + i * 320, 82, 220, 14, "#fffef0", 'rx="7"')) + each(12, i => rect(LEFT + 70 + i * 160, 112, 70, 7, "#8d8578", 'rx="3"')) + (top ? "" : each(5, i => rect(way > 0 ? LEFT + 60 + i * 180 : RIGHT - 190 - i * 180, 144, 130, 56, ["#f0c419", "#5b9ac2", "#e8a79a", "#6fae5c"][i % 4], 'rx="4" opacity=".8"') + rect(way > 0 ? LEFT + 74 + i * 180 : RIGHT - 176 - i * 180, 156, 70, 7, "#fff")));
    // The sign lights up when somebody has pressed a bell
    const sign = far => `<g class="stopping" transform="translate(${X(far)} 146)">${rect(-96, 0, 192, 46, "#15100e", 'rx="6" stroke="#66727a" stroke-width="4"')}<text y="32" font-size="25" font-weight="800" text-anchor="middle" letter-spacing="3">STOPPING</text></g>`;
    const leaf = (left, w, side) => `<g class="${side ? `leaf ${side}` : ""}">${rect(left, 206, w, 334, look.door, `stroke="${DARK}" stroke-width="3"`)}${rect(left + 10, 222, w - 20, 268, "#bfe0ea", 'rx="8"')}${rect(left + 14, 232, 8, 120, "#fff", 'opacity=".35"')}</g>`;
    const frame = (x, half) => rect(x - half - 12, 196, half * 2 + 24, 12, "#4a4e55") + rect(x - half - 12, 196, 12, 344, "#4a4e55") + rect(x + half, 196, 12, 344, "#4a4e55");
    if (top) put(539, sign(620)); else put(539, frame(DOOR, 80) + frame(X(ENTRANCE), 62) + `<g>${leaf(X(ENTRANCE) - 62, 62)}${leaf(X(ENTRANCE), 62)}</g><svg x="${DOOR - 80}" y="206" width="160" height="334" viewBox="${DOOR - 80} 206 160 334">${leaf(DOOR - 80, 80, "left")}${leaf(DOOR, 80, "right")}</svg>` + sign(860));

    // ---- Seats facing the front. The nearest to the doors are the priority seats, in another colour.
    // A handle reaches across the top of the seat, so from the side you see it nearly end-on: two uprights, one behind the other, and the bar between them.
    const turnedHandle = (top, x) => `<path d="M${x - 7} ${top + 12}v-19q0-4 4-6l10-5q4-2 4 3v18" fill="none" stroke="#26242a" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;
    const seat = (far, base, { first = false, who = null, back = false, rest = null, deep = 56, from = null } = {}) => { // `back` faces the back of the bus, and `rest` is an empty seat opposite, near enough for your feet. `deep` is how far the seat reaches back towards the one beside it
      const x = X(far), [main, edge, shine] = first ? look.first : look.seat, talks = who === "fellow";
      // What blocks the way is the back and half of the cushion. The legroom is free, so you can walk in between any two rows.
      const front = back ? -way : way;
      solids.push([Math.min(x - front * 42, x), base - deep, Math.max(x - front * 42, x), base]);
      // In two layers, so that whoever sits there is in the middle of the seat: its far part behind them, and its near side in front.
      const SHELL = "M-52-114q0-14 13-14 13 0 15 13l10 70h29q11 0 11 11t-11 11h-47q-11 0-12-10z", PAD = "M-46-110q0-12 11-12 10 0 12 11l9 68h27q8 0 8 8t-8 8h-39q-10 0-11-9z", y = base - 6 - deep / 2, facing = back ? -way : way;
      const layer = svg => `<g transform="translate(${x} ${base}) scale(${back ? -way : way} 1)">${svg}</g>`;
      put(base - 1, layer(oval(-6, -deep / 2, 44, 8 + deep / 6, "#1b122640") + [-26, 6].map(dx => rect(dx, -26 - deep, 8, 26, "#737b80")).join("") + (far === LAST ? rect(-54, -128 - deep, 24, 106 + deep, look.shell) : "") + [look.shell, main].map((fill, part) => each(Math.ceil(deep / 4), i => `<path transform="translate(0 ${i * 4 - deep})" d="${part ? PAD : SHELL}" fill="${part && !i ? edge : fill}"/>`)).join(""))
        + (who ? `<g${talks ? ' data-person="fellow" role="button" tabindex="0" aria-label="Talk to the passenger"' : ""} transform="translate(${x} 0) scale(${back ? -way : way} 1)">${t.sitter(6, y, talks ? t.person("fellow") : traveller(...who), "side")}</g>` : ""));
      put(base, layer([-26, 6].map(dx => rect(dx, -26, 9, 26, "#8d989e")).join("") + `<path d="${SHELL}" fill="${look.shell}"/><path d="${PAD}" fill="${main}" stroke="${edge}" stroke-width="2"/>` + each(5, i => `<circle cx="${-36 + i * 3}" cy="${-104 + i * 15}" r="1.800" fill="${shine}"/><circle cx="${-16 + i * 7.500}" cy="${-37 + (i % 2) * 5}" r="1.800" fill="${shine}"/>`) + (far === LAST ? "" : turnedHandle(-131, -40)))); // the last row is against the back wall, so it has no handles
      if (!who) sit(x + facing * 6, y, { base: base - .6, view: "side", way: facing, rest: rest && X(rest) - facing * 6, from: from || [x, base < 640 ? base + 46 : AISLE - 14] });
    };
    // A seat along the side of the bus, facing the aisle
    const bench = (far, base, who, first = false) => {
      const x = X(far), [main, edge, shine] = first ? look.first : look.seat;
      solid(x, base, 78, 26);
      put(base, `<g transform="translate(${x} ${base})">` + oval(0, 0, 42, 7, "#1b122640") + [-26, 18].map(dx => rect(dx, -24, 8, 24, "#8d989e")).join("") + rect(-38, -116, 76, 88, look.shell, 'rx="13"') + rect(-33, -111, 66, 70, main, `rx="10" stroke="${edge}" stroke-width="2"`) + rect(-38, -46, 76, 24, main, `rx="9" stroke="${edge}" stroke-width="2"`) + each(10, i => `<circle cx="${-24 + (i % 5) * 12}" cy="${-98 + Math.floor(i / 5) * 28}" r="1.800" fill="${shine}"/>`) + `<path d="M-22-116v-11q0-6 6-6h32q6 0 6 6v11" fill="none" stroke="#26242a" stroke-width="6" stroke-linejoin="round"/></g>`
        + (who ? t.sitter(x, base - 8, traveller(...who), "front") : ""));
      if (!who) sit(x, base - 6, { base: base + 1, view: "front", from: [x, base + 52] });
    };
    // The same seat on the near side, seen from behind. It hides all but the head and shoulders of whoever sits there.
    const benchBack = (far, base, who) => {
      const x = X(far);
      block(far - 33, far + 33);
      if (who) put(base - 1, t.sitter(x, base - 12, traveller(...who), "back"));
      else sit(x, base - 12, { base: base - 1.5, view: "back", from: [x, AISLE - 14] });
      put(base, `<g transform="translate(${x} ${base})">` + oval(0, 0, 42, 7, "#1b122640") + [-26, 18].map(dx => rect(dx, -24, 8, 24, "#8d989e")).join("") + `<path d="M-20-88v-9q0-6 6-6h28q6 0 6 6v9" fill="none" stroke="#26242a" stroke-width="6" stroke-linejoin="round"/>` + rect(-38, -90, 76, 70, look.shell, 'rx="13" stroke="#77736a" stroke-width="2"') + rect(-28, -80, 56, 48, "#8b867c", 'rx="8"') + "</g>");
    };
    const people = [["#c65d7b", "#b9b9c3"], ["#e0a22e", "#2b2136"], ["#5b7fb0", "#5b3a29"], ["#7a8fb0", "#b9b9c3"]];

    // ---- Poles, with bell boxes on some, and straps from the rail
    const box = `<g class="bellpush"><rect x="-15" y="-196" width="30" height="58" rx="9" fill="${look.box}" stroke="#9a8420" stroke-width="1.500"/><circle cy="-176" r="9" fill="#c8241c"/><text y="-148" font-size="9" font-weight="800" fill="#2b2136" text-anchor="middle">STOP</text></g>`;
    // A card reader, bolted to the side of a pole: dark, with a screen and a teal part to tap. `side` is which side of the pole it is on.
    const reader = side => `<g transform="translate(${side * 29} 30)">` + rect(side > 0 ? -25 : 11, -150, 14, 7, "#4a4e55") + rect(side > 0 ? -25 : 11, -128, 14, 7, "#4a4e55") + rect(-17, -172, 34, 58, "#23262c", 'rx="7"') + rect(-12, -166, 24, 24, "#8fd0f0", 'rx="2"') + rect(-9, -162, 18, 4, "#fff") + rect(-9, -155, 12, 3, "#fff") + rect(-17, -138, 34, 24, "#23a3b5", 'rx="6"') + `<path d="M-5-121q5-9 10 0M-8-124q8-13 16 0" fill="none" stroke="#fff" stroke-width="2"/></g>`;
    const pole = (x, bell, who = "", tap = 0, base = 668) => { solid(x, base, 14, 12); put(base, `<g transform="translate(${x} ${base})"${who ? ` data-person="${who}" role="button" tabindex="0" aria-label="Bell"` : ""}>${who ? '<rect class="halo" x="-34" y="-214" width="68" height="220" rx="14"/>' : ""}` + oval(0, 0, 14, 5, "#1b122640") + rect(-6, 136 - base, 12, base - 136, look.pole) + rect(-3, 136 - base, 3, base - 136, look.shine) + (bell ? box : "") + "</g>"); if (tap) put(base + .5, `<g transform="translate(${x} ${base})">${reader(tap)}</g>`); };
    const strap = x => line(`M${x} 240v26`, "#4a4e55", 6) + `<path d="M${x - 15} 292h30l-9-26h-12z" fill="none" stroke="#4a4e55" stroke-width="6" stroke-linejoin="round"/>`;
    const rail = (from, to) => { const [a, b] = [X(from), X(to)].sort((p, q) => p - q); return rect(a, 236, b - a, 8, look.pole) + rect(a, 237, b - a, 2, look.shine) + each(Math.floor((b - a) / 90), i => strap(a + 50 + i * 90)); };

    // ---- The stairs, on the near side behind the driver: you see the gap in the panel, the yellow edge of the first step, and the handrails
    if (look.stairs) {
      const [from, to] = STAIRS.map(X).sort((p, q) => p - q), post = x => rect(x - 5, 136, 10, NEAR - 108, look.pole) + rect(x - 2, 136, 3, NEAR - 108, look.shine);
      put(NEAR, rect(from + 8, AISLE + 4, to - from - 16, FRONT - AISLE - 4, "#26272d") + each(3, i => rect(from + 8, AISLE + 6 + i * 22, to - from - 16, 6, "#f0c419", `opacity="${1 - i * .3}"`))
        + [[from - 70, 78], [to - 8, 78]].map(([x, w]) => rect(x, NEAR - 62, w, FRONT - NEAR + 62, look.low, 'rx="8" stroke="#7d776c" stroke-width="3"')).join("") + post(from) + post(to) + [[from - 66, from], [to, to + 66]].map(([p, q]) => rect(p, NEAR - 82, q - p, 9, look.pole, 'rx="4"')).join(""));
    }

    if (top) {
      // ---- Upstairs: rows of red seats on both sides, and the big window at the front
      // The rows are close together, as on a real one: 108 from one to the next leaves just enough room for knees.
      for (let row = 0; row < 17; row++) {
        const far = LAST - row * 108;
        seat(far, 600, { who: { 0: people[0], 3: people[2], 7: people[1] }[row] || null });
        if (far > 640 || far < 260) seat(far, NEAR, { who: row === 5 ? people[3] : null }); // the stairs are between them
      }
      pole(X(780), true, "busBell"); pole(X(1300), true); pole(X(400), true);
      put(700, turned(0, 0, `<path d="M-34 150h34v380h-34q-22-190 0-380z" fill="#bfe0ea" opacity=".5"/>` + line("M-36 150q-22 190 0 380", "#4a4e55", 8) + rect(-120, 440, 90, 8, look.pole, 'rx="4"')));
    } else {
      // ---- Downstairs: the driver, the card reader by the entrance, seats at the back, and room for a wheelchair
      put(NEAR + 1, turned(DRIVER, NEAR, rect(-46, -128, 70, 150, "#33363d", 'rx="9"')) + turned(DRIVER, 0, seated(0, NEAR - 14, traveller("#5b4a8a", "#2b2136"), "side")) + turned(DRIVER, NEAR, `<ellipse cx="48" cy="-84" rx="10" ry="32" fill="none" stroke="#1b1a20" stroke-width="8" transform="rotate(18 48 -84)"/>` + rect(-74, -52, 180, 80, look.low, 'rx="6" stroke="#7d776c" stroke-width="3"') + rect(-74, -190, 8, 150, "#55524d")));
      // A pole on each side of the front door, with a card reader on it. The overhead rail runs to the first of them.
      if (look.stairs) { pole(X(ENTRANCE) - 112, false, "", 1, 636); pole(X(ENTRANCE) + 112, false, "", -1, 636); }
      // The box over the front wheel, between the priority seats and the front door, with a shallow tray on top
      if (look.stairs) {
        const from = 1808, to = 1994, base = 604;
        solid((from + to) / 2, base, to - from, 44);
        put(base, oval((from + to) / 2, base, 104, 9, "#1b122640") + `<path d="M${from} ${base}v-58q2-26 26-30l20-3h${to - from - 76}q28 2 30 28v63z" fill="${look.low}" stroke="#7d776c" stroke-width="3"/>` + `<path d="M${from + 20} ${base - 78}q2-18 26-20h${to - from - 88}q22 2 24 20 1 8-8 8H${from + 28}q-9 0-8-8z" fill="#8f897d"/>` + `<path d="M${from + 32} ${base - 79}q4-10 18-11h${to - from - 96}q14 1 17 11z" fill="#7d776c"/>` + line(`M${from + 12} ${base - 54}H${to - 10}`, "#b5aea1", 3) + rect(from + 16, base - 44, 34, 24, "#1f5f92", 'rx="3"') + each(3, i => `<circle cx="${from + 24 + i * 9}" cy="${base - 36}" r="2.500" fill="#fff"/>` + rect(from + 21.5 + i * 9, base - 33, 5, 8, "#fff", 'rx="2"')));
      }
      if (look.stairs) {
        // From the back: five seats across, four facing them with the aisle between, four more back to back with those, three
        // along each side, and four lower ones just before the door. Two seats beside each other are two bases, and you get to each from its own side.
        // Every seat is as wide as the others, and so is the aisle, so the five at the back line up with the rest.
        const ROWS = [599, 658, 776, 834], across = (far, options = {}, who = {}) => ROWS.forEach((base, i) => seat(far, base, { from: [X(far) + (i === 0 || i === 3 ? -28 : 28), i < 2 ? 680 : 700], ...options, ...(i > 1 ? { rest: null } : {}), who: who[i] || null })); // on the near side, a passenger sits opposite
        [599, 658, 717, 776, 834].forEach((base, i) => seat(LAST, base, { rest: i < 2 ? 1638 : null, who: i === 4 ? people[0] : null, from: [X(LAST) + 58, [668, 685, 704, 722, 740][i]] }));
        across(1638, { back: true, rest: LAST }, { 2: people[2] });
        across(1532, {}, { 0: people[1] });
        [1445, 1369, 1293].forEach((far, i) => { bench(far, 592, i === 2 ? people[3] : null); benchBack(far, NEAR, i === 0 ? people[1] : null); });
        across(1200, { first: true }, { 1: "fellow" });
      } else {
        for (const [far, who] of [[LAST, people[0]], [1819, null], [1711, people[1]], [1603, null], [1495, null]]) { seat(far, 600, { who }); seat(far, NEAR, { who: far === 1819 ? people[2] : null }); }
        seat(1387, 600, { first: true, who: people[3] }); seat(1279, 600, { first: true });
      }
      // Between the doors: four sideways seats on the left of the bus, where the doors are, or rows on the bus in Taiwan
      if (look.stairs) [780, 704, 628, 552].forEach((far, i) => bench(far, 592, i === 2 ? people[2] : null, true));
      else for (const far of [720, 612, 504]) seat(far, 600, { first: true });
      if (!look.stairs) for (const far of [540, 432]) seat(far, NEAR);
// The cushion for a wheelchair: a tall pad on the back of the staircase wall, so that whoever leans on it faces the back of the bus. In Taiwan it is on the panel behind the seats.
      put(NEAR, turned(BAY - 112, NEAR, rect(0, -136, 14, FRONT - NEAR + 136, look.low, 'rx="4" stroke="#7d776c" stroke-width="3"') + rect(-7, -126, 8, 106, "#26242a", 'rx="3"') + `<path d="M-6-122q-15 2-16 18v62q1 16 16 18z" fill="${look.first[0]}" stroke="${look.first[1]}" stroke-width="2.5" stroke-linejoin="round"/>` + line("M-12-106v68", look.first[2], 3, 'stroke-linecap="round" opacity=".8"')));
      // The back door has a pole on each side too, with a bell and, in Singapore, a reader
      for (const [x, who] of [[bellAt(way), "busBell"], [DOOR - way * 130, ""]]) pole(x, true, who, look.stairs ? Math.sign(DOOR - x) : 0);
       pole(X(look.stairs ? 1480 : 1333), false); if (!look.stairs) pole(X(400), false, "", way);
    }
    put(720, rail(short ? 1750 : 1960, 780) + (top ? "" : rail(780, look.stairs ? ENTRANCE + 112 : 400)));

    const bay = top ? "" : rect(X(BAY) - 90, 730, 180, 100, "#2f5fa8", 'rx="8" opacity=".75"') + `<g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" transform="translate(${X(BAY)} 782)"><circle cx="0" cy="-32" r="4" fill="#fff"/><path d="M0-22V4H20L28 24M2-10H16"/><path d="M-6-4a20 20 0 1 0 24 24"/></g>`;
    return rect(0, 0, 2640, 1400, "#26242f") + `<svg x="${LEFT}" y="130" width="${RIGHT - LEFT}" height="410" viewBox="${LEFT} 130 ${RIGHT - LEFT} 410">${outside}</svg>` + wall + ceiling
      + rect(LEFT, 540, RIGHT - LEFT, FRONT - 540, look.floor) + each(150, i => rect(LEFT + (i * 197) % (RIGHT - LEFT - 12), 548 + (i * 71) % (FRONT - 556), 9, 3, look.speck, 'rx="1.500"')) + bay + (top ? "" : [[DOOR, 90], [X(ENTRANCE), 70]].map(([x, half]) => rect(x - half, 540, half * 2, 20, "#f0c419")).join("")) + rect(LEFT, FRONT, RIGHT - LEFT, 24, look.low) + rect(LEFT - 18, 60, 18, FRONT - 36, "#4a4e55") + rect(RIGHT, 60, 18, FRONT - 36, "#4a4e55")
      + (short ? rect(LEFT, 60, WALL - LEFT, FRONT - 36, "#4a4e55") + rect(LEFT + 18, 78, WALL - LEFT - 36, FRONT - 96, "#3f434a", 'rx="10"') + each(7, i => rect(LEFT + 44, 560 + i * 26, WALL - LEFT - 88, 10, "#343840", 'rx="5"')) : "");
  }
  return { LOOKS, DOOR, gate, bellAt, fellow, stairs, start, paint };
})();
