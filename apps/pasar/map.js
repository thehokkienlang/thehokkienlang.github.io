// The world map: Singapore, Taipei and Tainan, each with places joined by paths. It is the same whoever is playing. See
// docs/pasar-storyline.md. Whatever stands on land keeps clear of the sea, apart from the harbour's pier and the rivers.
// `scroll` is where a place's name hangs, clear of its building, and `label` puts it beside that point, not below it.
// Every map in the game has a dot, on its building. `at` is where a place's first one is, and the rest are in `more`, so that one name
// can have several, which `inside` joins with white paths through the building. Outdoors, `roads` are for the bus and taxis, and `paths` are dirt paths to walk.
// `rides` are the dots for a train, a bus or the plane, which show only while you are on it.
// Names come from the place.* lines in dialogue.txt. Positions are on a wide sheet, 1000 x 560 (SIZE), and the words go under it.
// Tainan is laid out by the compass: the harbour (安平遊憩碼頭) is due west of the temple, the opera's corner south-west of it, and the
// high-speed rail station far off to the south-east. The middle of the city is drawn bigger than to scale.
const PASAR_MAP = (() => {
  "use strict";
  const SIZE = [1000, 560];
  const AREAS = {
    singapore: { line: "place.singapore", at: [236, 396], scroll: [374, 480], label: "right",
      roads: ["M112 190C210 184 310 193 410 208 510 224 610 216 676 190 740 166 784 176 814 200", "M560 217C610 280 644 340 640 408", "M676 190C790 224 846 290 816 374"],
      paths: ["M428 210V290", "M194 332H370"],
      rides: { bus: [520, 218], plane: [930, 110] },
      inside: ["M176 330V250H160M148 330H204", "M468 320H388", "M640 394V414", "M818 190H850"],
      places: {
        market: { line: "place.hawker", at: [468, 320], scroll: [492, 345], go: "market", about: "Block 505 in Jurong West. Everyone is fast, and nobody says welcome. It isn't rude." },
        wet: { line: "place.market", at: [388, 320], scroll: [342, 345], go: "wet", about: "The other half of Block 505. Ask what things are, how to cook them and what they cost." },
        clinic: { line: "sign.clinic", at: [640, 394], scroll: [640, 418], go: "clinic", about: "Jurong Polyclinic, a few stops away in Jurong East. Ā-mà says she doesn't need it." },
        busStop: { line: "place.busStop", at: [330, 160], scroll: [352, 132], label: "right", go: "busStop", about: "Block 454, across Jurong West Avenue 1 from Block 502. Cross at the lights for the bus to the clinic and the airport." },
        home: { line: "place.home", at: [160, 250], scroll: [154, 342], more: { deck: [204, 330], mart: [148, 330] }, go: "flat", about: "Ā-mà's flat, up in the lift of Block 503, and the void deck below it. Watch some TV, or talk to her." },
        chinatown: { line: "place.chinatown", at: [810, 356], scroll: [810, 380], about: "Old shophouses and temples, and a good place to buy gifts." },
        airport: { line: "place.airport", at: [850, 190], scroll: [862, 200], go: "changi", about: "Changi. Check in, find your gate and fly to Taoyuan." },
      } },
    taipei: { line: "place.taipei", at: [759, 109], scroll: [838, 109], label: "right",
      rides: { plane: [70, 250], mrt: [400, 340], red: [695, 198], blue: [604, 412], hsr: [668, 440] },
      mrt: "M194 324H224C360 352 480 332 622 344", red: "M616 146C618 200 772 190 772 264V346Q772 366 752 366H696", blue: "M634 368C634 400 604 422 556 428C480 444 420 474 326 486", // the airport line; the Red Line to Shuanglian; the Blue Line to Longshan Temple
      paths: ["M594 130C560 180 480 212 370 210", "M370 210V188", "M652 136C730 160 800 188 900 188", "M300 500C270 522 236 516 212 504"],
      inside: ["M164 300H194V324", "M710 292H622V344M660 292V320M696 292V366M634 344V368", "M300 470H326V486", "M530 406H556V428", "M594 124H636V146H616"],
      places: {
        home: { line: "place.gong", at: [200, 486], scroll: [166, 492], label: "left", go: "gong", about: "Tea with Ā-kông in Wanhua, the oldest part of Taipei, in a flat where only the TV has changed since the 1980s. Good luck refusing a fourth helping." },
        shuanglian: { line: "place.shuanglian", at: [636, 124], small: true, scroll: [652, 104], label: "right", more: { shuanglian: [616, 146] }, go: "shuanglian", about: "The MRT station for Ningxia Night Market and the morning market, on the Red Line. Ask which exit to take." },
        longshan: { line: "place.longshan", at: [300, 470], scroll: [346, 510], label: "right", more: { longshan: [326, 486] }, go: "longshan", about: "The MRT station beside Longshan Temple, two stops away on the Blue Line. Ā-kông lives a short walk from Exit 2." },
        ximen: { line: "place.ximen", at: [530, 406], scroll: [492, 400], label: "left", more: { ximenSouth: [556, 428], ximenNorth: [556, 428], ximending: [530, 406] }, go: "ximen", about: "One stop away on the Blue Line. Outside Exit 6 is Ximending, with its rainbow crossing, big screens and crowds." },
        night: { line: "place.night", at: [370, 186], scroll: [370, 206], go: "night", about: "Supper, one stall at a time. Ask what things are before you buy." },
        market: { line: "place.morning", at: [900, 170], scroll: [900, 192], go: "morning", about: "Shuanglian morning market, beside Exit 2 of the station. The opposite of Block 505: people chat first, and sell second." },
        station: { line: "place.taipeiStation", at: [660, 292], scroll: [786, 334], label: "right", more: { taipeiHsr: [660, 320], taipeiAirportMrt: [622, 344], taipeiRed: [696, 366], taipeiBlue: [634, 368] }, go: "taipeiStation", about: "The MRT and the fast trains meet here. Go on to the night market, or take the train south to Tainan." },
        airport: { line: "place.taoyuan", at: [164, 300], scroll: [168, 336], more: { airportMrt: [194, 324] }, go: "airport", about: "Show your passport, ask the way, and take the MRT to Taipei." },
      } },
    tainan: { line: "place.tainan", at: [681, 391], scroll: [602, 360], label: "left",
      roads: ["M732 435C600 434 500 390 450 330C430 300 380 282 330 280", "M450 330C490 280 500 220 500 152"],
      paths: ["M330 280C250 272 165 230 150 150"],
      inside: ["M732 425H760V379", "M500 150V124"],
      places: {
        station: { line: "place.tainanStation", at: [744, 425], scroll: [782, 440], more: { tainanHsr: [760, 377] }, go: "tainanStation", about: "Nobody is in a hurry, which takes some getting used to. Taxis to the temple wait outside." },
        opera: { line: "place.opera", at: [330, 262], scroll: [330, 286], go: "opera", about: "A stage in the street on Hai'an Road, for the Mazu festival. You catch about half of it. The person beside you explains the rest." },
        temple: { line: "place.temple", at: [500, 126], scroll: [564, 130], label: "right", go: "temple", about: "Find out which door to use, and offer to help set up a festival." },
        harbour: { line: "place.harbour", at: [150, 140], scroll: [180, 144], label: "right", about: "Sunset, and an afternoon of doing nothing in particular." },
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
  const train = each(3, i => rect(-48 + i * 32, -18, 30, 16, "#f3f0e6", 'rx="4" stroke="#4c3b45" stroke-width="2"') + rect(-48 + i * 32, -8, 30, 4, "#e58f3a") + each(3, j => rect(-44 + i * 32 + j * 9, -15, 6, 5, "#4d6f78")));
  const awnings = each(3, i => at(-32 + i * 32, 0, 1, rect(-12, -20, 24, 20, "#8b5a3c", 'stroke="#4c3b45" stroke-width="2"') + shape("M-16-20l4-14h24l4 14z", ["#e0503c", "#f0b63a", "#4d9a8a"][i], 'stroke="#4c3b45" stroke-width="2"') + oval(0, -10, 6, 4, "#fff3d8")));
  const lanterns = line("M-52-44Q0-26 52-44", "#5b4636", 2) + each(5, i => oval(-40 + i * 20, -35 + (i === 2 ? 4 : i % 2 ? 2 : -2), 6, 7, "#e8402f", 'stroke="#f5c04a" stroke-width="2"'));
  const stage = rect(-46, -14, 92, 14, "#8b5a3c", 'stroke="#4c3b45" stroke-width="2"') + rect(-40, -56, 80, 42, "#7b2f4f", 'stroke="#4c3b45" stroke-width="2"') + shape("M-40-56h22q-4 24-22 38zM40-56H18q4 24 22 38z", "#d9452f") + oval(-8, -34, 4, 5, "#f3c9a5") + shape("M-8-30l9 16H-17z", "#f0c419") + oval(10, -34, 4, 5, "#f3c9a5") + shape("M10-30l9 16H1z", "#4d9a8a") + shape("M-54-56L-40-74H40l14 18z", "#e58a2c", 'stroke="#5b2c23" stroke-width="2"') + each(5, i => oval(-36 + i * 18, -52, 4, 5, "#f5c04a"));
  const house = rect(-30, -40, 60, 40, "#eadfd2", 'stroke="#4c3b45" stroke-width="2"') + shape("M-38-40L-26-58H26l12 18z", "#7a9aa8", 'stroke="#4c3b45" stroke-width="2"') + rect(-7, -22, 14, 22, "#6b4a3a") + rect(-24, -32, 12, 12, "#59758a") + rect(12, -32, 12, 12, "#59758a") + rect(-26, -18, 16, 4, "#4d8a5a") + rect(10, -18, 16, 4, "#4d8a5a");
  const clinic = rect(-34, -48, 68, 48, "#f3faf7", 'stroke="#4c3b45" stroke-width="2"') + rect(-46, -34, 14, 34, "#dcebe6", 'stroke="#4c3b45" stroke-width="2"') + rect(32, -34, 14, 34, "#dcebe6", 'stroke="#4c3b45" stroke-width="2"') + rect(-37, -53, 74, 6, "#2f9e8f", 'stroke="#4c3b45" stroke-width="2"') + each(2, f => each(5, i => rect(-29 + i * 12.5, -44 + f * 13, 8, 7, "#59758a"))) + rect(-9, -18, 18, 18, "#7fc4b8") + rect(-3, -68, 6, 18, "#2f9e8f") + rect(-9, -62, 18, 6, "#2f9e8f");
  // The buildings with paths inside, drawn open so that the rooms show. x, y is the bottom left corner.
  const INK = 'stroke="#4c3b45" stroke-width="2"', room = (x, y, w, h, fill = "#fff6dd") => rect(x, y, w, h, fill, 'stroke="#4c3b4566" stroke-width="1"');
  // 阿媽's block: four storeys under a tiled roof. The void deck is open at the foot, and Lift A goes up to her floor.
  const amaBlock = oval(124, 238, 64, 8, "#1d4a2c", 'opacity=".25"') + shape("M64 140L78 118H170l14 22z", "#8f4a38", INK) + rect(72, 138, 104, 76, "#fbfaf6", INK)
    + each(3, f => rect(116, 142 + f * 25, 58, 12, "#6d7680") + rect(116, 154 + f * 25, 58, 10, f % 2 ? "#9ad3b5" : "#f3c9c2") + rect(76, 144 + f * 25, 9, 10, "#6d7680")) + room(114, 140, 61, 24, "#ffe9a8")
    + rect(72, 214, 104, 23, "#efe6d2", INK) + [120, 172].map(x => rect(x - 2, 214, 5, 23, "#fff", 'stroke="#4c3b45" stroke-width="1"')).join("")
    + rect(88, 110, 25, 127, "#eceeed", INK) + [118, 174].map(y => rect(89, y, 23, 20, "#e6d08a") + rect(89, y + 20, 23, 3, "#8f969a")).join("");
  // Block 505: the wet market and the hawker centre under one roof, with a doorway between
  const block505 = oval(236, 416, 84, 8, "#1d4a2c", 'opacity=".25"') + shape("M156 366L166 344H306l10 22z", "#cfd6d8", INK) + rect(160, 364, 152, 50, "#fff3d8", INK) + room(166, 376, 62, 34, "#d5ece8") + room(236, 376, 72, 34)
    + rect(226, 386, 12, 24, "#fff6dd") + rect(156, 364, 160, 9, "#f7d417", INK) + each(4, i => rect(170 + i * 14, 401, 11, 8, ["#6fae5c", "#d9584a", "#7fb6d9", "#e58f3a"][i])) + each(3, i => oval(256 + i * 20, 406, 7, 3, "#3b78b5"));
  // The crossing between the bus stops for Block 454 and Block 502
  const lights = each(5, i => rect(196 + i * 5, 206, 3, 16, "#fff")) + rect(224, 186, 3, 24, "#4c3b45") + rect(220, 176, 11, 20, "#26242a", 'rx="3"') + oval(225.5, 181, 3, 3, "#ff4a36") + oval(225.5, 190, 3, 3, "#4dff7c");
  const changi = at(500, 218, 1.15, control) + rect(508, 194, 76, 26, "#eef2f2", INK) + room(512, 199, 68, 18) + rect(504, 189, 84, 7, "#7fb8d4", INK);
  const taoyuan = at(66, 398, .95, control) + rect(76, 350, 84, 50, "#eef2f2", INK) + room(80, 355, 76, 19) + room(80, 379, 80, 18, "#e6dcf0") + shape("M70 350Q118 326 166 350z", "#7fb8d4", INK);
  // Taipei Station, from photographs: wide and low, with a red roof in two steps, flared cream eaves, a band of windows and a row of columns. Its platforms are
  // under the ground, so they are only dotted outlines below it, and not more storeys.
  const buried = (x, y, w, h, fill) => rect(x, y, w, h, fill, 'rx="4" stroke="#4b4e55" stroke-width="2" stroke-dasharray="1 4.5" stroke-linecap="round"');
  const taipeiMain = `<path d="M316 356V412q0 20 20 20H426q20 0 20-20V356" fill="#8d9096" fill-opacity=".92" stroke="#4b4e55" stroke-width="2.5" stroke-dasharray="7 6" stroke-linecap="round"/>`
    + buried(362, 356, 44, 22, "#fbdcc0") + buried(325, 379, 42, 22, "#e6dcf0") + buried(398, 401, 42, 22, "#f7d9d6")
    + line("M304 351H456", "#4f8f45", 6) + line("M306 348H454", "#8fca72", 2.5) + rect(322, 320, 116, 31, "#d8c7a8", INK) + each(13, i => rect(325 + i * 9, 322, 3, 27, "#b9a482")) + room(334, 325, 92, 25) + rect(314, 306, 132, 15, "#cbb894", INK) + each(18, i => rect(318 + i * 7, 310, 4.5, 7, "#6d5a48"))
    + shape("M296 309Q308 304 316 297H444q8 7 20 12l-5 4H301z", "#f3ead8", INK) + shape("M314 298L338 281H422l24 17z", "#b5543a", INK) + each(13, i => line(`M${343 + i * 6.2} 282l${(i - 6) * 1.9} 15`, "#8f3f2b", 1.2)) + shape("M332 283Q343 280 346 268H414q3 12 14 15l-3 3H335z", "#f3ead8", INK) + shape("M347 279l4-7h58l4 7z", "#b5543a", 'stroke="#8f3f2b" stroke-width="1"');
  const shuanglian = rect(344, 148, 58, 44, "#e7edf0", INK) + rect(340, 142, 66, 8, "#c4122f", INK) + room(348, 152, 50, 16) + room(348, 172, 50, 17, "#f7d9d6");
  const longshan = rect(344, 128, 76, 50, "#e3cdbf", INK) + shape("M334 130Q352 126 360 112H404q8 14 26 18z", "#3f6f9a", INK) + room(350, 134, 64, 18) + room(350, 154, 64, 18, "#d3e4f3");
  const ximen = shape("M338 130Q344 110 366 110H408q22 0 28 20z", "#f1ecd2", INK) + rect(344, 130, 84, 44, "#dfe3e3", INK) + rect(356, 114, 60, 7, "#2f8f5b") + rect(356, 121, 60, 7, "#1f6fb5") + room(350, 134, 72, 15) + room(350, 153, 72, 17, "#d3e4f3");
  const tainanMain = oval(508, 360, 70, 8, "#1d4a2c", 'opacity=".25"') + rect(448, 330, 120, 28, "#cfe6ee", INK) + each(11, i => rect(458 + i * 10, 330, 1.5, 28, "#59656c")) + room(452, 333, 56, 23) + shape("M434 332L466 312H552l30 20z", "#a3adb2", INK) + each(12, i => line(`M${472 + i * 7} 313l${(i - 5.500) * 3.400} 18`, "#7f8a90", 1.2))
    + rect(478, 300, 24, 40, "#fff6dd", 'stroke="#4c3b4566"') + rect(462, 286, 110, 24, "#dfe4e6", INK) + rect(458, 278, 118, 8, "#8b959a", INK) + rect(462, 304, 110, 6, "#b8c0c4");
  const pier = each(5, i => rect(-40 + i * 20, -4, 5, 16, "#6d4a2f")) + rect(-46, -10, 92, 9, "#b98550", 'stroke="#5b3c25" stroke-width="2"');
  const turtle = oval(-22, 4, 8, 6, "#8fc47d") + oval(-9, 11, 7, 4, "#8fc47d") + oval(11, 11, 7, 4, "#8fc47d") + oval(0, 0, 18, 12, "#4d8a5a") + line("M-9-7L-5 8M5-9L6 9M-15 0H15", "#7fb56c", 2) + oval(-25, 3, 1.5, 1.5, "#2b2136");

  const sea = `<defs><linearGradient id="mapSea" x2="0" y2="1"><stop stop-color="#8ed6e6"/><stop offset="1" stop-color="#3f9fc4"/></linearGradient><pattern id="mapWaves" width="92" height="58" patternUnits="userSpaceOnUse">${line("M10 16q7-7 14 0t14 0M56 44q7-7 14 0t14 0", "#d8f5fa", 2.5, 'opacity=".55"')}</pattern></defs>`
    + rect(0, 0, ...SIZE, "url(#mapSea)") + rect(0, 0, ...SIZE, "url(#mapWaves)");
  // Land floats a little: foam, a cliff below, then grass.
  const land = (d, thick = 16) => shape(d, "#d9f6f7", `transform="translate(0 ${thick + 4})" stroke="#d9f6f7" stroke-width="16" opacity=".75"`)
    + shape(d, "#8c5f3b", `transform="translate(0 ${thick})" stroke="#6d4629" stroke-width="4"`) + shape(d, "#b98550", `transform="translate(0 ${thick / 2})"`)
    + shape(d, "#8fcf6b", 'stroke="#f0dfa4" stroke-width="6" stroke-linejoin="round"');
  const fast = d => line(d, "#a04a12", 8) + line(d, "#ffd9b8", 4, 'stroke-dasharray="3 7"'); // the high-speed rail
  const metro = d => line(d, "#5a2b74", 8) + line(d, "#e6ccf2", 4, 'stroke-dasharray="3 7"'); // the Airport MRT
  const redLine = d => line(d, "#c4122f", 8) + line(d, "#ffd9de", 4, 'stroke-dasharray="3 7"'); // Taipei Metro's Red Line
  const blueLine = d => line(d, "#1f6fb5", 8) + line(d, "#d3e8fa", 4, 'stroke-dasharray="3 7"'); // Taipei Metro's Blue Line
  const track = d => line(d, "#a9793f", 15) + line(d, "#f3dda3", 10) + line(d, "#c79a58", 2, 'stroke-dasharray="1 9"');
  const road = d => line(d, "#4c4f57", 17) + line(d, "#7d818a", 13) + line(d, "#fff", 1.6, 'stroke-dasharray="7 7"');
  // Outdoors, roads are for the bus and taxis, and dirt paths for walking. White paths are only for the inside of a building.
  const ways = name => AREAS[name].paths.map(track).join("") + (AREAS[name].roads || []).map(road).join("");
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
  const region = key => { const d = SHAPES[key], city = key !== "singapore"; return (key === "taipei" ? `<clipPath id="mapTaiwan"><path d="${TAIWAN}"/></clipPath>` : "") + `<g data-spot="${key}" role="button" tabindex="0">${city ? `<path class="reach" d="${d}"/>` : ""}<path class="region${city ? " city" : ""}" d="${d}"${city ? ' clip-path="url(#mapTaiwan)"' : ""}/></g>`; };
  // Where each place meets the road
  const passage = d => line(d, "#1b1622", 10, 'stroke-linejoin="round"') + line(d, "#fff", 5.5, 'stroke-linejoin="round"');
  const nodes = name => AREAS[name].inside.map(passage).join("") + Object.values(AREAS[name].places).flatMap(({ at: main, more = {}, go, small }) => [[main, go, small], ...Object.values(more).map(spot => [spot, go, true])]).map(([[x, y], go, small]) => `<circle cx="${x}" cy="${y}" r="${small ? 8 : 9.5}" fill="${go ? "#f0301c" : "#8a9aa3"}" stroke="#fff" stroke-width="3.500"/><circle cx="${x}" cy="${y}" r="${small ? 10.5 : 12}" fill="none" stroke="#1b1622" stroke-width="2"/>`).join("");
  const FLIGHT = "M374 350C392 206 520 146 675 210", MRT = "M508 122Q482 180 443 216", FAST = "M508 122C500 210 462 290 438 374";
  // An airport on the world map: its code sits dx, dy from the middle of the badge.
  const airport = (x, y, code, dx, dy) => `<g transform="translate(${x} ${y})"><circle r="15" fill="#fff" stroke="#38617f" stroke-width="3"/><g transform="rotate(-30) scale(.34)">${plane}</g><rect x="${dx - 23}" y="${dy}" width="46" height="21" rx="6" fill="#38617f"/><text x="${dx}" y="${dy + 16}" font-size="15" font-weight="800" fill="#fff" text-anchor="middle">${code}</text></g>`;
  const SCENES = {
    // Flights use Taoyuan Airport (TPE), which the MRT joins to Taipei. The fast trains to Tainan leave from there.
    // Each island is drawn on its own, and then put in its place.
    world: () => sea + at(196, -28, 1.12, land(TAIWAN, 20) + region("taipei") + region("tainan")
      + all([[513, 258, .4], [496, 316, .42], [473, 364, .36]], peak)
      + fast(FAST) + metro(MRT)
      + all([[532, 114, .36]], tower) + all([[408, 292, .6], [452, 276, .5]], tree) + all([[430, 300, .6], [462, 412, .6]], pine)
      + all([[404, 352, .42]], temple) + [[508, 122], [438, 374]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#fff" stroke="#a04a12" stroke-width="3.5"/>`).join("") + `<g transform="translate(482 250) rotate(-68) scale(.42)">${train}</g>`)
      + at(10, -170, 1.3, land(SINGAPORE, 16) + region("singapore") + all([[140, 440, .72]], flats("#f4ede0", "#e58f3a")) + all([[232, 438, .62]], shophouses) + all([[188, 480, .72]], hall) + all([[94, 462, .75], [254, 462, .55], [188, 424, .65]], palm))
      + `<g class="dash">${line(FLIGHT, "#fff", 4, 'stroke-dasharray="4 12"')}</g>` + `<g transform="translate(474 199) rotate(-25)">${plane}</g>`
      + all([[84, 236, 1], [566, 512, 1]], boat) + airport(692, 214, "TPE", 0, 17) + airport(372, 366, "SIN", 0, 17) + at(926, 410, 1.1, turtle) + at(70, 74, 1.1, compass)
      + `<g class="drift">${all([[380, 78, 1.2], [930, 270, .9], [570, 62, .8]], cloud)}</g><g class="drift late">${all([[500, 300, .8], [880, 520, 1.1]], cloud)}</g>`,
    // Two rows of three, so that every drawing has its scroll to itself.
    singapore: () => sea + land("M33 298C46 205 109 112 245 92 403 74 513 98 656 86 830 62 962 108 965 234 972 312 944 396 864 456 762 506 624 512 498 506 349 514 182 503 90 446 36 405 24 354 33 298z", 26)
      + line("M606 94C554 164 606 250 576 320 556 380 530 420 546 502", "#6cc0dc", 16) + ways("singapore")
      + at(330, 172, .95, flats("#f4ede0", "#e58f3a")) + `<g transform="translate(221 -3)">${lights}</g>` + `<g transform="translate(30 102)">${amaBlock}</g>` + at(640, 416, 1.35, clinic) + at(310, -22, 1, changi) + `<g transform="translate(890 84) rotate(-14)">${plane}</g>`
      + `<g transform="translate(192 -74)">${block505}</g>` + at(810, 376, 1.1, shophouses)
      + all([[214, 170, .8], [96, 400], [270, 452, .9], [470, 470, .9], [700, 290, .9], [900, 340, .9], [246, 262, .8], [560, 168, .8]], tree) + all([[884, 400, .8], [736, 360, .9], [64, 300, .9], [380, 476, .8]], palm) + at(944, 524, 1, boat) + at(70, 70, 1, boat)
      + `<g class="drift">${all([[250, 56, 1.2], [640, 60, .9]], cloud)}</g><g class="drift late">${all([[90, 528, 1]], cloud)}</g>`,
    // Taipei and Tainan are parts of Taiwan, so their land runs off the sheet: south and east from Taipei, every way but
    // west from Tainan.
    taipei: () => sea + land("M47 600C13 519 31 429 62 357 80 303 86 249 102 200 117 123 255 87 392 71 546 47 714 37 836 64 913 82 974 94 1081 96L1081 600z", 26)
      + all([[496, 158, .5], [546, 164, .72]], peak) + line("M44 466C96 470 120 500 128 620", "#6cc0dc", 16) + ways("taipei")
      + at(60, -66, 1, taoyuan) + `<g transform="translate(160 214) rotate(-12)">${plane}</g>` + at(276, -46, 1, taipeiMain) + fast("M660 320C660 400 680 490 672 640") + metro(AREAS.taipei.mrt) + redLine(AREAS.taipei.red) + blueLine(AREAS.taipei.blue) + at(-72, 324, 1, longshan) + at(158, 260, 1, ximen) + at(250, -36, 1, shuanglian) + at(370, 202, 1.25, awnings) + at(370, 182, 1.2, lanterns) + `<g transform="translate(671 510) rotate(88) scale(.5)">${train}</g>` + at(900, 188, 1.1, awnings) + at(930, 490, .85, tower) + at(200, 500, 1, house)
      + all([[290, 300, .9], [500, 300], [560, 240, .8], [760, 460], [820, 530, .9], [950, 340, .9], [590, 540, .8]], tree) + all([[250, 240, .8], [330, 410, .8], [730, 530], [870, 520], [250, 430, .7], [840, 440, .7]], pine) + at(900, 42, .9, boat)
      + `<g class="drift">${all([[690, 44, 1], [80, 130, .9]], cloud)}</g><g class="drift late">${all([[230, 40, 1]], cloud)}</g>`,
    tainan: () => sea + land("M182 -56C152 0 144 46 132 102 116 149 116 223 120 270 124 316 162 353 136 391 128 446 140 502 166 549L182 632 1060 632 1060 -56z", 26)
      + all([[930, 190, 1.1], [966, 300, .9]], peak)
      + shape("M330 430h170l-28 66H302z", "#e8d77a", 'stroke="#b9a24a" stroke-width="3"') + each(6, i => line(`M${346 + i * 26} 432l-25 62`, "#b9a24a", 3)) + ways("tainan")
      + fast("M850 -40C836 100 808 200 800 296 792 400 788 520 780 640") + `<g transform="translate(823 140) rotate(102) scale(.7)">${train}</g>`
      + `<g transform="translate(270 79)">${tainanMain}</g>` + at(330, 280, 1.1, stage) + at(500, 152, 1.35, temple) + at(134, 146, 1, pier) + at(52, 172, .95, boat)
      + all([[290, 110], [700, 130], [620, 270, .9], [700, 330, .9], [920, 420, .9], [610, 510], [940, 530], [250, 390, .9], [390, 200, .8], [560, 340, .8]], tree) + all([[180, 300], [220, 480], [204, 532], [530, 530, .9], [250, 190, .8]], palm)
      + `<g class="drift">${all([[70, 60, 1], [620, 46, .9]], cloud)}</g><g class="drift late">${all([[50, 330, .9]], cloud)}</g>`,
  };
  // Only one map may be on the page at a time, as they share their ids.
  function draw(name) {
    return `<svg viewBox="0 0 ${SIZE.join(" ")}">${SCENES[name]()}${name === "world" ? "" : nodes(name)}</svg>`;
  }
  // Where a dot is. Without a place, you are on a train.
  const dot = (area, place, name) => place ? AREAS[area].places[place].more?.[name] || AREAS[area].places[place].at : AREAS[area].rides[name];
  // The area and place whose map is `scene`
  const find = scene => Object.entries(AREAS).flatMap(([area, { places }]) => Object.entries(places).filter(([, { go }]) => go === scene).map(([place]) => [area, place]))[0];
  return { SIZE, AREAS, draw, dot, find };
})();
