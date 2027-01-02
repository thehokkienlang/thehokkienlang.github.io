// The high-speed rail stations in Taipei and Tainan, squeezed to fit. Both have the toilets on the left, someone to ask in the middle and the
// ticket counter on the right. Taipei's lines are where they really are, seen from the south: all are underground, with the Airport MRT to the west
// (B3), the fast trains under the hall (B2) and the Red Line to the east (B4). Tainan's is on a viaduct, so its trains are up on the third floor. It
// is drawn from photographs: a wide ribbed roof, a glass front in dark frames, and white columns that branch like trees.
// game.js passes in its drawing tools as `t`.
const PASAR_HSR = (() => {
  "use strict";
  const LOOKS = {
    taipei: { main: "#7a4327", top: "#dcecf2", arch: "#b9c7cd", wall: "#b98a5c", band: "#5a3422", edge: "#9a8a78", ink: "#3a2417", tint: "#d9c39a", seat: ["#6b4a35", "#8a6248"] },
    tainan: { name: "TAINAN STATION · HIGH-SPEED RAIL", main: "#d9641e", top: "#aab3b7", arch: "#98a2a7", wall: "#eef1f1", band: "#cfd6d8", edge: "#8b959a", ink: "#33404a", tint: "#a9b8bd", seat: ["#59666e", "#75838b"], board: ["TAIPEI", "TAICHUNG", "NANGANG", "TAIPEI"] },
  };
  // people: who stands behind the ticket counter and the desk, and who runs each escalator. `metros` is for Taipei, which has two.
  function paint(t, look, { clerk, guide, metros, taxi, travellers }) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, person, stand, sign, seated, taxiStand, helped } = t;
    const { main } = look, front = taxi ? 1108 : 1290; // where the hall ends
    // Toilets
    solids.push([75, 440, 335, 540]);
    put(540, rect(85, 250, 240, 290, "#e6e0d6") + [145, 265].map((x, i) => rect(x - 44, 300, 88, 240, i ? "#c65d7b" : "#3b78b5") + `<circle cx="${x}" cy="356" r="13" fill="#fff"/><path d="${i ? `M${x} 374l24 52h-48z` : `M${x - 17} 374h34v52h-34z`}" fill="#fff"/>`).join("") + sign("toilet", 205, 176, { colour: "#3b5f8a", width: 220, height: 74 }));

    // The escalators to the trains
    const escalator = (cx, who, label, id, colour, up, way) => {
      PASAR_ESCALATOR.draw(t, { who, label, cx, up, way, shell: look.edge, tall: 272,
        // Tainan's platform is upstairs, in the open air, with a train standing at it
        upstairs: (x, top, wide) => rect(x, top - 272, wide, 272, "#bfe0f0") + oval(x + 90, top - 196, 54, 13, "#fff", 'opacity=".85"') + rect(x, top - 272, wide, 34, "#59636a") + rect(x, top - 240, wide, 8, "#8d979d") + rect(x, top - 78, wide, 78, "#9cc3a4")
          + rect(x, top - 132, wide, 104, "#f7f6f1") + rect(x, top - 132, wide, 5, "#fff") + rect(x, top - 62, wide, 18, "#e8601c") + rect(x, top - 44, wide, 7, "#26242a") + each(6, i => rect(x + 14 + i * 40, top - 110, 27, 34, "#9cc6d6", 'rx="8" stroke="#59636a" stroke-width="2"')) + rect(x, top - 28, wide, 28, "#c9cfd2") + rect(x, top - 20, wide, 7, "#f0c419") });
      put(540, sign(id, PASAR_ESCALATOR.middle(who), metros ? 306 : 176, { colour, rail: up ? "up" : "down", width: 250, height: 74 }));
    };
    if (metros) { // each line has its own way in
      escalator(880, "toAirportMrt", "Go down to the Airport MRT", "airportMrt", "#743691", false, -1);
      escalator(1010, "platTaipei", "Go down to the HSR", "hsr", "#bd4800", false, 1);
      escalator(2150, "toRedLine", "Go down to the Red Line", "redLine", "#c4122f", false, 1);
    } else escalator(2080, "platTainan", "Go up to the HSR", "hsr", "#bd4800", true, 1);

    if (metros) { // the way out to the street, for 阿公's home
      solids.push([366, 440, 530, 540]);
      put(540, rect(362, 232, 172, 308, "#6d757a") + rect(372, 242, 152, 298, "#bcdcea") + rect(372, 330, 152, 120, "#d9c9a8") + each(3, r => each(4, i => rect(380 + i * 37, 338 + r * 36, 24, 20, "#8fa9b5"))) + rect(372, 450, 152, 90, "#aab0a8") + `<path d="M396 452q20-34 42-4t46-2 34 6v8H384z" fill="#5f9a4c"/>` + rect(444, 242, 8, 298, "#6d757a") + [432, 458].map(x => rect(x, 396, 6, 54, "#f3f6f7", 'rx="3"')).join("")
        + `<path d="M382 520L430 262M462 520L510 262" stroke="#fff" stroke-width="5" opacity=".4"/>` + rect(392, 186, 112, 40, "#1f7a4a", 'rx="4" stroke="#fff" stroke-width="2"') + `<text x="448" y="215" font-size="25" font-weight="800" fill="#fff" text-anchor="middle">EXIT</text>`);
    }

    PASAR_ESCALATOR.machines(t, metros ? "machineTaipei" : "machineTainan", metros ? [1424, 1526] : [1264, 1366], metros ? 400 : 414, "#bd4800");

    // The ticket counter, with a strip of LEDs over the window
    solids.push([1590, 440, 1970, 540]);
    put(540, `<g data-talk="${clerk}">` + rect(1600, 250, 360, 200, "#f6efe6") + rect(1612, 292, 336, 156, "#dfeef2") + [1696, 1864].map(x => rect(x, 292, 5, 156, "#b9c7cd")).join("") + `<path d="M1626 400l52-84M1882 400l52-84" stroke="#fff" stroke-width="9" opacity=".8"/>` + rect(1612, 258, 336, 26, "#0b0c10", 'rx="3"') + each(7, i => rect(1624 + i * 46, 267, [30, 18, 36, 24, 30, 16, 34][i], 8, i % 3 ? "#ffb02e" : "#5fe08a")) + at(1780, 504, person(clerk), "front")
      + rect(1600, 446, 360, 14, "#fbfcfd") + rect(1600, 460, 360, 80, main) + rect(1600, 460, 360, 10, "#00000022") + each(3, i => rect(1620 + i * 112, 482, 96, 42, "#ffffff2e", 'rx="6"')) + "</g>" + sign("hsr", 1780, 176, { colour: main, width: 340, height: 74 }));

    // The helper's desk
    solid(1230, 806, 280, 74);
    put(782, stand(guide, true));
    put(806, `<g data-talk="${guide}"><path d="M1090 742q140-34 280 0v44q-140 40-280 0z" fill="${main}"/><path d="M1082 738q148-38 296 0-148 34-296 0z" fill="#fbf7f1"/><circle cx="1230" cy="780" r="17" fill="#fff"/><path d="M1230 777v13m0-22v3" stroke="${main}" stroke-width="6" stroke-linecap="round"/></g>`);

    // A stall of lunch boxes, seats, plants, columns and travellers
    solid(1850, 1010, 300, 80);
    put(1010, oval(1850, 1008, 170, 14, "#3a2a1e2e") + rect(1700, 930, 300, 76, "#8b5a3c", 'rx="6"') + rect(1692, 922, 316, 12, "#f4e6cf") + each(5, i => rect(1712 + i * 58, 900, 46, 22, i % 2 ? "#c8372b" : "#e0a22e", 'rx="4"') + rect(1712 + i * 58, 908, 46, 6, "#fff3d8")) + line("M1704 922V800M1996 922V800", "#6d4a2f", 6) + `<path d="M1686 806l22-44h284l22 44z" fill="${taxi ? main : "#d9452f"}"/>` + each(5, i => `<path d="M${1708 + i * 60} 762h30l4 44h-34z" fill="#fff3d8"/>`));
    const seats = (cx, base) => { solid(cx, base, 250, 44); for (let i = 0; i < 4; i++) t.sit(cx - 91 + i * 60, base + 4, { base }); put(base, oval(cx, base, 136, 12, "#3a2a1e2e") + rect(cx - 120, base - 14, 240, 6, "#8d8178") + each(4, i => rect(cx - 118 + i * 60, base - 74, 54, 42, look.seat[0], 'rx="8"') + rect(cx - 118 + i * 60, base - 36, 54, 20, look.seat[1], 'rx="6"'))); };
    seats(380, 830); seats(2340, 840);
    if (taxi) { seats(380, 1010); seats(800, 1010); }
    const pot = (x, y) => { solid(x, y, 56, 24); put(y, oval(x, y, 34, 9, "#3a2a1e33") + rect(x - 22, y - 38, 44, 38, "#f1ebe2", 'rx="6"') + each(5, i => `<path d="M${x} ${y - 36}q${-46 + i * 23}-24 ${-40 + i * 20}-74 ${24 - i * 6} 30 ${40 - i * 20} 74z" fill="${i % 2 ? "#4d9a5c" : "#2f7a47"}"/>`)); };
    for (const x of metros ? [2050] : [480]) pot(x, 560);
    for (const x of taxi ? [80, 2490] : [80, 2560]) pot(x, taxi ? 1040 : 1180);
    const foot = taxi ? 1080 : 1190;
    const branched = x => [[-118, 9], [-46, 11], [46, 11], [118, 9]].map(([dx, w]) => line(`M${x} 318L${x + dx} 126`, "#f7f9f9", w + 3) + line(`M${x + 3} 318L${x + dx + 4} 126`, "#b3bcc0", 3)).join("") + rect(x - 15, 312, 30, 132, "#f7f9f9") + rect(x + 5, 312, 10, 132, "#cdd4d6") + rect(x - 20, 306, 40, 13, "#7f8a90");
    // The pillars. Tainan's go right up to the roof, and stand clear of the board, the machines and the counter.
    for (const x of taxi ? [590, 1490, 2600] : [580, 1440, 2130]) { const tall = taxi ? foot : 430; solid(x, foot, 54, 30); put(foot, oval(x, foot, 44, 11, "#3a2a1e33") + rect(x - 25, foot - tall, 50, tall, look.band) + rect(x - 25, foot - tall, 14, tall, look.wall) + (taxi ? `<path d="M${x - 78} 0h156l-50 64h-56z" fill="${look.edge}"/>` + rect(x - 30, 60, 60, 10, look.ink, 'opacity=".55"') : "") + rect(x - 29, foot - 22, 58, 22, look.edge), [x, 42, taxi ? foot - 60 : 400]); }
    const bag = (x, y, colour) => rect(x - 14, y - 46, 28, 42, colour, 'rx="5"') + line(`M${x - 7} ${y - 46}v-20h14v20`, "#4c5660", 4) + oval(x - 8, y - 3, 4, 4, "#2b2136") + oval(x + 8, y - 3, 4, 4, "#2b2136");
    for (const [x, y, shirt, hair, view, colour] of travellers) { solid(x + 14, y, 84, 16); put(y, at(x, y, traveller(shirt, hair), view) + bag(x + 42, y, colour)); }

    if (clerk === "hsrTaipei") { solid(1560, 760, 40, 14); stand("lost"); }
    if (taxi) {
      // The old man, with his suitcase until you carry it to the taxi stand
      const [x, y] = helped.porter ? [1210, 1190] : [1560, 800], [bx, by] = helped.porter ? [1130, 1184] : [1622, 800];
      solid(x, y, 40, 14); stand("porter");
      if (!helped.carrying) { solid(bx, by, 40, 14); put(by, `<g transform="translate(${bx} ${by}) scale(1.35)">${bag(0, 0, "#8b5a3c")}</g>`); }
    }

    let ground = "";
    if (look === LOOKS.taipei) {
      // The black and white floor of the great hall, where people sit down to wait
      ground = each(5, row => each(16, i => rect(420 + i * 90, 930 + row * 62, 90, 62, (i + row) % 2 ? "#fbf8f0" : "#1d2026"))) + rect(420, 930, 1440, 310, "none", 'stroke="#1d2026" stroke-width="8"') + rect(0, 640, 2640, 8, "#1d2026", 'opacity=".8"');
      const sitting = (x, y, shirt, hair) => { solid(x, y, 60, 18); put(y, oval(x, y, 44, 9, "#2b213633") + `<path d="M${x - 36} ${y - 3}q36-26 72 0-36 12-72 0z" fill="#46506b"/>` + seated(x, y + 18, traveller(shirt, hair), "front")); };
      for (const spot of [[740, 1040, "#c65d7b", "#2b2136"], [820, 1050, "#e0a22e", "#5b3a29"], [1180, 1160, "#4d8a5a", "#2b2136"], [1500, 1030, "#8b6fb0", "#b9b9c3"]]) sitting(...spot);
    }
    if (taxi) {
      // A flame tree in a tub, the glass front of the hall, and the taxi outside
      solid(1000, 1010, 70, 28);
      put(1010, `<g transform="translate(-180 10)">` + oval(1180, 1000, 48, 11, "#3a2a1e33") + rect(1148, 954, 64, 46, main, 'rx="8"') + `<path d="M1174 956q6-70-6-120h24q-10 60-4 120z" fill="#7a5638"/>` + [[-52, 820, 46, 30], [46, 812, 50, 32], [0, 786, 58, 36]].map(([dx, y, rx, ry]) => oval(1180 + dx, y, rx, ry, "#4d8a4a") + each(6, i => oval(1180 + dx - rx + 12 + i * (rx * 2 - 24) / 5, y - ry * .55 + (i % 2) * 12, 9, 7, "#e2452f"))).join("") + "</g>");
      taxiStand(taxi);
      ground = rect(0, front, 2640, 10, look.edge) + each(23, i => rect(i * 116, front - 48, 8, 56, look.edge)) + rect(0, front + 10, 2640, 146, "url(#paving)") + rect(0, 1262, 2640, 20, "#8f8a86") + rect(0, 1282, 2640, 118, "#74767b") + rect(0, 1290, 2640, 4, "#fff")
        + `<circle cx="1130" cy="1176" r="34" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="12 9" opacity=".8"/>`;
    }

    // Taipei's great hall, from photographs: a glass roof, walls of tan granite with balconies set into them, a band of brown metal, and the
    // long blue timetable with a round clock in the middle, high on the wall, and a red one between the signs below it.
    const hall = !metros ? "" : rect(0, 0, 2640, 52, "#cfe6f0") + each(45, i => rect(i * 60, 0, 4, 52, "#8fa3ad")) + rect(0, 24, 2640, 4, "#8fa3ad") + rect(0, 50, 2640, 10, "#6f5a48")
      + rect(0, 60, 2640, 104, "#bd9062") + each(4, row => each(34, i => (i * 7 + row * 5) % 4 ? "" : rect(i * 80 - (row % 2) * 40, 60 + row * 26, 80, 26, (i + row) % 3 ? "#ad7f53" : "#c99d70"))) + each(34, i => rect(i * 80, 60, 1.5, 104, "#8a6443")) + each(4, row => rect(0, 60 + row * 26, 2640, 1.5, "#8a6443"))
      + [230, 1560, 1830, 2280].map(x => rect(x - 110, 60, 220, 104, "#2f241d") + [-74, 0, 74].map(dx => rect(x + dx - 28, 68, 56, 58, "#1b1a20") + rect(x + dx - 20, 76, 18, 30, "#e8c98a", 'opacity=".55"') + rect(x + dx + 4, 76, 18, 30, "#9fb8c4", 'opacity=".4"')).join("") + rect(x - 118, 126, 236, 38, "#e9e6e0")).join("")
      + rect(0, 164, 2640, 282, "#5a3422") + each(38, i => rect(i * 70, 164, 2, 282, "#442617")) + rect(0, 164, 2640, 6, "#3a2015") + rect(0, 410, 2640, 36, "#46281a");
    const row = (x, w, y, colour, texts) => rect(x, y, w, 19, colour) + texts.map(([dx, text, ink]) => `<text x="${x + dx}" y="${y + 14.500}" font-size="13" font-weight="700" fill="${ink}">${text}</text>`).join("");
    const half = (x, title, cities) => rect(x, 278, 352, 118, "#101a66") + `<text x="${x + 176}" y="293" font-size="12" font-weight="800" fill="#fff" text-anchor="middle">${title}</text>` + cities.map((city, i) => row(x + 4, 344, 299 + i * 19, i % 2 ? "#2a39b8" : "#17237f", [[10, ["15:00", "15:20", "16:00", "16:20", "16:40"][i], "#fff"], [86, city, "#ffe27a"], [214, ["Platform 1", "Platform 1", "Platform 2", "Platform 1", "Platform 2"][i], "#fff"], [296, "On time", "#7fe0a0"]])).join("");
    const timetable = !metros ? "" : [620, 960, 1300].map(x => rect(x - 3, 52, 6, 100, "#26242a")).join("") + `<g transform="translate(0 -122)">` + rect(552, 268, 816, 138, "#0c0f1c", 'rx="4"') + half(560, "SOUTHBOUND", ["TAINAN", "TAICHUNG", "TAINAN", "KAOHSIUNG", "CHIAYI"]) + half(1008, "NORTHBOUND", ["NANGANG", "NANGANG", "KEELUNG", "HUALIEN", "NANGANG"]) + rect(914, 278, 92, 118, "#101a66") + `<circle cx="960" cy="336" r="38" fill="#fff" stroke="#c8cfe8" stroke-width="3"/>` + each(12, i => `<rect x="959" y="302" width="2" height="7" fill="#26242a" transform="rotate(${i * 30} 960 336)"/>`) + line("M960 336l-18-16M960 336l16-1", "#26242a", 4)
      + `</g><g transform="translate(0 132)">` + rect(890, 184, 110, 50, "#15100e", 'rx="4" stroke="#8a6a50" stroke-width="3"') + `<text x="945" y="220" font-size="32" font-weight="800" fill="#ff5a36" text-anchor="middle">14:52</text></g>`;

    // Tainan's departures: a black LED board hung from the roof, as in the real hall, north on one side and south on the other. Nobody needs to read
    // it, so the letters are small. Boards like this hang well above people's heads in every station.
    const side = (x, title, cities, ink) => rect(x, 136, 218, 17, ink) + `<text x="${x + 109}" y="149" font-size="11.5" font-weight="800" fill="#fff" text-anchor="middle">${title}</text>`
      + cities.map((city, i) => `<g font-size="11.5" font-weight="700"><text x="${x + 8}" y="${167 + i * 14.5}" fill="#ff9a3c">${["15:00", "15:20", "16:00", "16:20"][i]}</text><text x="${x + 62}" y="${167 + i * 14.5}" fill="#ffd23f">${city}</text></g>` + rect(x + 160, 159 + i * 14.5, 9, 8, "#ff9a3c") + rect(x + 180, 160 + i * 14.5, 30, 6, i ? "#5fe08a" : "#ff6a4a")).join("");
    const board = metros ? "" : [1060, 1400].map(x => rect(x - 3, 88, 6, 42, "#59636a")).join("") + rect(1002, 128, 456, 92, "#0b0c10", 'rx="3" stroke="#59636a" stroke-width="5"') + side(1008, "NORTHBOUND", look.board, "#c2521a") + side(1234, "SOUTHBOUND", ["KAOHSIUNG", "KAOHSIUNG", "KAOHSIUNG", "KAOHSIUNG"], "#1f5fa0");
    const roof = metros ? ""
      : `<path d="M0 0H2640V60L0 132z" fill="${look.top}"/>` + each(45, i => line(`M${i * 60} 0V${132 - i * 60 * 72 / 2640}`, look.arch, 3)) + each(9, i => rect(90 + i * 290, 70 - i * 5, 130, 10, "#fffdf0", 'rx="5"'));
    const glass = metros ? "" : rect(430, 128, 570, 312, "#bfe0f0") + rect(430, 300, 570, 60, "#9cc3a4") + rect(430, 352, 570, 30, "#6fa9bd") + rect(430, 380, 570, 60, "#b9c4bd") + [500, 640, 790, 930].map(x => oval(x, 296, 34, 26, "#5d9a5c") + rect(x - 3, 300, 6, 40, "#7a5638")).join("") + each(8, i => rect(428 + i * 81, 128, 8, 312, "#3f484e")) + [128, 196, 264, 332, 434].map(y => rect(430, y, 574, 6, "#3f484e")).join("");
    return rect(0, 0, 2640, 476, look.wall) + (metros ? hall + timetable : rect(0, 400, 2640, 46, look.band) + rect(0, 420, 2640, 8, main)) + glass + (metros ? "" : [800].map(branched).join("")) + roof + board
      + (metros ? "" : `<text x="1045" y="60" font-size="32" font-weight="800" fill="${look.ink}" text-anchor="middle" letter-spacing="6" stroke="${look.top}" stroke-width="10" paint-order="stroke">${look.name}</text>`)
      + rect(0, 446, 2640, 30, look.edge) + rect(0, 476, 2640, front - 476, "url(#terrazzo)") + rect(0, 476, 2640, front - 476, look.tint, 'opacity=".14"') + rect(0, 476, 2640, 30, "#3a2a1e14") + rect(metros ? 872 : 1160, 870, metros ? 1286 : 928, 16, "#f0c419", 'opacity=".8"') + each(metros ? 17 : 12, i => rect((metros ? 890 : 1190) + i * 76, 874, 26, 8, "#fff6cf")) + (metros ? [872, 1002, 2142] : [2072]).map(x => rect(x, 580, 16, 290, "#f0c419", 'opacity=".8"')).join("")
      + (taxi ? "" : rect(0, 1290, 2640, 110, look.band) + rect(0, 1290, 2640, 8, look.edge)) + ground;
  }
  const station = (look, points, plan) => ({ start: Object.values(points)[0], ...points, paint: t => paint(t, LOOKS[look], plan) });
  return {
    taipei: station("taipei", { byAirport: { x: 880, y: 690 }, byTrain: { x: 1010, y: 690 }, byRed: { x: 2150, y: 690 } }, { clerk: "hsrTaipei", guide: "guideTaipei", metros: true,
      travellers: [[770, 800, "#c65d7b", "#5b3a29", "side", "#2f6f9f"], [2080, 740, "#5b7fb0", "#2b2136", "back", "#e0a22e"], [2420, 1080, "#7c9a4d", "#b9b9c3", "side", "#c8372b"], [330, 1090, "#e0a22e", "#2b2136", "side", "#4d8a5a"]] }),
    tainan: station("tainan", { byTrain: { x: 2080, y: 690 } }, { clerk: "hsrTainan", guide: "guideTainan", taxi: "taxiStation",
      travellers: [[900, 700, "#7c9a4d", "#b9b9c3", "side", "#c8372b"], [2080, 740, "#e0a22e", "#5b3a29", "back", "#2f6f9f"]] }),
  };
})();
