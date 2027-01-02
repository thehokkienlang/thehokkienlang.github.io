// Ximen (西門), one stop from Taipei Station on the Blue Line: the station, and the square outside Exit 6 with the rainbow crossing. Drawn from
// photographs (see docs/pasar-prototype.md) and squeezed to fit. game.js passes in its drawing tools as `t`.
const PASAR_XIMEN = (() => {
  "use strict";
  const BLUE = "#1f6fb5", GREEN = "#2f8f5b", STEEL = "#aeb5b9", DARK = "#2b2136", EXIT = 2240, STAIRS = 620;
  const RAINBOW = ["#6a3f9c", "#2b6cc4", "#2f9a5a", "#f3c62f", "#ee8a35", "#d8343f"]; // from the far side to the near one

  // ---- The station. As in the real one, each direction has a platform to itself, and so an escalator to itself.
  const station = {
    start: { x: 520, y: 690 },
    bySouth: { x: 520, y: 690 }, byNorth: { x: 660, y: 690 },
    exit: { x: EXIT, y: 640 }, // just inside Exit 6
    paint(t) {
      const { rect, oval, line, each, put, solid, solids, at, traveller, ruby } = t;
      for (const [who, cx, way, place, english] of [["toXimenSouth", 520, -1, "place.longshan", "TO LONGSHAN TEMPLE"], ["toXimenNorth", 660, 1, "place.taipeiStation", "TO TAIPEI STATION"]]) {
        PASAR_ESCALATOR.draw(t, { who, label: `Go down to the trains ${english.toLowerCase()}`, cx, up: false, way });
        const middle = PASAR_ESCALATOR.middle(who);
        put(540, [-96, 96].map(dx => rect(middle + dx - 3, 150, 6, 60, "#59636a")).join("") + rect(middle - 136, 204, 272, 88, BLUE, 'rx="8" stroke="#fff" stroke-width="4"') + ruby(place, middle - 26, 256, 31, { fill: "#fff", room: 190 }) + `<text x="${middle - 26}" y="279" font-size="14" font-weight="700" fill="#fff" text-anchor="middle">${english}</text>` + line(`M${middle + 104} 224v44m-15-16l15 16 15-16`, "#fff", 7));
      }

      // Lit advertisements, ticket machines, and the gates with their red fans
      const lightbox = (x, w, colour, art) => rect(x, 250, w, 190, "#33363c", 'rx="6"') + rect(x + 8, 258, w - 16, 174, colour) + art;
      solids.push([1290, 440, 1540, 548]);
      put(540, each(2, i => { const x = 1300 + i * 122; return rect(x, 262, 114, 278, "#33363c") + rect(x, 262, 114, 8, "#5a5f67") + rect(x + 9, 278, 80, 50, "#fff") + line(`M${x + 15} 296h66`, BLUE, 4) + line(`M${x + 24} 284v38`, GREEN, 4) + rect(x + 9, 336, 96, 94, "#3f9fd6", 'rx="5"') + rect(x + 17, 346, 48, 42, "#cfeedd", 'rx="3" stroke="#1d2733" stroke-width="3"') + rect(x + 74, 350, 22, 34, "#f3f6f7", 'rx="4"') + rect(x + 22, 397, 70, 22, "#e8f4fb", 'rx="3"') + rect(x + 32, 450, 50, 30, "#1d2024", 'rx="4" stroke="#8b959a" stroke-width="3"'); }));
      for (const [i, y] of [620, 740, 860, 980, 1100].entries()) {
        solid(1160, y, 190, 34);
        put(y, oval(1160, y, 104, 9, "#1d2a3a2e") + `<path d="M1066 ${y - 84}q4-18 24-18h140q20 0 24 18v84h-188z" fill="#b9c1c6" stroke="#7d868d" stroke-width="3"/>` + rect(1072, y - 90, 176, 9, "#e6ebee", 'rx="4"') + rect(1090, y - 68, 40, 52, "#ffd62e", 'rx="4"') + `<path d="M1144 ${y - 16}v-46q0-8 9-8 26 4 34 40l3 14z" fill="#c8303a" stroke="#8a1f28" stroke-width="2"/>` + rect(1202, y - 62, 32, 30, "#1d2024", 'rx="4"') + `<path d="M1208 ${y - 47}h16m-6-6l7 6-7 6" stroke="${i % 2 ? "#5ff08c" : "#ff5a48"}" stroke-width="4" fill="none"/>`);
      }

      // Exit 6: stairs up to the daylight, under a sign in the two lines' colours
      solids.push([EXIT - 166, 440, EXIT + 166, 540]);
      put(540, `<g role="button" tabindex="0" data-person="toXimending" aria-label="Exit 6"><rect class="halo" x="${EXIT - 168}" y="150" width="336" height="396" rx="12"/>` + rect(EXIT - 156, 236, 312, 304, "#d9dcd8") + rect(EXIT - 118, 262, 236, 278, "#cdeaf7") + oval(EXIT - 50, 306, 46, 15, "#fff") + `<path d="M${EXIT - 118} 400h236v40h-236z" fill="#d6cfc2"/>` + [-90, -30, 40].map((dx, i) => rect(EXIT + dx, 330 + i % 2 * 22, 54, 90, ["#8fa9b5", "#c98a6a", "#9db6a0"][i]) + each(3, k => rect(EXIT + dx + 8, 342 + i % 2 * 22 + k * 24, 38, 12, "#eef4f6"))).join("")
        + each(6, i => rect(EXIT - 118 - i * 2, 438 + i * 17, 236 + i * 4, 17, i % 2 ? "#a3a6a4" : "#bfc3c1") + rect(EXIT - 118 - i * 2, 438 + i * 17, 236 + i * 4, 4, "#f0c419")) + [-60, 60].map(dx => line(`M${EXIT + dx} 540v-96`, STEEL, 6)).join("")
        + rect(EXIT - 168, 156, 336, 44, GREEN) + rect(EXIT - 168, 200, 336, 40, BLUE) + rect(EXIT - 168, 156, 336, 84, "none", 'stroke="#d3d9dd" stroke-width="5"') + `<path d="M${EXIT + 82} 158h84v80h-60z" fill="#ffcf2e"/><text x="${EXIT + 136}" y="220" font-size="58" font-weight="900" fill="${DARK}" text-anchor="middle">6</text>${ruby("place.ximen", EXIT - 46, 208, 36, { fill: "#fff", room: 200 })}<text x="${EXIT - 46}" y="230" font-size="17" font-weight="700" fill="#fff" text-anchor="middle" letter-spacing="1">XIMEN STATION</text></g>`);

      // Square pale columns, a violinist, and a crowd that is younger than at the next stop
      for (const [x, base] of [[90, 1180], [760, 1180], [1480, 1180], [1960, 1180], [2560, 1180]]) { solid(x, base, 76, 34); put(base, oval(x, base, 60, 13, "#1d2a3a33") + rect(x - 38, base - 450, 76, 450, "#dfe3e3") + rect(x - 38, base - 450, 20, 450, "#f3f6f6") + rect(x + 22, base - 450, 16, 450, "#b9c0c2") + rect(x - 42, base - 26, 84, 26, "#8d9196"), [x, 54, 420]); }
      solid(1740, 690, 60, 20);
      put(690, oval(1740, 692, 44, 10, "#1d2a3a30") + at(1740, 690, traveller("#3a3f4a", "#2b2136"), "front") + `<g transform="translate(1754 610) rotate(-28)"><ellipse rx="15" ry="9" fill="#a8592a" stroke="#6b3415" stroke-width="2"/><path d="M13 0h30" stroke="#3a2417" stroke-width="5"/></g>` + line("M1726 634L1786 586", "#f3ead6", 3));
      put(740, `<path d="M1664 738l12-14h96l12 14z" fill="#5b3520"/><path d="M1676 736h96" stroke="#c2303a" stroke-width="5"/><circle cx="1706" cy="731" r="4" fill="#ffd75e"/><circle cx="1734" cy="732" r="4" fill="#dfe4e6"/>`);
      for (const [x, y, shirt, hair, view] of [[900, 960, "#e0a22e", "#2b2136", "side"], [1580, 860, "#c65d7b", "#5b3a29", "back"], [1640, 850, "#5b9ac2", "#2b2136", "back"], [2040, 760, "#7a5aa8", "#2b2136", "side"], [2420, 1040, "#4d8a5a", "#5b3a29", "side"], [1840, 1080, "#f4f6f7", "#2b2136", "side"], [420, 1000, "#46506b", "#2b2136", "side"]]) { solid(x, y, 40, 14); put(y, at(x, y, traveller(shirt, hair), view)); }

      // White ceiling panels with round and long lights, a pale wall with the adverts, and grey tiles
      return rect(0, 0, 2640, 170, "#eceeee") + each(18, i => rect(i * 150, 0, 3, 160, "#c3c8ca")) + rect(0, 78, 2640, 3, "#c3c8ca") + each(9, i => oval(150 + i * 300, 40, 30, 11, "#fffef2", 'stroke="#d3d8da" stroke-width="3"')) + rect(0, 120, 2640, 12, "#fffef2") + rect(0, 158, 2640, 12, "#a9b2b6") + rect(0, 170, 2640, 276, "#f4f5f2")
        + lightbox(20, 140, "#f6b7c8", `<circle cx="90" cy="330" r="40" fill="#fff"/><path d="M62 400h56l-10-44H72z" fill="#d8436a"/>`) + lightbox(1060, 200, "#9fdcf0", `<path d="M1100 400q60-120 120 0z" fill="#fff"/><circle cx="1160" cy="318" r="28" fill="#ffd23f"/>`) + lightbox(1570, 220, "#ffe08a", `<path d="M1620 410l14-96h92l14 96z" fill="#8a4a2a"/><path d="M1630 340h100" stroke="#fff" stroke-width="16"/>`) + lightbox(1820, 220, "#b9a7e6", `<path d="M1850 400l44-96 40 60 30-36 44 72z" fill="#fff" opacity=".85"/><circle cx="1994" cy="300" r="16" fill="#ffd23f"/>`) + lightbox(2440, 180, "#a8e0b8", `<rect x="2490" y="300" width="80" height="110" rx="12" fill="#2b2136"/><rect x="2498" y="312" width="64" height="82" fill="#fff"/>`)
        + rect(0, 432, 2640, 7, GREEN) + rect(0, 439, 2640, 7, BLUE) + rect(0, 446, 2640, 30, "#9aa3a8") + rect(0, 476, 2640, 924, "#cdd0cf") + each(30, i => rect(i * 88, 476, 2, 814, "#b5babb")) + each(13, i => rect(0, 476 + i * 64, 2640, 2, "#b5babb")) + rect(0, 476, 2640, 26, "#1d2a3a18")
        + rect(1270, 676, EXIT - 1260, 14, "#f0c419", 'opacity=".85"') + rect(EXIT - 7, 580, 14, 110, "#f0c419", 'opacity=".85"') + rect(0, 1290, 2640, 110, "#8d979c") + rect(0, 1290, 2640, 8, "#6f787d");
    },
  };

  // ---- Ximending, outside Exit 6. The adverts and shops are made up.
  const TOP = 850, STRIPE = 46, LEFT = 760, RIGHT = 2060, BOTTOM = TOP + STRIPE * 6;
  const street = {
    start: { x: STAIRS, y: 650 },
    paint(t) {
      const { rect, oval, line, each, put, solid, solids, at, traveller, ruby } = t, shade = (x, y, rx, ry = 9) => oval(x, y, rx, ry, "#1d2a3a2e");
      solids.push([0, 0, 2640, 540]);

      // Exit 6: a cream canopy on a low wall, with the station's name in green and blue and a yellow corner
      solids.push([STAIRS - 250, 440, STAIRS - 70, 588], [STAIRS + 70, 440, STAIRS + 250, 588]);
      put(588, `<g role="button" tabindex="0" data-person="fromXimending" aria-label="Exit 6"><rect class="halo" x="${STAIRS - 256}" y="250" width="512" height="344" rx="14"/>` + shade(STAIRS, 588, 262, 12) + rect(STAIRS - 232, 340, 464, 200, "#3a4048") + rect(STAIRS - 70, 360, 140, 190, "#23272d") + each(6, i => rect(STAIRS - 66 + i * 3, 548 - i * 18, 132 - i * 6, 18, i % 2 ? "#8d9296" : "#a9afb3") + rect(STAIRS - 66 + i * 3, 548 - i * 18, 132 - i * 6, 4, "#f0c419")) + [-150, 150].map(dx => rect(STAIRS + dx - 66, 372, 132, 110, "#9fc3d2", 'opacity=".55"') + line(`M${STAIRS + dx - 40} 470l50-90`, "#fff", 5, 'opacity=".5"')).join("")
        + [-1, 1].map(way => { const x = way < 0 ? STAIRS - 246 : STAIRS + 70; return rect(x, 478, 176, 110, "#b9b7ae") + rect(x, 478, 176, 12, "#d6d4cb") + rect(x, 574, 176, 14, "#8f8d85"); }).join("") + [-236, 222].map(dx => rect(STAIRS + dx, 330, 14, 160, "#e9e6d6")).join("")
        + `<path d="M${STAIRS - 276} 344q20-66 80-70h392q60 4 80 70z" fill="#f1ecd2" stroke="#b9b294" stroke-width="4"/><path d="M${STAIRS - 262} 330q20-44 70-46h384q50 2 70 46z" fill="#fbf8e6"/>` + rect(STAIRS - 170, 284, 340, 36, GREEN) + rect(STAIRS - 170, 320, 340, 34, BLUE) + `<path d="M${STAIRS + 92} 284h78v70h-58z" fill="#ffcf2e"/><text x="${STAIRS + 143}" y="338" font-size="50" font-weight="900" fill="${DARK}" text-anchor="middle">6</text>${ruby("place.ximen", STAIRS - 40, 328, 31, { fill: "#fff", room: 200 })}<text x="${STAIRS - 40}" y="347" font-size="14" font-weight="700" fill="#fff" text-anchor="middle" letter-spacing="1">XIMEN STATION</text></g>`);

      // Black bollards with yellow tops along both kerbs, except at the crossing, and round stone seats
      for (const y of [TOP - 14, BOTTOM + 34]) for (let i = 0; i < 12; i++) { const x = 130 + i * 216; if (x > LEFT - 40 && x < RIGHT + 40) continue; solid(x, y, 26, 12); put(y, shade(x, y, 20, 6) + `<path d="M${x - 12} ${y}l3-46h18l3 46z" fill="#2b2e33"/>` + rect(x - 10, y - 46, 20, 8, "#ffcf2e", 'rx="3"')); }
      for (const [x, y, rider] of [[2240, 760, null], [2330, 772, ["#f4f6f7", "#2b2136"]], [2420, 760, null], [2200, 1250, null], [2300, 1262, ["#46506b", "#5b3a29"]], [420, 1254, null]]) {
        solid(x, y, 56, 24);
        put(y, shade(x, y, 36) + `<path d="M${x - 30} ${y - 6}v-22q0-12 30-12t30 12v22q0 9-30 9t-30-9z" fill="#a9a59c" stroke="#7d796f" stroke-width="2"/>` + oval(x, y - 29, 30, 10, "#c9c5bb") + (rider ? t.seated(x, y + 4, traveller(...rider), "front") : ""));
        if (!rider) t.sit(x, y - 2, { base: y + .5, view: "front" });
      }

      // Street lamps like stacks of round dishes, which Ximending is known for
      for (const [x, y] of [[300, 640], [1140, 640], [2520, 660]]) { solid(x, y, 24, 12); put(y, shade(x, y, 22, 6) + rect(x - 6, y - 560, 12, 560, "#8d979d") + rect(x - 6, y - 560, 4, 560, "#c9d0d3") + [[-34, 520, -14], [30, 450, 14], [-30, 380, -14], [28, 312, 14]].map(([dx, up, tilt]) => line(`M${x} ${y - up + 14}l${dx * .7} -8`, "#8d979d", 5) + `<ellipse cx="${x + dx}" cy="${y - up}" rx="30" ry="11" fill="#6f7a80" stroke="#4c565c" stroke-width="2" transform="rotate(${tilt} ${x + dx} ${y - up})"/><ellipse cx="${x + dx}" cy="${y - up + 5}" rx="20" ry="6" fill="#fff4c4" transform="rotate(${tilt} ${x + dx} ${y - up})"/>`).join("")); }

      // A food cart, friends taking a picture on the crossing, and people out for the day
      solid(1420, 640, 230, 46);
      put(640, shade(1420, 642, 130, 12) + at(1420, 590, traveller("#f0c419", "#2b2136"), "front") + [1346, 1494].map(x => `<circle cx="${x}" cy="624" r="17" fill="#1b1a20"/><circle cx="${x}" cy="624" r="7" fill="#8d969b"/>`).join("") + rect(1310, 556, 220, 52, "#e2504a") + rect(1310, 556, 220, 10, "#f7f3e8") + each(6, i => `<path d="M${1332 + i * 30} 556l7-30h8l7 30z" fill="#e8b24a"/><circle cx="${1343 + i * 30}" cy="520" r="11" fill="${["#f7c6d4", "#fff", "#c9e7b4"][i % 3]}"/>`) + [1318, 1516].map(x => rect(x, 420, 8, 140, "#8d979d")).join("") + `<path d="M1296 424h248l-16-40H1312z" fill="#e2504a"/>` + each(4, i => `<path d="M${1318 + i * 60} 384h28l4 40h-36z" fill="#f7f3e8"/>`));
      const phone = (x, y) => rect(x, y, 15, 26, "#1b1a20", 'rx="3"') + rect(x + 2, y + 3, 11, 19, "#9fd6ea");
      for (const [x, y, shirt, hair, view, extra] of [[1180, 1010, "#d9707a", "#2b2136", "front"], [1236, 1014, "#4f86c6", "#5b3a29", "front"], [1210, 1190, "#7c9a4d", "#2b2136", "back", phone(1228, 1078)], [1760, 760, "#7a5aa8", "#2b2136", "side"], [1690, 960, "#e0a22e", "#5b3a29", "side"], [980, 740, "#f4f6f7", "#2b2136", "side"], [2120, 900, "#c65d7b", "#2b2136", "back"], [240, 800, "#46506b", "#b9b9c3", "side"], [1620, 1230, "#4d8a5a", "#2b2136", "side"]]) { solid(x, y, 40, 14); put(y, shade(x, y, 26, 7) + at(x, y, traveller(shirt, hair), view) + (extra || "")); }

      // ---- Behind it all: the round white building with its tower, towers covered in screens, and the red brick of the old market hall
      const windows = (x, y, w, h, colour, gapX = 34, gapY = 30) => each(Math.floor(h / gapY), r => each(Math.floor(w / gapX), i => rect(x + 8 + i * gapX, y + 8 + r * gapY, gapX - 14, gapY - 14, colour)));
      const screen = (x, y, w, h, back, art) => rect(x - 5, y - 5, w + 10, h + 10, "#22252b", 'rx="4"') + rect(x, y, w, h, back) + art;
      const skyline = rect(-10, 190, 190, 290, "#b9a79a") + windows(-6, 200, 180, 260, "#7f98a3") + rect(176, 130, 200, 350, "#8c5a4e") + windows(180, 140, 190, 200, "#d9c3b4") + screen(196, 330, 160, 96, "#ffd9e4", `<circle cx="246" cy="378" r="30" fill="#fff"/><path d="M290 352h50M290 372h40M290 392h50" stroke="#d8436a" stroke-width="9"/>`)
        + rect(880, 96, 240, 384, "#5b5f6a") + windows(884, 104, 230, 140, "#9fb8c6") + screen(900, 250, 200, 150, "#8fdcf2", `<path d="M900 400q50-120 100-40t100-60v100z" fill="#fff" opacity=".75"/><circle cx="1050" cy="290" r="22" fill="#ffd23f"/>`)
        + `<path d="M1240 480V190q190-70 400 0v290z" fill="#eef0ef"/><path d="M1240 190q190-70 400 0v34q-210-66-400 0z" fill="#d3d8d8"/>` + each(9, i => line(`M${1262 + i * 44} ${228 - Math.sin(i / 8 * 3.14) * 34}V470`, "#d3d8d8", 3)) + screen(1290, 262, 170, 170, "#f7b36a", `<path d="M1310 420l34-110h62l34 110z" fill="#7a3a1c"/><path d="M1326 356h98" stroke="#fff" stroke-width="18"/>`) + screen(1480, 262, 130, 170, "#c7b6ee", `<circle cx="1545" cy="330" r="38" fill="#fff"/><path d="M1508 420q37-60 74 0z" fill="#6a3f9c"/>`)
        + rect(1610, 60, 120, 420, "#8fb5b0") + each(11, i => rect(1606, 80 + i * 36, 128, 12, "#dfeae8")) + oval(1670, 60, 60, 16, "#b9cfcb") + line("M1670 46V8", "#7d868b", 5)
        + rect(1770, 150, 230, 330, "#33363f") + screen(1786, 168, 198, 210, "#ff6f61", `<path d="M1786 378l70-110 44 60 34-40 50 90z" fill="#ffd0c2"/><path d="M1806 200h110M1806 226h74" stroke="#fff" stroke-width="12"/>`) + windows(1776, 388, 220, 80, "#ffdf9a")
        + `<path d="M2060 480V330l70-70h340l70 70v150z" fill="#b5523f"/><path d="M2040 336l80-86h360l80 86z" fill="#6f4a40"/>` + each(7, i => `<path d="M${2086 + i * 66} 470v-78q20-28 40 0v78z" fill="#f0e6d2"/><path d="M${2092 + i * 66} 470v-74q14-20 28 0v74z" fill="#5a3a30"/>`) + rect(2060, 356, 480, 9, "#f0e6d2") + `<path d="M2270 250l30-34 30 34z" fill="#f0e6d2"/>`;
      // The crossing: six bands of colour along the street, with a letter of TAIPEI on each
      const letters = ["I", "E", "P", "I", "A", "T"].map((letter, i) => `<text transform="translate(${RIGHT - 170 - i * 196} ${TOP + i * STRIPE + STRIPE - 5}) scale(1.9 1)" font-size="50" font-weight="900" fill="#fff" text-anchor="middle">${letter}</text>`).join("");
      const crossing = RAINBOW.map((colour, i) => rect(LEFT, TOP + i * STRIPE, RIGHT - LEFT, STRIPE + 1, colour)).join("") + each(90, i => rect(LEFT + (i * 211) % (RIGHT - LEFT - 40), TOP + 8 + (i * 67) % (STRIPE * 6 - 14), 26, 2, "#ffffff", 'opacity=".16"')) + letters;
      const paving = (y, h) => rect(0, y, 2640, h, "#c3beb4") + each(34, i => rect(i * 80, y, 2, h, "#aba69b")) + each(Math.ceil(h / 40), i => rect(0, y + i * 40, 2640, 2, "#aba69b"));
      return rect(0, 0, 2640, 480, "#cfdbe3") + oval(500, 90, 220, 40, "#e9eff3") + oval(1900, 60, 300, 44, "#e3eaef") + oval(1200, 40, 200, 30, "#dfe7ec") + skyline + paving(476, TOP - 476) + rect(0, 476, 2640, 20, "#1d2a3a20")
        + rect(0, TOP - 10, 2640, BOTTOM - TOP + 20, "#62656b") + rect(0, TOP - 10, 2640, 10, "#b5b0a5") + [[40, LEFT - 60], [RIGHT + 60, 2600]].map(([a, b]) => line(`M${a} ${(TOP + BOTTOM) / 2}H${b}`, "#fff", 5, 'stroke-dasharray="46 34"')).join("") + crossing + rect(0, BOTTOM + 4, 2640, 10, "#a8433a") + paving(BOTTOM + 14, 1400 - BOTTOM - 14);
    },
  };
  return { station, street };
})();
