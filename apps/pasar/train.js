// On board the trains in Taiwan. Each trip in RIDES (game.js) has a carriage of its own, and a return trip never reuses one.
// They are drawn from photographs of the real trains (see docs/pasar-prototype.md) and squeezed to fit.
// game.js moves the land and the platform (runTrain), and opens the doors.
// game.js passes in its drawing tools as `t`, and `trip`, the ride so far.
const PASAR_TRAIN = (() => {
  "use strict";
  const STEEL = "#aeb5b9", DARK = "#2b2136";

  // ---- Outside. Each view is 800 wide and repeats.
  const VIEWS = {
    // Rice fields, farmhouses and palms, on the way south
    fields: ({ rect, oval, line, each }) => rect(0, 200, 800, 340, "#c4e6f5") + `<path d="M0 372q120-70 260-26t250-34q150-30 290 60v70H0z" fill="#9cc3b4"/>` + rect(0, 404, 800, 136, "#86bf5c")
      + each(4, i => `<path d="M${i * 200} 424h176l24 40H${i * 200 - 16}z" fill="${["#a9d86a", "#cfe07a", "#93cf62", "#b8dc70"][i]}"/>` + line(`M${i * 200 + 10} 436h160M${i * 200} 450h180`, "#6fa548", 2)) + rect(0, 466, 800, 8, "#7fb8cf")
      + rect(330, 376, 84, 40, "#f0e6d2") + `<path d="M318 378l54-28 54 28z" fill="#b5553b"/>` + rect(364, 390, 16, 26, "#7a5a44") + [120, 156, 610].map(x => line(`M${x} 424q4-34 2-62`, "#8b6a48", 6) + line(`M${x + 2} 362q-18-12-28 4M${x + 2} 362q18-12 28 4M${x + 2} 362q-8-18-20-16M${x + 2} 362q8-18 20-16`, "#4d8a4a", 6)).join("") + oval(520, 414, 26, 16, "#5f9b52") + oval(700, 412, 32, 18, "#5f9b52"),
    // Towns with their lights coming on, on the way north
    evening: ({ rect, each }) => rect(0, 200, 800, 120, "#f2a978") + rect(0, 290, 800, 60, "#f7c48c") + rect(0, 340, 800, 200, "#fbdca6") + `<circle cx="250" cy="352" r="30" fill="#fff0c4"/><path d="M0 384q110-96 240-30t230-46q170-56 330 76v60H0z" fill="#8a7396"/><path d="M0 420q200-50 400-14t400 14v120H0z" fill="#5c6f68"/>`
      + each(9, i => { const h = [70, 104, 58, 88, 120, 64, 96, 74, 52][i], x = 14 + i * 88; return rect(x, 446 - h, 62, h + 94, ["#6b5f78", "#7a6a72", "#5f6480"][i % 3]) + each(6, j => rect(x + 9 + (j % 2) * 26, 456 - h + Math.floor(j / 2) * 24, 16, 12, (i + j) % 3 ? "#ffd982" : "#4d4a62")); }),
    // Apartment blocks beside the raised line, coming into the city
    city: ({ rect, each }) => rect(0, 200, 800, 340, "#cfe9f4") + `<path d="M0 400q100-110 230-50t250-40q130-30 320 90v60H0z" fill="#a9cfae"/>`
      + each(6, i => { const h = [120, 84, 150, 100, 136, 92][i], x = 10 + i * 132; return rect(x, 470 - h, 96, h + 70, ["#e9ded0", "#d3dbe0", "#e3cfc0", "#dfe5e8", "#ece4cc", "#cfd6d2"][i]) + rect(x - 4, 464 - h, 104, 8, "#8d989e") + each(9, j => rect(x + 11 + (j % 3) * 27, 484 - h + Math.floor(j / 3) * 28, 19, 16, "#7fa9bf")); })
      + rect(0, 482, 800, 14, "#b9bfc2") + rect(0, 496, 800, 44, "#8f989d"),
    // Hills, then the hangars and the control tower
    airport: ({ rect, oval, line, each }) => rect(0, 200, 800, 340, "#bfe2f3") + `<path d="M0 404q140-100 290-36t260-20q120-20 250 56v60H0z" fill="#8fbf93"/>` + rect(0, 416, 800, 124, "#a5cf82")
      + `<path d="M60 432v-34q58-44 116 0v34z" fill="#dfe5e8"/><path d="M196 432v-34q58-44 116 0v34z" fill="#cfd8dd"/>` + rect(88, 404, 60, 28, "#6d8796") + rect(224, 404, 60, 28, "#6d8796") + rect(404, 330, 16, 102, "#e9ecee") + `<path d="M388 306h48l-8 26h-32z" fill="#4f7f99"/>` + rect(386, 300, 52, 7, "#d9642c")
      + `<path d="M560 408h150q26 2 34 12-10 8-34 8H574z" fill="#fff" stroke="#8d989e" stroke-width="2"/><path d="M566 410l-22-34h20l26 34zM636 420l-34 22h20l46-22z" fill="#7a5aa8"/>` + each(6, i => `<circle cx="${610 + i * 18}" cy="415" r="3" fill="#5b7f95"/>`) + rect(0, 446, 800, 10, "#8f989d") + line("M20 451h760", "#fff", 2, 'stroke-dasharray="30 24"') + oval(500, 430, 30, 14, "#5f9b52"),
    // The Red Line is underground between Taipei Station and Shuanglian
    tunnel: ({ rect, line, each }) => rect(0, 200, 800, 340, "#23262e") + each(5, i => rect(i * 160, 200, 8, 340, "#30343e")) + line("M0 300H800M0 312H800", "#4a4f5b", 5) + line("M0 430H800", "#3b404b", 9) + each(2, i => rect(110 + i * 400, 256, 62, 12, "#ffeeb8", 'rx="6"') + rect(96 + i * 400, 250, 90, 24, "#ffeeb8", 'rx="12" opacity=".18"')),
    tunnelBack: ({ rect, line, each }) => rect(0, 200, 800, 340, "#1f242b") + each(4, i => `<path d="M${i * 200} 540V260q0-50 40-50h120q40 0 40 50v280h-10V264q0-42-34-42H44q-34 0-34 42v276z" fill="#353b45"/>`) + line("M0 392H800M0 404H800M0 416H800", "#474d58", 4) + each(4, i => rect(92 + i * 200, 330, 16, 34, i % 2 ? "#7fd0a0" : "#fff3c9", 'rx="5"')),
  };
  // How far each view is raised, to fill the windows.
  const RAISED = { fields: 72, evening: 34, city: 48, airport: 62 };
  const outside = (t, view) => `<g id="outside" transform="translate(-800 0)">${t.each(5, k => `<g transform="translate(${k * 800} ${-(RAISED[view] || 0)})">${VIEWS[view](t)}</g>`)}</g>`;

  // ---- The parts every carriage shares
  const doorway = plan => [plan.door - 74, 236, 148, 304];
  const gate = door => [door - 74, 440, door + 74, 540]; // the closed doors
  const round = ([x, y, w, h], r) => `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`;
  // The platform: a tiled wall with lights and posters, benches, and the yellow line along its edge
  const platform = ({ rect, each }, [wall, tile, stripe]) => `<g id="platform">` + rect(0, 180, 2640, 360, wall) + rect(0, 180, 2640, 34, tile) + each(33, i => rect(i * 80, 214, 3, 226, tile)) + rect(0, 330, 2640, 14, stripe) + each(9, i => rect(130 + i * 300, 190, 150, 12, "#fffdf0", 'rx="6"') + rect(60 + i * 300, 236, 70, 84, ["#5b9ac2", "#d9833f", "#6f9b46"][i % 3], 'rx="5" stroke="#fff" stroke-width="5"') + rect(196 + i * 300, 400, 96, 12, "#8b5a3c") + rect(206 + i * 300, 412, 8, 28, "#6d4a2f") + rect(274 + i * 300, 412, 8, 28, "#6d4a2f")) + rect(0, 440, 2640, 100, "#c9c2ae") + rect(0, 462, 2640, 10, "#f0c419") + "</g>";
  // The back wall, with holes for the windows and the door, the ceiling and the floor. Whatever is past the ends is another carriage.
  // The aisle ends at AISLE, close to the far seats, and the near ones stand in front of it, on NEAR. They hide the feet of whoever walks past.
  const AISLE = 786, NEAR = 826, EDGE = 850;
  function shell(t, plan, { wall, frame, radius, floor, speck, skirting, stops }) {
    const { rect, each, solids } = t, door = doorway(plan), [left, right] = plan.ends, front = EDGE;
    solids.push([0, 440, door[0], 540], [door[0] + door[2], 440, 2640, 540], [0, AISLE, 2640, 1400], [0, 440, left, 1400], [right, 440, 2640, 1400]);
    return outside(t, plan.view) + platform(t, stops)
      + `<path fill-rule="evenodd" fill="${wall}" d="M0 150H2640V540H0z${plan.windows.map(hole => round(hole, radius)).join("")}M${door[0]} 236v304h148v-304z"/>`
      + plan.windows.map(([x, y, w, h]) => `<path d="${round([x, y, w, h], radius)}" fill="none" stroke="${frame}" stroke-width="7"/><path d="M${x + 18} ${y + h - 14}L${x + 54} ${y + 12}h20L${x + 38} ${y + h - 14}z" fill="#fff" opacity=".2"/>`).join("")
      + rect(0, 520, 2640, 20, skirting) + rect(0, 0, 2640, 150, "#e8ebec") + each(6, i => rect(20 + i * 450, 84, 400, 18, "#fffef4", 'rx="9"')) + rect(0, 540, 2640, front - 540, floor) + rect(0, 540, 2640, 12, "#2b213622")
      + (speck ? each(110, i => rect((i * 397) % 2640, 560 + (i * 151) % (front - 574), 5, 3, speck[i % speck.length])) : each(12, i => rect(i * 220, 552, 2, front - 552, "#2b213612")))
      + rect(0, front, 2640, 24, STEEL) + rect(0, front + 24, 2640, 1376 - front, "#26242f")
      + rect(0, 0, left, front, "#1b122666") + rect(right, 0, 2640 - right, front, "#1b122666") + [left - 18, right].map(x => rect(x, 150, 18, front - 150, "#8d989e") + rect(x + 6, 150, 5, front - 150, "#c4ccd0")).join("");
  }
  // Two leaves that slide apart while the train stands at a station.
  function doors(t, who, plan, { leaf: colour, pane, edge }) {
    const { rect, put } = t, [x, y, w, h] = doorway(plan), half = w / 2;
    const leaf = (left, side) => `<g class="leaf ${side}">${rect(left, y, half, h, colour, `stroke="${DARK}" stroke-width="3"`)}${rect(left + 14, y + 24, half - 28, h * .52, pane, 'rx="13" stroke="#59636a" stroke-width="4"')}${rect(side === "left" ? left + half - 7 : left + 1, y + 2, 6, h - 4, edge)}</g>`;
    put(541, `<g role="button" tabindex="0" data-person="${who}" aria-label="Wait at the doors">${leaf(x, "left")}${leaf(x + half, "right")}<rect class="halo" x="${x - 8}" y="${y - 6}" width="${w + 16}" height="${h + 12}" rx="10"/></g>`);
  }
  // Someone on a seat, with their feet on the floor: from the front, or from the side facing right (turn it round for left).
  const facing = (t, x, look) => t.sitter(x, 578, look, "front");
  const sideways = (t, look) => t.sitter(0, -6, look, "side");
  const turned = (x, y, way, drawing, size = 1) => `<g transform="translate(${x} ${y}) scale(${way * size} ${size})">${drawing}</g>`;
  const person = (who, label, drawing) => `<g role="button" tabindex="0" data-person="${who}" aria-label="${label}">${drawing}</g>`;
  const suitcase = ({ rect }, x, base, h, colour) => rect(x - 16, base - h, 32, h - 5, colour, `rx="5" stroke="${DARK}" stroke-width="2"`) + rect(x - 9, base - h + 9, 3, h - 22, "#ffffff55") + rect(x + 6, base - h + 9, 3, h - 22, "#ffffff55") + rect(x - 8, base - h - 12, 3, 12, "#59636a") + rect(x + 5, base - h - 12, 3, 12, "#59636a") + rect(x - 8, base - h - 14, 16, 4, "#59636a") + rect(x - 13, base - 5, 7, 5, DARK) + rect(x + 6, base - 5, 7, 5, DARK);
  const MINE = "#f0b429";
  function rack(t, cx, cases, wrap = drawing => drawing) {
    const { rect, solid, put } = t;
    solid(cx, 584, 120, 44);
    put(584, wrap(rect(cx - 60, 440, 120, 144, "#dfe3e5", 'rx="8"') + rect(cx - 52, 448, 104, 128, "#b9c0c4", 'rx="5"') + cases.map(([dx, base, h, colour]) => suitcase(t, cx + dx, base, h, colour)).join("") + rect(cx - 56, 504, 112, 6, STEEL) + rect(cx - 60, 436, 6, 148, STEEL) + rect(cx + 54, 436, 6, 148, STEEL)));
  }

  // ---- The high-speed rail: a 700T standard carriage. `way` is 1 for a train going right and -1 for one going left, and
  // everyone faces the way it goes.
  const FABRICS = {
    // Teal with scattered pale patches
    teal: { main: "#1f8a93", dark: "#146a73", marks: t => t.each(9, i => `<path d="M${[-42, -34, -40, -31, -38, -29, -36, -24, -32][i]} ${-124 + i * 11}l7-3 3 6-6 4z" fill="${i % 2 ? "#b9c9b0" : "#4db1b5"}"/>`) + t.each(6, i => `<path d="M${-34 + i * 10} ${i % 2 ? -30 : -34}l6-2 2 5-5 3z" fill="${i % 2 ? "#4db1b5" : "#b9c9b0"}"/>`) },
    // Blue with rows of blocks
    blocks: { main: "#2d6f9e", dark: "#1f4f78", marks: t => t.each(8, i => t.rect(-43 + i * 2, -120 + i * 11, 10, 6, ["#59b0c4", "#7a8796", "#1f4f78"][i % 3]) + t.rect(-31 + i * 2, -120 + i * 11, 8, 6, ["#7a8796", "#1f4f78", "#59b0c4"][i % 3])) + t.each(6, i => t.rect(-36 + i * 10, -34, 8, 5, ["#59b0c4", "#7a8796", "#1f4f78"][i % 3]) + t.rect(-34 + i * 10, -27, 8, 5, ["#1f4f78", "#59b0c4", "#7a8796"][i % 3])) },
    // On the plane (plane.js): navy, with yellow stitching
    navy: { main: "#2f3d63", dark: "#1b2440", marks: t => t.each(8, i => t.rect(-42 + i * 2.2, -122 + i * 11, 12, 2, "#f0c419")) + t.each(5, i => t.rect(-34 + i * 11, -34, 7, 2, "#f0c419")) },
    // Business class: plum, with a fine weave
    plum: { main: "#8f3f7d", dark: "#5f2857", marks: t => t.each(10, i => t.rect(-42 + i * 1.8, -122 + i * 9, 15, 2, "#b0689f")) + t.each(5, i => t.rect(-34 + i * 11, -34, 7, 2, "#b0689f")) },
  };
  function chair(t, fabric, inside = "") {
    const { rect, oval } = t, { main, dark, marks } = FABRICS[fabric];
    return oval(0, 0, 48, 8, "#2b213630") + rect(-24, -20, 26, 20, "#565e63", 'rx="3"') + rect(-38, -24, 62, 7, "#7d868b", 'rx="3"')
      + `<path d="M-52-138q0-10 10-10h12q9 0 10 9L-12-34h-26z" fill="${main}" stroke="${dark}" stroke-width="2"/>` + rect(-40, -40, 70, 18, main, `rx="8" stroke="${dark}" stroke-width="2"`) + marks(t)
      + `<path d="M-53-138q0-12 11-12h12q10 0 11 11l3 24h-34z" fill="#f4f3ee" stroke="#d3d2ca" stroke-width="1.5"/>` + inside + rect(-28, -66, 48, 8, "#8b9296", 'rx="4"') + rect(-26, -60, 7, 24, "#747c81");
  }
  function fast(plan) {
    const numbers = Object.keys(plan.seats).map(Number);
    return {
      ...plan, gate: gate(plan.door),
      paint(t) {
        const { rect, oval, line, each, put, solids, stand, traveller, here, trip, person: looks } = t;
        solids.push([...plan.rows]);
        put(592, numbers.map(number => {
          const x = plan.seats[number], who = number === 7 ? "mate" : `seat${number}`, talks = here().includes(who), mine = trip.mine && number === trip.seat;
          const look = talks ? !mine && looks(who) : plan.others[number] && traveller(...plan.others[number]);
          if (!look && !talks) t.sit(x, 586, { base: 592, view: "side", way: plan.way, from: [x, 640] });
          const drawing = turned(x, 592, plan.way, chair(t, plan.fabric, (look ? sideways(t, look) : "") + (mine ? `<path d="M-24-34v-12q2-10 14-10h20q12 0 14 10v12z" fill="#2f9e8f"/><path d="M-14-55q14 12 28 0M0-50v16" fill="none" stroke="#1f7a6e" stroke-width="3"/>` : "")));
          return talks ? person(who, `Seat ${number}`, `<rect class="halo" x="${x - 56}" y="438" width="112" height="156" rx="14"/>${drawing}`) : drawing;
        }).join(""));
        if (plan.rack) rack(t, plan.rack, [[-30, 500, 44, "#c8372b"], [16, 500, 38, "#33587a"], [-22, 576, 58, "#4d5560"], [24, 576, 50, "#d9a441"]]);
        // The near row, across the aisle
        plan.near.filter(x => !plan.trolley || Math.abs(x - plan.trolley) > 70).forEach(x => t.sit(x, NEAR - 6, { base: NEAR, view: "side", way: plan.way, from: [x, 768] }));
        put(NEAR, plan.near.map(x => turned(x, NEAR, plan.way, chair(t, plan.fabric), 1.04)).join(""));
        // The trolley
        const cx = plan.trolley;
        if (cx) solids.push([cx - 56, 734, cx + 54, 768]);
        if (cx) put(768, turned(cx, 768, plan.way, oval(0, -2, 64, 9, "#2b213630") + rect(-54, -92, 108, 82, "#c9d0d4", `rx="6" stroke="${DARK}" stroke-width="3"`) + rect(-54, -60, 108, 8, "#d9641e") + each(3, i => rect(-46 + i * 33, -110, 28, 18, i % 2 ? "#c8372b" : "#8b5a3c", 'rx="3"')) + [-38, 38].map(x => `<circle cx="${x}" cy="-6" r="7" fill="#26242a"/>`).join("") + line("M-54-78h-16v-16", "#8d989e", 5)));
        doors(t, "hsrDoor", plan, { leaf: "#e3e6e6", pane: "#a9d3e2", edge: "#8d989e" });
        here().filter(who => ["crew", "cart", "chief", "folk"].includes(who)).forEach(who => stand(who));
        // Suitcases across the aisle, until their owner moves them
        if (plan.block) {
          const moved = trip.past?.[trip.car], places = moved ? [[-70, 622], [-34, 626], [70, 622]] : [[36, 652], [40, 730], [-16, 780]];
          if (!moved) solids.push([plan.block - 50, 592, plan.block + 50, 900]);
          places.forEach(([dx, base], i) => put(base, oval(plan.block + dx, base, 26, 6, "#2b213630") + suitcase(t, plan.block + dx, base, [66, 74, 62][i], ["#c8372b", "#33587a", "#6f9b46"][i])));
        }
        if (plan.machine) { solids.push([plan.machine - 62, 440, plan.machine + 62, 592]); put(591, rect(plan.machine - 60, 404, 120, 184, "#d6dbdd", `rx="6" stroke="${DARK}" stroke-width="3"`) + rect(plan.machine - 50, 416, 76, 116, "#23303a", 'rx="4"') + each(12, i => rect(plan.machine - 44 + (i % 4) * 17, 424 + Math.floor(i / 4) * 36, 12, 24, ["#4db1b5", "#d9833f", "#c8372b", "#6f9b46", "#f0c419"][i % 5], 'rx="3"')) + rect(plan.machine + 34, 430, 16, 26, "#8fe3a0") + rect(plan.machine - 46, 544, 68, 24, "#59636a", 'rx="4"')); }
        const [from, to] = [plan.rows[0], plan.rows[2]];
        // The luggage shelf with its coloured rail, bags, and a number under each window
        const shelf = rect(from, 196, to - from, 24, "#f7f8f7") + rect(from, 214, to - from, 10, plan.rail) + each(6, i => { const x = from + 90 + i * (to - from - 180) / 5.4; return rect(x, 166, 66, 32, ["#4d5560", "#a5473c", "#33587a", "#c9a45c", "#5f7a55", "#6b4c7a"][i], 'rx="6"') + rect(x + 24, 159, 18, 9, "none", 'stroke="#3b4148" stroke-width="3" rx="4"'); });
        const plates = numbers.map(number => rect(plan.seats[number] - 24, 399, 48, 36, "#4a5459", 'rx="8"') + `<text x="${plan.seats[number]}" y="426" font-size="26" font-weight="800" fill="#fff" text-anchor="middle">${number}</text>`).join("");
        // The carriage's number by its doors, clear of them when they slide open, and the way on to the next one
        const far = plan.way > 0 ? plan.ends[1] : plan.ends[0], sign = (x, text, colour) => rect(x - 37, 264, 74, 38, colour, 'rx="8"') + `<text x="${x}" y="291" font-size="21" font-weight="800" fill="#fff" text-anchor="middle">${text}</text>`;
        const signs = sign(plan.door + plan.way * 180, `Car ${plan.car}`, "#4a5459") + (trip.dispute === "fetch" && plan.car < 6 ? rect(plan.way > 0 ? far - 96 : far, 742, 96, 60, "#3f9e6b", 'opacity=".35"') + line(`M${far - plan.way * 92} 772h${plan.way * 56}m${-plan.way * 22}-18l${plan.way * 22} 18l${-plan.way * 22} 18`, "#d9f5e4", 8, 'stroke-linecap="round" stroke-linejoin="round"') : "");
        return shell(t, { ...plan, windows: numbers.map(number => [plan.seats[number] - 58, 250, 116, 138]) }, { wall: "#efede6", frame: "#cfd2cf", radius: 30, floor: plan.floor, speck: plan.speck, skirting: "#c9c8c0", stops: ["#e6e8e6", "#cfd4d3", "#e07a2c"] }) + shelf + plates + signs;
      },
    };
  }

  // The visible doors are on the left when travelling right. Both Airport MRT rides use the right side.
  // `benches` are along the wall: [middle, places, the priority places, who sits where]. `pairs` face along the train: [x, way, who].
  const STYLES = {
    // The Airport MRT's express: high-backed purple pairs, and a screen with the flights
    express: { wall: "#f1f0ea", frame: "#3d444a", radius: 22, floor: "#dcdfdf", skirting: "#c3c7c8", stops: ["#e9e6ee", "#d3cde0", "#7a5aa8"], doors: { leaf: "#dfe2e2", pane: "#a9d3e2", edge: "#e3b51f" } },
    // The Airport MRT's commuter train: lilac benches, white screens by the doors, and poles that split into a ring
    commuter: { wall: "#f3f1ea", frame: "#c5c9cb", radius: 18, floor: "#d6d6d0", skirting: "#bfc3c2", stops: ["#dfe4ea", "#c3ccd8", "#3f6fb0"], doors: { leaf: "#d3d7d8", pane: "#a9d3e2", edge: "#e3b51f" } },
    // The Red Line: cream walls, moulded aqua seats, navy priority seats, and steel doors
    // The Blue Line's older trains: pale grey walls, deep blue seats, and maroon priority ones
    blue: { wall: "#eceff0", frame: "#c3cace", radius: 20, floor: "#d5d9db", skirting: "#8d979c", stops: ["#e3e8ea", "#c2ccd1", "#1f6fb5"], doors: { leaf: "#b4bcc0", pane: "#7f98a3", edge: "#33393d" } },
    red: { wall: "#f3ecce", frame: "#d9d0ac", radius: 20, floor: "#ece8d8", skirting: "#a3a7a5", stops: ["#e9e4d6", "#cfc8b6", "#d0202e"], doors: { leaf: "#a9b0b3", pane: "#7f98a3", edge: "#33393d" } },
  };
  // A pole, which on the commuter train splits into a ring
  const pole = ({ rect, oval }, x, ring) => oval(x, 720, 14, 5, "#2b213633") + rect(x - 4, 150, 8, 570, STEEL) + rect(x - 3, 150, 3, 570, "#eef1f2") + (ring ? `<ellipse cx="${x}" cy="500" rx="26" ry="104" fill="none" stroke="${STEEL}" stroke-width="7"/><ellipse cx="${x - 1}" cy="500" rx="26" ry="104" fill="none" stroke="#eef1f2" stroke-width="2"/>` : "");
  function pairSeat(t, kind, priority, inside) {
    const { rect, oval } = t;
    if (kind === "express") {
      const main = priority ? "#43307f" : "#7657b5";
      return oval(0, 0, 48, 8, "#2b213626") + rect(-26, -22, 12, 22, "#eceff0") + rect(4, -22, 8, 22, "#eceff0") + `<path d="M-52-130q0-16 14-16 12 0 14 14l10 98h-28z" fill="${main}" stroke="#38286b" stroke-width="2"/>` + rect(-40, -40, 70, 18, main, 'rx="8" stroke="#38286b" stroke-width="2"') + t.each(6, i => rect(-40 + i * 4, -104 + i * 12, 3, 3, "#d9c36a")) + t.each(5, i => rect(-28 + i * 12, -33, 3, 3, "#d9c36a")) + `<path d="M-50-134q2-14 12-14 12 0 14 14l2 16h-28z" fill="#f4f3ee" stroke="#d3d2ca"/>` + inside + rect(-28, -66, 46, 9, "#eceff0", 'rx="4" stroke="#b9c0c4" stroke-width="1.5"') + rect(-26, -58, 7, 22, "#d3d8da");
    }
    const [main, shine, edge] = priority ? ["#22356a", "#4d63a3", "#17254d"] : ["#2fb9c4", "#8fe3e8", "#1c8d98"];
    return oval(0, 0, 48, 8, "#2b213626") + rect(-36, -24, 54, 24, "#efe7c6") + rect(-36, -6, 54, 6, STEEL) + `<path d="M-44-104q0-10 9-10 9 0 11 9l8 64h38q9 0 9 8t-9 9h-52q-9 0-10-8z" fill="${main}" stroke="${edge}" stroke-width="2"/><path d="M-36-104l9 72" stroke="${shine}" stroke-width="4" stroke-linecap="round"/>` + inside;
  }
  function metro(plan) {
    const style = STYLES[plan.kind], red = ["red", "blue"].includes(plan.kind), blue = plan.kind === "blue"; // both are Taipei Metro
    return {
      ...plan, gate: gate(plan.door),
      paint(t) {
        const { ruby, rect, oval, line, each, put, solid, stand, traveller, here, trip, person: looks } = t;
        const elder = drawing => trip.seated ? person("elder", "Talk to the old lady", drawing) : "";
        (plan.benches || []).forEach(([cx, places, priority, people]) => {
          const width = places * 92, left = cx - width / 2;
          solid(cx, 584, width, 44);
          for (let i = 0; i < places; i++) if (!people.some(([taken]) => taken === i) && plan.elder?.seat !== left + 46 + i * 92) t.sit(left + 46 + i * 92, 578, { base: 584, from: [left + 46 + i * 92, 636] });
          const seats = each(places, i => {
            const x = left + 4 + i * 92, special = priority.includes(i);
            if (!red) return `<path d="M${x} 560v-92q0-14 14-14h56q14 0 14 14v92z" fill="${special ? "#5a3f9a" : "#a98ad0"}" stroke="#6d4fa3" stroke-width="2"/>` + rect(x + 16, 460, 52, 20, special ? "#7a5fb8" : "#c9b3e6", 'rx="9"') + `<path d="M${x} 534h84l4 26q0 8-8 8H${x + 4}q-8 0-8-8z" fill="${special ? "#4a3285" : "#9272c0"}"/>`;
            const [main, shine, dark] = blue ? special ? ["#8a2f45", "#c4677c", "#5f1d2e"] : ["#2b5fa8", "#7fa9dc", "#1b4279"] : special ? ["#22356a", "#4d63a3", "#17254d"] : ["#2fb9c4", "#8fe3e8", "#1c8d98"];
            return `<path d="M${x} 560v-78q0-12 12-12h60q12 0 12 12v78z" fill="${main}" stroke="${dark}" stroke-width="2"/><path d="M${x + 12} 482q30-8 58 0" fill="none" stroke="${shine}" stroke-width="5" stroke-linecap="round"/><path d="M${x} 532h84l4 24q0 8-8 8H${x + 4}q-8 0-8-8z" fill="${main}" stroke="${dark}" stroke-width="2"/>`;
          });
          const screens = red ? [left - 8, left + width + 8].map(x => rect(x - 3, 150, 6, 434, STEEL)).join("") : [left - 16, left + width + 4].map(x => rect(x, 408, 12, 176, "#fbfaf6", 'rx="6" stroke="#c5c9cb" stroke-width="2"')).join("");
          put(584, oval(cx, 584, width / 2 + 8, 9, "#2b213626") + rect(left + 8, 562, width - 16, 20, red ? "#efe7c6" : "#e3e3dd") + (red ? rect(left + 8, 576, width - 16, 6, STEEL) : "") + seats + people.map(([i, ...look]) => facing(t, left + 46 + i * 92, traveller(...look))).join("") + (plan.elder && Math.abs(plan.elder.seat - cx) < width / 2 ? elder(facing(t, plan.elder.seat, looks("elder"))) : "") + screens);
        });
        (plan.pairs || []).forEach(([x, way, look, priority]) => {
          solid(x, 584, 104, 44);
          if (!look) t.sit(x, 578, { base: 584, view: "side", way, from: [x, 636] });
          put(584, turned(x, 584, way, pairSeat(t, plan.kind, priority, look ? sideways(t, traveller(...look)) : "")));
        });
        // The near side, across the aisle: the same pairs, or the backs of the benches with a few heads over them
        // An empty one can be sat on. On a bench you sit with your back to us, behind its back.
        const nearPairs = (plan.pairs || []).filter(([x]) => plan.kind === "express" || Math.abs(x - plan.door) > 150), taken = i => i % 3 === 1;
        nearPairs.forEach(([x, way], i) => { if (!taken(i)) t.sit(x, NEAR - 6, { base: NEAR, view: "side", way, from: [x, 768] }); });
        (plan.benches || []).forEach(([cx, places], b) => { for (let i = 0; i < places; i++) if (!taken(i + b)) t.sit(cx - places * 46 + 46 + i * 92, NEAR - 6, { base: NEAR - 1, view: "back", from: [cx - places * 46 + 46 + i * 92, 768] }); });
        put(NEAR, nearPairs.map(([x, way, , priority], i) => turned(x, NEAR, way, pairSeat(t, plan.kind, priority, taken(i) ? sideways(t, traveller(...[["#7a8fb0", "#5b3a29"], ["#c65d7b", "#2b2136"]][i % 2])) : ""), 1.04)).join("")
          + (plan.benches || []).map(([cx, places, priority], b) => each(places, i => { const x = cx - places * 46 + 4 + i * 92, special = priority.includes(i), main = blue ? special ? "#7a2a3d" : "#285897" : red ? special ? "#1d2d5a" : "#28a3ad" : special ? "#4a3285" : "#9272c0"; return (taken(i + b) ? t.seated(x + 42, NEAR - 6, traveller(...[["#6f7d8a", "#2b2136"], ["#d9833f", "#b9b9c3"], ["#4d8a5a", "#5b3a29"]][(i + b * 2) % 3]), "back") : "") + `<path d="M${x} ${NEAR}v-82q0-14 14-14h56q14 0 14 14v82z" fill="${main}" stroke="${blue ? "#1b4279" : red ? "#17626b" : "#5f4394"}" stroke-width="2"/>` + rect(x + 10, NEAR - 84, 64, 7, "#ffffff33", 'rx="3"'); }) + rect(cx - places * 46 - 4, NEAR - 12, places * 92 + 8, 12, red ? STEEL : "#c5c9cb")).join(""));
        if (plan.rack) {
          // The player's own yellow suitcase waits on the floor until it is lifted onto the top shelf.
          const cases = [[20, 500, 40, "#33587a"], [-26, 576, 58, "#c8372b"], [22, 576, 50, "#4d5560"], ...(trip.stowed ? [[-28, 500, 48, MINE]] : [])], x = plan.rack;
          rack(t, x, cases, drawing => trip.stowed || !here().includes("rack") ? drawing : person("rack", "Lift your suitcase onto the rack", `<rect class="halo" x="${x - 68}" y="424" width="136" height="190" rx="12"/>${drawing}${oval(x - 6, 612, 28, 6, "#2b213630")}${suitcase(t, x - 6, 612, 62, MINE)}`));
        }
        for (const x of plan.poles) { solid(x, 720, 14, 10); put(720, pole(t, x, plan.kind === "commuter")); }
        for (const [x, y, colour] of plan.luggage || []) { solid(x, y, 40, 14); put(y, oval(x, y, 24, 6, "#2b213630") + suitcase(t, x, y, 66, colour)); }
        doors(t, "mrtDoor", plan, style.doors);
        here().filter(who => !["mrtDoor", "rack"].includes(who) && !(who === "elder" && trip.seated)).forEach(who => stand(who));
        // Straps on a steel rail: rings on the Red Line, triangles on the Airport MRT
        const clear = x => Math.abs(x - plan.door) > 130;
        const straps = plan.kind === "express" ? "" : rect(plan.ends[0], 164, plan.ends[1] - plan.ends[0], 6, STEEL) + each(24, i => { const x = plan.ends[0] + 40 + i * 74; return clear(x) && x < plan.ends[1] - 20 ? line(`M${x} 168v24`, red ? "#8b7a52" : "#8d989e", 5) + (red ? `<circle cx="${x}" cy="205" r="13" fill="none" stroke="#fbfaf3" stroke-width="6"/><circle cx="${x}" cy="205" r="16.500" fill="none" stroke="#c9c3a6" stroke-width="1"/>` : `<path d="M${x} 190l14 25h-28z" fill="none" stroke="#fbfaf6" stroke-width="6" stroke-linejoin="round"/><path d="M${x} 185l19 33h-38z" fill="none" stroke="#c5c9cb" stroke-width="1"/>`) : ""; });
        const posters = plan.posters.map(([x, colour], i) => rect(x, 262, 66, 92, "#fff", 'rx="4" stroke="#b9bfc1" stroke-width="2"') + rect(x + 5, 267, 56, 52, colour) + rect(x + 10, 326, 46, 5, "#8d989e") + rect(x + 10, 337, i % 2 ? 30 : 38, 5, "#c4ccd0")).join("");
        const over = red
          // The sign over the doors, with the next stop in lights
          ? rect(plan.door - 144, 158, 288, 70, "#26242a", 'rx="6" stroke="#a3a7a5" stroke-width="4"') + ruby(plan.sign[0], plan.door - 66, 211, 25, { fill: blue ? "#7fc4ff" : "#ff5f7a", room: 124 }) + `<text x="${plan.door + 70}" y="209" font-size="18" font-weight="700" fill="${blue ? "#7fc4ff" : "#ff5f7a"}" text-anchor="middle">${plan.sign[1]}</text>` + rect(plan.door + 90, 420, 30, 30, "#e8762c", 'rx="6"') + `<circle cx="${plan.door + 105}" cy="435" r="8" fill="none" stroke="#fff" stroke-width="3"/>`
          // The line, with its stops
          : rect(plan.door - 150, 176, 300, 46, "#fff", 'rx="8" stroke="#8d989e" stroke-width="3"') + rect(plan.door - 126, 196, 252, 6, "#7a3f98") + each(7, i => `<circle cx="${plan.door - 124 + i * 41.3}" cy="199" r="8" fill="${i === (plan.kind === "express" ? 6 : 0) ? "#f0c419" : "#fff"}" stroke="#7a3f98" stroke-width="4"/>`);
        const screens = (plan.screens || []).map(x => rect(x + 60, 150, 8, 26, "#8d989e") + rect(x, 174, 128, 66, "#1c2f6b", 'rx="5" stroke="#3b4148" stroke-width="5"') + each(4, i => rect(x + 10, 184 + i * 13, 30, 6, "#ffd95a") + rect(x + 46, 184 + i * 13, 44, 6, "#dfe8ff") + rect(x + 96, 184 + i * 13, 22, 6, i === 2 ? "#ff8a7a" : "#8fe3a0"))).join("");
        return shell(t, plan, style) + posters + straps + over + screens;
      },
    };
  }

  // The Blue Line: long benches with a pole at each end and plenty of old people on the way to Longshan Temple, and three shorter benches on the way back
  const SOUTHBOUND = { kind: "blue", door: 1320, start: { x: 1390, y: 750 }, ends: [420, 2220], view: "tunnel", windows: [[470, 256, 300, 150], [810, 256, 300, 150], [1530, 256, 280, 150], [1850, 256, 290, 150]],
      benches: [[780, 7, [5, 6], [[0, "#7c9a4d", "#b9b9c3"], [3, "#c65d7b", "#2b2136"], [5, "#6f7d8a", "#d9d9e0"]]], [1850, 7, [0, 1], [[0, "#8b5a7a", "#b9b9c3"], [2, "#5b7fb0", "#2b2136"], [5, "#d9833f", "#5b3a29"]]]],
      poles: [1180, 1470], posters: [[1136, "#e0a22e"], [1446, "#5b9ac2"]] };
  const NORTHBOUND = { kind: "blue", door: 760, start: { x: 700, y: 750 }, ends: [420, 2220], view: "tunnelBack", windows: [[460, 256, 180, 150], [930, 256, 260, 150], [1340, 256, 260, 150], [1780, 256, 330, 150]],
      benches: [[1090, 4, [0], [[1, "#4d8a5a", "#5b3a29"]]], [1540, 4, [], [[0, "#46506b", "#b9b9c3"], [3, "#e0a22e", "#2b2136"]]], [1990, 4, [3], [[2, "#a35d8c", "#2b2136"]]]],
      poles: [600, 870, 1315, 1765], posters: [[1212, "#6f9b46"], [1640, "#c65d7b"]] };
  const trips = {
    // Teal seats, by day, with the fields outside
    hsrTainan: fast({ way: 1, car: 3, door: 620, start: { x: 640, y: 760 }, ends: [470, 2360], fabric: "teal", rail: "#2b8c9a", floor: "#77756f", speck: ["#a5a29a", "#5a5853", "#c2beb3"], view: "fields",
      seats: Object.fromEntries([4, 5, 6, 7, 8, 9, 10, 11, 12].map(number => [number, 900 + (number - 4) * 170])), rows: [830, 440, 2320, 592], near: [860, 1030, 1200, 1370, 1540, 1710, 1880, 2050, 2220],
      others: { 4: ["#6f7d8a", "#b9b9c3"], 7: ["#5b8fc4", "#2b2136"], 11: ["#4d8a5a", "#5b3a29"] }, crew: { x: 800, spot: [880, 724] } }),
    // The newer blue seats, in the evening. The doors are at the other end, and a luggage rack stands among the seats.
    hsrTaipei: fast({ way: -1, car: 3, door: 2020, start: { x: 2000, y: 760 }, ends: [110, 2170], fabric: "blocks", rail: "#2f7fa8", floor: "#5d6470", speck: ["#7f8794", "#464c57", "#9aa1ab"], view: "evening",
      seats: Object.fromEntries([4, 5, 6, 7, 8, 9, 10, 11, 12].map(number => [number, 1740 - (number - 4) * 170 - (number > 8 ? 150 : 0)])), rows: [160, 440, 1810, 592], near: [270, 440, 610, 1010, 1180, 1350, 1700], rack: 900,
      others: { 5: ["#6f9b46", "#5b3a29"], 6: ["#c65d7b", "#2b2136"], 8: ["#4d8a5a", "#b9b9c3"], 9: ["#46506b", "#2b2136"], 12: ["#e0a22e", "#5b3a29"] }, trolley: 590, cart: { x: 485, spot: [590, 777] } }),
    // The airport to Taipei Station: the express
    mrtTaipei: metro({ way: -1, kind: "express", door: 1320, start: { x: 1230, y: 750 }, ends: [420, 2220], view: "city", windows: [[450, 256, 236, 150], [716, 256, 236, 150], [982, 256, 220, 150], [1610, 256, 260, 150], [1900, 256, 260, 150]],
      pairs: [[540, -1, ["#5b7fb0", "#2b2136"]], [700, -1, ["#4d8a5a", "#b9b9c3"]], [860, -1], [1010, -1, null, true], [1690, -1, ["#e0a22e", "#5b3a29"]], [1840, -1], [1990, -1, ["#c65d7b", "#2b2136"]], [2140, -1, ["#6f7d8a", "#b9b9c3"]]],
      rack: 1510, poles: [1150], posters: [[1480, "#8a6cc0"]], screens: [1010, 1740] }),
    // Taipei Station to the airport: the commuter train
    mrtAirport: metro({ way: -1, kind: "commuter", door: 760, start: { x: 700, y: 750 }, ends: [420, 2220], view: "airport", windows: [[446, 256, 200, 150], [900, 256, 250, 150], [1190, 256, 250, 150], [1610, 256, 250, 150], [1900, 256, 250, 150]],
      benches: [[1180, 6, [0], [[2, "#33587a", "#2b2136"], [4, "#d9833f", "#5b3a29"], [5, "#6f9b46", "#b9b9c3"]]], [1890, 6, [5], [[0, "#8b5a7a", "#2b2136"], [3, "#5b9ac2", "#5b3a29"], [4, "#c8372b", "#2b2136"]]]],
      poles: [600, 866, 1535], luggage: [[1352, 640, "#c8372b"], [1700, 640, "#4d5560"], [470, 640, "#d9a441"]], posters: [[1480, "#5b9ac2"]], elder: { seat: 1042, stand: 1010, spot: [1090, 744] } }),
    // Taipei Station to Shuanglian: long benches
    redShuanglian: metro({ way: 1, kind: "red", door: 1900, start: { x: 1980, y: 750 }, ends: [420, 2220], view: "tunnel", sign: ["place.shuanglian", "Shuanglian"], windows: [[470, 256, 270, 150], [780, 256, 270, 150], [1262, 256, 200, 150], [1500, 256, 200, 150], [2040, 256, 150, 150]],
      benches: [[800, 6, [0, 1], [[1, "#6f7d8a", "#b9b9c3"], [3, "#d9833f", "#2b2136"], [5, "#4d8a5a", "#5b3a29"]]], [1480, 5, [3, 4], [[0, "#5b7fb0", "#2b2136"], [2, "#a35d8c", "#2b2136"]]]],
      poles: [1160, 1770], posters: [[1090, "#d9833f"], [1168, "#6f9b46"]], rider: { x: 1250, spot: [1330, 744] } }),
    // The Blue Line stops at Ximen on the way. You can get off there or stay in the same carriage, so the two halves of each trip look alike.
    blueXimen: metro({ way: 1, ...SOUTHBOUND, sign: ["place.ximen", "Ximen"] }),
    blueLongshan: metro({ way: 1, ...SOUTHBOUND, sign: ["place.longshan", "Longshan"] }),
    blueBack: metro({ way: 1, ...NORTHBOUND, sign: ["place.ximen", "Ximen"] }),
    blueTaipei: metro({ way: 1, ...NORTHBOUND, sign: ["place.taipeiStation", "Taipei"] }),
    // Shuanglian to Taipei Station: short benches between seats that face each other
    redTaipei: metro({ way: 1, kind: "red", door: 1000, start: { x: 940, y: 750 }, ends: [420, 2220], view: "tunnelBack", sign: ["place.taipeiStation", "Taipei"], windows: [[470, 256, 180, 150], [690, 256, 180, 150], [1216, 256, 250, 150], [1740, 256, 250, 150]],
      benches: [[680, 2, [], [[1, "#c65d7b", "#5b3a29"]]], [1340, 2, [], [[1, "#33587a", "#b9b9c3"]]], [1870, 2, [], [[0, "#6f9b46", "#2b2136"]]]],
      pairs: [[500, 1, ["#46506b", "#2b2136"]], [1180, 1, null, true], [1510, -1, ["#e0a22e", "#2b2136"]], [1700, 1, ["#8b5a7a", "#5b3a29"]], [2050, -1, null, true]],
      poles: [860, 1605], posters: [[1572, "#c65d7b"], [2070, "#5b9ac2"]] }),
  };
  // On the way to Tainan, the three carriages between the player's seat and the conductor: 4 and 5, then 6, which is business class. In 4 and 5
  // someone's suitcases are in the way (`block`). Each has its own seats, passengers and fittings.
  const without = (seats, ...gone) => Object.fromEntries(Object.entries(seats).filter(([number]) => !gone.includes(Number(number))));
  const south = trips.hsrTainan;
  south.cars = [south,
    fast({ ...south, car: 4, seats: without(south.seats, 9), rack: south.seats[9], others: { 4: ["#c65d7b", "#2b2136"], 5: ["#33587a", "#5b3a29"], 7: ["#6f9b46", "#b9b9c3"], 10: ["#e0a22e", "#2b2136"], 12: ["#5b7fb0", "#2b2136"] }, block: 1640 }),
    fast({ ...south, car: 5, seats: without(south.seats, 6, 7), machine: 1325, others: { 4: ["#46506b", "#5b3a29"], 8: ["#a35d8c", "#2b2136"], 9: ["#4d8a5a", "#2b2136"], 11: ["#d9833f", "#b9b9c3"] }, near: south.near.slice(2), block: 1900 }),
    fast({ ...south, car: 6, fabric: "plum", rail: "#8f3f7d", floor: "#33405c", speck: ["#46557a", "#28334b"], seats: without(south.seats, 5, 11), others: { 4: ["#26324f", "#b9b9c3"], 7: ["#6b4c3a", "#2b2136"], 9: ["#7a8796", "#5b3a29"] }, near: south.near.filter((_, i) => i % 2) })];
  const isFast = name => name.startsWith("hsr");
  // The carriage of a trip. Without one, any carriage of the right system will do.
  const carriage = (trip, fastTrain) => trip && trips[trip.name] && isFast(trip.name) === fastTrain ? trips[trip.name].cars?.[trip.car || 0] || trips[trip.name] : trips[fastTrain ? "hsrTainan" : "mrtTaipei"];
  // The rack from close up, for lifting the suitcase. game.js moves #lifted.
  const closeUp = t => { const { rect } = t, big = (x, base, h, colour) => `<g transform="translate(${x} ${base}) scale(1.6)">${suitcase(t, 0, 0, h, colour)}</g>`;
    return rect(0, 0, 360, 330, "#f1f0ea") + rect(0, 262, 360, 68, "#dcdfdf") + rect(0, 254, 360, 8, "#c3c7c8") + rect(136, 26, 208, 266, "#dfe3e5", 'rx="10"') + rect(148, 38, 184, 242, "#b9c0c4", 'rx="6"') + big(292, 160, 52, "#33587a") + big(194, 280, 54, "#c8372b") + big(290, 280, 60, "#4d5560")
      + rect(140, 160, 200, 10, STEEL) + rect(134, 20, 9, 276, STEEL) + rect(337, 20, 9, 276, STEEL) + `<g id="lifted">${big(208, 0, 58, MINE)}</g>`; };
  return { trips, carriage, closeUp, parts: { chair, sideways, turned } };
})();
