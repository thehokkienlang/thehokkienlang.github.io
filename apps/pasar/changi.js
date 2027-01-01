// Changi Airport in Singapore: Terminal 1, in three rooms. The bus stop is in the basement, as in real life (stop 95029). Above it is the departure
// hall, where you check in under Kinetic Rain, the two clouds of copper raindrops that hang there. Terminal 1 is the one that faces Jewel: on
// OpenStreetMap the waterfall is about 140 m straight across the road from this hall, so you see it in the distance through the glass.
// Past the gates room's doors are the two gates, with the Water Lily Garden between them. All of it is squeezed to fit.
const PASAR_CHANGI = (() => {
  "use strict";
  const COPPER = ["#c9814f", "#b06a3c", "#e0a06c"];
  const words = (t, cx, top, width, colour, text, size = 28) => t.rect(cx - width / 2, top, width, 60, colour, 'rx="6" stroke="#fff" stroke-width="3"') + `<text x="${cx}" y="${top + 40}" font-size="${size}" font-weight="800" fill="#ffd23f" text-anchor="middle">${text}</text>`;
  const plane = (x, y, size, tail) => `<g transform="translate(${x} ${y}) scale(${size})"><path d="M-150 0Q-132-30-60-30H80Q140-24 150 0 140 22 80 26H-60Q-136 24-150 0z" fill="#fff"/><path d="M-138-14L-172-78h34l54 50z" fill="${tail}"/><path d="M-20 6L-84 62h44L52 8z" fill="#cfd9df"/>${Array.from({ length: 9 }, (_, i) => `<ellipse cx="${-52 + i * 17}" cy="-10" rx="5" ry="6" fill="#4d7f9c"/>`).join("")}</g>`;
  const bag = ({ rect, line, oval }, x, y, colour) => rect(x - 14, y - 46, 28, 42, colour, 'rx="5"') + line(`M${x - 7} ${y - 46}v-20h14v20`, "#4c5660", 4) + oval(x - 8, y - 3, 4, 4, "#2b2136") + oval(x + 8, y - 3, 4, 4, "#2b2136");
  const travellers = (t, list) => { for (const [x, y, shirt, hair, view, colour] of list) { t.solid(x + 14, y, 84, 16); t.put(y, t.at(x, y, t.traveller(shirt, hair), view) + bag(t, x + 42, y, colour)); } };
  const seats = ({ rect, oval, each, put, solid, sit }, cx, base, back = "#3d4a5c", pad = "#56677d") => { solid(cx, base, 250, 44); for (let i = 0; i < 4; i++) sit(cx - 91 + i * 60, base + 4, { base }); put(base, oval(cx, base, 136, 12, "#1d2a3a2e") + rect(cx - 120, base - 14, 240, 6, "#7d8890") + each(4, i => rect(cx - 118 + i * 60, base - 74, 54, 42, back, 'rx="8"') + rect(cx - 118 + i * 60, base - 36, 54, 20, pad, 'rx="6"'))); };
  // A box of orchids, which are all over the airport
  const orchids = ({ rect, oval, line, each, put, solid }, cx, base, wide = 150) => { solid(cx, base, wide, 30); put(base, oval(cx, base, wide / 2 + 12, 9, "#1d2a3a33") + each(Math.floor(wide / 15), i => `<path d="M${cx - wide / 2 + 8 + i * 15} ${base - 30}q-14-22 ${i % 3 * 8 - 10}-44 12 14 16 42z" fill="${i % 2 ? "#4d8a4a" : "#3b7440"}"/>`) + each(Math.floor(wide / 24), i => { const x = cx - wide / 2 + 14 + i * 24, top = base - 92 - (i % 3) * 13; return line(`M${x} ${base - 30}Q${x + 2} ${top + 20} ${x + 10} ${top}`, "#5f8f4c", 3) + each(4, k => `<circle cx="${x + 9 - k * 2.5}" cy="${top + 2 + k * 11}" r="6" fill="${["#b05cc0", "#c77fd3", "#9a46ad"][(i + k) % 3]}"/><circle cx="${x + 9 - k * 2.5}" cy="${top + 2 + k * 11}" r="2" fill="#fff3c4"/>`); }) + rect(cx - wide / 2, base - 34, wide, 34, "#5f2a28", 'rx="3"') + rect(cx - wide / 2, base - 34, wide, 6, "#7d3d38", 'rx="3"')); };
  const column = ({ rect, oval, put, solid }, x, base = 1010) => { solid(x, base, 54, 30); put(base, oval(x, base, 44, 11, "#1d2a3a33") + rect(x - 25, base - 450, 50, 450, "#e6e3dc") + rect(x - 25, base - 450, 14, 450, "#f6f4ef") + rect(x - 29, base - 22, 58, 22, "#9a958a"), [x, 40, 430]); };
  // Glass lift doors with a picture of where the lift goes
  const lift = ({ rect, line, put, solids }, cx, who, picture) => {
    solids.push([cx - 120, 440, cx + 120, 540]);
    put(540, `<g role="button" tabindex="0" data-person="${who}" aria-label="Lift">` + rect(cx - 124, 250, 248, 296, "none", 'class="halo" rx="10"') + rect(cx - 116, 256, 232, 284, "#8d989e") + rect(cx - 96, 276, 192, 264, "#cfe3ea") + rect(cx - 96, 276, 94, 264, "#b9d4de") + line(`M${cx} 276V540`, "#6e7b85", 4) + line(`M${cx - 78} 300l40-18M${cx + 20} 330l56-26`, "#fff", 4, 'opacity=".7"') + rect(cx - 52, 196, 104, 54, "#26343c", 'rx="6" stroke="#fff" stroke-width="3"') + `<g transform="translate(${cx} 223)">${picture}</g></g>`);
  };
  const BUS = '<rect x="-22" y="-17" width="44" height="30" rx="5" fill="#fff"/><path d="M-17-12h34v12h-34z" fill="#26343c"/><circle cx="-12" cy="14" r="5" fill="#fff"/><circle cx="12" cy="14" r="5" fill="#fff"/><circle cx="-14" cy="7" r="2" fill="#26343c"/><circle cx="14" cy="7" r="2" fill="#26343c"/>';
  const PLANE = '<path d="M-26 4l10-4h12L-14-18h7L10-1h12q8 1 8 4t-8 4H10L-7 20h-7L-4 7h-12z" fill="#fff"/>';

  // ---- The departure hall
  // Jewel across the road: a glass dome that dips in the middle, with the waterfall falling through it and a forest round the sides
  function jewel({ rect, line, oval, each }, cx, ground) {
    const half = 470, dome = `M${cx - half} ${ground}C${cx - half + 6} ${ground - 120} ${cx - 300} ${ground - 212} ${cx - 130} ${ground - 214}Q${cx - 50} ${ground - 212} ${cx - 34} ${ground - 176}H${cx + 34}Q${cx + 50} ${ground - 212} ${cx + 130} ${ground - 214}C${cx + 300} ${ground - 212} ${cx + half - 6} ${ground - 120} ${cx + half} ${ground}z`;
    const terrace = (row, i) => { const y = ground - 12 - row * 34, reach = 420 - row * 62; return [-1, 1].map(side => oval(cx + side * (reach - i * 44), y - (i % 2) * 7, 30, 20, ["#4d8a4a", "#3b7440", "#6aa257"][(i + row) % 3])).join(""); };
    return `<clipPath id="jewel"><path d="${dome}"/></clipPath><path d="${dome}" fill="#d5ecf2"/><g clip-path="url(#jewel)">` + each(4, row => rect(cx - 470, ground - 6 - row * 34, 940, 5, "#e9efe8") + each(8 - row, i => terrace(row, i)))
      + `<path d="M${cx - 30} ${ground - 180}h60l-9 180h-42z" fill="#eefaff"/>` + each(7, i => line(`M${cx - 25 + i * 8.4} ${ground - 178}L${cx - 18 + i * 6} ${ground}`, i % 2 ? "#ffffff" : "#a9d9ec", 3, 'class="falls" stroke-dasharray="26 9"')) + each(5, i => `<circle class="steam" cx="${cx - 32 + i * 16}" cy="${ground - 8}" r="${9 + i % 2 * 4}" fill="#fff" style="animation-delay:${i * .4}s"/>`)
      + each(25, i => line(`M${cx - 480 + i * 40} ${ground}l120-230M${cx - 480 + i * 40} ${ground}l-120-230`, "#ffffff", 1.6, 'opacity=".75"')) + each(6, i => line(`M${cx - 480} ${ground - 34 - i * 34}h960`, "#ffffff", 1.6, 'opacity=".6"')) + `</g><path d="${dome}" fill="none" stroke="#8fb3c0" stroke-width="5"/>`;
  }
  // Kinetic Rain: copper drops on wires, held in a wave
  const rain = ({ line, each }, cx, turn) => `<g aria-hidden="true">` + each(54, i => { const col = i % 18, row = Math.floor(i / 18), x = cx - 153 + col * 18 + row * 6, y = 214 + row * 16 + Math.sin(col / 17 * Math.PI * 2 + turn + row * .7) * 46; return line(`M${x} 60V${y.toFixed(1)}`, "#8d9aa3", .8, 'opacity=".55"') + `<path class="raindrop" style="animation-delay:${(-col * .28 - row * .2).toFixed(2)}s" d="M${x} ${(y - 11).toFixed(1)}q7 9 6 14a6 6 0 0 1-12 0q-1-5 6-14z" fill="${COPPER[(col + row) % 3]}"/>`; }) + "</g>";

  function hall(t) {
    const { rect, oval, line, each, put, solid, solids, at, person } = t;
    // Check-in, with the belt that takes the luggage away behind the clerk
    solids.push([560, 440, 1000, 540]);
    put(540, `<g data-talk="checkin">` + rect(570, 250, 420, 200, "#efe9df") + each(3, i => rect(588 + i * 136, 262, 112, 54, "#26343c", 'rx="5"') + each(3, k => rect(598 + i * 136, 272 + k * 14, 60 + (k * 17) % 32, 6, k ? "#9fd0c0" : "#ffd75e"))) + PASAR_TRANSPORT.belt(570, 424, 420) + at(780, 504, person("checkin"), "front")
      + rect(570, 446, 420, 14, "#fbfcfd") + rect(570, 460, 420, 80, "#6b4a9c") + each(3, i => rect(586 + i * 136, 474, 116, 54, "#ffffff2b", 'rx="6"')) + rect(606, 424, 44, 22, "#2f3b4c", 'rx="3"') + rect(900, 424, 44, 22, "#2f3b4c", 'rx="3"') + "</g>" + words(t, 780, 178, 300, "#15181c", "CHECK-IN", 30));
    lift(t, 270, "changiDown", BUS);

    // The way through to the gates: a row of automatic gates
    solids.push([2150, 440, 2510, 540]);
    put(540, `<g role="button" tabindex="0" data-person="changiIn" aria-label="Departure gates">` + rect(2146, 250, 368, 296, "none", 'class="halo" rx="10"') + rect(2154, 256, 352, 284, "#dfe6ea") + rect(2174, 276, 312, 264, "#f7f2e6") + rect(2174, 276, 312, 40, "#fffdf3") + each(4, i => rect(2178 + i * 92, 462, 22, 78, "#4c5660", 'rx="6"') + rect(2182 + i * 92, 468, 14, 10, i === 2 ? "#e0503c" : "#6fe08a", 'rx="3"')) + each(3, i => i === 1 ? "" : rect(2201 + i * 92, 480, 30, 46, "#9fd3ea", 'opacity=".75" rx="4"') + rect(2237 + i * 92, 480, 30, 46, "#9fd3ea", 'opacity=".75" rx="4"')) + "</g>" + words(t, 2330, 178, 320, "#15181c", "DEPARTURES", 30));
    put(541, rain(t, 1200, 0) + rain(t, 1950, Math.PI));

    // Machines to check in at, seats, flowers, columns and travellers
    for (const x of [1290, 1400, 1510, 1620]) { solid(x, 700, 62, 26); put(700, oval(x, 700, 40, 9, "#1d2a3a33") + rect(x - 9, 636, 18, 60, "#8d9aa3") + rect(x - 28, 690, 56, 10, "#6f7b82", 'rx="4"') + rect(x - 32, 560, 64, 88, "#f4f7f8", 'rx="8" stroke="#8d9aa3" stroke-width="3"') + rect(x - 24, 570, 48, 44, "#6b4a9c", 'rx="4"') + rect(x - 16, 579, 32, 6, "#fff") + rect(x - 16, 592, 22, 6, "#d9c9f0") + rect(x - 15, 626, 30, 7, "#26242a", 'rx="2"')); }
    seats(t, 1960, 860); seats(t, 2340, 860); seats(t, 420, 860); seats(t, 1540, 940);
    for (const x of [640, 1180, 1760, 2160]) column(t, x);
    orchids(t, 910, 980, 200); orchids(t, 1300, 1120, 170); orchids(t, 1900, 1120, 170); orchids(t, 2480, 640, 110);
    travellers(t, [[660, 640, "#c65d7b", "#2b2136", "back", "#2f6f9f"], [1080, 860, "#5b7fb0", "#b9b9c3", "side", "#c8372b"], [1700, 1000, "#e0a22e", "#5b3a29", "side", "#4d8a5a"], [2080, 700, "#4d8a5a", "#2b2136", "back", "#e0a22e"]]);

    // The ceiling, the glass wall and the floor
    const from = 1040, to = 2120, mid = 1575;
    return rect(0, 0, 2640, 476, "#eee8dc") + rect(from, 120, to - from, 326, "url(#sky)") + oval(1160, 176, 70, 14, "#ffffffb0") + oval(1990, 160, 84, 15, "#ffffffb0") + jewel(t, mid, 416)
      + rect(from, 414, to - from, 32, "#74767b") + each(12, i => rect(from + 20 + i * 92, 428, 44, 4, "#f4f6f7")) + each(10, i => oval(from + 40 + i * 112, 412, 34, 11, i % 2 ? "#5d9a4f" : "#4d8a4a"))
      + each(10, i => rect(from - 5 + i * 120, 120, 9, 326, "#3d454c")) + rect(from - 5, 256, to - from + 9, 6, "#3d454c") + rect(from - 5, 116, to - from + 9, 9, "#3d454c")
      + rect(0, 0, 2640, 76, "#fbfaf6") + each(23, i => `<path d="M${i * 120 - 10} 76q60-46 120 0z" fill="#e5e1d8"/>` + rect(i * 120 + 36, 22, 48, 9, "#fff6cf", 'rx="4"')) + rect(0, 76, 2640, 6, "#cfc8ba")
      + each(5, i => rect(30 + i * 104, 130, 96, 316, i % 2 ? "#d3d6d4" : "#dcdfdc")) + each(3, i => rect(2130 + i * 170, 130, 162, 316, i % 2 ? "#d3d6d4" : "#dcdfdc")) + each(5, i => rect(30 + i * 104, 88, 96, 34, "#a9d3e2"))
      + `<text x="780" y="128" font-size="34" font-weight="800" fill="#4a3a6a" text-anchor="middle" letter-spacing="5">CHANGI AIRPORT · SIN</text>` + rect(0, 446, 2640, 30, "#b8ab94") + rect(0, 476, 2640, 924, "url(#terrazzo)") + rect(0, 476, 2640, 924, "#8f857c", 'opacity=".26"') + rect(0, 900, 2640, 26, "#2b2d30", 'opacity=".5"') + each(4, row => each(20, i => rect(1060 + i * 54, 486 + row * 20, 34, 8 - row, "#fff", `opacity="${.4 - row * .08}"`))) + rect(0, 1290, 2640, 110, "#b8ab94") + rect(0, 1290, 2640, 8, "#94866e");
  }

  // ---- The basement, where the public buses stop
  function basement(t) {
    const { rect, oval, line, each, put, solid, busStop } = t;
    lift(t, 900, "changiUp", PLANE);
    busStop("busChangi", "singapore");
    for (const x of [420, 1180, 1940, 2420]) { solid(x, 900, 84, 40); put(900, oval(x, 900, 62, 13, "#1d2a3a40") + rect(x - 40, 420, 80, 480, "#a9a59c") + rect(x - 40, 420, 18, 480, "#bdb9b0") + rect(x - 40, 800, 80, 100, "#26242a") + `<svg x="${x - 40}" y="800" width="80" height="100">${each(6, i => `<path d="M${-60 + i * 36} 100l60-100h18l-60 100z" fill="#f0c419"/>`)}</svg>`, [x, 46, 470]); }
    seats(t, 700, 800, "#2f6f5c", "#3f8f78"); seats(t, 1560, 800, "#2f6f5c", "#3f8f78");
    travellers(t, [[1700, 1120, "#c65d7b", "#2b2136", "side", "#2f6f9f"], [1000, 1060, "#5b7fb0", "#b9b9c3", "front", "#c8372b"], [2200, 760, "#4d8a5a", "#5b3a29", "side", "#e0a22e"]]);
    // A low ceiling of concrete beams with pipes under it, tiled walls, and the road the buses come in on
    return rect(0, 0, 2640, 476, "#8d8a84") + each(12, i => rect(i * 230, 0, 64, 150, "#7b7872") + rect(i * 230, 0, 12, 150, "#98948d")) + rect(0, 150, 2640, 10, "#67645f") + [[172, 12, "#b9bfc1"], [192, 8, "#c8372b"], [208, 14, "#9aa3a8"]].map(([y, h, c]) => rect(0, y, 2640, h, c)).join("") + each(11, i => rect(60 + i * 240, 128, 140, 12, "#fffdf0", 'rx="5"'))
      + rect(0, 236, 2640, 210, "#d9d4c8") + each(7, i => line(`M0 ${262 + i * 28}H2640`, "#c6c0b2", 2)) + each(44, i => line(`M${i * 60} 236V446`, "#c6c0b2", 2)) + rect(0, 330, 2640, 26, "#2f6f5c")
      + [1440, 2080].map((x, i) => rect(x, 262, 210, 150, "#f7f9f9", 'stroke="#66727a" stroke-width="6"') + (i ? rect(x + 8, 270, 194, 134, "#9fd3ea") + plane(x + 105, 344, .5, "#d9452f") : rect(x + 8, 270, 194, 134, "#3b7440") + each(4, k => oval(x + 40 + k * 44, 352 - (k % 2) * 30, 22, 9, "#6aa257") + `<circle cx="${x + 40 + k * 44}" cy="${346 - (k % 2) * 30}" r="8" fill="#f2a7c3"/>`))).join("")
      + rect(0, 446, 2640, 30, "#67645f") + rect(0, 476, 2640, 790, "#b9b5ab") + each(22, i => line(`M${i * 120} 476V1266`, "#aca89d", 3)) + each(7, i => line(`M0 ${590 + i * 112}H2640`, "#aca89d", 3)) + rect(0, 1228, 2640, 24, "url(#bumps)") + each(38, i => rect(i * 70, 1262, 70, 20, i % 2 ? "#fff" : "#2e2c30")) + rect(0, 1282, 2640, 118, "#5d5f65") + rect(0, 1290, 2640, 4, "#f0c419");
  }

  // ---- Past the checks: the two gates
  function gates(t) {
    const { rect, oval, line, each, put, solid, solids, at, traveller } = t;
    const gate = (cx, who, letter) => {
      solids.push([cx - 170, 440, cx + 170, 540]);
      put(540, `<g role="button" tabindex="0" data-person="${who}" aria-label="Gate ${letter}"><rect class="halo" x="${cx - 176}" y="170" width="352" height="376" rx="12"/>` + rect(cx - 164, 250, 328, 290, "#3d4a5c") + rect(cx - 150, 264, 210, 276, "#cfe3ea") + rect(cx - 150, 430, 210, 110, "#8d9aa3") + `<path d="M${cx - 150} 540l70-120h70l70 120z" fill="#6e7b85"/>` + line(`M${cx - 45} 264V540`, "#7d8f9b", 7) + rect(cx + 76, 276, 76, 66, "#15191f", 'rx="5"') + each(3, i => rect(cx + 84, 286 + i * 18, 58 - (i * 17) % 26, 8, i ? "#9fd0c0" : "#ffd75e")) + rect(cx + 74, 470, 84, 70, "#6b4a9c") + rect(cx + 68, 462, 96, 10, "#fbfcfd") + at(cx + 20, 540, traveller("#6b4a9c", "#2b2136"), "front") + "</g>" + words(t, cx, 178, 200, "#15181c", `GATE ${letter}`));
    };
    gate(620, "gateLeft", "A"); gate(2060, "gateRight", "B");
    // The way back to the hall, which is how people leave when they land
    solids.push([1220, 440, 1420, 540]);
    put(540, `<g role="button" tabindex="0" data-person="changiOut" aria-label="Way out">` + rect(1212, 262, 216, 284, "none", 'class="halo" rx="10"') + rect(1220, 268, 200, 272, "#dfe6ea") + rect(1238, 286, 164, 254, "#f7f2e6") + rect(1238, 286, 164, 34, "#fffdf3") + "</g>" + words(t, 1320, 178, 240, "#15181c", "ARRIVALS"));

    // The Water Lily Garden, which Terminal 1 really has on this side
    solid(1340, 860, 470, 150);
    put(860, oval(1340, 806, 246, 72, "#7a6552") + oval(1340, 798, 232, 64, "#8f7863") + oval(1340, 798, 212, 54, "#2f7f92") + oval(1340, 794, 190, 44, "#3f9db3") + [[1220, 790], [1290, 816], [1370, 780], [1440, 808], [1330, 770], [1480, 784], [1400, 826], [1250, 766]].map(([x, y], i) => `<path d="M${x} ${y}l24-5a25 11 0 1 1-6-6z" fill="${i % 2 ? "#4d8a4a" : "#63a055"}"/>` + (i % 3 === 2 ? "" : each(5, k => `<path d="M${x - 4} ${y - 4}q${-12 + k * 6}-10 ${-10 + k * 5}-${18 + (k === 2 ? 5 : 0)} ${8 - k * 2} 6 ${10 - k * 5} 18z" fill="${k % 2 ? "#f7c6da" : "#ee9cbd"}"/>`) + `<circle cx="${x - 4}" cy="${y - 9}" r="3" fill="#ffe08a"/>`)).join(""), [1340, 250, 120]);
    for (const [cx, base] of [[460, 760], [780, 760], [460, 920], [780, 920], [1900, 760], [2220, 760], [1900, 920], [2220, 920]]) seats(t, cx, base);
    for (const x of [200, 1020, 1660, 2460]) column(t, x, 1060);
    orchids(t, 1340, 1130, 260); orchids(t, 300, 600, 110); orchids(t, 2400, 600, 110);
    travellers(t, [[960, 640, "#c65d7b", "#2b2136", "side", "#2f6f9f"], [1740, 660, "#5b7fb0", "#b9b9c3", "back", "#c8372b"], [1120, 1090, "#e0a22e", "#5b3a29", "side", "#4d8a5a"], [2380, 1060, "#4d8a5a", "#2b2136", "side", "#e0a22e"]]);

    // The ceiling, the windows over the runway and a patterned carpet
    return rect(0, 0, 2640, 476, "#eee8dc") + rect(0, 0, 2640, 100, "#fbfaf6") + each(22, i => rect(24 + i * 120, 30, 76, 14, "#fff6cf", 'rx="6"')) + rect(0, 96, 2640, 6, "#cfc8ba") + rect(0, 102, 2640, 32, "#9a6233") + each(5, i => rect(0, 106 + i * 6, 2640, 2, "#7d4d26"))
      + [[20, 420], [820, 370], [1450, 410], [2250, 370]].map(([x, w], i) => rect(x, 140, w, 300, "#a9d8ee") + rect(x, 356, w, 84, "#a8b0b4") + rect(x, 352, w, 8, "#7fb58a") + plane(x + w / 2, 330, .86, ["#d9452f", "#f0c419", "#2f7a9e", "#d9452f"][i]) + each(4, k => rect(x - 4 + k * w / 3, 136, 8, 308, "#7d8f9b")) + rect(x, 136, w, 8, "#7d8f9b")).join("")
      + rect(0, 446, 2640, 30, "#b8ab94") + rect(0, 476, 2640, 924, "#b98a3e") + each(44, i => each(15, k => rect(i * 60 + (k % 2) * 30, 480 + k * 56, [44, 26, 34][(i + k) % 3], [14, 24, 10][(i * 2 + k) % 3], ["#d3a552", "#9a6c2c", "#a8553a", "#e0bb6e"][(i * 3 + k) % 4], 'opacity=".7"'))) + rect(0, 560, 2640, 60, "#d8c6a4") + rect(0, 560, 2640, 4, "#b8ab94") + rect(0, 616, 2640, 4, "#b8ab94") + rect(0, 1290, 2640, 110, "#b8ab94") + rect(0, 1290, 2640, 8, "#94866e");
  }
  return { start: { x: 270, y: 660 }, paint: hall, stop: { start: { x: 1468, y: 1180 }, paint: basement }, gates: { start: { x: 1320, y: 660 }, paint: gates } };
})();
