// Buses, taxis, trains and planes: the bus or taxi waiting at a stop, and the pictures shown during a ride.
const PASAR_TRANSPORT = (() => {
  "use strict";
  const oval = (cx, cy, rx, ry, fill) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
  const rect = (x, y, w, h, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
  const each = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
  const line = (x, from, to) => `<path d="M${x} ${from}V${to}" stroke="#2b2136" stroke-width="2"/>`;
  const wheel = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#26242a"/><circle cx="${x}" cy="${y}" r="${r * .45}" fill="#aab2b7"/>`;

  const BUSES = {
    // Singapore's public buses are all the same green, with black glass running right round the front. This one is a double-decker,
    // seen from the right, the driver's side. The doors are all on the left, by the kerb.
    singapore: rect(-160, -7, 320, 11, "#1b122638", 'rx="6"') + rect(-156, -198, 312, 184, "#86c440", 'rx="16" stroke="#2b2136" stroke-width="3"') + rect(-154, -186, 306, 50, "#15181c", 'rx="12"') + rect(-154, -112, 306, 58, "#15181c", 'rx="10"') + each(6, i => rect(-112 + i * 43, -179, 38, 36, "#a9d3e2", 'rx="4"')) + rect(-148, -179, 32, 36, "#c4e4ee", 'rx="4"') + each(5, i => rect(-110 + i * 52, -105, 47, 44, "#a9d3e2", 'rx="4"')) + rect(-146, -105, 30, 44, "#c4e4ee", 'rx="4"')
      + `<circle cx="-132" cy="-80" r="10" fill="#d2a075"/><path d="M-144-83q2-12 12-12t12 12z" fill="#33475b"/>` + [[-90, 0], [-4, 1], [82, 2], [124, 0]].map(([x, k]) => `<circle cx="${x}" cy="-154" r="9" fill="#d2a075"/><path d="M${x - 10}-155q1-12 10-12t10 12z" fill="${["#2b2136", "#b9b9c3", "#5b3a29"][k]}"/>`).join("")
      + rect(-154, -132, 306, 6, "#a6db68") + rect(-154, -30, 306, 12, "#5f9e2c", 'rx="5"') + rect(-150, -133, 58, 17, "#2b2136", 'rx="3"') + each(6, i => rect(-145 + i * 8, -128, 5, 6, "#ffb02e")) + rect(-156, -40, 11, 13, "#fff2b8", 'rx="3"') + rect(145, -40, 11, 13, "#d9352b", 'rx="3"') + wheel(-74, -13, 18) + wheel(84, -13, 18),
  };
  // A yellow Tainan taxi, 300 wide and standing on y = 0, facing left, with its driver at the wheel
  const TAXI = rect(-150, -8, 300, 12, "#1b122638", 'rx="6"') + `<path d="M-146-20v-26q2-14 18-17l46-8 30-36q6-7 16-7H46q10 0 17 7l34 36 38 6q12 3 12 15v30q0 8-8 8h-278q-7 0-7-8z" fill="#f4c21c" stroke="#2b2136" stroke-width="3" stroke-linejoin="round"/><path d="M-70-70l25-29q3-4 9-4h32v33zM6-70v-33h37q7 0 11 5l26 28z" fill="#bfe0ea" stroke="#2b2136" stroke-width="2"/>`
    + `<circle cx="-28" cy="-82" r="10" fill="#d2a075"/><path d="M-39-85q2-11 11-11t11 11z" fill="#2b2136"/><path d="M-41-70q2-9 13-9t13 9z" fill="#5b7fa6"/>` + line(0, -70, -20) + line(-76, -66, -24) + line(84, -66, -24) + rect(-20, -56, 15, 5, "#8a6a10", 'rx="2"') + rect(64, -56, 15, 5, "#8a6a10", 'rx="2"') + rect(-144, -46, 12, 12, "#fff2b8", 'rx="3"') + rect(135, -50, 11, 14, "#d9352b", 'rx="3"')
    + rect(-22, -128, 54, 16, "#fff", 'rx="4" stroke="#2b2136" stroke-width="2"') + `<text x="5" y="-115" font-size="13" font-weight="800" fill="#2b2136" text-anchor="middle">TAXI</text>` + wheel(-86, -12, 20) + wheel(92, -12, 20);
  // The sign of a taxi stand
  const stand = rect(-4, -150, 8, 150, "#7d8890") + rect(-40, -196, 80, 50, "#f4c21c", 'rx="8" stroke="#2b2136" stroke-width="3"') + `<text y="-163" font-size="24" font-weight="800" fill="#2b2136" text-anchor="middle">TAXI</text>`;
  // A bus stop in Singapore: a roofed shelter with a bench, a map of the services and an advertisement, and the pole with the
  // numbers of the buses that stop there, and the stop's code. The numbers are the real ones, from OpenStreetMap.
  const STOPS = { busChangi: { name: "Changi Airport Ter 1", code: "95029", numbers: ["24", "27", "34", "34B", "36", "53", "53A", "110", "858", "858B"], indoors: true } };
  const shelter = name => oval(0, 0, 158, 9, "#2b213630") + [-140, 132].map(x => rect(x, -200, 10, 200, "#7d868b") + rect(x + 1, -200, 3, 200, "#a9b2b6")).join("")
    + rect(-128, -176, 92, 140, "#eef3f4", 'rx="4" stroke="#66727a" stroke-width="4"') + rect(-120, -168, 76, 22, "#0f5ea8") + each(5, i => rect(-118, -138 + i * 18, 16, 11, "#c4dc3a", 'rx="1"') + rect(-98, -135 + i * 18, 50 - (i % 3) * 9, 5, "#a3afb4"))
    + rect(40, -180, 84, 146, "#26343c", 'rx="4" stroke="#66727a" stroke-width="4"') + rect(46, -174, 72, 134, "#f7d36b") + `<circle cx="82" cy="-122" r="25" fill="#e0651f"/><path d="M60-84h44l-6 30h-32z" fill="#fff" stroke="#c8372b" stroke-width="3"/>` + rect(56, -50, 52, 5, "#8a3a22")
    + rect(-34, -178, 72, 130, "#cfe4ea", 'opacity=".55"') + rect(-133, -44, 264, 9, "#8d969b", 'rx="2"') + each(5, i => rect(-133 + i * 64, -35, 8, 35, "#7d868b"))
    + roof(name);
  // The slim grey roof of a Singapore shelter, tipped up towards the road, with the stop's name on a blue bar.
  const roof = name => `<path d="M-176-212L176-222V-206L-176-198z" fill="#7d868b"/><path d="M-176-212L176-222V-218L-176-208z" fill="#a9b2b6"/>` + rect(-104, -240, 208, 22, "#0f5ea8", 'rx="2"') + `<text y="-224" font-size="15" font-weight="700" fill="#fff" text-anchor="middle">${name}</text>`;
  // The post in use since 2009, drawn from photographs of neighbourhood stops (https://landtransportguru.net/bus-stops/): a blue bus on top,
  // a flag on each side, one with the transport authority's mark (left plain here) and one with the stop's code and name, both with a
  // green tile for each service, and a timetable box lower down. People are about 75 units to the metre, and the real post is about
  // 3 m tall with flags 0.42 m wide. The flags are drawn about 1.7 times that, so that the numbers can still be read.
  const pole = ({ numbers, code, name }) => {
    const W = 55, rows = Math.max(2, Math.ceil(numbers.length / 6)), high = 29 + rows * 13;
    const tile = (x, y, number) => rect(x, y, 16.8, 11.8, "#c4dc3a") + (number ? `<text x="${x + 8.4}" y="${y + 8.7}" font-size="${number.length > 3 ? 6 : /[A-Z]/.test(number) ? 7 : 7.8}" font-weight="700" fill="#14283a" text-anchor="middle">${number}</text>` : "");
    const flag = (x, from, head) => rect(x, -196, W, high, "#0b4f94", 'rx="1"') + head + each(rows * 3, i => tile(x + 1.2 + (i % 3) * 18, -168 + Math.floor(i / 3) * 13, numbers[from + i]));
    return oval(0, 0, 11, 4, "#2b213630") + rect(-3.5, -200, 7, 200, "#6f7a80") + rect(-3.5, -200, 2.5, 200, "#98a2a7")
      + rect(-14, -227, 28, 28, "#1d93dc", 'rx="4"') + rect(-8.5, -223, 17, 17, "#fff", 'rx="4"') + rect(-6, -218.5, 12, 6, "#1d93dc", 'rx="1"') + [-5, 5].map(cx => `<circle cx="${cx}" cy="-209" r="1.4" fill="#1d93dc"/>`).join("") + [-7, 4].map(dx => rect(dx, -206.5, 3, 3, "#fff")).join("")
      + flag(-4 - W, 0, `<path transform="translate(${-4 - W / 2} -181)" d="M-13 4q7-10 13-5t13-5M-13-3q7-7 13-2t13-5" fill="none" stroke="#f39a1f" stroke-width="3"/>`)
      + flag(4, rows * 3, rect(5.5, -194.5, W - 3, 12, "#1d93dc") + `<text x="${4 + W / 2}" y="-185.2" font-size="9.5" font-weight="700" fill="#fff" text-anchor="middle">${code}</text>` + rect(5.5, -181, W - 3, 11, "#dbe9ee") + `<text x="${4 + W / 2}" y="-173.8" font-size="${name.length > 15 ? 4.6 : 6.5}" font-weight="600" fill="#0b4f94" text-anchor="middle">${name}</text>`)
      + rect(-12, -130, 24, 78, "#3a4247", 'rx="2"') + rect(-9, -126, 18, 70, "#f7f9f9") + rect(-7.5, -123, 15, 4, "#c8372b") + each(8, i => rect(-7.5, -115 + i * 7, 15 - (i % 3) * 4, 2.5, "#a3afb4"));
  };

  // A bench with no shelter over it, for a stop that is indoors
  const bench = oval(0, 0, 148, 9, "#2b213630") + rect(-133, -44, 264, 9, "#8d969b", 'rx="2"') + rect(-133, -84, 264, 26, "#8d969b", 'rx="3"') + each(5, i => rect(-133 + i * 64, -84, 8, 84, "#7d868b"));
  // The belt behind an airport counter, which carries the suitcases away
  const belt = (x, y, w) => `<svg x="${x}" y="${y - 74}" width="${w}" height="96"><g class="belt">${each(Math.ceil(w / 130) + 2, i => { const at = i * 130 - 110, tall = 40 + (i * 2 % 3) * 7, colour = ["#2f6f9f", "#c8372b"][i % 2]; return rect(at, 74 - tall, 54, tall, colour, 'rx="6"') + rect(at + 17, 66 - tall, 20, 9, "none", 'stroke="#2b2136" stroke-width="4"') + rect(at + 10, 74 - tall, 4, tall, "#00000026") + rect(at + 40, 74 - tall, 4, tall, "#00000026"); })}</g>${rect(0, 74, w, 12, "#33393e")}${rect(0, 74, w, 3, "#5d666c")}<g class="belt">${each(Math.ceil(w / 26) + 12, i => rect(i * 26 - 260, 77, 3, 9, "#1d2024"))}</g>${rect(0, 86, w, 10, "#9aa3a8")}</svg>`;

  const carriage = (colour, x) => rect(x, -54, 118, 46, "#f4f6f7", 'rx="8" stroke="#2b2136" stroke-width="2.5"') + rect(x, -22, 118, 8, colour) + each(5, i => rect(x + 9 + i * 21, -46, 16, 17, "#4d7f9c", 'rx="3"'));
  const VEHICLES = {
    taxi: `<g transform="translate(200 152) scale(.62)">${TAXI}</g>`,
    singaporeBus: `<g transform="translate(200 150) scale(-.62 .62)">${BUSES.singapore}</g>`,
    mrt: `<g transform="translate(200 152)">${carriage("#7a3f98", -180)}${carriage("#7a3f98", -59)}${carriage("#7a3f98", 62)}</g>`,
    hsr: `<g transform="translate(200 152)">${carriage("#d9641e", -59)}${carriage("#d9641e", 62)}<path d="M-62-54h-50q-54 6-76 40 4 6 14 6h112z" fill="#f4f6f7" stroke="#2b2136" stroke-width="2.5"/><path d="M-185-22h123v8h-126z" fill="#d9641e"/><path d="M-150-34q14-14 34-14v14z" fill="#243240"/></g>`,
    plane: `<g transform="translate(200 92) scale(-1 1)"><path d="M-130 0Q-114-26-50-26H72Q124-20 132 0 122 20 70 24H-52Q-118 22-130 0z" fill="#fff" stroke="#2b2136" stroke-width="2.5"/><path d="M-120-12L-152-70h30l48 46zM-18 6L-72 58h40L46 8z" fill="#d9452f" stroke="#2b2136" stroke-width="2.5"/>${each(8, i => `<ellipse cx="${-44 + i * 16}" cy="-8" rx="4.5" ry="5.5" fill="#4d7f9c"/>`)}</g>`,
  };
  // What you see on the way: the land slides past behind the vehicle.
  function ride(kind) {
    const sky = kind === "plane", road = kind === "taxi" || kind === "singaporeBus", facing = kind === "singaporeBus" ? " rightward" : "", hill = (x, h, fill) => `<path d="M${x} 128q50-${h} 100 0z" fill="${fill}"/>`;
    const land = each(9, i => sky ? `<g fill="#fff" opacity=".9"><ellipse cx="${60 + i * 100}" cy="${i % 2 ? 40 : 142}" rx="40" ry="12"/><ellipse cx="${76 + i * 100}" cy="${i % 2 ? 32 : 134}" rx="22" ry="14"/></g>` : hill(i * 100, 60 + (i % 2) * 40, i % 2 ? "#7fb58a" : "#8fc79a") + rect(i * 100 + 20, 104, 26, 24, "#f0e6cf") + rect(i * 100 + 16, 98, 34, 8, "#b5553b"));
    return `<svg viewBox="0 0 400 180" aria-hidden="true">${rect(0, 0, 400, 180, sky ? "#8fd0ec" : "#cfe9f4")}<g class="passing${facing}">${land}</g>${sky ? "" : rect(0, 126, 400, 54, road ? "#74767b" : "#a99e8c") + (road ? `<g class="passing fast${facing}">${each(18, i => rect(i * 50, 166, 26, 4, "#f0c419"))}</g>` : `<g class="passing fast">${each(36, i => rect(i * 25, 150, 8, 14, "#7a6a55"))}</g>` + rect(0, 152, 400, 4, "#59656f"))}<g class="riding">${VEHICLES[kind]}</g></svg>`;
  }
  return { BUSES, STOPS, TAXI, stand, bench, belt, shelter, pole, roof, ride };
})();
