// The world map: Singapore, Taipei and Tainan, each with places joined by paths. You start from HOMES and can travel
// to the other areas. The map is the same for both; only `about` and `how` depend on the home. See docs/pasar-storyline.md.
// `label` puts a scroll beside its place where below would hide a route, and `scroll` hangs it somewhere else, clear of a city's shape.
// Names come from the place.* lines in dialogue.txt. Positions are on a 640 x 600 sheet.
const PASAR_MAP = (() => {
  "use strict";
  const HOMES = { singapore: { start: "home" }, taipei: { start: "home" } };
  const AREAS = {
    singapore: { line: "place.singapore", at: [176, 366], how: { taipei: "Fly there" },
      about: { singapore: "You're staying with 阿媽. She is hungry, and you have a few days off.", taipei: "Hokkien in another country, with Malay and English words mixed in." },
      paths: ["M260 432C190 390 140 330 122 238", "M260 432C250 370 300 320 312 238", "M260 432C330 420 440 340 512 238", "M260 432C330 470 410 456 486 424", "M260 432C230 446 190 446 160 436"],
      places: {
        market: { line: "place.hawker", at: [260, 432], go: "market", about: { singapore: "Block 505 in Jurong West. Buy dinner, and eat it with 阿媽.", taipei: "Block 505 in Jurong West. Everyone is fast, and nobody says welcome. It isn't rude." } },
        wet: { line: "place.market", at: [160, 436], small: true, label: "left", go: "wet", about: { singapore: "The other half of Block 505. Ask what things are, how to cook them and what they cost.", taipei: "The other half of Block 505, with vegetables you have never seen." } },
        clinic: { line: "sign.clinic", at: [312, 238], label: "right", go: "clinic", about: { singapore: "The polyclinic a few stops away. 阿媽 has a cough, and says it's nothing.", taipei: "The polyclinic near Block 505. 阿媽 says she doesn't need it." } },
        home: { line: "place.home", at: [122, 238], label: "right", go: "flat", about: { singapore: "阿媽's flat, up in the lift of Block 503A, beside the hawker centre. Watch some TV, or talk to her.", taipei: "阿媽's flat. She has been told you're coming, and has cooked too much." } },
        chinatown: { line: "place.chinatown", at: [486, 424], about: { singapore: "Pick up something nice to bring to your hosts.", taipei: "The shopfronts and temples feel familiar. The weather doesn't." } },
        airport: { line: "place.airport", at: [512, 238], label: "right", go: "changi", about: { singapore: "Changi. Check in, find your gate and fly to Taoyuan.", taipei: "You land, and someone is already speaking Hokkien, almost like yours." } },
      } },
    taipei: { line: "place.taipei", at: [508, 122], scroll: [532, 122], label: "right", how: { singapore: "Fly to Taoyuan, then take the MRT" },
      about: { singapore: "Your Hokkien sounds a little foreign here. It's a good way to start a conversation.", taipei: "You live here with 阿公. He thinks it's time you used your Hokkien with strangers." },
      mrt: "M110 400C200 446 290 412 380 412", red: "M380 412C392 340 366 240 372 170", // the airport line; the Red Line to Shuanglian
      paths: ["M372 170C352 215 300 262 240 262", "M380 412C400 340 450 246 540 238", "M380 412C400 480 480 476 575 476"],
      places: {
        home: { line: "place.home", at: [575, 476], about: { singapore: "Tea with 阿公, an old family friend. Good luck refusing a fourth helping.", taipei: "You live here with 阿公. He is particular about his supper." } },
        shuanglian: { line: "place.shuanglian", at: [372, 170], small: true, label: "right", go: "shuanglian", about: { singapore: "The MRT station for Ningxia Night Market, on the Red Line. Ask which exit to take.", taipei: "One of the stops on your way back to 阿公." } },
        night: { line: "place.night", at: [240, 262], go: "night", about: { singapore: "Ask what things are before you buy, and explain what 菜頭粿 is like in Singapore.", taipei: "Supper for 阿公, from stalls you have known all your life." } },
        opera: { line: "place.opera", at: [540, 238], about: { singapore: "You catch about half of it. The person beside you explains the rest.", taipei: "阿公's favourite. He sings along, loudly." } },
        station: { line: "place.taipeiStation", at: [380, 412], label: "right", go: "taipeiStation", about: { singapore: "The MRT and the fast trains meet here. Go on to the night market, or take the train south to Tainan.", taipei: "The train south to Tainan leaves from here." } },
        airport: { line: "place.taoyuan", at: [110, 400], go: "airport", about: { singapore: "You land here. Show your passport, ask the way, and buy an MRT ticket to Taipei.", taipei: "The way to Singapore." } },
      } },
    tainan: { line: "place.tainan", at: [438, 374], scroll: [444, 412], how: { singapore: "Fly to Taoyuan, take the MRT to Taipei Station, then the fast train", taipei: "Take the high-speed rail" },
      about: { singapore: "Slower and sweeter. People want to chat first and sell second.", taipei: "The same island, but people can tell you're a northerner the moment you speak." },
      paths: ["M456 200C430 230 400 260 364 292", "M364 292C300 280 240 250 190 208", "M364 292C280 284 232 330 204 416"],
      places: {
        station: { line: "place.tainanStation", at: [456, 200], label: "right", go: "tainanStation", about: { singapore: "Nobody is in a hurry, which takes some getting used to. The bus to the temple stops outside.", taipei: "The first person you ask for directions teases you about your accent." } },
        market: { line: "place.morning", at: [364, 292], about: { singapore: "The opposite of Block 505. Come early and stay to talk.", taipei: "Breakfast, with more choices than you knew existed." } },
        temple: { line: "place.temple", at: [190, 208], go: "temple", about: { singapore: "Some of it you know from Singapore. Find out which door to use, and offer to help set up a festival.", taipei: "There's a festival to set up, and you've just been given a job." } },
        harbour: { line: "place.harbour", at: [204, 416], about: { singapore: "Sunset, with whoever you met this morning.", taipei: "An afternoon of doing nothing in particular." } },
      } },
  };

  // ---- Drawing
  const rect = (x, y, w, h, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
  const oval = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
  const shape = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
  const line = (d, colour, width, more = "") => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" ${more}/>`;
  const each = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
  const at = (x, y, size, svg) => `<g transform="translate(${x} ${y}) scale(${size})">${svg}</g>`;
  const all = (spots, draw) => spots.map(([x, y, size = 1]) => at(x, y, size, draw)).join("");

  const shade = oval(0, 0, 20, 6, "#1d4a2c", 'opacity=".28"');
  const tree = shade + rect(-3, -16, 6, 16, "#8a5a34") + oval(0, -28, 17, 16, "#3f8f4a") + oval(-5, -33, 9, 8, "#6bb95c");
  const pine = shade + rect(-3, -10, 6, 10, "#7a4f2e") + shape("M0-52L15-26H-15zM0-38L19-8H-19z", "#2f7a55") + shape("M0-52L5-43-8-28-15-26z", "#55a673");
  const palm = shade + line("M0 0Q5-20 1-38", "#a9753f", 6) + each(5, i => `<path d="M1-38q16-10 24 6-12-6-24-6z" fill="${i % 2 ? "#4da657" : "#358446"}" transform="rotate(${-150 + i * 58} 1 -38)"/>`);
  const peak = shape("M-62 0Q-30-60 0-88 34-54 64 0z", "#5b9a6a") + shape("M0-88Q34-54 64 0H12Q22-44 0-88z", "#437d58") + shape("M0-88Q-14-74-22-64l10 4 8-8 8 10 10-8Q8-80 0-88z", "#f3fbf4");
  const cloud = `<g opacity=".94">${oval(0, 0, 38, 13, "#fff")}${oval(-13, -9, 17, 14, "#fff")}${oval(11, -12, 21, 17, "#fff")}${oval(2, 5, 32, 7, "#d5ecf5")}</g>`;
  const boat = shape("M-22 0h44l-8 13h-28z", "#b5452f") + rect(-1, -34, 3, 34, "#6d4a2f") + shape("M4-33Q26-20 21-3H4z", "#fff4dc") + shape("M-3-28Q-18-16-16-3h13z", "#f0c776") + line("M-28 17q7-6 14 0t14 0 14 0 14 0", "#e9fbff", 3);
  const plane = shape("M-30 0Q-26-8-8-8H18Q32-6 34 0 30 6 18 7H-10Q-26 6-30 0z", "#fff", 'stroke="#38617f" stroke-width="2.5"') + shape("M-6-2L-22 20h12L12 2z", "#e8684a", 'stroke="#38617f" stroke-width="2"') + shape("M-26-3L-36-18h10l12 12z", "#e8684a", 'stroke="#38617f" stroke-width="2"') + each(4, i => oval(-6 + i * 8, -2.5, 2, 2, "#38617f"));
  const flats = (colour, trim) => oval(0, 1, 34, 7, "#1d4a2c", 'opacity=".25"') + rect(-28, -62, 56, 62, colour, 'stroke="#4c3b45" stroke-width="2"') + rect(-32, -67, 64, 7, trim, 'stroke="#4c3b45" stroke-width="2"') + each(12, i => rect(-22 + (i % 4) * 12, -54 + Math.floor(i / 4) * 16, 8, 9, "#59758a")) + each(3, i => rect(-28, -42 + i * 16, 56, 3, trim));
  const hall = shape("M-44-22L-36-42H36l8 20z", "#e2b93b", 'stroke="#4c3b45" stroke-width="2"') + rect(-38, -22, 76, 22, "#fff3d8", 'stroke="#4c3b45" stroke-width="2"') + each(4, i => rect(-32 + i * 17, -15, 13, 15, ["#d9594a", "#4d8a5a", "#3b78b5", "#e58f3a"][i])) + each(8, i => rect(-38 + i * 9.5, -24, 9.5, 6, i % 2 ? "#fff" : "#d9452f"));
  const shophouses = each(3, i => rect(-42 + i * 28, -44, 28, 44, ["#e9a3a0", "#9fd0c0", "#f1cf83"][i], 'stroke="#4c3b45" stroke-width="2"') + shape(`M${-44 + i * 28}-44l4-11h24l4 11z`, "#b5553b", 'stroke="#4c3b45" stroke-width="2"') + each(2, j => rect(-37 + i * 28 + j * 10, -37, 7, 13, "#4d6f78")) + rect(-36 + i * 28, -17, 16, 17, "#6b4a3a"));
  const control = rect(-7, -60, 14, 60, "#eef2f2", 'stroke="#4c3b45" stroke-width="2"') + shape("M-17-76h34l-5 17h-24z", "#7fb8d4", 'stroke="#4c3b45" stroke-width="2"') + rect(-14, -82, 28, 7, "#e8684a", 'stroke="#4c3b45" stroke-width="2"') + rect(8, -18, 46, 18, "#dfe7e8", 'stroke="#4c3b45" stroke-width="2"') + each(4, i => rect(14 + i * 10, -13, 7, 7, "#59758a"));
  const tower = rect(-24, -18, 48, 18, "#7fae9f", 'stroke="#2f5a55" stroke-width="2"') + each(6, i => shape(`M${-15 + i} ${-18 - i * 15}h${30 - i * 2}l4-15h-${38 - i * 2}z`, i % 2 ? "#7ec4b0" : "#69b09d", 'stroke="#2f5a55" stroke-width="2"')) + rect(-7, -118, 14, 11, "#7ec4b0", 'stroke="#2f5a55" stroke-width="2"') + line("M0-118V-140", "#2f5a55", 3);
  const temple = rect(-36, -28, 72, 28, "#c8372b", 'stroke="#5b2c23" stroke-width="2"') + each(4, i => rect(-32 + i * 19, -28, 6, 28, "#8e2219")) + rect(-7, -20, 14, 20, "#3b1f1c") + shape("M-52-34Q-36-32-30-50H30Q36-32 52-34 44-22 32-26H-32Q-44-22-52-34z", "#e58a2c", 'stroke="#5b2c23" stroke-width="2"') + shape("M-34-52Q-22-52-18-64H18Q22-52 34-52 28-46 20-48H-20Q-28-46-34-52z", "#f0a63a", 'stroke="#5b2c23" stroke-width="2"') + line("M-14-65q6-9 14-3 8-6 14 3", "#3f8f7a", 4);
  const station = rect(-42, -32, 84, 32, "#e7cfa7", 'stroke="#4c3b45" stroke-width="2"') + shape("M-48-32L-34-52H34l14 20z", "#a8563c", 'stroke="#4c3b45" stroke-width="2"') + `<circle cx="0" cy="-41" r="8" fill="#fff" stroke="#4c3b45" stroke-width="2"/>` + line("M0-46v5h4", "#4c3b45", 2) + each(5, i => shape(`M${-36 + i * 16} 0v-16q5-8 10 0V0z`, "#5f7f8a"));
  const train = each(3, i => rect(-48 + i * 32, -18, 30, 16, "#f3f0e6", 'rx="4" stroke="#4c3b45" stroke-width="2"') + rect(-48 + i * 32, -8, 30, 4, "#e58f3a") + each(3, j => rect(-44 + i * 32 + j * 9, -15, 6, 5, "#4d6f78")));
  const awnings = each(3, i => at(-32 + i * 32, 0, 1, rect(-12, -20, 24, 20, "#8b5a3c", 'stroke="#4c3b45" stroke-width="2"') + shape("M-16-20l4-14h24l4 14z", ["#e0503c", "#f0b63a", "#4d9a8a"][i], 'stroke="#4c3b45" stroke-width="2"') + oval(0, -10, 6, 4, "#fff3d8")));
  const lanterns = line("M-52-44Q0-26 52-44", "#5b4636", 2) + each(5, i => oval(-40 + i * 20, -35 + (i === 2 ? 4 : i % 2 ? 2 : -2), 6, 7, "#e8402f", 'stroke="#f5c04a" stroke-width="2"'));
  const stage = rect(-46, -14, 92, 14, "#8b5a3c", 'stroke="#4c3b45" stroke-width="2"') + rect(-40, -56, 80, 42, "#7b2f4f", 'stroke="#4c3b45" stroke-width="2"') + shape("M-40-56h22q-4 24-22 38zM40-56H18q4 24 22 38z", "#d9452f") + oval(-8, -34, 4, 5, "#f3c9a5") + shape("M-8-30l9 16H-17z", "#f0c419") + oval(10, -34, 4, 5, "#f3c9a5") + shape("M10-30l9 16H1z", "#4d9a8a") + shape("M-54-56L-40-74H40l14 18z", "#e58a2c", 'stroke="#5b2c23" stroke-width="2"') + each(5, i => oval(-36 + i * 18, -52, 4, 5, "#f5c04a"));
  const house = rect(-30, -40, 60, 40, "#eadfd2", 'stroke="#4c3b45" stroke-width="2"') + shape("M-38-40L-26-58H26l12 18z", "#7a9aa8", 'stroke="#4c3b45" stroke-width="2"') + rect(-7, -22, 14, 22, "#6b4a3a") + rect(-24, -32, 12, 12, "#59758a") + rect(12, -32, 12, 12, "#59758a") + rect(-26, -18, 16, 4, "#4d8a5a") + rect(10, -18, 16, 4, "#4d8a5a");
  const clinic = rect(-32, -40, 64, 40, "#f3faf7", 'stroke="#4c3b45" stroke-width="2"') + rect(-36, -46, 72, 8, "#2f9e8f", 'stroke="#4c3b45" stroke-width="2"') + rect(-8, -20, 16, 20, "#7fc4b8") + rect(-26, -30, 12, 12, "#59758a") + rect(14, -30, 12, 12, "#59758a") + rect(-4, -66, 8, 24, "#2f9e8f") + rect(-12, -58, 24, 8, "#2f9e8f");
  const pier = each(5, i => rect(-40 + i * 20, -4, 5, 16, "#6d4a2f")) + rect(-46, -10, 92, 9, "#b98550", 'stroke="#5b3c25" stroke-width="2"');
  const turtle = oval(-22, 4, 8, 6, "#8fc47d") + oval(-9, 11, 7, 4, "#8fc47d") + oval(11, 11, 7, 4, "#8fc47d") + oval(0, 0, 18, 12, "#4d8a5a") + line("M-9-7L-5 8M5-9L6 9M-15 0H15", "#7fb56c", 2) + oval(-25, 3, 1.5, 1.5, "#2b2136");

  const sea = `<defs><linearGradient id="mapSea" x2="0" y2="1"><stop stop-color="#8ed6e6"/><stop offset="1" stop-color="#3f9fc4"/></linearGradient><pattern id="mapWaves" width="92" height="58" patternUnits="userSpaceOnUse">${line("M10 16q7-7 14 0t14 0M56 44q7-7 14 0t14 0", "#d8f5fa", 2.5, 'opacity=".55"')}</pattern></defs>`
    + rect(0, 0, 640, 600, "url(#mapSea)") + rect(0, 0, 640, 600, "url(#mapWaves)");
  // Land floats a little: foam, a cliff below, then grass.
  const land = (d, thick = 16) => shape(d, "#d9f6f7", `transform="translate(0 ${thick + 4})" stroke="#d9f6f7" stroke-width="16" opacity=".75"`)
    + shape(d, "#8c5f3b", `transform="translate(0 ${thick})" stroke="#6d4629" stroke-width="4"`) + shape(d, "#b98550", `transform="translate(0 ${thick / 2})"`)
    + shape(d, "#8fcf6b", 'stroke="#f0dfa4" stroke-width="6" stroke-linejoin="round"');
  const fast = d => line(d, "#a04a12", 8) + line(d, "#ffd9b8", 4, 'stroke-dasharray="3 7"'); // the high-speed rail
  const metro = d => line(d, "#5a2b74", 8) + line(d, "#e6ccf2", 4, 'stroke-dasharray="3 7"'); // the Airport MRT
  const redLine = d => line(d, "#c4122f", 8) + line(d, "#ffd9de", 4, 'stroke-dasharray="3 7"'); // Taipei Metro's Red Line
  const track = d => line(d, "#a9793f", 15) + line(d, "#f3dda3", 10) + line(d, "#c79a58", 2, 'stroke-dasharray="1 9"');
  const compass = `<circle r="30" fill="#fff4d6" stroke="#8a5a34" stroke-width="4"/>` + shape("M0-25L7 0 0 25-7 0z", "#f3ddb0", 'stroke="#8a5a34" stroke-width="2"') + shape("M0-25L7 0H-7z", "#d9452f") + `<text y="-33" font-size="15" font-weight="800" fill="#6d4629" text-anchor="middle">N</text>`;

  const SINGAPORE = "M44 428C62 388 116 376 170 364 222 356 286 382 326 424 306 462 252 474 214 500 166 516 104 498 78 474 52 464 40 446 44 428z";
  const TAIWAN = "M516 48C572 54 588 112 570 176 552 250 526 344 474 432 462 462 436 476 424 444 402 404 368 372 372 312 382 226 436 112 516 48z";
  // What can be picked on the world map: all of Singapore, and the outlines of the two cities in Taiwan, simplified from
  // OpenStreetMap's (credited in Settings) and drawn larger than to scale, so that they are easy
  // to tap. An unseen margin (`reach`) helps on a small screen. Tainan's
  // runs out to sea, where the land cuts it off, so that its western edge is the shore.
  const SHAPES = { singapore: SINGAPORE,
    taipei: "M475 122L485 125L491 134L491 142L484 148L486 156L495 153L500 158L499 164L506 165L509 173L527 172L521 168L521 155L543 150L529 147L527 137L530 126L521 121L524 114L518 102L514 101L516 91L510 91L509 86L496 100L490 99z",
    tainan: "M364 305L364 377L403 375L431 379L436 373L441 374L448 361L465 346L479 323L469 319L467 323L459 320L461 304L452 296L454 292L445 289L431 291L409 310L404 310L395 302z" };
  const regions = () => picking ? `<clipPath id="mapTaiwan"><path d="${TAIWAN}"/></clipPath>` + Object.entries(SHAPES).map(([key, d]) => { const city = key !== "singapore"; return `<g data-spot="${key}" role="button" tabindex="0">${city ? `<path class="reach" d="${d}"/>` : ""}<path class="region${city ? " city" : ""}" d="${d}"${city ? ' clip-path="url(#mapTaiwan)"' : ""}/></g>`; }).join("") : "";
  let picking = true;
  // Where each place meets the road
  const nodes = name => Object.values(AREAS[name].places).map(({ at: [x, y], go, small }) => `<circle cx="${x}" cy="${y}" r="${small ? 5 : 7}" fill="${go ? "#d9452f" : "#8a9aa3"}" stroke="#fff8e4" stroke-width="3.500"/>`).join("");
  const FLIGHT = "M290 384C226 340 206 214 300 204Q350 199 404 198", MRT = "M508 122Q470 170 424 200", FAST = "M508 122C500 210 462 290 438 374";
  // An airport on the world map: its code sits dx, dy from the middle of the badge.
  const airport = (x, y, code, dx, dy) => `<g transform="translate(${x} ${y})"><circle r="15" fill="#fff" stroke="#38617f" stroke-width="3"/><g transform="rotate(-30) scale(.34)">${plane}</g><rect x="${dx - 23}" y="${dy}" width="46" height="21" rx="6" fill="#38617f"/><text x="${dx}" y="${dy + 16}" font-size="15" font-weight="800" fill="#fff" text-anchor="middle">${code}</text></g>`;
  const SCENES = {
    // Flights use Taoyuan Airport (TPE), which the MRT joins to Taipei. The fast trains to Tainan leave from there.
    world: () => sea + land(SINGAPORE, 18) + land(TAIWAN, 20) + regions()
      + all([[530, 262, .5], [518, 318, .56], [496, 368, .48]], peak)
      + fast(FAST) + metro(MRT)
      + all([[482, 108, .52]], tower) + all([[412, 268, .7], [470, 262, .6]], tree) + all([[436, 276, .7], [484, 404, .7]], pine)
      + all([[404, 352, .42]], temple)
      + all([[112, 428, .72]], flats("#f4ede0", "#e58f3a")) + all([[244, 438, .62]], shophouses) + all([[188, 480, .72]], hall) + all([[78, 446, .9], [262, 474, .7], [150, 408, .7]], palm)
      + `<g class="dash">${line(FLIGHT, "#fff", 4, 'stroke-dasharray="4 12"')}</g>` + `<g transform="translate(310 203) rotate(-4)">${plane}</g>`
      + all([[92, 262, 1], [330, 540, .85]], boat) + airport(424, 200, "TPE", -4, -39) + airport(300, 402, "SIN", 0, 17) + `<g transform="translate(482 250) rotate(-68) scale(.42)">${train}</g>` + [[508, 122], [438, 374]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#fff" stroke="#a04a12" stroke-width="3.5"/>`).join("") + at(560, 520, 1.1, turtle) + at(70, 74, 1.1, compass)
      + `<g class="drift">${all([[214, 90, 1.2], [600, 330, .9], [404, 44, .8]], cloud)}</g><g class="drift late">${all([[40, 340, .9], [470, 556, 1.1]], cloud)}</g>`,
    // Two rows of three, so that every drawing has its scroll to itself.
    singapore: () => sea + land("M26 330C34 236 74 158 160 140 260 122 330 146 420 134 520 118 612 166 616 262 620 344 600 424 548 480 484 528 400 536 320 530 226 540 120 528 62 474 28 436 20 388 26 330z", 26)
      + line("M404 146C370 214 420 262 396 330 378 384 352 420 372 520", "#6cc0dc", 16) + AREAS.singapore.paths.map(track).join("")
      + all([[82, 206, .9], [162, 204, .9]], flats("#f4ede0", "#e58f3a")) + at(122, 212, 1, flats("#e7f0ec", "#4d9a8a")) + at(312, 210, 1.15, clinic) + at(494, 206, 1, control) + `<g transform="translate(566 150) rotate(-14)">${plane}</g>`
      + at(160, 416, .62, awnings) + at(260, 402, 1.05, hall) + at(486, 394, 1.05, shophouses)
      + all([[222, 216, .9], [440, 300, .8], [566, 330, .9], [186, 330, .7]], tree) + all([[582, 402, .9], [412, 226, .8], [44, 352, .8]], palm) + at(584, 552, .9, boat) + at(56, 78, 1, boat)
      + `<g class="drift">${all([[250, 66, 1.2], [450, 78, .8]], cloud)}</g><g class="drift late">${all([[84, 568, 1]], cloud)}</g>`,
    // Taipei and Tainan are parts of Taiwan, so their land runs off the sheet: south and east from Taipei, every way but
    // west from Tainan.
    taipei: () => sea + land("M24 680C2 590 14 490 34 410 46 350 50 290 60 236 70 150 160 110 250 92 350 66 460 54 540 84 590 104 630 118 700 120L700 680z", 26)
      + all([[240, 142, .85], [330, 128, 1]], peak) + line("M18 510C90 498 150 520 178 570 198 610 194 640 194 680", "#6cc0dc", 16) + fast("M380 412C380 490 400 570 392 680") + AREAS.taipei.paths.map(track).join("") + metro(AREAS.taipei.mrt) + redLine(AREAS.taipei.red)
      + at(96, 368, .9, control) + `<g transform="translate(130 210) rotate(-12)">${plane}</g>` + at(300, 506, 1.1, station) + at(240, 230, 1.1, awnings) + at(240, 214, 1.1, lanterns) + `<g transform="translate(389 540) rotate(87) scale(.5)">${train}</g>` + at(540, 206, 1, stage) + at(606, 196, .75, tower) + at(575, 444, 1, house)
      + all([[430, 124, .8], [56, 590, .8], [330, 570], [450, 580, .9], [620, 570, .8], [450, 350, .6]], tree) + all([[80, 290, .8], [250, 580, .9], [500, 560, .9], [320, 366, .7]], pine) + at(596, 70, .9, boat)
      + `<g class="drift">${all([[430, 70, 1], [70, 130, .8]], cloud)}</g><g class="drift late">${all([[200, 40, 1]], cloud)}</g>`,
    tainan: () => sea + land("M150 -60C120 0 112 50 100 110 84 160 84 240 88 290 92 340 130 380 104 420 96 480 108 540 134 590L150 680 700 680 700 -60z", 26)
      + all([[590, 110, .95], [606, 320, .8], [560, 400, .6]], peak)
      + shape("M494 470h130l-22 54H472z", "#e8d77a", 'stroke="#b9a24a" stroke-width="3"') + each(5, i => line(`M${504 + i * 24} 472l-20 50`, "#b9a24a", 3)) + AREAS.tainan.paths.map(track).join("")
      + fast("M518 -20C498 60 462 130 456 200") + `<g transform="translate(489 59) rotate(-71) scale(.85)">${train}</g>`
      + at(394, 168, .85, station) + at(364, 260, 1.1, awnings) + at(190, 176, 1.15, temple) + at(120, 446, 1, pier) + at(52, 456, .95, boat)
      + all([[130, 280], [280, 350, .95], [420, 350], [270, 140, .9], [320, 440], [560, 340, .9], [396, 560], [600, 588, .9], [150, 110, .9]], tree) + all([[280, 480], [110, 230], [340, 490], [200, 572], [540, 580]], palm)
      + `<g class="drift">${all([[90, 80, 1.1], [356, 56, .9]], cloud)}</g><g class="drift late">${all([[40, 330, .9]], cloud)}</g>`,
  };
  // `pickable` is false for the picture on the opening page. Only one map may be on the page at a time, as they share their ids.
  function draw(name, pickable = true) {
    picking = pickable;
    return `<svg viewBox="0 0 640 600">${SCENES[name]()}${name === "world" ? "" : nodes(name)}</svg>`;
  }
  return { HOMES, AREAS, draw };
})();
