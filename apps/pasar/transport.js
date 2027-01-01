// Buses, trains and planes: the bus waiting at a stop, and the pictures shown during a ride.
const PASAR_TRANSPORT = (() => {
  "use strict";
  const oval = (cx, cy, rx, ry, fill) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
  const rect = (x, y, w, h, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
  const each = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
  const wheel = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#26242a"/><circle cx="${x}" cy="${y}" r="${r * .45}" fill="#aab2b7"/>`;

  // A bus 340 wide standing on y = 0, facing left, with its driver at the wheel. The kerb is on the far side of every
  // road, so a vehicle beside it faces left where traffic keeps right (Taiwan) and right where it keeps left (Singapore).
  const bus = (body, trim, roof = "") => rect(-172, -8, 344, 12, "#1b122638", 'rx="6"') + roof + rect(-168, -160, 336, 144, body, 'rx="16" stroke="#2b2136" stroke-width="3"') + trim
    + each(5, i => rect(-92 + i * 48, -142, 42, 58, "#a9d3e2", 'rx="4"')) + rect(-148, -142, 50, 58, "#c4e4ee", 'rx="4"') + `<circle cx="-122" cy="-112" r="13" fill="#d2a075"/><path d="M-137-116q3-14 15-14t15 14z" fill="#33475b"/><path d="M-138-84q2-16 16-16t16 16z" fill="#5b7fa6"/>`
    + each(3, i => `<circle cx="${-22 + i * 48 * 1.0}" cy="-104" r="11" fill="${["#dba47a", "#c98f63", "#e2ac80"][i]}"/><path d="M${-34 + i * 48}-104q0-14 12-14t12 14q-12-8-24 0z" fill="${["#2b2136", "#b9b9c3", "#5b3a29"][i]}"/>`)
    + rect(-168, -40, 12, 14, "#fff2b8", 'rx="3"') + rect(156, -40, 12, 14, "#d9352b", 'rx="3"') + rect(-164, -156, 60, 12, "#2b2136", 'rx="3"') + each(6, i => rect(-158 + i * 9, -152, 5, 4, "#ffb02e")) + wheel(-104, -14, 20) + wheel(104, -14, 20);
  const BUSES = {
    // Singapore's public buses are all the same green, with black glass running right round the front. This one is a double-decker,
    // seen from the right, the driver's side. The doors are all on the left, by the kerb.
    singapore: rect(-160, -7, 320, 11, "#1b122638", 'rx="6"') + rect(-156, -198, 312, 184, "#86c440", 'rx="16" stroke="#2b2136" stroke-width="3"') + rect(-154, -186, 306, 50, "#15181c", 'rx="12"') + rect(-154, -112, 306, 58, "#15181c", 'rx="10"') + each(6, i => rect(-112 + i * 43, -179, 38, 36, "#a9d3e2", 'rx="4"')) + rect(-148, -179, 32, 36, "#c4e4ee", 'rx="4"') + each(5, i => rect(-110 + i * 52, -105, 47, 44, "#a9d3e2", 'rx="4"')) + rect(-146, -105, 30, 44, "#c4e4ee", 'rx="4"')
      + `<circle cx="-132" cy="-80" r="10" fill="#d2a075"/><path d="M-144-83q2-12 12-12t12 12z" fill="#33475b"/>` + [[-90, 0], [-4, 1], [82, 2], [124, 0]].map(([x, k]) => `<circle cx="${x}" cy="-154" r="9" fill="#d2a075"/><path d="M${x - 10}-155q1-12 10-12t10 12z" fill="${["#2b2136", "#b9b9c3", "#5b3a29"][k]}"/>`).join("")
      + rect(-154, -132, 306, 6, "#a6db68") + rect(-154, -30, 306, 12, "#5f9e2c", 'rx="5"') + rect(-150, -133, 58, 17, "#2b2136", 'rx="3"') + each(6, i => rect(-145 + i * 8, -128, 5, 6, "#ffb02e")) + rect(-156, -40, 11, 13, "#fff2b8", 'rx="3"') + rect(145, -40, 11, 13, "#d9352b", 'rx="3"') + wheel(-74, -13, 18) + wheel(84, -13, 18),
    taiwan: bus("#f3e7c9", rect(-168, -62, 336, 16, "#2f7a9e") + rect(-152, -146, 304, 66, "#243240", 'rx="8"')),
  };
  const stop = rect(-4, -150, 8, 150, "#7d8890") + rect(-34, -196, 68, 50, "#1f6f4a", 'rx="8" stroke="#fff" stroke-width="3"') + `<text y="-163" font-size="24" font-weight="800" fill="#fff" text-anchor="middle">BUS</text>`;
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
    bus: `<g transform="translate(200 150) scale(.62)">${BUSES.taiwan}</g>`,
    singaporeBus: `<g transform="translate(200 150) scale(-.62 .62)">${BUSES.singapore}</g>`,
    mrt: `<g transform="translate(200 152)">${carriage("#7a3f98", -180)}${carriage("#7a3f98", -59)}${carriage("#7a3f98", 62)}</g>`,
    hsr: `<g transform="translate(200 152)">${carriage("#d9641e", -59)}${carriage("#d9641e", 62)}<path d="M-62-54h-50q-54 6-76 40 4 6 14 6h112z" fill="#f4f6f7" stroke="#2b2136" stroke-width="2.5"/><path d="M-185-22h123v8h-126z" fill="#d9641e"/><path d="M-150-34q14-14 34-14v14z" fill="#243240"/></g>`,
    plane: `<g transform="translate(200 92) scale(-1 1)"><path d="M-130 0Q-114-26-50-26H72Q124-20 132 0 122 20 70 24H-52Q-118 22-130 0z" fill="#fff" stroke="#2b2136" stroke-width="2.5"/><path d="M-120-12L-152-70h30l48 46zM-18 6L-72 58h40L46 8z" fill="#d9452f" stroke="#2b2136" stroke-width="2.5"/>${each(8, i => `<ellipse cx="${-44 + i * 16}" cy="-8" rx="4.5" ry="5.5" fill="#4d7f9c"/>`)}</g>`,
  };
  // What you see on the way: the land slides past behind the vehicle.
  function ride(kind) {
    const sky = kind === "plane", road = kind === "bus" || kind === "singaporeBus", facing = kind === "singaporeBus" ? " rightward" : "", hill = (x, h, fill) => `<path d="M${x} 128q50-${h} 100 0z" fill="${fill}"/>`;
    const land = each(9, i => sky ? `<g fill="#fff" opacity=".9"><ellipse cx="${60 + i * 100}" cy="${i % 2 ? 40 : 142}" rx="40" ry="12"/><ellipse cx="${76 + i * 100}" cy="${i % 2 ? 32 : 134}" rx="22" ry="14"/></g>` : hill(i * 100, 60 + (i % 2) * 40, i % 2 ? "#7fb58a" : "#8fc79a") + rect(i * 100 + 20, 104, 26, 24, "#f0e6cf") + rect(i * 100 + 16, 98, 34, 8, "#b5553b"));
    return `<svg viewBox="0 0 400 180" aria-hidden="true">${rect(0, 0, 400, 180, sky ? "#8fd0ec" : "#cfe9f4")}<g class="passing${facing}">${land}</g>${sky ? "" : rect(0, 126, 400, 54, road ? "#74767b" : "#a99e8c") + (road ? `<g class="passing fast${facing}">${each(18, i => rect(i * 50, 166, 26, 4, "#f0c419"))}</g>` : `<g class="passing fast">${each(36, i => rect(i * 25, 150, 8, 14, "#7a6a55"))}</g>` + rect(0, 152, 400, 4, "#59656f"))}<g class="riding">${VEHICLES[kind]}</g></svg>`;
  }
  return { BUSES, STOPS, stop, bench, belt, shelter, pole, roof, ride };
})();
