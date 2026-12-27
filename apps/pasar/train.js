// On board the trains in Taiwan: an MRT carriage and a high-speed rail carriage, with the land sliding past outside.
// Both are invented and squeezed to fit. game.js passes in its drawing tools as `t`, and `trip`, the ride so far.
const PASAR_TRAIN = (() => {
  "use strict";
  // The land behind the windows repeats every 800, which is how far styles.css slides it (.outside).
  function land(t, fast) {
    const { rect, each } = t;
    return rect(0, 200, 2640, 340, "#cfe9f4") + `<g class="outside${fast ? " fast" : ""}">` + each(5, k => `<g transform="translate(${k * 800} 0)">`
      + `<path d="M0 470q100-150 230-60t250-50q130-40 200 60t120 50v70H0z" fill="#a9cfae"/><path d="M0 500q200-70 400-20t400 20v40H0z" fill="#7fb58a"/>`
      + each(4, i => rect(60 + i * 200, 430 - (i % 2) * 34, 58, 90 + (i % 2) * 34, ["#f0e6cf", "#e3d3c0", "#dfe5e8", "#f3e7c9"][i]) + rect(52 + i * 200, 420 - (i % 2) * 34, 74, 12, i % 2 ? "#8d989e" : "#b5553b") + each(4, j => rect(68 + i * 200 + (j % 2) * 24, 440 - (i % 2) * 34 + Math.floor(j / 2) * 26, 14, 14, "#8fb9cb"))) + "</g>") + "</g>";
  }
  // The back wall, with holes for the windows and the door, and the floor. Whatever is past the ends is another carriage.
  function shell(t, { windows, door, wall, stripe, floor, ends, front, fast }) {
    const { rect, each, solids } = t, hole = ([x, y, w, h]) => `M${x} ${y}v${h}h${w}v${-h}z`;
    solids.push([0, 440, 2640, 540], [0, front, 2640, 1400], [0, 440, ends[0], 1400], [ends[1], 440, 2640, 1400]);
    const [dx, dy, dw, dh] = door;
    return land(t, fast) + `<g class="platform">${rect(dx, dy, dw, dh, "#e9e4d6")}${rect(dx, dy + dh - 70, dw, 70, "#c9c2ae")}${rect(dx, dy + dh - 76, dw, 8, "#f0c419")}</g>`
      + `<path fill-rule="evenodd" fill="${wall}" d="M0 150H2640V540H0z${[...windows, door].map(hole).join("")}"/>`
      + windows.map(([x, y, w, h]) => rect(x, y, w, h, "none", 'stroke="#8d989e" stroke-width="7" rx="10"') + `<path d="M${x + 16} ${y + h - 14}L${x + 54} ${y + 12}h20L${x + 36} ${y + h - 14}z" fill="#fff" opacity=".25"/>`).join("")
      + rect(0, 0, 2640, 150, "#dfe4e6") + each(11, i => rect(40 + i * 240, 96, 170, 14, "#fffdf0", 'rx="7"')) + rect(0, 142, 2640, 10, stripe)
      + rect(0, 540, 2640, front - 540, floor) + rect(0, 540, 2640, 12, "#2b213622") + each(12, i => rect(i * 220, 552, 2, front - 552, "#2b213614"))
      + rect(0, front, 2640, 20, "#aab2b7") + rect(0, front + 20, 2640, 10, stripe) + rect(0, front + 30, 2640, 1400 - front, "#26242f")
      + rect(0, 0, ends[0], front, "#1b122666") + rect(ends[1], 0, 2640 - ends[1], front, "#1b122666") + [ends[0] - 18, ends[1]].map(x => rect(x, 150, 18, front - 150, "#8d989e") + rect(x + 6, 150, 5, front - 150, "#c4ccd0")).join("");
  }
  // Two leaves that slide apart while the train stands at a station (.stopped).
  function doors(t, who, label, [x, y, w, h], colour) {
    const { rect, put } = t, half = w / 2;
    const leaf = (left, side) => `<g class="leaf ${side}">${rect(left, y, half, h, colour, 'stroke="#2b2136" stroke-width="3"')}${rect(left + 14, y + 26, half - 28, h * .45, "#a9d3e2", 'rx="8" stroke="#2b2136" stroke-width="2"')}</g>`;
    put(541, `<g role="button" tabindex="0" data-person="${who}" aria-label="${label}">${leaf(x, "left")}${leaf(x + half, "right")}<rect class="halo" x="${x - 8}" y="${y - 6}" width="${w + 16}" height="${h + 12}" rx="10"/></g>`);
  }

  const mrt = {
    start: { x: 1230, y: 830 },
    seat: 1010, // the empty place on the bench
    paint(t) {
      const { rect, oval, line, each, put, solid, stand, seated, traveller, here, trip, person } = t, purple = "#7a3f98";
      const door = [1246, 236, 148, 304];
      const windows = [470, 690, 910, 1450, 1670, 1890].map(x => [x + 20, 262, 176, 156]);
      // Someone on a bench, seen from the front, with their feet on the floor.
      const sitting = (x, look) => seated(x, 578, look, "front") + rect(x - 13, 556, 10, 26, "#46506b", 'rx="4"') + rect(x + 3, 556, 10, 26, "#46506b", 'rx="4"');
      const bench = (cx, places, people) => {
        const width = places * 92;
        solid(cx, 584, width, 44);
        put(584, oval(cx, 584, width / 2 + 8, 9, "#2b213626") + rect(cx - width / 2, 482, width, 52, purple, 'rx="10"') + each(places, i => rect(cx - width / 2 + 5 + i * 92, 488, 82, 40, "#9a62b6", 'rx="8"')) + rect(cx - width / 2, 534, width, 26, "#5f2f78", 'rx="8"') + rect(cx - width / 2 + 10, 560, width - 20, 12, "#8d989e") + people);
      };
      const old = sitting(mrt.seat, person("elder"));
      bench(872, 5, sitting(688, traveller("#5b7fb0", "#2b2136")) + sitting(780, traveller("#4d8a5a", "#b9b9c3")) + (trip.seated ? `<g role="button" tabindex="0" data-person="elder" aria-label="Talk to the old lady">${old}</g>` : ""));
      bench(1768, 5, sitting(1676, traveller("#e0a22e", "#5b3a29")) + sitting(1860, traveller("#c65d7b", "#2b2136")) + sitting(1952, traveller("#6f7d8a", "#b9b9c3")));
      for (const x of [1150, 1490]) { solid(x, 720, 14, 10); put(720, oval(x, 720, 14, 5, "#2b213633") + rect(x - 4, 150, 8, 570, "#d9b63c") + rect(x - 4, 150, 3, 570, "#f3dc8a")); }
      // Straps above the bench, and the line over the door
      const straps = each(12, i => i === 5 || i === 6 ? "" : line(`M${500 + i * 146} 152v34`, "#8d989e", 5) + `<circle cx="${500 + i * 146}" cy="198" r="12" fill="none" stroke="#f0c419" stroke-width="6"/>`);
      doors(t, "mrtDoor", "Wait at the doors", door, "#d5dbde");
      here().filter(who => who !== "mrtDoor" && !(who === "elder" && trip.seated)).forEach(who => stand(who));
      return shell(t, { windows, door, wall: "#eef1f2", stripe: purple, floor: "#c9d0d4", ends: [450, 2190], front: 950 }) + straps
        + rect(1180, 168, 280, 46, "#fff", 'rx="8" stroke="#8d989e" stroke-width="3"') + rect(1204, 188, 232, 6, purple) + each(6, i => `<circle cx="${1206 + i * 46}" cy="191" r="8" fill="#fff" stroke="${purple}" stroke-width="4"/>`);
    },
  };

  const SEATS = [4, 5, 6, 7, 8, 9, 10, 11, 12], seatX = number => 900 + (number - 4) * 170;
  const hsr = {
    start: { x: 640, y: 760 },
    seatX,
    paint(t) {
      const { rect, oval, line, each, put, solids, stand, seated, traveller, here, trip, person } = t, orange = "#d9641e";
      const door = [546, 236, 148, 304];
      const sitting = (x, look) => seated(x, 586, look, "side") + rect(x - 6, 550, 34, 12, "#46506b", 'rx="5"') + rect(x + 18, 552, 11, 32, "#46506b", 'rx="4"');
      const others = { 4: traveller("#6f7d8a", "#b9b9c3"), 11: traveller("#4d8a5a", "#5b3a29") };
      solids.push([seatX(4) - 70, 440, seatX(12) + 60, 592]);
      put(592, SEATS.map(number => {
        const x = seatX(number), who = number === 7 ? "mate" : `seat${number}`, talks = here().includes(who), mine = trip.mine && number === trip.seat;
        const look = talks ? !mine && person(who) : others[number];
        const drawing = oval(x, 590, 46, 8, "#2b213630") + rect(x - 46, 462, 20, 112, "#3f6f8f", 'rx="9"') + rect(x - 48, 456, 24, 32, "#eef4f5", 'rx="8"') + rect(x - 40, 562, 66, 14, "#2f566f", 'rx="6"') + rect(x - 14, 574, 14, 16, "#8d989e")
          + (look ? sitting(x, look) : "") + (mine ? `<path d="M${x - 24} 562v-12q2-10 14-10h20q12 0 14 10v12z" fill="#2f9e8f"/><path d="M${x - 14} 541q14 12 28 0M${x} 546v16" fill="none" stroke="#1f7a6e" stroke-width="3"/>` : "");
        return talks ? `<g role="button" tabindex="0" data-person="${who}" aria-label="Seat ${number}"><rect class="halo" x="${x - 56}" y="446" width="100" height="146" rx="14"/>${drawing}</g>` : drawing;
      }).join(""));
      // The near row, seen from behind, with the aisle between
      put(972, each(9, i => i === 0 ? "" : rect(820 + i * 170, 896, 74, 92, "#3f6f8f", 'rx="14"') + rect(828 + i * 170, 890, 58, 30, "#eef4f5", 'rx="10"')));
      // The trolley
      solids.push([2040, 734, 2150, 768]);
      put(768, oval(2096, 766, 64, 9, "#2b213630") + rect(2042, 676, 108, 82, "#c9d0d4", 'rx="6" stroke="#2b2136" stroke-width="3"') + rect(2042, 708, 108, 8, orange) + each(3, i => rect(2050 + i * 33, 658, 28, 18, i % 2 ? "#c8372b" : "#8b5a3c", 'rx="3"')) + [2058, 2134].map(x => `<circle cx="${x}" cy="762" r="7" fill="#26242a"/>`).join("") + line("M2042 690h-16v-16", "#8d989e", 5));
      doors(t, "hsrDoor", "Wait at the doors", door, "#e9ecee");
      here().filter(who => ["crew", "cart"].includes(who)).forEach(who => stand(who));
      const numbers = SEATS.map(number => rect(seatX(number) - 24, 400, 48, 38, "#24425a", 'rx="8"') + `<text x="${seatX(number)}" y="428" font-size="26" font-weight="800" fill="#fff" text-anchor="middle">${number}</text>`).join("");
      return shell(t, { windows: SEATS.map(number => [seatX(number) - 62, 246, 124, 144]), door, wall: "#f6f3ec", stripe: orange, floor: "#a9b7c0", ends: [470, 2360], front: 900, fast: true }) + numbers;
    },
  };
  return { mrt, hsr };
})();
