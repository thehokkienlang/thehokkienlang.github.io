// The high-speed rail stations in Taipei and Tainan. They share one plan, so the same directions are true in both: the toilets and the MRT on the left, someone to ask in the middle, and the ticket counter
// and the way down to the fast trains on the right. Tainan has no MRT, but a bus outside. All are squeezed to fit.
// game.js passes in its drawing tools as `t`.
const PASAR_HSR = (() => {
  "use strict";
  const LOOKS = {
    taipei: { name: "TAIPEI STATION · HIGH-SPEED RAIL AND MRT", main: "#2f6f9f", top: "#d5dde3", arch: "#c0ccd4", wall: "#f3f6f8", band: "#dfe7ec", edge: "#a9b7c0", ink: "#24425a", tint: "#7fa3bd", seat: ["#4d7f9c", "#6f9db8"], board: ["TAINAN", "TAICHUNG", "TAINAN", "KAOHSIUNG"] },
    tainan: { name: "TAINAN STATION · HIGH-SPEED RAIL", main: "#b8502f", top: "#f0d9b8", arch: "#e2bd8c", wall: "#fdf3e0", band: "#f3d9b0", edge: "#c98f63", ink: "#7a3420", tint: "#e58a4a", seat: ["#5f9a6a", "#7fb58a"], board: ["TAIPEI", "TAICHUNG", "TAIPEI", "KAOHSIUNG"] },
  };
  // people: who stands behind the ticket counter and the desk, and who runs each escalator. `metros` is for Taipei, which has two.
  function paint(t, look, { clerk, guide, metros, trains, bus, travellers }) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, person, stand, sign, seated, busStop, helped } = t;
    const { main } = look, front = bus ? 1108 : 1290; // where the hall ends
    // Toilets
    solids.push([155, 440, 415, 540]);
    put(540, rect(165, 250, 240, 290, "#e6e0d6") + [225, 345].map((x, i) => rect(x - 44, 300, 88, 240, i ? "#c65d7b" : "#3b78b5") + `<circle cx="${x}" cy="356" r="13" fill="#fff"/><path d="${i ? `M${x} 374l24 52h-48z` : `M${x - 17} 374h34v52h-34z`}" fill="#fff"/>`).join("") + sign("toilet", 285, 176, { colour: "#3b5f8a", width: 220, height: 74 }));

    // The escalators to the trains
    const escalator = (cx, who, label, id, colour, up) => {
      solids.push([cx - 130, 440, cx + 130, 540]);
      put(540, `<g role="button" tabindex="0" data-person="${who}" aria-label="${label}"><rect class="halo" x="${cx - 134}" y="250" width="268" height="296" rx="12"/>` + rect(cx - 124, 262, 248, 278, "#5a4a40")
        + each(9, i => rect(cx - 88 + (up ? 32 - i * 4 : i * 4), 312 + i * 25, 176 - (up ? 64 - i * 8 : i * 8), 13, i % 2 ? "#8d8178" : "#a89b90")) + `<path d="M${cx - 124} 540V300l40-14v254zM${cx + 124} 540V300l-40-14v254z" fill="#ddd3c8"/>` + line(`M${cx - 104} 540V300M${cx + 104} 540V300`, "#2b2136", 7)
        + `<path d="${up ? `M${cx} 414v-64m-22 22l22-24 22 24` : `M${cx} 350v64m-22-22l22 24 22-24`}" fill="none" stroke="#ffd75e" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g>` + sign(id, cx, 176, { colour, rail: up ? "up" : "down", width: 250, height: 74 }));
    };
    if (metros) { // each line has its own way in
      escalator(620, "toAirportMrt", "Go up to the Airport MRT", "airportMrt", "#743691", true);
      escalator(920, "toRedLine", "Go down to the Red Line", "redLine", "#c4122f", false);
    }
    escalator(2300, trains, "Go down to the HSR", "hsr", "#bd4800", false);

    // The ticket counter, with timetables beside the clerk
    solids.push([1590, 440, 1970, 540]);
    put(540, `<g data-talk="${clerk}">` + rect(1600, 250, 360, 200, "#f6efe6") + [1614, 1868].map(x => rect(x, 300, 80, 132, "#243240", 'rx="6"') + each(5, i => rect(x + 9, 314 + i * 23, 30 + (i * 17) % 20, 8, i ? "#9fd0c0" : "#ffd75e") + rect(x + 58, 314 + i * 23, 13, 8, "#ffb27a"))).join("") + at(1780, 504, person(clerk), "front")
      + rect(1600, 446, 360, 14, "#fbfcfd") + rect(1600, 460, 360, 80, main) + rect(1600, 460, 360, 10, "#00000022") + each(3, i => rect(1620 + i * 112, 482, 96, 42, "#ffffff2e", 'rx="6"')) + "</g>" + sign("hsr", 1780, 176, { colour: main, width: 340, height: 74 }));

    // The helper's desk
    solid(1230, 806, 280, 74);
    put(782, stand(guide, true));
    put(806, `<g data-talk="${guide}"><path d="M1090 742q140-34 280 0v44q-140 40-280 0z" fill="${main}"/><path d="M1082 738q148-38 296 0-148 34-296 0z" fill="#fbf7f1"/><circle cx="1230" cy="780" r="17" fill="#fff"/><path d="M1230 777v13m0-22v3" stroke="${main}" stroke-width="6" stroke-linecap="round"/></g>`);

    // A stall of lunch boxes, seats, plants, columns and travellers
    solid(1850, 1010, 300, 80);
    put(1010, oval(1850, 1008, 170, 14, "#3a2a1e2e") + rect(1700, 930, 300, 76, "#8b5a3c", 'rx="6"') + rect(1692, 922, 316, 12, "#f4e6cf") + each(5, i => rect(1712 + i * 58, 900, 46, 22, i % 2 ? "#c8372b" : "#e0a22e", 'rx="4"') + rect(1712 + i * 58, 908, 46, 6, "#fff3d8")) + line("M1704 922V800M1996 922V800", "#6d4a2f", 6) + `<path d="M1686 806l22-44h284l22 44z" fill="${bus ? main : "#d9452f"}"/>` + each(5, i => `<path d="M${1708 + i * 60} 762h30l4 44h-34z" fill="#fff3d8"/>`));
    const seats = (cx, base) => { solid(cx, base, 250, 44); for (let i = 0; i < 4; i++) t.sit(cx - 91 + i * 60, base + 4, { base }); put(base, oval(cx, base, 136, 12, "#3a2a1e2e") + rect(cx - 120, base - 14, 240, 6, "#8d8178") + each(4, i => rect(cx - 118 + i * 60, base - 74, 54, 42, look.seat[0], 'rx="8"') + rect(cx - 118 + i * 60, base - 36, 54, 20, look.seat[1], 'rx="6"'))); };
    seats(380, 830); seats(2340, 840);
    if (bus) { seats(380, 1010); seats(800, 1010); }
    const pot = (x, y) => { solid(x, y, 56, 24); put(y, oval(x, y, 34, 9, "#3a2a1e33") + rect(x - 22, y - 38, 44, 38, "#f1ebe2", 'rx="6"') + each(5, i => `<path d="M${x} ${y - 36}q${-46 + i * 23}-24 ${-40 + i * 20}-74 ${24 - i * 6} 30 ${40 - i * 20} 74z" fill="${i % 2 ? "#4d9a5c" : "#2f7a47"}"/>`)); };
    for (const x of metros ? [452, 2060] : [480, 1500, 2060]) pot(x, 560);
    for (const x of [80, 2560]) pot(x, bus ? 1040 : 1180);
    const foot = bus ? 1080 : 1190;
    for (const x of [580, 1440, 2130]) { solid(x, foot, 54, 30); put(foot, oval(x, foot, 44, 11, "#3a2a1e33") + rect(x - 25, foot - 430, 50, 430, look.band) + rect(x - 25, foot - 430, 14, 430, look.wall) + rect(x - 29, foot - 22, 58, 22, look.edge), [x, 42, 400]); }
    const bag = (x, y, colour) => rect(x - 14, y - 46, 28, 42, colour, 'rx="5"') + line(`M${x - 7} ${y - 46}v-20h14v20`, "#4c5660", 4) + oval(x - 8, y - 3, 4, 4, "#2b2136") + oval(x + 8, y - 3, 4, 4, "#2b2136");
    for (const [x, y, shirt, hair, view, colour] of travellers) { solid(x + 14, y, 84, 16); put(y, at(x, y, traveller(shirt, hair), view) + bag(x + 42, y, colour)); }

    if (clerk === "hsrTaipei") { solid(1560, 760, 40, 14); stand("lost"); }
    if (bus) {
      // The old man, with his suitcase until you carry it to the bus stop
      const [x, y] = helped.porter ? [1210, 1190] : [1560, 800], [bx, by] = helped.porter ? [1130, 1184] : [1622, 800];
      solid(x, y, 40, 14); stand("porter");
      if (!helped.carrying) { solid(bx, by, 40, 14); put(by, `<g transform="translate(${bx} ${by}) scale(1.35)">${bag(0, 0, "#8b5a3c")}</g>`); }
    }

    let ground = "";
    if (look === LOOKS.taipei) {
      // The black and white floor of the great hall, where people sit down to wait
      ground = each(4, row => each(11, i => (i + row) % 2 ? "" : rect(620 + i * 90, 950 + row * 62, 90, 62, "#3a4048", 'opacity=".82"')) + each(11, i => (i + row) % 2 ? rect(620 + i * 90, 950 + row * 62, 90, 62, "#fff") : "")) + rect(620, 950, 990, 248, "none", 'stroke="#a9b7c0" stroke-width="6"');
      const sitting = (x, y, shirt, hair) => { solid(x, y, 60, 18); put(y, oval(x, y, 44, 9, "#2b213633") + `<path d="M${x - 36} ${y - 3}q36-26 72 0-36 12-72 0z" fill="#46506b"/>` + seated(x, y + 18, traveller(shirt, hair), "front")); };
      for (const spot of [[740, 1040, "#c65d7b", "#2b2136"], [820, 1050, "#e0a22e", "#5b3a29"], [1180, 1160, "#4d8a5a", "#2b2136"], [1500, 1030, "#8b6fb0", "#b9b9c3"]]) sitting(...spot);
    }
    if (bus) {
      // A flame tree in a tub, the glass front of the hall, and the bus outside
      solid(1000, 1010, 70, 28);
      put(1010, `<g transform="translate(-180 10)">` + oval(1180, 1000, 48, 11, "#3a2a1e33") + rect(1148, 954, 64, 46, main, 'rx="8"') + `<path d="M1174 956q6-70-6-120h24q-10 60-4 120z" fill="#7a5638"/>` + [[-52, 820, 46, 30], [46, 812, 50, 32], [0, 786, 58, 36]].map(([dx, y, rx, ry]) => oval(1180 + dx, y, rx, ry, "#4d8a4a") + each(6, i => oval(1180 + dx - rx + 12 + i * (rx * 2 - 24) / 5, y - ry * .55 + (i % 2) * 12, 9, 7, "#e2452f"))).join("") + "</g>");
      busStop(bus, "taiwan");
      ground = rect(0, front, 2640, 10, look.edge) + each(23, i => rect(i * 116, front - 48, 8, 56, look.edge)) + rect(0, front + 10, 2640, 146, "url(#paving)") + rect(0, 1262, 2640, 20, "#8f8a86") + rect(0, 1282, 2640, 118, "#74767b") + rect(0, 1290, 2640, 4, "#fff")
        + `<circle cx="1130" cy="1176" r="34" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="12 9" opacity=".8"/>`;
    }

    // The departures board, the walls and the floor
    const board = `<g transform="translate(${metros ? 118 : 0} 0)">` + rect(1000, 176, 460, 230, "#1d2733", 'rx="10" stroke="#8d8178" stroke-width="6"') + `<text x="1230" y="216" font-size="26" font-weight="800" fill="#ffd75e" text-anchor="middle" letter-spacing="3">DEPARTURES</text>`
      + look.board.map((city, i) => `<text x="1040" y="${258 + i * 38}" font-size="25" font-weight="700" fill="#ffb27a">${["15:00", "15:20", "16:00", "16:20"][i]}</text><text x="1160" y="${258 + i * 38}" font-size="25" font-weight="700" fill="#e8f1f4">${city}</text><circle cx="1410" cy="${250 + i * 38}" r="8" fill="${i ? "#9fd0c0" : "#ffd75e"}"/>`).join("") + "</g>";
    return rect(0, 0, 2640, 476, look.wall) + rect(0, 0, 2640, 120, look.top) + each(22, i => `<path d="M${i * 122} 120q61-96 122 0z" fill="${look.arch}"/>` + rect(i * 122 + 42, 92, 38, 10, "#fffdf0", 'rx="5"')) + rect(0, 116, 2640, 8, look.edge) + rect(0, 400, 2640, 46, look.band) + rect(0, 420, 2640, 8, main) + board
      + (metros ? "" : each(3, i => rect(560 + i * 130, 190, 104, 210, "#bfe2ef", `rx="50" stroke="${look.edge}" stroke-width="8"`) + rect(608 + i * 130, 196, 8, 200, look.edge)))
      + `<text x="1320" y="66" font-size="40" font-weight="800" fill="${look.ink}" text-anchor="middle" letter-spacing="6" stroke="${look.top}" stroke-width="10" paint-order="stroke">${look.name}</text>`
      + rect(0, 446, 2640, 30, look.edge) + rect(0, 476, 2640, front - 476, "url(#terrazzo)") + rect(0, 476, 2640, front - 476, look.tint, 'opacity=".14"') + rect(0, 476, 2640, 30, "#3a2a1e14") + rect(metros ? 580 : 1160, 870, metros ? 1760 : 1180, 16, "#f0c419", 'opacity=".8"') + each(metros ? 23 : 15, i => rect((metros ? 610 : 1190) + i * 76, 874, 26, 8, "#fff6cf")) + (metros ? [612, 912, 2292] : [2292]).map(x => rect(x, 580, 16, 290, "#f0c419", 'opacity=".8"')).join("")
      + (bus ? "" : rect(0, 1290, 2640, 110, look.band) + rect(0, 1290, 2640, 8, look.edge)) + ground;
  }
  const byAirport = { x: 620, y: 680 }, byRed = { x: 920, y: 680 }, byTrain = { x: 2300, y: 680 };
  const station = (look, start, plan) => ({ start, byAirport, byRed, byTrain, paint: t => paint(t, LOOKS[look], plan) });
  return {
    taipei: station("taipei", byAirport, { clerk: "hsrTaipei", guide: "guideTaipei", metros: true, trains: "platTaipei",
      travellers: [[770, 800, "#c65d7b", "#5b3a29", "side", "#2f6f9f"], [2080, 740, "#5b7fb0", "#2b2136", "back", "#e0a22e"], [2420, 1080, "#7c9a4d", "#b9b9c3", "side", "#c8372b"], [330, 1090, "#e0a22e", "#2b2136", "side", "#4d8a5a"]] }),
    tainan: station("tainan", byTrain, { clerk: "hsrTainan", guide: "guideTainan", trains: "platTainan", bus: "busTainan",
      travellers: [[900, 700, "#7c9a4d", "#b9b9c3", "side", "#c8372b"], [2080, 740, "#e0a22e", "#5b3a29", "back", "#2f6f9f"]] }),
  };
})();
