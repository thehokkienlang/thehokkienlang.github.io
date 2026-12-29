// Escalators seen from the side. You step on at the portal and are carried along the back wall: up into the floor above,
// or down through an opening in the floor. game.js moves the player (`carry`) along `along`.
const PASAR_ESCALATOR = (() => {
  "use strict";
  const FOOT = 562, FIRST = 46, RISE = 220, EDGE = 606; // where you stand, how far in the steps start, and the front of the opening
  const spots = {};
  // `way` is 1 to go right and -1 to go left from `cx`.
  function draw(t, { who, label, cx, up, way, run = 300, shell = "#9aa3a8" }) {
    const { rect, line, put, solids } = t, end = FIRST + run, X = far => cx + way * far;
    const box = (a, b, y, h, fill, more = "") => rect(Math.min(X(a), X(b)), y, b - a, h, fill, more);
    const slope = (lift, from = FIRST, to = end) => { const y = far => FOOT - lift + (up ? -1 : 1) * RISE * (far - FIRST) / run; return `M${X(from)} ${y(from)}L${X(to)} ${y(to)}`; };
    spots[who] = { cx, up, way, run };
    const treads = line(slope(-3), "#33393e", 22) + line(slope(-1), "#d3d9dc", 13, 'stroke-dasharray="17 5" class="treads"') + line(slope(-1), "#f0c419", 13, 'stroke-dasharray="2 20" class="treads"');
    const rail = lift => line(`M${X(FIRST - 26)} ${FOOT - lift}H${X(FIRST)}${slope(lift).replace("M", "L")}`, "#1f2428", 9, 'stroke-linejoin="round"');
    const button = inner => `<g role="button" tabindex="0" data-person="${who}" aria-label="${label}">${box(FIRST - 40, end + 20, up ? FOOT - RISE - 90 : 470, up ? RISE + 100 : 140, "none", 'class="halo" rx="12"')}${inner}</g>`;
    if (up) {
      solids.push([Math.min(X(56), X(end + 30)), 440, Math.max(X(56), X(end + 30)), 576]);
      const top = FOOT - RISE;
      put(541, button(box(end - 14, end + 116, top - 150, 150, "#fff1c9", `stroke="${shell}" stroke-width="8"`) + box(end - 14, end + 116, top - 150, 30, "#e9d9a6") + box(end - 18, end + 120, top, 16, shell)
        + `<path d="M${X(FIRST - 34)} ${FOOT + 8}L${X(FIRST)} ${FOOT + 8}L${X(end)} ${top + 10}V${top + 48}L${X(FIRST + 66)} ${FOOT + 8}z" fill="${shell}"/>`
        + `<path d="${slope(4)}L${X(end)} ${top - 56}L${X(FIRST)} ${FOOT - 56}z" fill="#cfe3ea" opacity=".75"/>` + rail(58) + treads));
      put(563, `<g pointer-events="none"><path d="${slope(-8)}L${X(end)} ${top - 44}L${X(FIRST)} ${FOOT - 44}z" fill="#bfe0ea" opacity=".38"/>` + line(slope(-12), shell, 9) + rail(46) + "</g>");
    } else {
      solids.push([Math.min(X(56), X(end + 14)), 440, Math.max(X(56), X(end + 14)), 616]);
      const left = Math.min(X(FIRST - 6), X(end + 14)), wide = end + 20 - FIRST;
      put(541, button(rect(left - 6, 544, wide + 12, EDGE - 540, shell) + `<svg x="${left}" y="440" width="${wide}" height="${EDGE - 440}" viewBox="${left} 440 ${wide} ${EDGE - 440}">` + rect(left, 550, wide, 60, "#23282d") + rect(left, 550, wide, 14, "#3d444a") + rail(58) + treads + "</svg>" + line(`M${X(FIRST - 26)} ${FOOT - 58}H${X(FIRST - 4)}`, "#1f2428", 9)));
      put(608, `<g pointer-events="none">${box(FIRST + 4, end + 16, 558, 50, "#bfe0ea", 'opacity=".42"')}${box(FIRST, end + 20, 552, 8, "#1f2428", 'rx="4"')}${[FIRST + 2, FIRST + run / 2, end + 12].map(far => box(far, far + 6, 556, 52, shell)).join("")}</g>`);
    }
  }
  // Where the player is after `far` along it: x, how much higher than the floor, and whether that is the end.
  function along(who, far) {
    const { cx, up, way, run } = spots[who], climbed = Math.min(1, Math.max(0, (far - FIRST) / run)) * RISE, last = FIRST + run + (up ? 62 : 6);
    return { x: cx + way * Math.min(far, last), high: up ? climbed : -climbed, way, done: far >= last, fade: up ? Math.min(1, Math.max(0, (last - far) / 40)) : 1 };
  }
  return { draw, along, EDGE, FOOT };
})();
