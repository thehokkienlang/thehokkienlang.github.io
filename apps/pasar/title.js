// The scenery behind the title screen and the character screen: Singapore by day, Taiwan at dusk, or both across the sea
// at sunset. Everything is drawn here, standing on y = 0, and arranged once for wide screens and once for tall ones.
// The Merlion is left out on purpose: its use needs permission from the Singapore Tourism Board.
const PASAR_TITLE = (() => {
  "use strict";
  const rect = (x, y, w, h, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
  const oval = (cx, cy, rx, ry, fill, more = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
  const shape = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
  const line = (d, colour, width, more = "") => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
  const each = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
  const at = (x, y, size, svg, more = "") => `<g transform="translate(${x} ${y}) scale(${size})"><g ${more}>${svg}</g></g>`;

  // ---- Singapore
  const washing = ["#d9594a", "#f4efe2", "#3b78b5", "#e8b84a", "#f4efe2", "#5a9a6a", "#c65d7b"];
  const flats = (trim, floors = 9) => {
    const top = -floors * 42 - 40;
    return rect(-150, top, 300, -top, "#f6ecd6") + rect(-150, top, 22, -top, trim) + rect(128, top, 22, -top, trim) + rect(-158, top - 12, 316, 16, "#fffaf0") + rect(-40, top - 40, 80, 30, "#e9dcc0")
      + each(floors, f => { const y = top + 22 + f * 42; return each(5, i => rect(-116 + i * 48, y, 32, 22, "#7ea6b8", 'rx="2"') + rect(-101 + i * 48, y, 2.5, 22, "#f6ecd6")) + rect(-128, y + 26, 256, 7, f % 2 ? "#e3d4b4" : trim, f % 2 ? "" : 'opacity=".55"'); })
      + each(4, k => { const y = top + 48 + k * 84, x = k % 2 ? -104 : -8; return line(`M${x} ${y}h86`, "#b98a52", 3) + each(4, i => shape(`M${x + 6 + i * 20} ${y}h15v${20 + (i * 7 + k * 5) % 12}h-15z`, washing[(i + k * 2) % 7])); })
      + rect(-150, -40, 300, 40, "#d8c8a8") + each(6, i => rect(-140 + i * 50, -40, 12, 40, "#fffaf0"));
  };
  const shophouse = (wall, shutter, tiles) => rect(-50, -186, 100, 186, wall) + shape("M-58-186L-50-222H50l8 36z", "#b85f43") + each(7, i => line(`M${-46 + i * 15.3}-220l-2 33`, "#9b4a33", 2)) + rect(-56, -190, 112, 7, "#fff8ea")
    + [-31, 0, 31].map(x => `<path d="M${x - 11}-116v-38a11 11 0 0 1 22 0v38z" fill="${shutter}" stroke="#fff8ea" stroke-width="3"/>` + each(5, i => line(`M${x - 8} ${-148 + i * 7}h16`, "#fff8ea", 1.3, 'opacity=".7"'))).join("")
    + rect(-50, -108, 100, 13, "#fff8ea") + each(9, i => shape(`M${-44 + i * 11}-101.500l5-5 5 5-5 5z`, tiles)) + rect(-38, -78, 76, 78, "#4a3b3a") + rect(-32, -72, 30, 72, shutter) + rect(2, -72, 30, 72, "#6a5248") + rect(-50, -90, 12, 90, wall) + rect(38, -90, 12, 90, wall) + shape("M-50-90h100v12q-50-22-100 0z", wall) + line("M-38-78q38-20 76 0", "#fff8ea", 2.5);
  const shophouses = at(-104, 0, 1, shophouse("#f2b8a8", "#4d8f8a", "#d9594a")) + shophouse("#a9d6c9", "#c9803e", "#3b78b5") + at(104, 0, 1, shophouse("#f5d68a", "#7a5a9a", "#5a9a6a"));
  const grove = (colour, h) => shape(`M-13 0q8-${h * .5} -4-${h}h34q-12 ${h * .5}-4 ${h}z`.replace("--", "-"), colour) + each(9, i => line(`M${-2 + i * .4} ${-h}Q${-70 + i * 18} ${-h - 34} ${-112 + i * 28} ${-h - 50 + Math.abs(i - 4) * 4}`, colour, 4.5)) + line(`M-112 ${-h - 34}Q0 ${-h - 62} 112 ${-h - 34}`, colour, 4) + each(5, i => line(`M-9 ${-20 - i * h / 5}q10-9 24-4`, "#ffffff", 2, 'opacity=".35"'));
  const palm = line("M0 0Q10-80-4-150", "#a9753f", 13) + each(7, i => `<path d="M-4-150q46-34 88 12-46-16-88-12z" fill="${i % 2 ? "#3f8f58" : "#57a866"}" transform="rotate(${-160 + i * 46} -4 -150)"/>`) + oval(-10, -142, 8, 9, "#8a5a34") + oval(6, -140, 8, 9, "#7a4d2b");
  const bumboat = shape("M-96-10Q-90 22-62 24H66Q94 20 104-20 40-2-96-10z", "#7a3f2e") + shape("M-96-10Q40-2 104-20l-3 9Q40 8-95-2z", "#d9594a") + rect(-54, -46, 104, 36, "#fff3d8") + rect(-62, -54, 120, 10, "#3f8f6a") + each(5, i => rect(-46 + i * 20, -38, 13, 15, "#7ea6b8")) + oval(82, -2, 5, 5, "#fff") + oval(83, -2, 2.4, 2.4, "#2b2136");
  const kopi = oval(0, 0, 92, 16, "#00000022") + oval(0, -8, 88, 18, "#fffaf0") + oval(0, -11, 60, 11, "#e6dcc6") + shape("M-56-92h112q0 82-32 82H-24Q-56-10-56-92z", "#fffaf0") + line("M56-76q34-2 30 24-4 26-40 24", "#fffaf0", 11) + oval(0, -92, 56, 13, "#e6dcc6") + oval(0, -91, 48, 9.5, "#5b3322") + [[-30, -56], [30, -56], [0, -36]].map(([x, y]) => each(5, i => oval(x + Math.cos(i * 1.257) * 7, y + Math.sin(i * 1.257) * 7, 5, 5, "#d9594a")) + oval(x, y, 3.5, 3.5, "#f2c55f") + shape(`M${x + 10} ${y + 7}q12-2 14 8-11 2-14-8z`, "#3f8f58")).join("") + line("M-18-116q-14-16 0-34M10-116q-14-16 0-34", "#ffffff", 5, 'opacity=".75" class="steam"');
  const orchid = (() => { const bloom = `${each(5, i => `<path d="M0 0Q-17-14-8-33 0-43 8-33 17-14 0 0z" fill="${i % 2 ? "#d98ad0" : "#c86fc0"}" transform="rotate(${i * 72})"/>`)}<path d="M0 2q-16 6-10 20 10 8 20 0 6-14-10-20z" fill="#8f3d92"/><circle r="5" fill="#f2c55f"/>`; return line("M0 0Q-8-120 64-190", "#4d8a4d", 7) + shape("M0 0Q-70-60-88-150-24-110 0 0zM4 0Q60-40 110-40 70 0 4 0z", "#4d9a5c") + at(-2, -96, .8, bloom) + at(22, -146, .9, bloom) + at(70, -188, 1, bloom) + at(46, -104, .75, bloom); })();
  const durian = oval(0, 0, 66, 10, "#00000022") + shape("M-60-44Q-62-92 0-94 62-92 60-44 56-2 0-2-56-2-60-44z", "#8f9a3e") + each(26, i => { const x = -48 + (i % 7) * 16 + (Math.floor(i / 7) % 2) * 8, y = -78 + Math.floor(i / 7) * 20; return shape(`M${x - 7} ${y + 8}L${x} ${y - 9}l7 17z`, i % 2 ? "#a9b552" : "#77822f"); }) + line("M0-92q2-16 12-22", "#6a4d2b", 9);

  // ---- Taiwan
  const hills = (colours, only = null) => (only === 1 ? "" : shape("M-420 0Q-300-190-190-210-120-150-70-170 40-330 130-300 190-240 250-190 350-150 440 0z", colours[0])) + (only === 0 ? "" : shape("M-420 0Q-280-120-170-120-60-60 20-150 90-200 160-150 270-60 440 0z", colours[1]));
  const terraces = each(6, i => line(`M${-190 + i * 14} ${-10 - i * 19}Q0 ${-52 - i * 23} ${190 - i * 14} ${-10 - i * 19}`, i % 2 ? "#5d9a5a" : "#76b06a", 15));
  const tower = rect(-52, -70, 104, 70, "#5f9a8f") + rect(-40, -112, 80, 44, "#74b0a2") + each(8, i => shape(`M${-30 + i * 1.2} ${-112 - i * 40}h${60 - i * 2.4}l9-38h-${78 - i * 2.4}z`, i % 2 ? "#7fbfae" : "#6aa99a") + line(`M${-36 + i * 1.2} ${-134 - i * 40}h${72 - i * 2.4}`, "#e9f6ef", 2, 'opacity=".5"')) + rect(-17, -466, 34, 36, "#74b0a2") + rect(-10, -492, 20, 28, "#6aa99a") + line("M0-492v-66", "#5f9a8f", 7) + each(8, i => each(4, k => rect(-20 + k * 11, -140 - i * 40, 5, 9, "#ffe9a8")));
  const redLantern = line("M0-34v10", "#7a2527", 2.5) + oval(0, 0, 21, 24, "#e0412f") + each(3, i => line(`M${-9 + i * 9}-22Q${-14 + i * 14} 0 ${-9 + i * 9} 22`, "#f6a13c", 1.8)) + rect(-9, -27, 18, 6, "#f2c55f") + rect(-9, 21, 18, 6, "#f2c55f") + line("M0 27v17", "#f2c55f", 3);
  const temple = rect(-190, -14, 380, 14, "#cfc4b4") + rect(-170, -118, 340, 104, "#c8372b") + each(6, i => rect(-164 + i * 63, -118, 14, 104, "#8e2219") + rect(-168 + i * 63, -24, 22, 10, "#e6d9c6")) + [-88, 88].map(x => rect(x - 22, -86, 44, 72, "#5b2319") + line(`M${x}-86v72`, "#f2c55f", 2)).join("") + rect(-32, -92, 64, 78, "#5b2319") + line("M0-92v78", "#f2c55f", 2) + each(4, i => oval(-18 + i * 12 + (i > 1 ? 1 : 0), -54, 2.6, 2.6, "#f2c55f"))
    + shape("M-236-138Q-186-122-160-160H160q26 38 76 22-28 34-70 20H-166q-42 14-70-20z", "#e58a2c") + each(17, i => line(`M${-150 + i * 18.700}-157l${(i - 8) * 1.6} 36`, "#b9601c", 3)) + rect(-96, -196, 192, 38, "#a92a20") + each(5, i => rect(-84 + i * 36, -190, 24, 24, "#f2c55f", 'rx="3"')) + shape("M-150-212Q-112-200-94-232H94q18 32 56 20-22 28-56 18H-94q-34 10-56-18z", "#f0a63a") + each(9, i => line(`M${-80 + i * 20}-230l${(i - 4) * 1.6} 32`, "#c9781f", 3))
    + [1, -1].map(way => `<g transform="scale(${way} 1)">${line("M92-236q-24-34-52-14-14 16 8 20", "#3f9a86", 9)}${line("M94-238l16-10M88-246l6-16", "#3f9a86", 5)}${oval(96, -238, 9, 7, "#3f9a86")}</g>`).join("") + oval(0, -250, 11, 11, "#e0412f") + shape("M-7-262q7-22 14 0z", "#f6a13c") + at(-128, -86, .62, redLantern) + at(128, -86, .62, redLantern) + at(-50, -92, .62, redLantern) + at(50, -92, .62, redLantern);
  const stall = (awning, goods) => rect(-84, -70, 168, 70, "#8a5a3a") + rect(-84, -76, 168, 10, "#f6e3bd") + each(6, i => oval(-62 + i * 25, -84, 11, 9, goods[i % goods.length])) + rect(-82, -170, 6, 100, "#6a4430") + rect(76, -170, 6, 100, "#6a4430") + rect(-78, -160, 156, 86, "#ffe2a3", 'opacity=".5"') + each(6, i => shape(`M${-96 + i * 32}-190h32v26q-16 18-32 0z`, i % 2 ? "#fff6e2" : awning)) + rect(-98, -196, 196, 9, awning) + each(5, i => oval(-64 + i * 32, -146, 5, 6, "#fff3b8"));
  const market = at(-100, 0, 1, stall("#d9452f", ["#e8b84a", "#c8692f"])) + at(100, 0, 1, stall("#3f8f8a", ["#f0c8a0", "#9a4a2e", "#e8e0c0"])) + line("M-230-232Q-110-196 0-226 110-196 230-232", "#5b4636", 3) + [-172, -112, -56, 0, 56, 112, 172].map((x, i) => at(x, -186 + (i % 2) * 5, .6, redLantern)).join("");
  const skyLantern = `<path d="M-20 0h40l8-40q0-16-28-16t-28 16z" fill="#ffb84f"/><path d="M-20 0h40l3-15h-46z" fill="#ff8a3c"/><path d="M-9-2L-11-52M9-2l2-50" stroke="#e07a2a" stroke-width="1.6" opacity=".6"/><ellipse cy="-8" rx="9" ry="7" fill="#fff6c8"/>`;
  const boba = oval(0, 0, 58, 10, "#00000022") + shape("M-46-150h92l-12 148h-68z", "#e9c9a4") + shape("M-36-32h72l-3 30h-66z", "#d9b088") + each(13, i => oval(-26 + (i % 5) * 13 + (Math.floor(i / 5) % 2) * 6, -9 - Math.floor(i / 5) * 12, 6.6, 6.6, "#3a2420")) + shape("M-46-150h92l-3 34h-86z", "#fff3e2", 'opacity=".55"') + oval(0, -150, 50, 9, "#fffaf0") + shape("M-50-150Q-46-186 0-188 46-186 50-150z", "#ffffff", 'opacity=".6"') + line("M8-150L26-232", "#e0578a", 13) + line("M-30-126l7 98", "#ffffff", 5, 'opacity=".5"');
  const plum = (() => { const bloom = `${each(5, i => `<circle cx="${(Math.cos(i * 1.257 - 1.57) * 10).toFixed(1)}" cy="${(Math.sin(i * 1.257 - 1.57) * 10).toFixed(1)}" r="8.500" fill="${i % 2 ? "#ffd3dd" : "#ffe6ec"}"/>`)}<circle r="5" fill="#e0578a"/>${each(6, i => `<circle cx="${(Math.cos(i * 1.05) * 7).toFixed(1)}" cy="${(Math.sin(i * 1.05) * 7).toFixed(1)}" r="1.500" fill="#f2c55f"/>`)}`; return line("M0 0Q-30-70-96-104M-28-52Q-20-120 20-168M-8-108Q40-120 70-104", "#5b3a34", 10) + [[-96, -106], [-62, -90], [20, -170], [-2, -138], [70, -106], [38, -116], [-20, -84]].map(([x, y], i) => at(x, y, .9 + (i % 3) * .15, bloom)).join(""); })();
  const scooter = oval(0, 0, 78, 8, "#00000022") + [-50, 50].map(x => `<circle cx="${x}" cy="-18" r="18" fill="#2f2a33"/><circle cx="${x}" cy="-18" r="8" fill="#c9ccd2"/>`).join("") + shape("M-72-34q4-26 34-28h24l6 22h18l18-52h16l12 60q-16 4-18 20H-6q-4-16-30-18z", "#4d9ab0") + shape("M-62-66h56q4 10-6 12h-46z", "#3a2f38") + line("M30-94l-16-10", "#3a2f38", 6) + oval(38, -84, 7, 7, "#fff3b8");

  // ---- Sky and sea
  const cloud = `<g fill="#fff"><ellipse rx="86" ry="22"/><ellipse cx="-30" cy="-18" rx="40" ry="28"/><ellipse cx="26" cy="-24" rx="50" ry="36"/></g>`;
  const SKIES = {
    both: { stops: ["#6b7fc4", "#f3a683", "#ffdf9e"], sea: ["#f0a878", "#4d7fa8"], sun: "#fff0bd", land: "#7fae6a", far: ["#6f8fa0", "#7fa58c"] },
    singapore: { stops: ["#5bb8e6", "#a9def0", "#eaf7e6"], sea: ["#6cc7d8", "#2f8fae"], sun: "#fff6c9", land: "#7fc069", far: ["#9cc9b8", "#86b98a"] },
    taipei: { stops: ["#1f2a5a", "#6b4a86", "#f0936f"], sea: ["#8a5a80", "#2f3a66"], sun: "#ffe6b0", land: "#4d7a5a", far: ["#4a4a78", "#4f6480"] },
  };
  function sky(place, w, h, horizon, sunX, sunY) {
    const { stops, sea, sun } = SKIES[place], id = `title-${place}`;
    return `<defs><linearGradient id="${id}-sky" x2="0" y2="1">${stops.map((colour, i) => `<stop offset="${[0, .62, 1][i]}" stop-color="${colour}"/>`).join("")}</linearGradient><linearGradient id="${id}-sea" x2="0" y2="1">${sea.map((colour, i) => `<stop offset="${i}" stop-color="${colour}"/>`).join("")}</linearGradient><radialGradient id="${id}-sun"><stop stop-color="${sun}"/><stop offset=".34" stop-color="${sun}"/><stop offset=".38" stop-color="${sun}" stop-opacity=".45"/><stop offset="1" stop-color="${sun}" stop-opacity="0"/></radialGradient></defs>`
      + rect(0, 0, w, horizon + 2, `url(#${id}-sky)`) + (place === "taipei" ? each(40, i => oval(Math.round(Math.abs(Math.sin(i * 12.9) * 43758) % w), Math.round(Math.abs(Math.sin(i * 78.2) * 12345) % (horizon * .6)), 1.8, 1.8, "#fff", `opacity="${.35 + (i % 4) * .15}"`)) : "") + `<circle cx="${sunX}" cy="${sunY}" r="190" fill="url(#${id}-sun)"/>`
      + rect(0, horizon, w, h - horizon, `url(#${id}-sea)`) + each(12, i => line(`M${(i * 331) % w} ${horizon + 22 + (i * 47) % (h - horizon - 30)}q14-8 28 0t28 0`, "#fff", 3, 'opacity=".35"'));
  }
  const clouds = (...spots) => spots.map(([x, y, size, late]) => at(x, y, size, cloud, `class="drift${late ? " late" : ""}" opacity=".85"`)).join("");
  const lanterns = (...spots) => spots.map(([x, y, size], i) => at(x, y, size, skyLantern, `class="afloat" style="animation-delay:-${i * 1.7}s"`)).join("");
  const boat = (x, y, size) => at(x, y, size, bumboat, 'class="bobbing"');
  const ground = (d, place) => shape(d, "#00000018", 'transform="translate(0 -7)"') + shape(d, SKIES[place].land);

  // A wooden ledge along the bottom, for what stands nearest to you
  const ledge = (w, h) => rect(0, h, w, 120, "#a86f45") + rect(0, h, w, 9, "#c98f5e") + each(5, i => line(`M${w * (.08 + i * .2)} ${h + 34 + (i % 3) * 16}h${w * .11}`, "#8a5836", 3, 'opacity=".6"'));
  // [wide, 1600 x 900] and [tall, 900 x 1600]
  const SCENES = {
    both: [() => sky("both", 1600, 900, 640, 800, 560) + clouds([330, 150, 1], [860, 110, .8, 1], [1330, 210, .7]) + at(1330, 640, 1, hills(SKIES.both.far)) + at(560, 655, .8, grove("#a1568f", 270)) + at(470, 655, .62, grove("#8f4a86", 240))
      + ground("M0 660Q300 630 560 668 640 690 590 740 470 800 0 830z", "both") + ground("M1600 660Q1280 630 1040 668 960 690 1010 740 1130 800 1600 830z", "both") + at(130, 690, 1.05, flats("#e58f3a")) + at(405, 712, 1.02, shophouses) + at(590, 706, .9, palm) + at(1130, 690, .84, tower) + at(1390, 716, .98, temple) + boat(760, 742, .72) + lanterns([1215, 215, .8], [1290, 100, .6], [1480, 160, .9], [1050, 90, .5], [1390, 300, .55]) + ledge(1600, 846) + at(170, 880, 1.05, kopi) + at(330, 910, .8, orchid) + at(1450, 885, .9, boba) + at(1300, 905, .85, plum),
    () => sky("both", 900, 1600, 1160, 450, 1080) + clouds([170, 170, .9], [740, 90, .7, 1], [60, 560, .6]) + at(720, 1160, .82, hills(SKIES.both.far)) + at(400, 1175, .7, grove("#a1568f", 250))
      + ground("M0 1180Q230 1150 400 1190 450 1210 400 1260 260 1330 0 1340z", "both") + ground("M900 1180Q680 1150 510 1190 460 1210 510 1260 650 1330 900 1340z", "both") + at(80, 1200, .86, flats("#e58f3a")) + at(262, 1226, .84, shophouses) + at(565, 1200, .74, tower) + at(735, 1232, .78, temple) + boat(440, 1330, .75) + lanterns([590, 130, .9], [790, 200, 1], [420, 210, .6], [830, 560, .7], [70, 680, .7]) + ledge(900, 1494) + at(150, 1530, 1.1, kopi) + at(340, 1590, .95, orchid) + at(760, 1540, 1, boba) + at(600, 1590, .95, plum)],
    singapore: [() => sky("singapore", 1600, 900, 600, 1180, 170) + clouds([280, 130, 1.1], [760, 90, .9, 1], [1400, 250, .8]) + at(980, 615, .95, grove("#a1568f", 300)) + at(1110, 615, .75, grove("#b56aa0", 260)) + at(860, 615, .7, grove("#8f4a86", 240))
      + ground("M0 640Q420 590 800 640 1200 600 1600 640V760Q1150 800 800 762 420 800 0 770z", "singapore") + at(140, 668, 1.1, flats("#e58f3a")) + at(1460, 668, 1.15, flats("#4d9a8a")) + at(440, 706, 1.12, shophouses) + at(1190, 706, 1.05, shophouses) + at(280, 716, 1, palm) + at(1010, 712, .95, palm) + at(655, 712, .85, palm) + boat(780, 838, .95) + boat(520, 806, .6) + ledge(1600, 846) + at(180, 885, 1.1, kopi) + at(1420, 890, 1.05, durian) + at(1560, 915, .95, orchid) + at(20, 915, .95, orchid),
    () => sky("singapore", 900, 1600, 1090, 700, 210) + clouds([200, 170, 1], [700, 430, .8, 1], [180, 640, .7]) + at(520, 1110, .9, grove("#a1568f", 280)) + at(650, 1110, .66, grove("#b56aa0", 240))
      + ground("M0 1130Q230 1090 450 1130 700 1090 900 1130V1290Q650 1320 450 1290 230 1320 0 1300z", "singapore") + at(110, 1150, 1, flats("#e58f3a")) + at(800, 1150, 1, flats("#4d9a8a")) + at(400, 1204, 1.05, shophouses) + at(610, 1206, 1, palm) + at(215, 1210, .9, palm) + boat(450, 1390, .9) + ledge(900, 1494) + at(170, 1545, 1.15, kopi) + at(730, 1550, 1.05, durian) + at(500, 1600, 1, orchid)],
    taipei: [() => sky("taipei", 1600, 900, 620, 420, 190) + [0, 1].map(k => at(400, 640, 1.35, hills(SKIES.taipei.far, k)) + at(1260, 640, 1.4, hills(SKIES.taipei.far, k))).join("")
      + ground("M0 650Q420 610 800 650 1200 610 1600 650V900H0z", "taipei") + at(930, 668, .8, terraces) + at(1240, 690, 1.06, tower) + at(330, 726, 1.22, temple) + at(1330, 742, 1.12, market) + lanterns([640, 150, 1.1], [820, 270, .8], [960, 110, .7], [1090, 220, 1], [1420, 140, 1.1], [560, 330, .6], [1530, 330, .7], [180, 120, .8], [750, 420, .5]) + at(820, 800, .9, scooter) + ledge(1600, 846) + at(170, 890, 1.05, boba) + at(1540, 910, 1.05, plum) + at(40, 910, .95, plum),
    () => sky("taipei", 900, 1600, 1100, 220, 260) + [0, 1].map(k => at(300, 1120, 1.05, hills(SKIES.taipei.far, k)) + at(780, 1120, 1, hills(SKIES.taipei.far, k))).join("")
      + ground("M0 1130Q230 1090 450 1130 700 1090 900 1130V1600H0z", "taipei") + at(710, 1160, .95, tower) + at(270, 1216, 1.02, temple) + at(650, 1270, .95, market) + lanterns([520, 190, 1.2], [720, 380, 1], [160, 560, .8], [430, 480, .7], [810, 640, 1.1], [90, 330, .9], [600, 760, .7]) + at(300, 1390, .95, scooter) + ledge(900, 1494) + at(170, 1560, 1.05, boba) + at(720, 1590, 1.2, plum)],
  };
  const isTall = () => innerHeight > innerWidth * 1.05;
  // Show a place behind the title, fading from the one before.
  function show(node, place, again = false) {
    if (!again && node.dataset.place === place) return;
    const tall = isTall(), layer = document.createElement("div");
    layer.innerHTML = `<svg viewBox="0 0 ${tall ? "900 1600" : "1600 900"}" preserveAspectRatio="xMidYMax slice">${SCENES[place][tall ? 1 : 0]()}</svg>`;
    const before = [...node.children];
    node.dataset.place = place; node.dataset.tall = tall;
    node.append(layer);
    if (before.length && !again) layer.animate([{ opacity: 0 }, { opacity: 1 }], 600).finished.then(() => before.forEach(old => old.remove()), () => {});
    else before.forEach(old => old.remove());
  }
  const fit = node => { if (node.dataset.place && node.dataset.tall !== String(isTall())) show(node, node.dataset.place, true); };
  const clear = node => { node.replaceChildren(); delete node.dataset.place; };
  return { show, fit, clear };
})();
