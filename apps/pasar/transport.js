// Buses, trains and planes: the bus waiting at a stop, and the pictures shown during a ride.
const PASAR_TRANSPORT = (() => {
  "use strict";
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
    // Singapore's public buses are all the same green, with black glass running right round the front.
    singapore: bus("#86c440", rect(-166, -149, 330, 73, "#15181c", 'rx="11"') + rect(-166, -31, 332, 13, "#5f9e2c", 'rx="5"') + rect(-150, -66, 300, 3, "#a6db68"), rect(-60, -171, 170, 16, "#74b034", 'rx="6" stroke="#2b2136" stroke-width="3"')),
    taiwan: bus("#f3e7c9", rect(-168, -62, 336, 16, "#2f7a9e") + rect(-152, -146, 304, 66, "#243240", 'rx="8"')),
  };
  const stop = rect(-4, -150, 8, 150, "#7d8890") + rect(-34, -196, 68, 50, "#1f6f4a", 'rx="8" stroke="#fff" stroke-width="3"') + `<text y="-163" font-size="24" font-weight="800" fill="#fff" text-anchor="middle">BUS</text>`;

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
  return { BUSES, stop, ride };
})();
