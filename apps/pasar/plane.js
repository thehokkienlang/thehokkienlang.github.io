// On board the plane between Singapore and Taoyuan: a low-cost airline's single-aisle cabin, squeezed to fit and made up. The airline has no name here.
// The plane always goes to the right, so that the wall you see is its left side, where the door for passengers is, near the front.
// game.js moves the land and the clouds (runPlane) and opens the door, and passes in its drawing tools as `t`, and `flight`, the flight so far.
const PASAR_PLANE = (() => {
  "use strict";
  const DOOR = 2180, ENDS = [330, 2420], AISLE = 786, NEAR = 826, EDGE = 850, MINE = 8, ROWS = 10;
  const seatAt = number => 2010 - (number - 1) * 170;
  const OTHERS = { 1: ["#6f7d8a", "#b9b9c3"], 2: ["#c65d7b", "#2b2136"], 4: ["#4d8a5a", "#5b3a29"], 5: ["#d9833f", "#2b2136"], 9: ["#5b7fb0", "#b9b9c3"], 10: ["#a35d8c", "#2b2136"] };
  const BEHIND = { 2: ["#7a8fb0", "#5b3a29"], 6: ["#e0a22e", "#2b2136"], 10: ["#7c9a4d", "#b9b9c3"] }; // in the near row
  const gate = [DOOR - 66, 440, DOOR + 66, 540];
  const start = { x: DOOR, y: 640 };

  // The sky stays still, the clouds drift, and the ground drops away below. Both repeat every 800. By day on the way there, and in the evening on the way back.
  function outside({ rect, oval, line, each }, evening) {
    const cloud = (x, y, s) => oval(x, y, 60 * s, 14 * s, "#fff", 'opacity=".9"') + oval(x + 24 * s, y - 11 * s, 34 * s, 15 * s, "#fff", 'opacity=".9"') + oval(x - 26 * s, y - 8 * s, 26 * s, 12 * s, "#fff", 'opacity=".9"');
    const ground = rect(0, 372, 800, 900, evening ? "#6d8a63" : "#8fc07a") + `<path d="M0 374q120-44 260-20t260-14q140-22 280 34z" fill="${evening ? "#566f63" : "#7fae87"}"/>` + rect(0, 404, 800, 40, "#8f989d") + line("M20 424h760", "#fff", 3, 'stroke-dasharray="40 30"')
      + `<path d="M90 372v-30q50-36 100 0v30z" fill="#dfe5e8"/>` + rect(112, 350, 56, 22, "#6d8796") + rect(500, 300, 14, 72, "#e9ecee") + `<path d="M486 282h42l-7 20h-28z" fill="#4f7f99"/>` + rect(600, 342, 130, 30, "#e9ded0") + each(5, i => rect(610 + i * 24, 350, 14, 12, evening ? "#ffd982" : "#7fa9bf"));
    return rect(0, 200, 2640, 340, evening ? "#f2a978" : "#9fd4f0") + rect(0, 320, 2640, 220, evening ? "#f7c48c" : "#cfeaf7")
      + `<g id="tilt"><g id="ground">${each(5, k => `<g transform="translate(${k * 800 - 400} 0)">${ground}</g>`)}</g></g><g id="clouds">${each(5, k => `<g transform="translate(${k * 800} 0)">${cloud(120, 312, 1) + cloud(420, 352, 1.3) + cloud(690, 300, .8)}</g>`)}</g>`;
  }

  function paint(t) {
    const { rect, oval, line, each, put, solids, stand, here, traveller, person: looks, flight } = t, { chair, sideways, turned } = PASAR_TRAIN.parts;
    const [left, right] = ENDS, numbers = Array.from({ length: ROWS }, (_, i) => i + 1);
    solids.push([0, 440, DOOR - 66, 540], [DOOR + 66, 440, 2640, 540], [0, AISLE, 2640, 1400], [0, 440, left, 1400], [right, 440, 2640, 1400], [seatAt(ROWS) - 70, 440, seatAt(1) + 50, 592]);
    // The far row, by the windows. Yours is number 8, and someone chatty is in number 7.
    put(592, numbers.map(number => {
      const x = seatAt(number), chatty = number === 7, look = chatty ? looks("flyer") : OTHERS[number] && traveller(...OTHERS[number]);
      if (!look) t.sit(x, 586, { base: 592, view: "side", from: [x, 640] });
      const drawing = turned(x, 592, 1, chair(t, "navy", look ? sideways(t, look) : ""));
      return chatty ? `<g role="button" tabindex="0" data-person="flyer" aria-label="Talk to the passenger"><rect class="halo" x="${x - 56}" y="438" width="112" height="156" rx="14"/>${drawing}</g>` : drawing;
    }).join(""));
    // The near row, across the aisle
    numbers.forEach(number => { if (!BEHIND[number]) t.sit(seatAt(number), NEAR - 6, { base: NEAR, view: "side", from: [seatAt(number), 768] }); });
    put(NEAR, numbers.map(number => turned(seatAt(number), NEAR, 1, chair(t, "navy", BEHIND[number] ? sideways(t, traveller(...BEHIND[number])) : ""), 1.04)).join(""));
    here().filter(who => who === "cabin").forEach(who => stand(who));
    // The trolley, while drinks are served
    if (flight.phase === "cruise") {
      const cx = t.where("cabin").x + 92;
      solids.push([cx - 44, 690, cx + 44, 724]);
      put(724, oval(cx, 722, 54, 8, "#2b213630") + rect(cx - 42, 636, 84, 78, "#dfe4e6", 'rx="5" stroke="#2b2136" stroke-width="3"') + rect(cx - 42, 662, 84, 6, "#f0c419") + each(3, i => rect(cx - 36 + i * 24, 616, 16, 20, ["#8b5a3c", "#f4f1e8", "#5d9a3f"][i], 'rx="3"')) + [-28, 28].map(dx => `<circle cx="${cx + dx}" cy="717" r="6" fill="#26242a"/>`).join(""));
    }
    // The door at the front slides away to one side, with the bridge to the airport behind it
    put(541, `<g role="button" tabindex="0" data-person="planeDoor" aria-label="Door"><g id="planeDoor">${rect(DOOR - 60, 244, 120, 296, "#eef1f2", 'rx="22" stroke="#8d979d" stroke-width="5"') + rect(DOOR - 20, 292, 40, 54, "#9fd4f0", 'rx="16" stroke="#59636a" stroke-width="4"') + rect(DOOR - 34, 400, 68, 12, "#d9352b", 'rx="5"')}</g><rect class="halo" x="${DOOR - 68}" y="238" width="136" height="306" rx="14"/></g>`);

    const hole = ([x, y, w, h], r) => `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`;
    const windows = numbers.flatMap(number => [[seatAt(number) - 64, 282, 56, 84], [seatAt(number) + 22, 282, 56, 84]]);
    const bins = rect(left, 150, seatAt(1) + 90 - left, 92, "#e3e7e9") + each(ROWS, i => rect(seatAt(ROWS) - 78 + i * 170, 156, 162, 80, "#f7f9f9", 'rx="14" stroke="#b9c1c5" stroke-width="3"') + rect(seatAt(ROWS) - 10 + i * 170, 220, 28, 8, "#8d979d", 'rx="4"'));
    // Over each row, its number and the two lit signs: no smoking, and seat belts
    const belt = flight.phase !== "cruise", plates = numbers.map(number => { const x = seatAt(number); return rect(x - 52, 246, 104, 28, "#4a5459", 'rx="8"') + `<text x="${x - 30}" y="267" font-size="20" font-weight="800" fill="#fff" text-anchor="middle">${number}</text><circle cx="${x + 6}" cy="260" r="8" fill="none" stroke="#ff7a5a" stroke-width="3"/><path d="M${x} 266l12-12" stroke="#ff7a5a" stroke-width="3"/>` + line(`M${x + 24} 262h8m6 0h8M${x + 32} 255h6v14h-6z`, belt ? "#ffd75e" : "#6d777c", 3); }).join("");
    const bridge = rect(DOOR - 66, 236, 132, 304, "#6f7a80") + rect(DOOR - 52, 250, 104, 290, "#cfd8dc") + each(5, i => rect(DOOR - 52, 262 + i * 52, 104, 5, "#aab6bb")) + rect(DOOR - 52, 500, 104, 40, "#7d8890");
    return outside(t, flight.name === "home") + `<path fill-rule="evenodd" fill="#f3f4f1" d="M0 150H2640V540H0z${windows.map(box => hole(box, 24)).join("")}"/>` + windows.map(box => `<path d="${hole(box, 24)}" fill="none" stroke="#c9cfd1" stroke-width="7"/>`).join("") + bridge
      + rect(0, 0, 2640, 150, "#eceff0") + rect(left, 104, right - left, 10, "#fffbe8") + bins + plates + rect(DOOR - 56, 176, 112, 40, "#2f8f5b", 'rx="5"') + `<text x="${DOOR}" y="205" font-size="24" font-weight="800" fill="#fff" text-anchor="middle">EXIT</text>`
      // The curtain in front of the cockpit, and the toilet at the back
      + rect(DOOR + 100, 236, right - DOOR - 100, 304, "#33405c") + each(7, i => rect(DOOR + 108 + i * 20, 236, 5, 304, "#46557a")) + rect(left, 244, 64, 296, "#dfe4e6", 'stroke="#8d979d" stroke-width="3"') + `<circle cx="${left + 52}" cy="400" r="5" fill="#59636a"/>`
      + rect(0, 520, 2640, 20, "#c9cfd1") + rect(0, 540, 2640, EDGE - 540, "#3c4763") + each(110, i => rect((i * 397) % 2640, 560 + (i * 151) % (EDGE - 574), 5, 3, i % 2 ? "#5a678a" : "#2d3650")) + rect(left, 782, right - left, 4, "#ffe9a0", 'opacity=".7"')
      + rect(0, EDGE, 2640, 24, "#aeb5b9") + rect(0, EDGE + 24, 2640, 1376 - EDGE, "#26242f") + rect(0, 0, left, EDGE, "#1b1226") + rect(right, 0, 2640 - right, EDGE, "#1b1226") + [left - 18, right].map(x => rect(x, 150, 18, EDGE - 150, "#8d989e")).join("");
  }
  return { start, gate, paint, DOOR, seatAt, MINE };
})();
