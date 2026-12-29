// Jurong Polyclinic, in Jurong East: the bus stop in front, then the counter, the doctor's room, the nurse and the pharmacy along the
// back wall. Rows of chairs face them, each in line with a counter. The doctor is to the left of the nurse and the pharmacy to the right. The
// real one has three storeys, but its rooms are not described anywhere public, so this layout is made up.
const PASAR_CLINIC = (() => {
  "use strict";
  const start = { x: 900, y: 1180 };
  function paint(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, person, busStop, sign } = t;
    // A bay in the back wall with someone behind a desk
    const bay = (cx, who, colour, back, front = "", half = 190) => {
      solids.push([cx - half, 440, cx + half, 540]);
      put(540, `<g data-talk="${who}">` + rect(cx - half + 10, 250, half * 2 - 20, 200, "#f1f7f5") + back + at(cx, 504, person(who), "front")
        + rect(cx - half + 10, 446, half * 2 - 20, 14, "#fbfdfc") + rect(cx - half + 10, 460, half * 2 - 20, 80, colour) + each(3, i => rect(cx - half + 26 + i * (half * 2 - 44) / 3, 474, (half * 2 - 76) / 3, 54, "#ffffff2b", 'rx="6"')) + front
        + [-half, half - 10].map(dx => rect(cx + dx, 246, 10, 294, "#a9bdb8")).join("") + "</g>");
    };
    const screen = (left, top) => rect(left, top, 62, 42, "#2f3b4c", 'rx="4"') + rect(left + 25, top + 40, 12, 8, "#2f3b4c");
    const poster = (left, top, colour, art) => rect(left, top, 74, 96, "#fff", `rx="4" stroke="${colour}" stroke-width="4"`) + `<g transform="translate(${left + 37} ${top + 44})">${art}</g>` + each(2, i => rect(left + 14, top + 74 + i * 9, 46 - i * 14, 4, colour));
    const apple = '<circle cx="-7" r="13" fill="#d9452f"/><circle cx="7" r="13" fill="#d9452f"/><path d="M0-11q0-9 7-13" stroke="#6d4629" stroke-width="3" fill="none"/>';
    const heart = '<path d="M0 16c-26-18-22-34-10-34 6 0 9 4 10 8 1-4 4-8 10-8 12 0 16 16-10 34z" fill="#e8476a"/>';
    const runner = '<circle cx="6" cy="-18" r="6" fill="#2f7a9e"/><path d="M4-9L-4 4 7 11 3 24M-4 4l-13 9M3-7l12 7M1-6l-12 3" stroke="#2f7a9e" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';

    bay(440, "clinic", "#1f8a7a", poster(272, 268, "#1f8a7a", heart) + poster(536, 268, "#e08a2e", apple), screen(306, 402) + rect(520, 420, 56, 26, "#e9eef0", 'rx="4"') + each(3, i => rect(528, 425 + i * 6, 40 - i * 8, 3, "#9fb3ae")));
    bay(960, "doctor", "#3f6ea5", rect(786, 262, 120, 178, "#dbe8ef") + rect(796, 274, 100, 84, "#fff") + each(4, i => `<text x="846" y="${292 + i * 19}" font-size="${19 - i * 4}" font-weight="800" fill="#2f3b4c" text-anchor="middle">${["E", "F P", "T O Z", "L P E D"][i]}</text>`) + rect(1026, 300, 104, 140, "#c7a27a") + each(3, i => rect(1032, 306 + i * 44, 92, 38, "#ead4b4") + each(6, k => rect(1036 + k * 14, 312 + i * 44, 10, 32, ["#d9584a", "#3f7f8f", "#e0a22e", "#5d8f47", "#6b4a9c", "#c65d7b"][(k + i) % 6]))),
      screen(1034, 402) + `<path d="M846 446q-18-22 6-26t22 22" fill="none" stroke="#2b2136" stroke-width="4"/>` + oval(876, 443, 7, 4, "#8d989e"));
    bay(1400, "nurse", "#8a6fb5", poster(1236, 268, "#8a6fb5", runner) + poster(1490, 268, "#1f8a7a", apple), rect(1476, 404, 72, 42, "#f4f7f8", 'rx="6" stroke="#8d989e" stroke-width="3"') + `<text x="1512" y="433" font-size="21" font-weight="800" fill="#1f8a7a" text-anchor="middle">120</text>` + `<path d="M1476 430q-30 24-44 6" fill="none" stroke="#2f3b4c" stroke-width="4"/>` + rect(1392, 432, 46, 14, "#33475b", 'rx="6"'));
    bay(1860, "pharmacist", "#2f8f5b", each(4, row => rect(1684, 262 + row * 46, 352, 40, "#e2ece7") + each(17, i => rect(1688 + i * 20.5, 270 + row * 46 + (i * 7 + row * 5) % 9, 15, 32 - (i * 7 + row * 5) % 9, ["#fff", "#d9584a", "#3b78b5", "#f0c419", "#5d9a3f", "#e8a0b4"][(i * 5 + row) % 6]))),
      each(2, i => rect(1908 + i * 44, 418, 36, 28, "#fff", 'stroke="#9fb3ae" stroke-width="2"') + rect(1914 + i * 44, 424, 24, 5, i ? "#3b78b5" : "#d9452f")));
    for (const [id, cx, colour] of [["clinic", 440, "#1f8a7a"], ["doctor", 960, "#3f6ea5"], ["pharmacy", 1860, "#2f8f5b"]]) put(541, sign(id, cx, 172, { colour, width: 300, height: 70 }));

    // Over the nurse: the board for the queue numbers
    put(541, [1290, 1504].map(x => rect(x, 150, 6, 24, "#7f8b90")).join("") + rect(1238, 172, 324, 70, "#15191f", 'rx="6" stroke="#8d9aa3" stroke-width="3"') + `<text x="1400" y="200" font-size="19" font-weight="800" fill="#ffd75e" text-anchor="middle" letter-spacing="2">QUEUE NUMBER</text><text x="1400" y="228" font-size="17" font-weight="700" fill="#7fe0a0" text-anchor="middle">Please wait for your number</text>`);
    // Machines to register at on the left, and a water cooler and vending machines on the right
    solids.push([80, 440, 236, 540], [2200, 440, 2560, 540]);
    put(540, [116, 200].map(x => rect(x - 9, 440, 18, 96, "#8d9aa3") + rect(x - 28, 530, 56, 10, "#6f7b82", 'rx="4"') + rect(x - 34, 352, 68, 96, "#f4f7f8", 'rx="8" stroke="#8d9aa3" stroke-width="3"') + rect(x - 26, 362, 52, 54, "#2f6fb0", 'rx="4"') + rect(x - 18, 372, 36, 7, "#fff") + rect(x - 18, 386, 24, 7, "#bfe0f5") + rect(x - 18, 400, 30, 7, "#bfe0f5") + rect(x - 16, 426, 32, 8, "#26242a", 'rx="2"')).join("") + `<text x="158" y="336" font-size="16" font-weight="800" fill="#2f6f8f" text-anchor="middle">REGISTER HERE</text>`);
    put(540, rect(2214, 380, 80, 160, "#f4f7f8", 'rx="8" stroke="#a9bdb8" stroke-width="3"') + rect(2226, 330, 56, 56, "#9fd3ea", 'rx="12"') + rect(2230, 420, 48, 40, "#33475b", 'rx="4"') + rect(2238, 426, 8, 12, "#d9452f") + rect(2262, 426, 8, 12, "#3b78b5")
      + ["#2f7f92", "#c8372b"].map((colour, k) => { const x = 2318 + k * 122; return rect(x, 330, 114, 210, colour, 'rx="8"') + rect(x + 10, 342, 72, 130, "#e3f2f7", 'rx="4"') + each(9, i => rect(x + 16 + (i % 3) * 21, 350 + Math.floor(i / 3) * 40, 14, 30, ["#e0a22e", "#d9452f", "#3b78b5", "#7a9f4d"][(i + k) % 4], 'rx="3"')) + rect(x + 89, 380, 15, 42, "#f4f7f9") + rect(x + 10, 488, 72, 26, "#2b2136"); }).join(""));
    for (const [x, y] of [[700, 560], [1160, 560], [60, 1090], [2580, 1090]]) { solid(x, y, 56, 24); put(y, oval(x, y, 34, 9, "#1d2a3a33") + rect(x - 22, y - 38, 44, 38, "#e8f0ed", 'rx="6"') + each(5, i => `<path d="M${x} ${y - 36}q${-46 + i * 23}-24 ${-40 + i * 20}-74 ${24 - i * 6} 30 ${40 - i * 20} 74z" fill="${i % 2 ? "#4d9a5c" : "#2f7a47"}"/>`)); }

    t.cashMachine(2126, 560, "clinicAtm");

    // The waiting area: rows of chairs facing the counters, so you see their backs, and some are taken. You sit in the middle, behind the nurse's row.
    const row = (cx, base, people = []) => {
      solid(cx, base, 330, 40);
      put(base - 2, oval(cx, base, 176, 12, "#1d2a3a2e") + each(5, i => rect(cx - 158 + i * 64, base - 40, 58, 20, "#55bcae", 'rx="7"')) + [-140, 0, 140].map(dx => rect(cx + dx - 4, base - 24, 8, 24, "#7d8890")).join(""));
      put(base, people.map(([seat, shirt, hair]) => t.sitter(cx - 129 + seat * 64, base + 2, traveller(shirt, hair), "back")).join(""));
      put(base + 3, each(5, i => rect(cx - 158 + i * 64, base - 62, 58, 42, "#2f9e8f", 'rx="9"') + rect(cx - 150 + i * 64, base - 55, 42, 6, "#4db3a4", 'rx="3"')) + rect(cx - 160, base - 20, 320, 7, "#7d8890", 'rx="3"')); // over whoever sits there
      for (let i = 0; i < 5; i++) if (!people.some(([seat]) => seat === i)) t.sit(cx - 129 + i * 64, base + 2, { base, view: "back" });
    };
    row(960, 780, [[0, "#c65d7b", "#b9b9c3"], [3, "#5b7fb0", "#2b2136"]]); row(1400, 780, [[4, "#e0a22e", "#b9b9c3"]]); row(1860, 780, [[1, "#4d8a5a", "#5b3a29"], [2, "#8a5a94", "#b9b9c3"]]);
    row(960, 930, [[2, "#d9707a", "#2b2136"]]); row(1400, 930); row(1860, 930, [[4, "#33475b", "#b9b9c3"]]);
    for (const x of [640, 2160]) { solid(x, 1010, 54, 30); put(1010, oval(x, 1010, 44, 11, "#1d2a3a33") + rect(x - 24, 560, 48, 450, "#eef4f2") + rect(x - 24, 560, 14, 450, "#fbfdfc") + rect(x - 24, 940, 48, 8, "#2f9e8f") + rect(x - 28, 988, 56, 22, "#a9bdb8"), [x, 40, 430]); }
    solid(420, 800, 60, 18); put(800, at(420, 800, traveller("#7a8fb0", "#b9b9c3"), "front") + line("M448 800V738h-10", "#6d4a2f", 5));
    solid(2360, 860, 40, 14); put(860, at(2360, 860, traveller("#e8a0b4", "#2b2136"), "side"));
    busStop("busClinic", "singapore");
    // Its name, by the way in
    solid(1720, 1180, 260, 20);
    put(1180, oval(1720, 1180, 140, 8, "#1d2a3a2e") + [1620, 1820].map(x => rect(x - 5, 1140, 10, 40, "#7d8890")).join("") + rect(1580, 1070, 280, 76, "#1f5f92", 'rx="7" stroke="#fff" stroke-width="3"') + `<text x="1720" y="1104" font-size="26" font-weight="800" fill="#fff" text-anchor="middle">Jurong Polyclinic</text><text x="1720" y="1130" font-size="15" font-weight="600" fill="#cfe6f5" text-anchor="middle">190 Jurong East Avenue 1</text>`);

    return rect(0, 0, 2640, 446, "#e3efec") + rect(0, 0, 2640, 60, "#c5dcd6") + each(11, i => rect(80 + i * 240, 76, 150, 14, "#fff", 'rx="6"') + rect(80 + i * 240, 90, 150, 6, "#fff6cf")) + rect(0, 150, 2640, 8, "#2f9e8f") + rect(0, 446, 2640, 30, "#a9bdb8") + rect(0, 476, 2640, 640, "url(#terrazzo)") + rect(0, 476, 2640, 640, "#8fd0c2", 'opacity=".12"')
      + [700, 1630].map(x => `<text x="${x}" y="137" font-size="30" font-weight="800" fill="#2f7f74" text-anchor="middle" letter-spacing="3">JURONG POLYCLINIC</text>`).join("")
      + rect(180, 640, 2280, 14, "#2f9e8f", 'opacity=".5"') + each(4, i => `<path d="M${440 + [0, 520, 960, 1420][i]} 640l-14-22h28z" fill="#2f9e8f" opacity=".7"/>`)
      + rect(0, 1108, 2640, 10, "#8d9aa3") + each(23, i => rect(i * 116, 1060, 8, 56, "#aab6bd")) + rect(0, 1118, 2640, 146, "url(#paving)") + each(38, i => rect(i * 70, 1262, 70, 20, i % 2 ? "#fff" : "#2e2c30")) + rect(0, 1282, 2640, 118, "#74767b") + rect(0, 1290, 2640, 4, "#fff");
  }

  // The nurse's reading, and the body the doctor points at.
  const monitor = `<rect x="-40" y="-38" width="80" height="60" rx="8" fill="#f4f7f8" stroke="#33475b" stroke-width="4"/><rect x="-31" y="-30" width="62" height="44" rx="4" fill="#d8eadf"/><text y="-9" font-size="21" font-weight="800" fill="#b8372b" text-anchor="middle">152</text><text y="10" font-size="17" font-weight="800" fill="#33475b" text-anchor="middle">88</text>`;
  const SPOTS = { head: ["head", 0, -112], throat: ["throat", 0, -70], stomach: ["stomach", 0, -20], knee: ["knee", 17, 46] };
  const body = `<svg viewBox="-64 -144 128 216" role="group" aria-label="阿媽"><g fill="#e2ac80"><circle cy="-108" r="28"/><path d="M-9-84h18v18H-9zM-38-54l-20 66 11 4 20-52zM38-54l20 66-11 4-20-52z"/></g><path d="M-30-64Q0-78 30-64L36 18H-36z" fill="#a35d8c"/><path d="M-34 14H34L28 86H6L0 34-6 86H-28z" fill="#5a4a63"/><path d="M-29-104q-2-34 29-34t29 34q-11-18-29-18t-29 18z" fill="#d9d9e0"/><circle cx="-9" cy="-106" r="3" fill="#2b2136"/><circle cx="9" cy="-106" r="3" fill="#2b2136"/><path d="M-6-94q6 5 12 0" stroke="#7a3b2e" stroke-width="2.5" fill="none"/>${Object.entries(SPOTS).map(([id, [name, x, y]]) => `<g class="spot" role="button" tabindex="0" data-spot="${id}" aria-label="${name}"><circle cx="${x}" cy="${y}" r="17"/><circle cx="${x}" cy="${y}" r="5" class="dot"/></g>`).join("")}</svg>`;
  return { start, paint, monitor, body, SPOTS };
})();
