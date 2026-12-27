// Taoyuan's high-speed rail station, a short MRT ride from the airport: the toilets and the way up to the MRT on the
// left, someone to ask in the middle, and the ticket counter and the way down to the fast trains on the right. It is
// squeezed to fit. game.js passes in its drawing tools as `t`.
const PASAR_HSR = {
  start: { x: 700, y: 680 },
  paint(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, person, stand, sign } = t;
    const orange = "#d9641e";
    // Toilets
    solids.push([155, 440, 415, 540]);
    put(540, rect(165, 250, 240, 290, "#e6e0d6") + [225, 345].map((x, i) => rect(x - 44, 300, 88, 240, i ? "#c65d7b" : "#3b78b5") + `<circle cx="${x}" cy="356" r="13" fill="#fff"/><path d="${i ? `M${x} 374l24 52h-48z` : `M${x - 17} 374h34v52h-34z`}" fill="#fff"/>`).join("") + sign("toilet", 285, 176, { colour: "#3b5f8a", width: 220, height: 74 }));

    // The escalators: up to the MRT, down to the fast trains
    const escalator = (cx, who, label, id, colour, up) => {
      solids.push([cx - 130, 440, cx + 130, 540]);
      put(540, `<g role="button" tabindex="0" data-person="${who}" aria-label="${label}"><rect class="halo" x="${cx - 134}" y="250" width="268" height="296" rx="12"/>` + rect(cx - 124, 262, 248, 278, "#5a4a40")
        + each(9, i => rect(cx - 88 + (up ? 32 - i * 4 : i * 4), 312 + i * 25, 176 - (up ? 64 - i * 8 : i * 8), 13, i % 2 ? "#8d8178" : "#a89b90")) + `<path d="M${cx - 124} 540V300l40-14v254zM${cx + 124} 540V300l-40-14v254z" fill="#ddd3c8"/>` + line(`M${cx - 104} 540V300M${cx + 104} 540V300`, "#2b2136", 7)
        + `<path d="${up ? `M${cx} 414v-64m-22 22l22-24 22 24` : `M${cx} 350v64m-22-22l22 24 22-24`}" fill="none" stroke="#ffd75e" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g>` + sign(id, cx, 176, { colour, width: 250, height: 74 }));
    };
    escalator(700, "upstairs", "Go up to the MRT", "up", "#7a3f98", true);
    escalator(2300, "platform", "Go down to the trains", "down", "#3c6e47", false);

    // The ticket counter, with timetables beside the clerk
    solids.push([1590, 440, 1970, 540]);
    put(540, `<g data-talk="hsr">` + rect(1600, 250, 360, 200, "#f6efe6") + [1614, 1868].map(x => rect(x, 300, 80, 132, "#243240", 'rx="6"') + each(5, i => rect(x + 9, 314 + i * 23, 30 + (i * 17) % 20, 8, i ? "#9fd0c0" : "#ffd75e") + rect(x + 58, 314 + i * 23, 13, 8, "#ffb27a"))).join("") + at(1780, 504, person("hsr"), "front")
      + rect(1600, 446, 360, 14, "#fbfcfd") + rect(1600, 460, 360, 80, orange) + rect(1600, 460, 360, 10, "#00000022") + each(3, i => rect(1620 + i * 112, 482, 96, 42, "#ffffff2e", 'rx="6"')) + "</g>" + sign("hsr", 1780, 176, { colour: orange, width: 340, height: 74 }));

    // The helper's desk
    solid(1230, 806, 280, 74);
    put(782, stand("guide", true));
    put(806, `<g data-talk="guide"><path d="M1090 742q140-34 280 0v44q-140 40-280 0z" fill="${orange}"/><path d="M1082 738q148-38 296 0-148 34-296 0z" fill="#fbf7f1"/><circle cx="1230" cy="780" r="17" fill="#fff"/><path d="M1230 777v13m0-22v3" stroke="${orange}" stroke-width="6" stroke-linecap="round"/></g>`);

    // A stall of lunch boxes, seats, plants, columns and travellers
    solid(1850, 1010, 300, 80);
    put(1010, oval(1850, 1008, 170, 14, "#3a2a1e2e") + rect(1700, 930, 300, 76, "#8b5a3c", 'rx="6"') + rect(1692, 922, 316, 12, "#f4e6cf") + each(5, i => rect(1712 + i * 58, 900, 46, 22, i % 2 ? "#c8372b" : "#e0a22e", 'rx="4"') + rect(1712 + i * 58, 908, 46, 6, "#fff3d8")) + line("M1704 922V800M1996 922V800", "#6d4a2f", 6) + `<path d="M1686 806l22-44h284l22 44z" fill="#d9452f"/>` + each(5, i => `<path d="M${1708 + i * 60} 762h30l4 44h-34z" fill="#fff3d8"/>`));
    const seats = (cx, base) => { solid(cx, base, 250, 44); put(base, oval(cx, base, 136, 12, "#3a2a1e2e") + rect(cx - 120, base - 14, 240, 6, "#8d8178") + each(4, i => rect(cx - 118 + i * 60, base - 74, 54, 42, "#c9824e", 'rx="8"') + rect(cx - 118 + i * 60, base - 36, 54, 20, "#dd9c69", 'rx="6"'))); };
    seats(380, 830); seats(380, 1010); seats(800, 1010); seats(2340, 840);
    for (const [x, y] of [[480, 560], [1500, 560], [2060, 560], [80, 1180], [2560, 1180]]) { solid(x, y, 56, 24); put(y, oval(x, y, 34, 9, "#3a2a1e33") + rect(x - 22, y - 38, 44, 38, "#f1ebe2", 'rx="6"') + each(5, i => `<path d="M${x} ${y - 36}q${-46 + i * 23}-24 ${-40 + i * 20}-74 ${24 - i * 6} 30 ${40 - i * 20} 74z" fill="${i % 2 ? "#4d9a5c" : "#2f7a47"}"/>`)); }
    for (const x of [580, 1440, 2130]) { solid(x, 1190, 54, 30); put(1190, oval(x, 1190, 44, 11, "#3a2a1e33") + rect(x - 25, 760, 50, 430, "#ece4d8") + rect(x - 25, 760, 14, 430, "#fbf7f1") + rect(x - 29, 1168, 58, 22, "#b3a596"), [x, 42, 400]); }
    const bag = (x, y, colour) => rect(x - 14, y - 46, 28, 42, colour, 'rx="5"') + line(`M${x - 7} ${y - 46}v-20h14v20`, "#4c5660", 4) + oval(x - 8, y - 3, 4, 4, "#2b2136") + oval(x + 8, y - 3, 4, 4, "#2b2136");
    for (const [x, y, shirt, hair, view, colour] of [[960, 700, "#5b7fb0", "#2b2136", "side", "#c8372b"], [1640, 780, "#4d8a5a", "#5b3a29", "back", "#2f6f9f"], [2100, 760, "#c65d7b", "#b9b9c3", "side", "#e0a22e"], [1080, 1120, "#e0a22e", "#2b2136", "side", "#4d8a5a"]]) { solid(x + 14, y, 84, 16); put(y, at(x, y, traveller(shirt, hair), view) + bag(x + 42, y, colour)); }

    // The departures board, the walls and the floor
    const board = rect(1000, 176, 460, 230, "#1d2733", 'rx="10" stroke="#8d8178" stroke-width="6"') + `<text x="1230" y="216" font-size="26" font-weight="800" fill="#ffd75e" text-anchor="middle" letter-spacing="3">DEPARTURES</text>`
      + [["15:00", "TAINAN"], ["15:20", "TAICHUNG"], ["16:00", "TAINAN"], ["16:20", "KAOHSIUNG"]].map(([time, city], i) => `<text x="1040" y="${258 + i * 38}" font-size="25" font-weight="700" fill="#ffb27a">${time}</text><text x="1160" y="${258 + i * 38}" font-size="25" font-weight="700" fill="#e8f1f4">${city}</text><circle cx="1410" cy="${250 + i * 38}" r="8" fill="${i ? "#9fd0c0" : "#ffd75e"}"/>`).join("");
    return rect(0, 0, 2640, 476, "#fbf6ee") + rect(0, 0, 2640, 120, "#eadfce") + each(22, i => `<path d="M${i * 122} 120q61-96 122 0z" fill="#dccdb6"/>` + rect(i * 122 + 42, 92, 38, 10, "#fffdf0", 'rx="5"')) + rect(0, 116, 2640, 8, "#c9b699") + rect(0, 400, 2640, 46, "#f0e2cc") + rect(0, 420, 2640, 8, orange) + board
      + `<text x="1320" y="66" font-size="40" font-weight="800" fill="#4a352a" text-anchor="middle" letter-spacing="6" stroke="#eadfce" stroke-width="10" paint-order="stroke">TAOYUAN HSR · HIGH-SPEED RAIL</text>`
      + rect(0, 446, 2640, 30, "#d8c8b0") + rect(0, 476, 2640, 924, "url(#terrazzo)") + rect(0, 476, 2640, 924, "#e0a25a", 'opacity=".14"') + rect(0, 476, 2640, 30, "#3a2a1e14") + rect(660, 870, 1680, 16, "#f0c419", 'opacity=".8"') + each(22, i => rect(690 + i * 76, 874, 26, 8, "#fff6cf")) + [692, 2292].map(x => rect(x, 580, 16, 290, "#f0c419", 'opacity=".8"')).join("") + rect(0, 1290, 2640, 110, "#d8c8b0") + rect(0, 1290, 2640, 8, "#b3a084");
  },
};
