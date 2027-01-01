// What the stations share: ticket machines, and escalators seen from the side. You step on at the landing and are carried along the back wall: up into the floor above,
// or down through an opening in the floor. game.js moves the player (`carry`) along `along`.
const PASAR_ESCALATOR = (() => {
  "use strict";
  const FOOT = 562, FIRST = 46, RISE = 220, EDGE = 606; // where you stand, how far in the steps start, and the front of the opening
  const spots = {};
  // `way` is 1 to go right and -1 to go left from `cx`. One that goes up comes out on an open floor that runs to the edge of the scene, `tall` high, with
  // `upstairs(x, top, wide)` drawn on it: x is where it starts, and top is the floor.
  function draw(t, { who, label, cx, up, way, run = 300, shell = "#9aa3a8", tall = 190, upstairs = () => "" }) {
    const { rect, line, put, solids } = t, end = FIRST + run, X = far => cx + way * far;
    const box = (a, b, y, h, fill, more = "") => rect(Math.min(X(a), X(b)), y, b - a, h, fill, more);
    const slope = (lift, from = FIRST, to = end) => { const y = far => FOOT - lift + (up ? -1 : 1) * RISE * (far - FIRST) / run; return `M${X(from)} ${y(from)}L${X(to)} ${y(to)}`; };
    spots[who] = { cx, up, way, run };
    const treads = line(slope(-3), "#33393e", 22) + line(slope(-1), "#d3d9dc", 13, 'stroke-dasharray="17 5" class="treads"') + line(slope(-1), "#f0c419", 13, 'stroke-dasharray="2 20" class="treads"');
    // One side of it: glass in steel joints over a skirt, and a black handrail that curls round at the foot. `off` is how far in front of the steps it stands.
    const TALL = 60, at = far => FOOT + (up ? -1 : 1) * RISE * (far - FIRST) / run;
    const side = (off, glass) => {
      const foot = FOOT + off, top = far => at(far) + off - TALL, grip = `M${X(FIRST - 8)} ${foot - 9}Q${X(FIRST - 34)} ${foot - 10} ${X(FIRST - 33)} ${foot - TALL / 2 - 3}Q${X(FIRST - 32)} ${foot - TALL} ${X(FIRST - 8)} ${foot - TALL}L${X(FIRST)} ${foot - TALL}L${X(end)} ${top(end)}`;
      const seams = Array.from({ length: Math.floor(run / 50) + 1 }, (_, k) => FIRST + k * 50).map(far => `M${X(far)} ${top(far) + 3}V${at(far) + off}`).join("");
      return `<path d="${grip}V${at(end) + off}L${X(FIRST)} ${foot}H${X(FIRST - 8)}z" fill="#cfe8f0" opacity="${glass}"/>` + line(seams, "#eef6f8", 3, 'opacity=".9"') + line(`M${X(FIRST - 10)} ${foot}H${X(FIRST)}L${X(end)} ${at(end) + off}`, shell, 8, 'stroke-linejoin="round"')
        + line(grip, "#15181b", 10, 'stroke-linejoin="round" stroke-linecap="round"') + line(`M${X(FIRST - 8)} ${foot - TALL - 2}L${X(FIRST)} ${foot - TALL - 2}L${X(end)} ${top(end) - 2}`, "#6b757b", 2, 'stroke-linejoin="round" stroke-linecap="round"');
    };
    // A guard rail on the level: posts, glass, and the same handrail
    const guard = (a, b, base, glass) => box(a, b, base - 52, 50, "#cfe8f0", `opacity="${glass}"`) + Array.from({ length: Math.max(2, Math.round((b - a) / 76) + 1) }, (_, k, n = Math.max(2, Math.round((b - a) / 76) + 1)) => a + k * (b - a - 6) / (n - 1)).map(far => box(far, far + 6, base - 52, 52, shell)).join("") + box(a - 4, b + 4, base - 60, 10, "#15181b", 'rx="5"') + box(a, b, base - 58, 2, "#6b757b");
    const button = inner => `<g role="button" tabindex="0" data-person="${who}" aria-label="${label}">${box(FIRST - 40, end + 20, up ? FOOT - RISE - 90 : 470, up ? RISE + 100 : 140, "none", 'class="halo" rx="12"')}${inner}</g>`;
    if (up) {
      solids.push([Math.min(X(56), X(end + 30)), 440, Math.max(X(56), X(end + 30)), 576]);
      const top = FOOT - RISE;
      const edge = way > 0 ? 2640 : 0, from = Math.min(X(end - 14), edge), wide = Math.abs(edge - X(end - 14));
      put(541, `<svg x="${from}" y="${top - tall}" width="${wide}" height="${tall}" viewBox="${from} ${top - tall} ${wide} ${tall}">${rect(from, top - tall, wide, tall, "#f4efe2")}${upstairs(from, top, wide)}</svg>` + rect(from, top, wide, 18, shell) + rect(from, top + 18, wide, 9, "#00000024") + box(end - 20, end - 12, top - tall, tall + 18, shell) + button(`<path d="M${X(FIRST - 34)} ${FOOT + 8}L${X(FIRST)} ${FOOT + 8}L${X(end)} ${top + 10}V${top + 48}L${X(FIRST + 66)} ${FOOT + 8}z" fill="${shell}"/>`
        + side(-12, .6) + treads));
      put(563, `<g pointer-events="none">` + side(9, .42) + `<svg x="${from}" y="${top - 70}" width="${wide}" height="92">${`<g transform="translate(${-from} ${70 - top})">${guard(end + 2, Math.abs(edge - cx) + 20, top + 9, .5)}</g>`}</svg>` + "</g>");
    } else {
      solids.push([Math.min(X(56), X(end + 14)), 440, Math.max(X(56), X(end + 14)), 616]);
      const left = Math.min(X(FIRST - 6), X(end + 14)), wide = end + 20 - FIRST, hole = Math.min(X(FIRST - 40), X(end + 26)) - 4; // the hole, and the handrails that start outside it
      put(541, button(rect(left - 6, 544, wide + 12, EDGE - 540, shell) + `<svg x="${left}" y="440" width="${wide}" height="${EDGE - 440}" viewBox="${left} 440 ${wide} ${EDGE - 440}">` + rect(left, 550, wide, 60, "#23282d") + rect(left, 550, wide, 14, "#3d444a") + "</svg>" + guard(FIRST + 64, end + 16, 550, .5) + `<svg x="${hole}" y="440" width="${wide + 60}" height="${EDGE - 440}" viewBox="${hole} 440 ${wide + 60} ${EDGE - 440}">` + side(-12, .55) + treads + "</svg>"));
      put(608, `<g pointer-events="none"><svg x="${hole}" y="440" width="${wide + 60}" height="${EDGE - 440}" viewBox="${hole} 440 ${wide + 60} ${EDGE - 440}">${side(9, .35)}</svg>${guard(FIRST + 26, end + 18, 610, .3)}</g>`);
    }
  }
  // How far along the player is still in full view: just before the floor above, or while the head still shows over the edge of the floor.
  const brink = who => spots[who].up ? FIRST + spots[who].run + 18 : FIRST + spots[who].run * .62;
  // Where the player is after `far` along it: x, how much higher than the floor, and whether that is the end.
  function along(who, far) {
    const { cx, up, way, run } = spots[who], climbed = Math.min(1, Math.max(0, (far - FIRST) / run)) * RISE, last = FIRST + run + (up ? 62 : 6);
    return { x: cx + way * Math.min(far, last), high: up ? climbed : -climbed, way, done: far >= last, fade: up ? Math.min(1, Math.max(0, (last - far) / 40)) : 1 };
  }
  // A ticket machine: a map of the line over a blue screen, with slots for the money and the ticket
  const machine = ({ rect, line }, cx, top, colour) => rect(cx - 48, top, 96, 540 - top, "#33363c", 'rx="5"') + rect(cx - 48, top, 96, 20, colour, 'rx="5"') + `<text x="${cx}" y="${top + 15}" font-size="12" font-weight="800" fill="#fff" text-anchor="middle">TICKETS</text>` + rect(cx - 40, top + 26, 56, 46, "#3f9fd6", 'rx="4" stroke="#1d2733" stroke-width="3"') + rect(cx - 34, top + 33, 44, 9, "#eaf6ff", 'rx="2"') + rect(cx - 34, top + 47, 20, 17, "#cfeedd", 'rx="2"') + rect(cx - 10, top + 47, 20, 17, "#ffe08a", 'rx="2"')
    + rect(cx + 23, top + 28, 18, 26, "#f3f6f7", 'rx="3"') + line(`M${cx + 26} ${top + 63}h12`, "#7fe08a", 4) + rect(cx - 26, top + 84, 52, 22, "#1d2024", 'rx="4" stroke="#8b959a" stroke-width="3"') + rect(cx - 48, 532, 96, 8, "#1d2024");
  function machines(t, who, spots, top, colour) {
    const { rect, put, solids } = t, left = Math.min(...spots) - 50, right = Math.max(...spots) + 50;
    solids.push([left, 440, right, 548]);
    put(540, `<g role="button" tabindex="0" data-person="${who}" aria-label="Ticket machine">${rect(left - 4, top - 6, right - left + 8, 550 - top, "none", 'class="halo" rx="10"')}${spots.map(cx => machine(t, cx, top, colour)).join("")}</g>`);
  }
  // The middle of the whole thing, plate and all, where its sign hangs.
  const middle = who => { const { cx, up, way, run } = spots[who]; return cx + way * (run / 2 + (up ? 0 : 10)); };
  // Where to step on: a metal plate in the floor, with faint arrows that light up one after another.
  function landing(who) {
    const { cx, way } = spots[who];
    return `<g pointer-events="none"><path d="M${cx - 46} 549h92l8 26h-108z" fill="#aab3b8" stroke="#7f8a90" stroke-width="2"/><path d="M${cx - 44} 555h88M${cx - 47} 562h94M${cx - 50} 569h100" stroke="#8d989e" stroke-width="1.5"/>${[-22, 0, 22].map((dx, i) => `<path class="hint-arrow" style="animation-delay:${i * .25}s" d="M${cx + way * (dx - 5)} 554l${way * 10} 8l${way * -10} 8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`).join("")}</g>`;
  }
  return { draw, along, brink, middle, machines, landing, spots, EDGE, FOOT, RISE };
})();
