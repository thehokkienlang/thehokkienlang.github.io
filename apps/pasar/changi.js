// Changi Airport in Singapore: the bus stop in front, check-in on the left, an indoor waterfall in the middle and two
// gates at the ends of the hall. The flight to Taoyuan leaves from the right-hand one. It is squeezed to fit.
const PASAR_CHANGI = {
  start: { x: 900, y: 1180 },
  paint(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller, person, busStop } = t;
    const board = (cx, top, width, colour, text, size = 24) => rect(cx - width / 2, top, width, 60, colour, 'rx="6" stroke="#fff" stroke-width="3"') + `<text x="${cx}" y="${top + 39}" font-size="${size}" font-weight="800" fill="#fff" text-anchor="middle">${text}</text>`;
    // Check-in
    solids.push([560, 440, 1000, 540]);
    put(540, `<g data-talk="checkin">` + rect(570, 250, 420, 200, "#efe7f4") + each(3, i => rect(588 + i * 136, 262, 112, 54, "#2b2136", 'rx="5"') + each(3, k => rect(598 + i * 136, 272 + k * 14, 60 + (k * 17) % 32, 6, k ? "#9fd0c0" : "#ffd75e"))) + at(780, 504, person("checkin"), "front")
      + rect(570, 446, 420, 14, "#fbfcfd") + rect(570, 460, 420, 80, "#6b4a9c") + each(3, i => rect(586 + i * 136, 474, 116, 54, "#ffffff2b", 'rx="6"')) + rect(606, 424, 44, 22, "#2f3b4c", 'rx="3"') + rect(900, 424, 44, 22, "#2f3b4c", 'rx="3"') + "</g>" + board(780, 178, 300, "#6b4a9c", "CHECK-IN", 30));

    // The gates, with a plane behind the glass at each
    const gate = (cx, who, number) => {
      solids.push([cx - 170, 440, cx + 170, 540]);
      put(540, `<g role="button" tabindex="0" data-person="${who}" aria-label="Gate ${number}"><rect class="halo" x="${cx - 176}" y="170" width="352" height="376" rx="12"/>` + rect(cx - 164, 250, 328, 290, "#9fd3ea") + rect(cx - 164, 420, 328, 120, "#9aa3a8") + `<g transform="translate(${cx} 392) scale(.92)"><path d="M-150 0Q-132-30-60-30H80Q140-24 150 0 140 22 80 26H-60Q-136 24-150 0z" fill="#fff"/><path d="M-138-14L-172-78h34l54 50z" fill="${number === "B" ? "#d9452f" : "#2f7a9e"}"/><path d="M-20 6L-84 62h44L52 8z" fill="#cfd9df"/>${each(9, i => oval(-52 + i * 17, -10, 5, 6, "#4d7f9c"))}</g>`
        + each(4, i => rect(cx - 168 + i * 109, 246, 9, 294, "#7d8f9b")) + rect(cx - 168, 246, 336, 9, "#7d8f9b") + rect(cx + 46, 470, 78, 70, "#6b4a9c") + rect(cx + 40, 462, 90, 10, "#fbfcfd") + at(cx + 6, 540, traveller("#6b4a9c", "#2b2136"), "front") + "</g>" + board(cx, 178, 200, "#e0a22e", `GATE ${number}`, 28));
    };
    gate(270, "gateLeft", "A"); gate(2330, "gateRight", "B");

    // The indoor waterfall and its garden
    solid(1460, 700, 420, 190);
    put(700, oval(1460, 650, 226, 66, "#4d7a4a") + oval(1460, 640, 200, 54, "#3f8fb0") + oval(1460, 634, 150, 38, "#7cc4dc") + `<path d="M1380 60h160l-16 570h-128z" fill="#cdeef8" opacity=".85"/>` + each(9, i => line(`M${1392 + i * 17} 60L${1402 + i * 14.5} 628`, "#ffffff", 4, `opacity="${.5 + (i % 3) * .15}"`)) + oval(1460, 632, 84, 18, "#f2fbfe", 'opacity=".9"') + each(7, i => `<circle class="steam" cx="${1392 + i * 23}" cy="622" r="${10 + i % 3 * 3}" fill="#fff" style="animation-delay:${i * .3}s"/>`)
      + each(16, i => { const turn = Math.PI * (i / 15), x = 1460 + Math.cos(turn) * 214, y = 652 + Math.sin(turn) * 50; return `<path d="M${x} ${y}q-22-14-20-42 14 6 20 20 6-18 20-22 2 30-20 44z" fill="${i % 2 ? "#5d9a4d" : "#3f7d45"}"/>`; }), [1460, 120, 560]);

    // Seats, trolleys, plants, columns and travellers
    const seats = (cx, base) => { solid(cx, base, 250, 44); for (let i = 0; i < 4; i++) t.sit(cx - 91 + i * 60, base + 4, { base }); put(base, oval(cx, base, 136, 12, "#1d2a3a2e") + rect(cx - 120, base - 14, 240, 6, "#7d8890") + each(4, i => rect(cx - 118 + i * 60, base - 74, 54, 42, "#7a5fa8", 'rx="8"') + rect(cx - 118 + i * 60, base - 36, 54, 20, "#977bc4", 'rx="6"'))); };
    seats(1960, 820); seats(2340, 820); seats(420, 820);
    for (const x of [640, 1180, 1760, 2160]) { solid(x, 1010, 54, 30); put(1010, oval(x, 1010, 44, 11, "#1d2a3a33") + rect(x - 24, 560, 48, 450, "#e9e4ef") + rect(x - 24, 560, 14, 450, "#f8f5fb") + rect(x - 28, 988, 56, 22, "#a99cba") + each(5, i => `<path d="M${x - 24} ${590 + i * 70}q-20 14-8 36 14-6 8-36zM${x + 24} ${620 + i * 70}q20 14 8 36-14-6-8-36z" fill="#4d8a5a"/>`), [x, 40, 430]); }
    for (const [x, y] of [[1120, 560], [1820, 560], [60, 1100], [2580, 1100]]) { solid(x, y, 56, 24); put(y, oval(x, y, 34, 9, "#1d2a3a33") + rect(x - 22, y - 38, 44, 38, "#f1ecf5", 'rx="6"') + each(5, i => `<path d="M${x} ${y - 36}q${-46 + i * 23}-24 ${-40 + i * 20}-74 ${24 - i * 6} 30 ${40 - i * 20} 74z" fill="${i % 2 ? "#4d9a5c" : "#2f7a47"}"/>`)); }
    const bag = (x, y, colour) => rect(x - 14, y - 46, 28, 42, colour, 'rx="5"') + line(`M${x - 7} ${y - 46}v-20h14v20`, "#4c5660", 4) + oval(x - 8, y - 3, 4, 4, "#2b2136") + oval(x + 8, y - 3, 4, 4, "#2b2136");
    for (const [x, y, shirt, hair, view, colour] of [[660, 640, "#c65d7b", "#2b2136", "back", "#2f6f9f"], [1080, 860, "#5b7fb0", "#b9b9c3", "side", "#c8372b"], [1700, 900, "#e0a22e", "#5b3a29", "side", "#4d8a5a"], [2080, 700, "#4d8a5a", "#2b2136", "back", "#e0a22e"]]) { solid(x + 14, y, 84, 16); put(y, at(x, y, traveller(shirt, hair), view) + bag(x + 42, y, colour)); }
    busStop("busChangi", "singapore");

    // The hall under its glass dome, and the kerb outside
    return rect(0, 0, 2640, 476, "#bfe2ef") + each(23, i => line(`M${i * 120} 0L${i * 120 + 60} 130L${i * 120 + 120} 0M${i * 120 + 60} 130H${i * 120 + 180}`, "#ffffff", 5, 'opacity=".8"')) + rect(0, 130, 2640, 316, "#f3eef7") + rect(0, 130, 2640, 8, "#cfc3dc") + each(44, i => `<path d="M${i * 62} 446q-10-60 16-${70 + (i % 4) * 22} 26 ${20 + (i % 3) * 8} 20 ${70 + (i % 4) * 22}z" fill="${["#5d9a4d", "#3f7d45", "#74ad5c"][i % 3]}"/>`)
      + `<text x="1460" y="42" font-size="38" font-weight="800" fill="#4a3a6a" text-anchor="middle" letter-spacing="6" stroke="#fff" stroke-width="7" paint-order="stroke">CHANGI AIRPORT · SIN</text>` + rect(0, 446, 2640, 30, "#cfc3dc") + rect(0, 476, 2640, 640, "url(#terrazzo)") + rect(0, 476, 2640, 640, "#b79bd6", 'opacity=".10"') + rect(120, 900, 2400, 26, "#8f6fc0", 'opacity=".35"')
      + rect(0, 1108, 2640, 10, "#8d9aa3") + each(23, i => rect(i * 116, 1060, 8, 56, "#aab6bd")) + rect(0, 1118, 2640, 146, "url(#paving)") + each(38, i => rect(i * 70, 1262, 70, 20, i % 2 ? "#fff" : "#2e2c30")) + rect(0, 1282, 2640, 118, "#74767b") + rect(0, 1290, 2640, 4, "#fff");
  },
};
