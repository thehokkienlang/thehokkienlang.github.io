// Jurong West Avenue 1, between the two bus stops: Blk 502's on the near (south) side and Blk 454's across the road, looking north. The sides, the
// crossing with its lights and the covered walkway from the market are placed as on OpenStreetMap (see docs/pasar-prototype.md).
// The same road is drawn again outside Jurong Polyclinic, on Jurong East Avenue 1, where the lights are between the clinic's stop and the one opposite.
// Traffic keeps left, so buses at Blk 454 go right (east), to the clinic and the airport. You cross only on the green man.
const PASAR_STREET = (() => {
  "use strict";
  const WALK = 1760, TOP = 690, MIDDLE = [850, 886], FOOT = 1050; // the walkway to the market, and the road's edges
  const CROSSING = [1262, 1418], CENTRE = 1340, POLE = 1452;
  const start = { x: WALK, y: 1120 }, arrive = [1900, 1120];
  // Outside the polyclinic: its doors, where the bus home stands across the road, and where you get off
  const ENTRY = 1800, HOME = 2100, off = [660, 650];
  const gate = [CROSSING[0], TOP, CROSSING[1], FOOT]; // shut unless the man is green
  // The buses that call at each stop, from OpenStreetMap
  const BUSES = { busMarket: { name: "Blk 454", code: "28409", numbers: ["99", "157", "185", "198", "198A", "335", "502", "657"] }, clinic: { name: "Jurong Polyclinic", code: "28499", numbers: ["98", "98M", "99", "157", "185", "187", "198", "198A", "334", "502", "657"] }, oppClinic: { name: "opp Jurong Polyclinic", code: "28491", numbers: ["5N", "98", "98M", "99", "157", "185", "187", "198", "334", "502", "657", "NR5"] },
    opposite: { name: "Blk 502", code: "28401", numbers: ["49", "99", "157", "185", "198", "334", "502", "657"] } };

  // ---- The lights. Pressing the button brings the green man sooner. Afterwards, the cars on a side where someone is
  // still standing wait and honk, and the other side drives on.
  const LENGTH = { cars: 22, amber: 2, red: 1, walk: 9, flash: 5, clear: 1 }, NEXT = { cars: "amber", amber: "red", red: "walk", walk: "flash", flash: "clear", clear: "cars" };
  const lights = { phase: "cars", left: LENGTH.cars, pressed: false };
  const green = () => lights.phase === "walk" || lights.phase === "flash";
  function press() { lights.pressed = true; if (lights.phase === "cars") lights.left = Math.min(lights.left, 4); }
  // ---- The traffic: `base` is where the wheels stand, and `way` 1 is to the right. The bus waits in the lane by the kerb at Blk 454.
  const LANES = [{ base: 846, way: 1, fastest: 270 }, { base: 966, way: -1, fastest: 285 }, { base: 1040, way: -1, fastest: 230 }];
  const LONG = { car: 172, taxi: 172, van: 196, bus: 312 };
  const cars = [["car", "#c8372b"], ["taxi", "#2f6fc4"], ["car", "#f4f6f7"], ["van", "#f4f6f7"], ["car", "#3d6f5a"], ["taxi", "#f0c419"], ["bus"], ["car", "#59636e"], ["car", "#e8a93a"]]
    .map(([kind, colour], i) => ({ kind, colour, lane: LANES[[0, 1, 0, 1, 0, 1, 2, 2, 2][i]], x: 200 + [0, 400, 900, 1300, 1800, 2200, 300, 1500, 2300][i], speed: 200 }));
  function drive(seconds) {
    for (const lane of LANES) {
      const { way } = lane, mine = cars.filter(car => car.lane === lane).sort((a, b) => (b.x - a.x) * way), line = way > 0 ? CROSSING[0] - 34 : CROSSING[1] + 34;
      mine.forEach((car, i) => {
        const half = LONG[car.kind] / 2, front = car.x * way + half, ahead = mine[i - 1], stopAt = line * way;
        let room = ahead ? ahead.x * way - LONG[ahead.kind] / 2 - 34 - front : Infinity;
        if (lights.phase !== "cars" && front <= stopAt + 4 && !(lights.phase === "amber" && stopAt - front < 90 && car.speed > 150)) room = Math.min(room, stopAt - front);
        if (held.has(way) && front <= held.get(way) - 20) room = Math.min(room, Math.max(0, (front <= stopAt + 4 ? stopAt : held.get(way) - 46) - front)); // someone is in the way
        const most = Math.min(lane.fastest, Math.sqrt(Math.max(0, room) * 520));
        car.speed = Math.min(most, car.speed + 190 * seconds);
        car.x += way * Math.min(car.speed * seconds, Math.max(0, room));
      });
      for (const car of mine) if (car.x * way > (way > 0 ? 2900 : 260)) { // round again, behind the last one
        const last = Math.min(way > 0 ? -260 : -2900, ...mine.filter(other => other !== car).map(other => other.x * way - 420));
        car.x = way * (last - Math.random() * 380); car.speed = lane.fastest * .8;
      }
    }
  }
  // Buses at Blk 454 take turns: the 99 goes to the clinic and the 502 towards the airport. They show only their numbers.
  // A bus stops with its front door by the pole, and the rest of it along the shelter, in the bay painted on the road.
  const STAND = 560, STAY = 13;
  const NUMBERS = { clinic: "99", changi: "502" };
  const bus = { to: "clinic", phase: "wait", left: STAY, x: STAND, speed: 0 };
  function runBuses(seconds, busy) {
    if (bus.phase === "wait") {
      if (!busy) bus.left -= seconds; // it doesn't leave while you talk to the driver
      if (bus.left > 0 || lights.phase !== "cars" || lights.left < 5 || held.has(1)) return;
      Object.assign(bus, { phase: "out", speed: 0 });
    } else if (bus.phase === "out") {
      bus.speed = Math.min(300, bus.speed + 150 * seconds); bus.x += bus.speed * seconds;
      if (bus.x > 2850) Object.assign(bus, { phase: "in", to: bus.to === "clinic" ? "changi" : "clinic", x: -260 });
    } else {
      const far = STAND - bus.x;
      bus.x += Math.min(far, Math.max(16, Math.min(300, Math.sqrt(far * 260))) * seconds);
      if (STAND - bus.x < .5) Object.assign(bus, { phase: "wait", left: STAY, x: STAND });
    }
  }
  // Which sides someone is standing on when the cars may go (1 for the far side and -1 for the near one), where, and when each last honked
  const held = new Map(), honked = { 1: 0, [-1]: 0 };
  const sideOf = py => py > TOP - 8 && py < MIDDLE[0] + 6 ? 1 : py > MIDDLE[1] - 6 && py < FOOT + 8 ? -1 : 0;
  function run(seconds, people, busy) {
    held.clear();
    if (lights.phase === "cars") for (const [px, py] of people) { const side = sideOf(py); if (side) held.set(side, Math.min(held.get(side) ?? Infinity, px * side)); }
    lights.left -= seconds;
    if (lights.left <= 0) {
      if (lights.phase === "red") lights.pressed = false;
      lights.phase = NEXT[lights.phase]; lights.left = LENGTH[lights.phase];
      if (lights.phase === "cars" && lights.pressed) lights.left = 8;
    }
    drive(seconds); runBuses(seconds, busy);
    show();
    const now = performance.now(); // the first car in a queue honks, and again every few seconds
    for (const side of [1, -1]) {
      const waiting = held.has(side) && cars.some(car => car.lane.way === side && car.speed < 12 && Math.abs(car.x - CENTRE) < 420);
      document.querySelectorAll(`#world .honk[data-side="${side}"]`).forEach(node => node.classList.toggle("on", waiting && now - honked[side] < 700));
      if (waiting && now - honked[side] > 2600) { honked[side] = now; PASAR_MUSIC.signal("horn"); }
    }
  }
  function show() {
    const world = document.getElementById("world");
    world.querySelectorAll("[data-car]").forEach(node => { const car = cars[node.dataset.car]; node.setAttribute("transform", `translate(${car.x.toFixed(1)} ${car.lane.base}) scale(${-car.lane.way} 1)`); });
    const coach = world.querySelector("#waitingBus");
    if (coach) {
      coach.setAttribute("transform", `translate(${bus.x.toFixed(1)} 800)`);
      if (coach.dataset.to !== bus.to) { coach.dataset.to = bus.to; coach.querySelector(".number").textContent = NUMBERS[bus.to]; coach.setAttribute("aria-label", `Bus ${NUMBERS[bus.to]}`); }
    }
    const { phase, pressed } = lights, count = green() ? Math.ceil(lights.left + (phase === "walk" ? LENGTH.flash : 0)) : "", now = `${phase} ${pressed} ${count}`;
    for (const node of world.querySelectorAll("[data-lights]")) {
      if (node.dataset.now === now) continue;
      node.dataset.now = now; node.dataset.man = green() ? phase : "stop"; node.dataset.cars = phase === "cars" ? "go" : phase === "amber" ? "slow" : "stop"; node.dataset.pressed = pressed && !green();
      const number = node.querySelector(".count"); if (number) number.textContent = count;
    }
  }

  // The front of Jurong Polyclinic: three storeys, with bands of windows under white sunshades, and doors under a canopy with a ramp.
  // No free photograph of it could be found, so only its height, its address and where it stands are from real sources.
  function polyclinic({ rect, oval, line, each }) {
    const L = 1500, R = 2440, storey = y => rect(L, y, R - L, 150, "#f6f4ee") + rect(L, y + 44, R - L, 62, "#7fa9bb") + each(20, i => rect(L + i * 47.4, y + 44, 4, 62, "#e6ecec")) + each(5, i => rect(L + 60 + i * 190, y + 50, 70, 26, "#a9ccd8")) + rect(L - 12, y + 32, R - L + 24, 12, "#ffffff") + rect(L - 12, y + 44, R - L + 24, 4, "#cfd6d6") + rect(L, y + 106, R - L, 6, "#d9ddd8");
    const doors = rect(ENTRY - 92, 372, 184, 128, "#33505e") + rect(ENTRY - 84, 380, 168, 120, "#bfe0ea") + each(3, i => rect(ENTRY - 86 + i * 57 + 26, 380, 4, 120, "#e6ecec")) + [-30, 22].map(dx => rect(ENTRY + dx, 430, 8, 26, "#33505e", 'rx="3"')).join("") + rect(ENTRY - 76, 388, 40, 60, "#eef8fb", 'opacity=".5"');
    const canopy = rect(ENTRY - 210, 334, 420, 16, "#ffffff") + rect(ENTRY - 210, 350, 420, 6, "#bfc8c8") + rect(ENTRY - 196, 288, 392, 46, "#0f6f86", 'rx="3"') + `<text x="${ENTRY}" y="321" font-size="30" font-weight="800" fill="#fff" text-anchor="middle">Jurong Polyclinic</text>` + [-196, 184].map(dx => rect(ENTRY + dx, 356, 12, 144, "#e6ecec") + rect(ENTRY + dx, 356, 4, 144, "#fff")).join("");
    return rect(0, 0, 2640, 440, "url(#sky)") + oval(500, 70, 90, 18, "#ffffffaa") + oval(560, 56, 54, 16, "#ffffffaa") + each(7, i => oval(80 + i * 200, 330 + (i % 2) * 26, 130, 92, i % 2 ? "#5d9a4f" : "#4d8a4a") + rect(72 + i * 200, 380, 14, 70, "#7a5a3f")) + rect(0, 420, 2640, 80, "#8fbf72")
      + rect(L - 20, 22, R - L + 40, 18, "#dfe3df") + rect(L - 20, 38, R - L + 40, 5, "#b9c1bf") + storey(40) + storey(190) + rect(L, 340, R - L, 160, "#ece9e0") + each(4, i => i === 1 ? "" : rect(L + 40 + i * 238, 384, 150, 74, "#8fb4c2") + rect(L + 40 + i * 238 + 73, 384, 4, 74, "#e6ecec")) + rect(L - 12, 338, R - L + 24, 8, "#fff")
      + rect(L + 30, 40, 74, 300, "#0f6f86") + `<path d="M${L + 67} 70v40M${L + 47} 90h40" stroke="#fff" stroke-width="13"/>` + doors + canopy
      + line(`M${ENTRY + 120} 498v-30h196v30M${ENTRY + 120} 482h196`, "#8d989e", 5) + `<path d="M${ENTRY + 110} 500l210-12v12z" fill="#c9c2ae"/>` + rect(1300, 420, 190, 50, "#fff", 'rx="4" stroke="#0f6f86" stroke-width="4"') + `<text x="1395" y="441" font-size="17" font-weight="800" fill="#0f6f86" text-anchor="middle">Jurong Polyclinic</text><text x="1395" y="460" font-size="12" font-weight="600" fill="#33505e" text-anchor="middle">190 Jurong East Avenue 1</text>` + [1330, 1450].map(x => rect(x, 470, 8, 30, "#8d989e")).join("");
  }
  // `east` is outside the polyclinic. Otherwise it is Jurong West.
  function paint(t, east = false) {
    const { rect, oval, line, each, put, solid, solids, sit } = t, { BUSES: BODIES, shelter, pole, roof } = PASAR_TRANSPORT, wheel = x => `<circle cx="${x}" cy="-13" r="15" fill="#26242a"/><circle cx="${x}" cy="-13" r="7" fill="#aab2b7"/>`;
    solids.push([0, 0, 2640, 500], [0, TOP, CROSSING[0], FOOT], [CROSSING[1], TOP, 2640, FOOT]);
    if (!green()) solids.push(gate);

    // ---- Across the road: Block 454, and Block 455 beyond it, both of eight storeys, with a path between them
    const flats = (x, w, storeys, name, at, colours) => rect(x, 0, w, 420, "#f3efe4") + each(storeys, f => { const y = 6 + f * 92; return rect(x, y, w, 46, "#5d6872") + each(Math.floor(w / 112), i => rect(x + 14 + i * 112, y + 7, 28, 39, ["#8a4a3a", "#6f7f8c", "#a86a4a"][(i + f) % 3]) + rect(x + 52 + i * 112, y + 9, 46, 24, "#a9c4cf") + rect(x + 74 + i * 112, y + 9, 3, 24, "#eef1f2") + rect(x + 104 + i * 112, y, 10, 78, "#f3efe4")) + rect(x, y + 44, w, 30, colours[f % 2]) + rect(x, y + 40, w, 5, "#fffdf6") + rect(x, y + 74, w, 5, "#d9d2c2"); })
      + rect(x, 376, w, 64, "#6b675f") + rect(x, 376, w, 9, "#4a4550") + each(Math.floor(w / 150), i => rect(x + 40 + i * 150, 382, 20, 60, "#e6dcc4"))
      + rect(at - 62, 0, 124, 440, "#e9dfc9") + rect(at - 62, 0, 6, 440, "#2b21361c") + `<text x="${at}" y="190" font-size="54" font-weight="800" fill="#b5553b" text-anchor="middle">${name}</text>`;
    const bush = (x, y, r, light) => oval(x, y, r, r * .6, light ? "#6fae5c" : "#5d9a4f");
    const back = east ? polyclinic(t) + each(13, i => i > 5 ? "" : bush(i * 98 + 20, 492, 58, i % 3 === 1)) : rect(0, 0, 2640, 440, "url(#sky)") + oval(1360, 60, 90, 18, "#ffffffaa") + oval(1400, 48, 50, 16, "#ffffffaa") + rect(1180, 250, 380, 190, "#a9cfae") + each(5, i => oval(1210 + i * 78, 300 + (i % 2) * 22, 62, 56, i % 2 ? "#5d9a4f" : "#4d8a4a"))
      + flats(0, 1190, 4, "454", 1060, ["#e6b58a", "#f1dcb0"]) + flats(1550, 1090, 4, "455", 1690, ["#9fc4c9", "#d7e6e2"])
      + rect(0, 436, 2640, 64, "#8fbf72") + `<path d="M1306 436h68l40 64h-148z" fill="#d5ccb6"/>` + each(28, i => i > 12 && i < 15 ? "" : bush(i * 98 + 20, 492, 58, i % 3 === 1));

    // ---- The pavements, the road with its middle strip, and the crossing
    const kerb = y => each(38, i => rect(i * 70, y, 70, 12, i % 2 ? "#e9e6dc" : "#2e2c30"));
    const [left, right] = CROSSING, wide = right - left, mid = MIDDLE[1] - MIDDLE[0];
    const road = rect(0, TOP, 2640, FOOT - TOP, "#6d6f75") + rect(0, TOP + 6, 2640, 4, "#f0c419") + rect(0, FOOT - 10, 2640, 4, "#f0c419")
      + each(30, i => [TOP + 80, 968].map(y => rect(i * 90 + 20, y, 46, 4, "#f4f6f7", 'opacity=".85"')).join("")) + rect(0, MIDDLE[0], 2640, mid, "#8fbf72") + rect(0, MIDDLE[0], 2640, 4, "#d9d5cb") + rect(0, MIDDLE[1] - 4, 2640, 4, "#d9d5cb") + each(24, i => Math.abs(i * 112 + 40 - CENTRE) < 130 ? "" : bush(i * 112 + 40, MIDDLE[0] + 16, 34, i % 2))
      + rect(STAND - 220, TOP + 14, 440, 82, "none", 'stroke="#f0c419" stroke-width="4"') + `<text x="${STAND}" y="${TOP + 70}" font-size="38" font-weight="800" fill="#f0c419" text-anchor="middle" letter-spacing="10">BUS STOP</text>`
      + (east ? rect(HOME - 220, 972, 440, 64, "none", 'stroke="#f0c419" stroke-width="4"') + `<text x="${HOME}" y="1018" font-size="36" font-weight="800" fill="#f0c419" text-anchor="middle" letter-spacing="10">BUS STOP</text>` : "")
      + rect(left, TOP, wide, FOOT - TOP, "#6d6f75") + rect(left, MIDDLE[0], wide, mid, "#c9c2ae") + each(2, i => each(23, k => rect(left - 4 + i * wide, TOP + 6 + k * 15, 8, 9, "#fff")).toString())
      + rect(left - 34, TOP + 82, 8, 78, "#fff") + rect(right + 26, 890, 8, 154, "#fff")
      + `<g font-size="17" font-weight="800" fill="#fff" text-anchor="middle"><text x="${CENTRE}" y="${FOOT - 16}">LOOK RIGHT →</text><text x="${CENTRE}" y="${TOP + 28}">← LOOK RIGHT</text></g>`;
    const paving = (y, h) => rect(0, y, 2640, h, "#d5ccb6") + each(44, i => line(`M${i * 60} ${y}v${h}`, "#c5bba3", 2)) + each(Math.floor(h / 48), i => line(`M0 ${y + 48 + i * 48}h2640`, "#c5bba3", 2));
    const near = rect(0, 1252, 2640, 148, "#8fbf72") + each(27, i => !east && Math.abs(i * 100 + 30 - WALK) < 150 ? "" : bush(i * 100 + 30, 1276 + (i % 2) * 12, 56, i % 3 === 1)) + (east ? "" : rect(WALK - 84, 1250, 168, 150, "#d5ccb6") + each(4, i => line(`M${WALK - 84} ${1282 + i * 32}h168`, "#c5bba3", 2)) + [-84, 76].map(dx => rect(WALK + dx, 1250, 8, 150, "#a89f8e")).join(""));
    const ground = back + paving(500, TOP - 500) + road + kerb(TOP - 12) + kerb(FOOT) + rect(left - 6, TOP - 34, wide + 12, 22, "url(#bumps)") + rect(left - 6, FOOT + 12, wide + 12, 22, "url(#bumps)") + rect(left, TOP - 12, wide, 12, "#c9c2ae") + rect(left, FOOT, wide, 12, "#c9c2ae") + paving(FOOT + 12, 1250 - FOOT - 12) + near;

    // ---- The stop across the road, and the near one, seen from behind. At Blk 454 a bus waits at the far one, and at the clinic at the near one.
    const stop = east ? BUSES.clinic : BUSES.busMarket, other = east ? BUSES.oppClinic : BUSES.opposite;
    solid(460, 582, 304, 34); for (let i = 0; i < 4; i++) sit(460 - 97 + i * 64, 573, { base: 582 });
    put(582, `<g transform="translate(460 582)">${shelter(stop.name, stop.numbers)}</g>`);
    solid(690, 590, 20, 12); put(590, `<g transform="translate(690 590)">${pole(stop)}</g>`);
    if (east) put(1040, `<g role="button" tabindex="0" data-person="busClinic" aria-label="Bus 99" transform="translate(${HOME} 1040)"><rect class="halo" x="-168" y="-206" width="336" height="214" rx="18"/>${BODIES.singapore}` + rect(-86, -138, 236, 30, "#15100e", 'rx="4" stroke="#2b2136" stroke-width="2"') + `<text x="32" y="-114" font-size="27" font-weight="800" fill="#ffb02e" text-anchor="middle" letter-spacing="3">99</text></g>`);
    else put(800, `<g id="waitingBus" role="button" tabindex="0" data-person="busMarket" aria-label="Bus" transform="translate(${bus.x} 800)"><rect class="halo" x="-168" y="-206" width="336" height="214" rx="18"/><g transform="scale(-1 1)">${BODIES.singapore}</g>` + rect(-150, -138, 236, 30, "#15100e", 'rx="4" stroke="#2b2136" stroke-width="2"') + `<text class="number" x="-32" y="-114" font-size="27" font-weight="800" fill="#ffb02e" text-anchor="middle" letter-spacing="3"></text></g>`);
    solid(2200, 1180, 304, 30);
    put(1180, `<g transform="translate(2200 1180)">` + oval(0, 0, 158, 9, "#2b213630") + [-126, 40].map(x => rect(x, -176, 88, 140, "#aab4b9", 'rx="4" stroke="#66727a" stroke-width="4"')).join("") + rect(-34, -178, 72, 130, "#cfe4ea", 'opacity=".55"') + each(4, i => rect(-126 + i * 64, -46, 58, 9, "#c97a22", 'rx="4"')) + [-140, 134].map(x => rect(x, -206, 8, 206, "#66727a")).join("")
      + roof(other.name) + `</g>`, [2200, 170, 200]);
    solid(1990, 1190, 20, 12); put(1190, `<g transform="translate(1990 1190)">${pole(other)}</g>`);

    // ---- The lights, a button on each side, the traffic lights and the road's name
    const man = `<g class="red"><circle cy="-15" r="5"/><path d="M-6-9H6V4H3V16H-3V4H-6z"/></g><g class="green"><circle cx="1" cy="-15" r="5"/><path d="M-3-9H5L10 0 7 2 4-2V4L10 15 6 17 0 7-6 17-10 15-3 3V-3L-7 2-10 0z"/></g>`;
    const signal = (who, y) => { solid(POLE, y, 16, 12); put(y, `<g class="lights" data-lights data-person="${who}" role="button" tabindex="0" aria-label="Crossing button" transform="translate(${POLE} ${y})"><rect class="halo" x="-34" y="-214" width="68" height="222" rx="14"/>` + oval(0, 0, 14, 5, "#2b213630") + rect(-4, -160, 8, 160, "#66727a") + rect(-24, -206, 48, 92, "#1b1a20", 'rx="6"') + `<g transform="translate(0 -180)">${man}</g><text class="count" y="-122" font-size="25" font-weight="800" fill="#7dff9a" text-anchor="middle"></text>` + rect(-13, -84, 26, 38, "#f0c419", 'rx="5" stroke="#2b2136" stroke-width="2"') + `<circle class="button" cy="-65" r="7"/></g>`); };
    signal("crossNorth", TOP - 40); signal("crossSouth", FOOT + 50);
    const lamps = (x, y) => { solid(x, y, 14, 10); put(y, `<g class="lamps" data-lights transform="translate(${x} ${y})">` + rect(-4, -210, 8, 210, "#66727a") + rect(-17, -290, 34, 92, "#1b1a20", 'rx="8"') + ["stop", "slow", "go"].map((name, i) => `<circle class="${name}" cy="${-272 + i * 28}" r="10"/>`).join("") + "</g>"); };
    lamps(CROSSING[0] - 30, TOP - 18); lamps(CROSSING[1] + 100, FOOT + 30);
    // The road's name: a green plate with white letters on two tall posts of its own, never on the traffic light.
    const nameX = CROSSING[0] - 216, nameY = TOP - 44, posts = [-88, 88];
    for (const dx of posts) solid(nameX + dx, nameY, 14, 10);
    put(nameY, posts.map(dx => oval(nameX + dx, nameY, 12, 4, "#2b213630") + rect(nameX + dx - 4, nameY - 312, 8, 312, "#c3cacd") + rect(nameX + dx - 4, nameY - 312, 3, 312, "#dfe4e6")).join("") + rect(nameX - 120, nameY - 316, 240, 34, "#0c7a4b", 'stroke="#e9eef0" stroke-width="2"') + `<text x="${nameX}" y="${nameY - 291.5}" font-size="24" font-weight="700" fill="#fff" text-anchor="middle">${east ? "Jurong East Ave 1" : "Jurong West Ave 1"}</text>`);

    // Waiting for a bus, and out for a walk
    const person = (x, y, shirt, hair, view) => { solid(x, y, 36, 14); put(y, oval(x, y, 26, 7, "#2b213633") + t.at(x, y, t.traveller(shirt, hair), view)); };
    person(800, 570, "#c9607a", "#b9b9c3", "side");
    if (east) person(2300, 1120, "#5b7fa6", "#2b2136", "front");
    else solid(1900, 1110, 36, 14);
    t.here().filter(who => who === "waiting").forEach(who => t.stand(who));

    // ---- The traffic
    const body = { car: c => `<path d="M-84-18q0-20 18-22l24-3q18-24 44-24h18q22 0 36 25l20 4q10 3 10 20z" fill="${c}" stroke="#2b2136" stroke-width="3" stroke-linejoin="round"/><path d="M-34-43q13-16 32-16h2v16zM8-59h10q14 0 25 16H8z" fill="#bfe0ea"/>`,
      taxi: c => body.car(c) + rect(-12, -76, 34, 11, "#fff", 'rx="3" stroke="#2b2136" stroke-width="2"') + `<text x="5" y="-67" font-size="9" font-weight="800" fill="#2b2136" text-anchor="middle">TAXI</text>`,
      van: c => `<path d="M-96-18v-22q2-10 14-14l18-28q4-6 12-6H88q8 0 8 8v62z" fill="${c}" stroke="#2b2136" stroke-width="3" stroke-linejoin="round"/><path d="M-72-52l15-24h23v24z" fill="#bfe0ea"/>` + rect(-20, -60, 104, 8, "#2f7a9e") };
    for (const [side, hx, hy] of [[1, CROSSING[0] - 20, 800], [-1, CROSSING[1] + 20, 990]]) put(1049, `<g class="honk" data-side="${side}" fill="none" stroke="#ffe08a" stroke-width="6" stroke-linecap="round" transform="translate(${hx} ${hy - 40}) scale(${side} 1)"><path d="M0-10q8 10 0 20M12-20q16 20 0 40M24-30q24 30 0 60"/></g>`);
    cars.forEach(({ kind, colour, lane }, i) => east && lane === LANES[2] ? null : put(lane.base, `<g data-car="${i}">` + (kind === "bus" ? BODIES.singapore : `<g>${rect(-LONG[kind] / 2, -7, LONG[kind], 10, "#1b122638", 'rx="5"')}${body[kind](colour)}${rect(-LONG[kind] / 2, -34, 9, 9, "#fff2b8", 'rx="2"')}${rect(LONG[kind] / 2 - 9, -34, 9, 9, "#d9352b", 'rx="2"')}${wheel(-LONG[kind] * .29)}${wheel(LONG[kind] * .29)}</g>`) + "</g>"));
    return ground;
  }
  return { STAND, NUMBERS, ENTRY, HOME, off, start, arrive, WALK, POLE, TOP, FOOT, gate, lights, bus, green, press, run, show, paint };
})();
