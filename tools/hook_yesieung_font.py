"""Give yesieung (ᅌ U+114C, ㆁ U+3181) a ㄱ-shaped hook in a Noto Sans KR derived font.

    python -X utf8 tools/hook_yesieung_font.py INPUT OUTPUT [--compat-source NotoSansKR.ttf]

Noto Sans KR draws yesieung as a small, flattened ㅇ with a short tick, which reads as
plain ㅇ at text sizes. TLI's yesieung (Dec 2026) is a round ㅇ with a ㄱ-shaped hook on
top, as in the approved mockups, which redrew Noto's precomposed 아 … 이:

- ᅌ + a modern vowel (+ a modern final) becomes one `ccmp` ligature: a redrawn copy of
  the precomposed ㅇ syllable (see `precomposed_hooked` for the rules).
- ᅌ + one of TLI's old vowels (ᅷ ᆤ ힻ) (+ a modern final) becomes a ligature too, assembled
  from the font's conjoining ᄋ, vowel and final and redrawn by the same rules (ᅷ and ᆤ as
  ᅯ, ힻ as ᅰ).
- ᅌ with any other vowel, or alone, keeps Noto's conjoining forms, redrawn the same way:
  the conjoining ᄋ ring, lowered, with the hook; the vowel strokes under it move down
  with it, through redrawn vowel copies that a lookup appended to `vjmo` selects after ᅌ.
  Noto's ligatures that start with ᅌ are removed.
- Standalone ㆁ is ㅇ with its ring 6% lower and the hook's top 6% above ㅇ's top.

With `--compat-source`, a Noto Sans KR file supplies the compatibility jamo
(U+3130-318F) the input lacks, at the input's weight.
Needs fontTools and uharfbuzz (requirements-dev.txt).
"""
from __future__ import annotations

import argparse
import io
from array import array
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables as ot
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates

NG, IEUNG, A_VOWEL, YE_VOWEL = 0x114C, 0x110B, 0x1161, 0x1168
NG_COMPAT, IEUNG_COMPAT = 0x3181, 0x3147
COMPAT = range(0x3130, 0x3190)
VOWELS = [*range(0x1161, 0x11A8), *range(0xD7B0, 0xD7C7)]
FINALS = ["", *map(chr, range(0x11A8, 0x1200)), *map(chr, range(0xD7CB, 0xD7FC))]
# The vowels and finals TLI writes. Only these limit how far the ring drops; other old
# syllables still get redrawn vowels, but may sit tighter.
TLI_VOWELS = {*range(0x1161, 0x1176), 0x1177, 0x11A4, 0xD7BB}
TLI_FINALS = {"", *map(chr, range(0x11A8, 0x11C3))}
DROP = 0.06       # ring drop beside a vowel, and for standalone ㆁ, in em
ARM = 0.085       # hook arm length, in em


# Outline helpers --------------------------------------------------------------------------

def contours(glyph, glyf):
    """[(points, flags)] of a simple glyph, as lists."""
    if glyph.numberOfContours <= 0:
        return []
    coords, ends, flags = glyph.getCoordinates(glyf)
    out, start = [], 0
    for end in ends:
        out.append(([tuple(p) for p in coords[start:end + 1]], list(flags[start:end + 1])))
        start = end + 1
    return out


def box(points):
    xs, ys = [x for x, _ in points], [y for _, y in points]
    return min(xs), min(ys), max(xs), max(ys)


def make_glyph(parts) -> Glyph:
    glyph = Glyph()
    points, flags, ends = [], [], []
    for pts, fl in parts:
        points += [(round(x), round(y)) for x, y in pts]
        flags += [f & 1 for f in fl]
        ends.append(len(points) - 1)
    glyph.numberOfContours = len(parts)
    glyph.coordinates = GlyphCoordinates(points)
    glyph.flags = array("B", flags)
    glyph.endPtsOfContours = ends
    glyph.program = None
    from fontTools.ttLib.tables import ttProgram
    glyph.program = ttProgram.Program()
    glyph.program.fromBytecode(b"")
    return glyph


def moved(contour, dy):
    pts, fl = contour
    return [(x, y - dy) for x, y in pts], fl


def hook(cx, width, arm_thickness, top, bottom, arm):
    """The ㄱ hook as one clockwise contour: arm along the top, stroke down to `bottom`.

    The arm reaches `arm` left of the stroke's centre, and at least half a stroke past its
    left edge, so heavy weights still read as ㄱ rather than a knob."""
    left, right = cx - width / 2, cx + width / 2
    arm = max(arm, width)
    pts = [(cx - arm, top), (right, top), (right, bottom), (left, bottom),
           (left, top - arm_thickness), (cx - arm, top - arm_thickness)]
    return pts, [1] * len(pts)


def ring_parts(glyph, glyf):
    """The ring contours of an ㅇ glyph: the outer one and any inside it."""
    parts = contours(glyph, glyf)
    outer = max(parts, key=lambda c: (box(c[0])[2] - box(c[0])[0]) * (box(c[0])[3] - box(c[0])[1]))
    ox0, oy0, ox1, oy1 = box(outer[0])
    inner = [c for c in parts if c is not outer and box(c[0])[0] >= ox0 and box(c[0])[2] <= ox1
             and box(c[0])[1] >= oy0 and box(c[0])[3] <= oy1]
    return [outer, *inner]


def ring_metrics(parts):
    ox0, oy0, ox1, oy1 = box(parts[0][0])
    inner_top = max((box(c[0])[3] for c in parts[1:]), default=oy1 - (oy1 - oy0) * 0.15)
    return {"x0": ox0, "y0": oy0, "x1": ox1, "y1": oy1, "cx": (ox0 + ox1) / 2,
            "top_thickness": oy1 - inner_top}


def tick_width(glyph, glyf, ring):
    """Width of Noto's own yesieung tick (its narrow contour above the ring)."""
    for pts, _ in contours(glyph, glyf):
        x0, y0, x1, y1 = box(pts)
        if y1 > ring["y1"] - 1 and x1 - x0 < (ring["x1"] - ring["x0"]) * 0.5:
            return x1 - x0
    return ring["top_thickness"] * 1.2


# Shaping ------------------------------------------------------------------------------------

def shaper(font: TTFont):
    import uharfbuzz as hb
    stream = io.BytesIO()
    saved_flavor, font.flavor = font.flavor, None
    font.save(stream)
    font.flavor = saved_flavor
    hb_font = hb.Font(hb.Face(stream.getvalue()))
    order = font.getGlyphOrder()

    def shape(text):
        buffer = hb.Buffer()
        buffer.add_str(text)
        buffer.guess_segment_properties()
        hb.shape(hb_font, buffer, {})
        pen, out = 0, []
        for info, pos in zip(buffer.glyph_infos, buffer.glyph_positions):
            out.append((order[info.codepoint], pen + pos.x_offset, pos.y_offset))
            pen += pos.x_advance
        return out
    return shape


# GSUB ---------------------------------------------------------------------------------------

def subtables(lookup):
    for sub in lookup.SubTable:
        yield sub.ExtSubTable if lookup.LookupType == 7 else sub


def initial_pairs(gsub, ieung, ng):
    """(ᄋ form, ᅌ form) for every initial shape: single substitutions that map both."""
    pairs = {(ieung, ng)}
    for lookup in gsub.LookupList.Lookup:
        for sub in subtables(lookup):
            mapping = getattr(sub, "mapping", None)
            if mapping and ieung in mapping and ng in mapping:
                pairs.add((mapping[ieung], mapping[ng]))
    return sorted(pairs, key=lambda p: p[1])


def drop_ligatures(gsub, ng) -> int:
    removed = 0
    for lookup in gsub.LookupList.Lookup:
        for sub in subtables(lookup):
            ligatures = getattr(sub, "ligatures", None)
            if ligatures and ng in ligatures:
                removed += len(ligatures.pop(ng))
    return removed


def append_vowel_lookups(gsub, alternates):
    """After vjmo's own lookups: a vowel right after a ᅌ form takes its redrawn copy."""
    lookups = gsub.LookupList.Lookup
    chain = ot.Lookup()
    chain.LookupType, chain.LookupFlag, chain.SubTable = 6, 0, []
    singles = []
    for initial, mapping in sorted(alternates.items()):
        if not mapping:
            continue
        single = ot.Lookup()
        single.LookupType, single.LookupFlag = 1, 0
        sub = ot.SingleSubst()
        sub.mapping = dict(mapping)
        single.SubTable = [sub]
        singles.append(single)
        rule = ot.ChainContextSubst()
        rule.Format = 3

        def coverage(glyphs):
            cov = ot.Coverage()
            cov.glyphs = sorted(glyphs, key=gsub_order.index)
            return cov
        rule.BacktrackCoverage = [coverage([initial])]
        rule.InputCoverage = [coverage(mapping)]
        rule.LookAheadCoverage = []
        record = ot.SubstLookupRecord()
        record.SequenceIndex = 0
        record.LookupListIndex = None  # filled below
        rule.SubstLookupRecord = [record]
        rule.BacktrackGlyphCount, rule.InputGlyphCount = 1, 1
        rule.LookAheadGlyphCount, rule.SubstCount = 0, 1
        chain.SubTable.append(rule)
    if not chain.SubTable:
        return
    base = len(lookups)
    for index, single in enumerate(singles):
        lookups.append(single)
        chain.SubTable[index].SubstLookupRecord[0].LookupListIndex = base + index
    lookups.append(chain)
    chain_index = len(lookups) - 1
    for lookup in lookups:
        lookup.SubTableCount = len(lookup.SubTable)
    gsub.LookupList.LookupCount = len(lookups)
    for record in gsub.FeatureList.FeatureRecord:
        if record.FeatureTag == "vjmo":
            record.Feature.LookupListIndex.append(chain_index)
            record.Feature.LookupCount = len(record.Feature.LookupListIndex)


gsub_order: list[str] = []


# Vowel strokes under the ring ---------------------------------------------------------------

def under_ring(sequence, glyf, ring, ng_name):
    """Contours drawn under the ring in one shaped syllable: [(glyph, index, box)]."""
    width = ring["x1"] - ring["x0"]
    found = []
    for name, x, y in sequence:
        if name == ng_name:
            continue
        for index, (pts, _) in enumerate(contours(glyf[name], glyf)):
            x0, y0, x1, y1 = box(pts)
            x0, x1, y0, y1 = x0 + x, x1 + x, y0 + y, y1 + y
            overlap = min(x1, ring["x1"]) - max(x0, ring["x0"])
            if (overlap > 0.25 * width or overlap > 0.5 * (x1 - x0)) \
                    and y1 < ring["y0"] + ring["top_thickness"] * 0.5:
                found.append((name, index, (x0, y0, x1, y1)))
    return found


def plan_vowel(sequence, glyf, ring, ng_name, vowel, stroke):
    """How far the ring may drop over this syllable, and the vowel's adjustable strokes."""
    below = under_ring(sequence, glyf, ring, ng_name)
    if not below:
        return float("inf"), None
    top = max(b[2][3] for b in below)
    gap = ring["y0"] - top
    kept_gap = min(gap, max(0.6 * gap, 0.7 * stroke))
    group = [b for b in below if b[2][3] >= top - 0.5 * ring["top_thickness"]]
    if any(name != vowel for name, _, _ in group):
        # A final sits right under the ring: only part of the gap can be used.
        return max(0.0, gap - max(0.45 * gap, 0.3 * stroke)), None
    reach = float("inf")
    for item in group:
        _, index, (x0, y0, x1, y1) = item
        if x1 - x0 >= y1 - y0:   # a bar: moves down, keeping its gap to what is below
            beneath = [o for o in below if o is not item
                       and min(o[2][2], x1) - max(o[2][0], x0) > 0 and o[2][1] < y0]
            under = [o for o in beneath if o[2][3] < y0]
            attached = [o for o in beneath if o[2][3] >= y0]
            if under:
                space = y0 - max(o[2][3] for o in under)
                reach = min(reach, space - max(0.45 * space, 0.3 * stroke))
            if attached:         # a stem hanging from the bar keeps 35% of its length
                reach = min(reach, 0.65 * (y0 - min(o[2][1] for o in attached)))
            if not under and not attached:
                reach = 0.0
        else:                    # a short upright stroke: gets shorter, never below 35%
            reach = min(reach, 0.65 * (y1 - y0))
    return (gap - kept_gap) + max(0.0, reach), (group, gap - kept_gap)


def lowered_vowel(glyph, glyf, group_indexes, amount):
    """A copy of `glyph` with its top strokes `group_indexes` lowered by `amount`."""
    parts = contours(glyph, glyf)
    boxes = [box(p[0]) for p in parts]
    out = []
    bars = [i for i in group_indexes if boxes[i][2] - boxes[i][0] >= boxes[i][3] - boxes[i][1]]
    for index, (pts, fl) in enumerate(parts):
        x0, y0, x1, y1 = boxes[index]
        if index in bars:
            pts = [(x, y - amount) for x, y in pts]
        elif index in group_indexes:          # upright stroke: lower its top half
            middle = (y0 + y1) / 2
            pts = [(x, y - amount if y > middle else y) for x, y in pts]
        else:                                 # attached to a lowered bar: keep it attached
            for bar in bars:
                bx0, by0, bx1, by1 = boxes[bar]
                if min(x1, bx1) - max(x0, bx0) > 0 and y1 > by0 and y0 < by1:
                    pts = [(x, y - amount if y >= by0 - 1 else y) for x, y in pts]
        out.append((pts, fl))
    return out


def centred_bars(glyph, glyf, centre_y):
    """ᅨ with its short bars (left of the first upright) centred on `centre_y`."""
    parts = contours(glyph, glyf)
    boxes = [box(p[0]) for p in parts]
    uprights = [b for b in boxes if b[3] - b[1] > 2 * (b[2] - b[0])]
    if not uprights:
        return None
    first = min(b[0] for b in uprights)
    bars = [i for i, b in enumerate(boxes) if b[2] - b[0] > b[3] - b[1] and b[0] < first]
    if len(bars) < 2:
        return None
    shift = (min(boxes[i][1] for i in bars) + max(boxes[i][3] for i in bars)) / 2 - centre_y
    return [((pts if i not in bars else [(x, y - shift) for x, y in pts]), fl)
            for i, (pts, fl) in enumerate(parts)]


# ᅌ + modern vowel (+ modern final): drawn from Noto's precomposed ㅇ syllables ----------------
#
# These follow the approved mockups (Dec 2026), which redrew Noto's precomposed 아 … 이, in
# em units: SHIFT = the ring's drop, COMPRESS = the height a compound's left part or a
# vertical-vowel syllable gives up, LOWER = how far the ring then drops over ㅜ ㅠ ㅡ (whose
# bar moves with it) and ㅗ ㅛ (which touch the ring, so the whole syllable moves). Every
# syllable is then raised or lowered so that the hook's top is level with ᅡ's top.

SHIFT, COMPRESS, LOWER, GAP_X, BAR_GAP = 0.06, 0.06, 0.05, 0.02, 0.03
L_IEUNG = 11
BESIDE = {0, 1, 2, 3, 4, 5, 6, 7, 20}      # ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅣ
OVER_SHORT = {8, 12}                       # ㅗ ㅛ
OVER_BAR = {13, 17, 18}                    # ㅜ ㅠ ㅡ
E_YE = {5, 7}                              # ㅔ ㅖ: redrawn verticals, bars clear of the ring
YE = 7
WAE_WE = {10, 15}                          # ㅙ ㅞ: the right-hand vowel is left as drawn


def syllable(vowel, final=0):
    return 0xAC00 + (L_IEUNG * 21 + vowel) * 28 + final


def boxes_of(parts):
    return [box(p) for p, _ in parts]


def split_syllable(glyph, glyf, open_count):
    """(ring, vowel, final) contour lists of a precomposed ㅇ syllable."""
    parts = contours(glyph, glyf)
    finals = []
    if len(parts) > open_count:
        order = sorted(range(len(parts)), key=lambda i: box(parts[i][0])[3])
        finals = sorted(order[:len(parts) - open_count])
    rest = [i for i in range(len(parts)) if i not in finals]

    def inside(a, b):
        return a[0] >= b[0] and a[2] <= b[2] and a[1] >= b[1] and a[3] <= b[3]
    bx = {i: box(parts[i][0]) for i in rest}
    outer = max((i for i in rest if any(j != i and inside(bx[j], bx[i]) for j in rest)),
                key=lambda i: bx[i][3])
    inner = [j for j in rest if j != outer and inside(bx[j], bx[outer])]
    ring = [parts[outer], *[parts[j] for j in inner]]
    vowel = [parts[i] for i in rest if i != outer and i not in inner]
    return ring, vowel, [parts[i] for i in finals]


def squash(parts, bottom, scale, keep=lambda pts: False):
    return [(pts if keep(pts) else [(x, bottom + (y - bottom) * scale) for x, y in pts], fl)
            for pts, fl in parts]


def rect(x0, y0, x1, y1):
    return [(x0, y1), (x1, y1), (x1, y0), (x0, y0)], [1, 1, 1, 1]


def precomposed_hooked(glyf, cmap, vowel_index, final_index, em, top_line, shown_open=None):
    """(contours of the ᅌ syllable, hook stroke left showing), or None if the font lacks it."""
    code, open_code = syllable(vowel_index, final_index), syllable(vowel_index)
    if code not in cmap or open_code not in cmap:
        return None
    open_count = len(contours(glyf[cmap[open_code]], glyf))
    ring, vowel, final = split_syllable(glyf[cmap[code]], glyf, open_count)
    return hooked_syllable(ring, vowel, final, vowel_index, em, top_line, shown_open)


def hooked_syllable(ring, vowel, final, vowel_index, em, top_line, shown_open=None):
    """Apply the yesieung rules to an ㅇ syllable split into ring, vowel and final contours.

    `vowel_index` is the modern vowel's index (0 ᅡ … 20 ᅵ), or a stand-in for an old vowel
    drawn the same way (ᅷ and ᆤ as ᅯ, ힻ as ᅰ)."""
    ring, vowel, final = list(ring), list(vowel), list(final)
    rx0, ry0, rx1, ry1 = box(ring[0][0])
    thickness = ry1 - max(box(p)[3] for p, _ in ring[1:])
    cx = (rx0 + rx1) / 2
    final_top = max((box(p)[3] for p, _ in final), default=None)
    vboxes = boxes_of(vowel)
    shift, compress, lower = SHIFT * em, COMPRESS * em, LOWER * em

    if vowel_index in OVER_SHORT or vowel_index in OVER_BAR:
        top = ry1
        parts = ring + vowel
        bottom = min(box(p)[1] for p, _ in parts)
        scale = (top - bottom - compress) / (top - bottom)
        ring = squash(ring, bottom, scale)
        vowel = squash(vowel, bottom, scale)
        if vowel_index in OVER_SHORT:      # ㅗ ㅛ touch the ring: ring and vowel drop together
            step = lower
            if final_top is not None:
                room = min(box(p)[1] for p, _ in vowel) - final_top
                step = min(step, max(0.0, room - 0.45 * room))
            ring = [moved(c, step) for c in ring]
            vowel = [moved(c, step) for c in vowel]
        else:
            ring = [moved(c, lower) for c in ring]                              # the bar and the tops of its stems move down
            bars = [b for b in boxes_of(vowel) if b[2] - b[0] > b[3] - b[1]]
            bar_bottom = max(bars, key=lambda b: b[3])[1]
            step = lower
            if final_top is not None:
                room = bar_bottom - final_top
                step = min(step, max(0.0, room - 0.45 * room))
            vowel = [([(x, y - step if y >= bar_bottom - 0.5 else y) for x, y in pts], fl)
                     for pts, fl in vowel]
        hook_top = top
    else:
        right = [b for b in vboxes if b[2] >= 0.5 * em]
        top_box = max(right, key=lambda b: b[3])
        hook_top = top_box[3]
        if vowel_index in BESIDE:
            drop = shift
            if final_top is not None:
                room = ry0 - final_top
                drop = min(drop, max(0.0, room - 0.45 * room))
            ring = [moved(c, drop) for c in ring]
            ring_top = ry1 - drop
            if vowel_index in E_YE:
                uprights = sorted((i for i, b in enumerate(vboxes) if b[3] - b[1] > 3 * (b[2] - b[0])),
                                  key=lambda i: vboxes[i][0])[-2:]
                first, second = uprights
                width = min(vboxes[first][2] - vboxes[first][0], vboxes[second][2] - vboxes[second][0])
                centre = (vboxes[second][0] + vboxes[second][2]) / 2
                old = vboxes[second][2] - vboxes[second][0]
                pts, fl = vowel[second]
                vowel[second] = ([(centre + (x - centre) * width / old, y) for x, y in pts], fl)
                v1_left = vboxes[first][0]
                bars = [i for i, b in enumerate(vboxes) if b[2] - b[0] > b[3] - b[1]
                        and b[2] >= v1_left - 2 and b[0] < v1_left]
                clear = rx1 + BAR_GAP * em
                for i in bars:
                    pts, fl = vowel[i]
                    vowel[i] = ([(max(x, clear), y) for x, y in pts], fl)
                if vowel_index == YE and bars:
                    ring_centre = (ry0 + ry1) / 2 - drop
                    lo = min(vboxes[i][1] for i in bars)
                    hi = max(vboxes[i][3] for i in bars)
                    step = (lo + hi) / 2 - ring_centre
                    for i in bars:
                        pts, fl = vowel[i]
                        vowel[i] = ([(x, y - step) for x, y in pts], fl)
        else:                              # compounds: the left part gives up height
            if vowel_index in WAE_WE:
                uprights = sorted((b for b in vboxes if b[3] - b[1] > 3 * (b[2] - b[0])),
                                  key=lambda b: b[0])
                limit = uprights[-2][0] - 0.012 * em
                v1_left = uprights[-2][0]
            else:
                limit = top_box[0] - GAP_X * em
                v1_left = top_box[0]

            def stays(pts):
                x0, y0, x1, y1 = box(pts)
                attached_bar = x1 - x0 > y1 - y0 and x1 >= v1_left - 2 and x0 < v1_left \
                    and (x0 + x1) / 2 > v1_left - 0.3 * em
                return (x0 + x1) / 2 >= limit or attached_bar
            left = [p for p, _ in ring + vowel if not stays(p)]
            bottom = min(y for pts in left for _, y in pts)
            scale = (ry1 - bottom - compress) / (ry1 - bottom)
            ring = squash(ring, bottom, scale)
            vowel = squash(vowel, bottom, scale, keep=stays)
            ring_top = box(ring[0][0])[3]
    if vowel_index in OVER_SHORT or vowel_index in OVER_BAR:
        ring_top = box(ring[0][0])[3]
    shown = hook_top - thickness - ring_top
    if final and shown_open:
        # Over a final there is little room to drop the ring: it also shrinks evenly (staying
        # round, never below 80%) until as much stroke shows as in the open syllable.
        if shown < shown_open:
            x0, y0, x1, y1 = box(ring[0][0])
            scale = max(0.8, (y1 - y0 - (shown_open - shown)) / (y1 - y0))
            mid = (x0 + x1) / 2
            ring = [([(mid + (x - mid) * scale, y0 + (y - y0) * scale) for x, y in pts], fl)
                    for pts, fl in ring]
            ring_top = box(ring[0][0])[3]
            thickness *= scale
    parts = ring + vowel + final
    parts.append(hook(cx, thickness, thickness, hook_top, ring_top - thickness * 0.5, ARM * em))
    rise = top_line - hook_top
    return [moved(c, -rise) for c in parts], shown


# Old vowels TLI writes, drawn like the modern compound with the same layout.
OLD_VOWELS = {0x1177: 14, 0x11A4: 14, 0xD7BB: 15}   # ᅷ, ᆤ like ᅯ; ힻ like ᅰ


def composed_hooked(font, shape, old_vowel, final, em, top_line, shown_open=None):
    """ᅌ + an old vowel (+ final), from the font's own conjoining ᄋ, vowel and final."""
    glyf = font["glyf"]
    seq = shape(chr(IEUNG) + chr(old_vowel) + final)
    if len(seq) < 2:
        return None

    def placed(name, x, y):
        return [([(px + x, py + y) for px, py in pts], fl) for pts, fl in contours(glyf[name], glyf)]
    ring = ring_parts(glyf[seq[0][0]], glyf)
    ring = [([(px + seq[0][1], py + seq[0][2]) for px, py in pts], fl) for pts, fl in ring]
    vowel = placed(*seq[1])
    finals = [c for item in seq[2:] for c in placed(*item)]
    return hooked_syllable(ring, vowel, finals, OLD_VOWELS[old_vowel], em, top_line, shown_open)


def renumber_lookups(gsub, at):
    """Make room for a lookup at index `at`: every reference at or after it moves up one."""
    from fontTools.ttLib.tables.otBase import BaseTable

    def walk(obj, seen):
        if id(obj) in seen:
            return
        seen.add(id(obj))
        if isinstance(obj, list):
            for item in obj:
                walk(item, seen)
        elif isinstance(obj, BaseTable):
            if hasattr(obj, "LookupListIndex") and isinstance(obj.LookupListIndex, int):
                if obj.LookupListIndex >= at:
                    obj.LookupListIndex += 1
            for value in vars(obj).values():
                if isinstance(value, (list, BaseTable)):
                    walk(value, seen)
    seen = set()
    for lookup in gsub.LookupList.Lookup:
        walk(lookup.SubTable, seen)
    for record in gsub.FeatureList.FeatureRecord:
        record.Feature.LookupListIndex = [i + 1 if i >= at else i
                                          for i in record.Feature.LookupListIndex]


def add_precomposed_ligatures(font, report):
    """ᅌ + vowel (+ final) → a hooked copy of the matching precomposed ㅇ syllable."""
    glyf, cmap = font["glyf"], font.getBestCmap()
    gsub = font["GSUB"].table
    em = font["head"].unitsPerEm
    ng = cmap[NG]
    open_a = contours(glyf[cmap[syllable(0)]], glyf)
    _, vowel_a, _ = split_syllable(glyf[cmap[syllable(0)]], glyf, len(open_a))
    top_line = max(box(p)[3] for p, _ in vowel_a if box(p)[2] >= 0.5 * em)
    order = font.getGlyphOrder()
    ligatures = []
    for vowel_index in range(21):
        # How much hook stroke shows in the open syllable, which a final should not hide.
        opened = precomposed_hooked(glyf, cmap, vowel_index, 0, em, top_line)
        shown_open = opened[1] if opened else None
        for final_index in range(28):
            made = precomposed_hooked(glyf, cmap, vowel_index, final_index, em, top_line,
                                      shown_open)
            if made is None:
                continue
            parts = made[0]
            source = cmap[syllable(vowel_index, final_index)]
            name = f"{source}.ng"
            glyf[name] = make_glyph(parts)
            glyf[name].recalcBounds(glyf)
            if name not in order:
                order.append(name)
            font["hmtx"][name] = font["hmtx"][source]
            if "vmtx" in font:
                font["vmtx"][name] = font["vmtx"][source]
            components = [cmap[0x1161 + vowel_index]]
            if final_index:
                components.append(cmap[0x11A7 + final_index])
            ligatures.append((components, name))
    shape = shaper(font)
    for old_vowel in OLD_VOWELS:
        if old_vowel not in cmap:
            continue
        opened = composed_hooked(font, shape, old_vowel, "", em, top_line)
        shown_open = opened[1] if opened else None
        for final_index in range(28):
            final = chr(0x11A7 + final_index) if final_index else ""
            made = composed_hooked(font, shape, old_vowel, final, em, top_line, shown_open)
            if made is None:
                continue
            name = f"uni114C_{old_vowel:04X}" + (f"_{0x11A7 + final_index:04X}" if final else "") + ".ng"
            glyf[name] = make_glyph(made[0])
            glyf[name].recalcBounds(glyf)
            if name not in order:
                order.append(name)
            font["hmtx"][name] = font["hmtx"][cmap[syllable(0)]]
            if "vmtx" in font:
                font["vmtx"][name] = font["vmtx"][cmap[syllable(0)]]
            components = [cmap[old_vowel]] + ([cmap[ord(final)]] if final else [])
            ligatures.append((components, name))
    font.setGlyphOrder(order)
    glyf.setGlyphOrder(order)
    sub = ot.LigatureSubst()
    sub.ligatures = {ng: []}
    for components, name in sorted(ligatures, key=lambda c: -len(c[0])):
        lig = ot.Ligature()
        lig.Component, lig.LigGlyph, lig.CompCount = components, name, len(components) + 1
        sub.ligatures[ng].append(lig)
    lookup = ot.Lookup()
    lookup.LookupType, lookup.LookupFlag, lookup.SubTable = 4, 0, [sub]
    lookup.SubTableCount = 1
    renumber_lookups(gsub, 0)
    gsub.LookupList.Lookup.insert(0, lookup)
    gsub.LookupList.LookupCount = len(gsub.LookupList.Lookup)
    for record in gsub.FeatureList.FeatureRecord:
        if record.FeatureTag == "ccmp":
            record.Feature.LookupListIndex.insert(0, 0)
            record.Feature.LookupCount = len(record.Feature.LookupListIndex)
    report["precomposed syllables"] = len(ligatures)


# Main ---------------------------------------------------------------------------------------

def add_compat_jamo(font: TTFont, source_path: Path) -> int:
    """Copy compatibility jamo the font lacks from a Noto Sans KR file, at the font's weight."""
    from fontTools import subset
    from fontTools.varLib.instancer import instantiateVariableFont
    cmap = font.getBestCmap()
    wanted = [c for c in COMPAT if c not in cmap]
    if not wanted:
        return 0
    source = TTFont(source_path, recalcTimestamp=False)
    options = subset.Options()
    options.layout_features, options.hinting = [], False
    options.drop_tables += ["GSUB", "GPOS", "GDEF"]
    job = subset.Subsetter(options=options)
    job.populate(unicodes=wanted)
    job.subset(source)
    if "fvar" in source:
        source = instantiateVariableFont(source, {"wght": font["OS/2"].usWeightClass})
    src_cmap = source.getBestCmap()
    order = font.getGlyphOrder()
    glyf, hmtx = font["glyf"], font["hmtx"]
    vmtx = font["vmtx"] if "vmtx" in font else None
    added = 0
    for code in wanted:
        if code not in src_cmap:
            continue
        name = f"uni{code:04X}"
        while name in glyf.glyphs:
            name += ".compat"
        src_name = src_cmap[code]
        glyph = source["glyf"][src_name]
        glyph.expand(source["glyf"])
        glyf[name] = glyph
        if name not in order:
            order.append(name)
        hmtx[name] = source["hmtx"][src_name]
        if vmtx is not None:
            vmtx[name] = source["vmtx"][src_name] if "vmtx" in source else (1000, 880)
        for table in font["cmap"].tables:
            if table.isUnicode():
                table.cmap[code] = name
        added += 1
    font.setGlyphOrder(order)
    glyf.setGlyphOrder(order)
    return added


def hook_font(font: TTFont, compat_source: Path | None = None) -> dict:
    global gsub_order
    report = {}
    if compat_source:
        report["compat jamo added"] = add_compat_jamo(font, compat_source)
    glyf = font["glyf"]
    cmap = font.getBestCmap()
    gsub = font["GSUB"].table
    em = font["head"].unitsPerEm
    ng, ieung = cmap[NG], cmap[IEUNG]
    report["ligatures removed"] = drop_ligatures(gsub, ng)
    shape = shaper(font)

    pairs = initial_pairs(gsub, ieung, ng)
    rings = {n: ring_parts(glyf[o], glyf) for o, n in pairs}
    metrics = {n: ring_metrics(parts) for n, parts in rings.items()}
    strokes = {n: tick_width(glyf[n], glyf, metrics[n]) for n in rings}

    beside = shape(chr(NG) + chr(A_VOWEL))
    side_ng, side_vowel = beside[0][0], beside[1]
    vowel_top = max(box(p)[3] for p, _ in contours(glyf[side_vowel[0]], glyf)) + side_vowel[2]
    side = metrics[side_ng]
    drop_beside = DROP * em
    visible = vowel_top - side["top_thickness"] - (side["y1"] - drop_beside)
    # Heavy weights need a longer visible stroke to read; drop the ring further for them.
    visible = max(visible, 0.5 * strokes[side_ng])
    drop_beside = side["y1"] - (vowel_top - side["top_thickness"] - visible)

    # Every syllable ᅌ can begin, grouped by the ᅌ form it takes.
    syllables = {n: [] for n in rings}
    for vowel in VOWELS:
        for final in FINALS:
            seq = shape(chr(NG) + chr(vowel) + final)
            if len(seq) >= 2 and seq[0][0] in syllables:
                syllables[seq[0][0]].append((seq, vowel, vowel in TLI_VOWELS and final in TLI_FINALS))

    alternates, new_glyphs = {}, {}
    order = font.getGlyphOrder()
    for ng_name, ring in metrics.items():
        wanted = ring["y1"] - (vowel_top - ring["top_thickness"] - visible)
        if ng_name == side_ng:
            wanted = drop_beside
        limit, plans = wanted, {}
        for seq, vowel_code, limits in syllables[ng_name]:
            vowel = seq[1][0]
            reach, plan = plan_vowel(seq, glyf, ring, ng_name, vowel, strokes[ng_name])
            if limits:
                limit = min(limit, reach)
            if plan:
                plans.setdefault(vowel, (seq, plan, vowel_code))
        drop = max(0.0, limit)
        # Where a final leaves too little room, the ring also shrinks evenly (staying round)
        # until at least half the usual stroke shows, but never below 80% of its size.
        height = ring["y1"] - ring["y0"]
        shown = vowel_top - ring["top_thickness"] - (ring["y1"] - drop)
        scale = 1.0
        least = max(0.5 * visible, 0.35 * strokes[ng_name])
        if shown < least:
            scale = max(0.8, (height - (least - shown)) / height)
        report[ng_name] = f"drop {round(drop)}, scale {scale:.2f}"
        # Redraw the ᅌ form: lowered ring and hook.
        bottom = ring["y0"] - drop
        parts = [([(ring["cx"] + (x - ring["cx"]) * scale, bottom + (y - ring["y0"]) * scale)
                   for x, y in pts], fl) for pts, fl in rings[ng_name]]
        top_y = bottom + height * scale
        parts.append(hook(ring["cx"], strokes[ng_name], ring["top_thickness"] * scale, vowel_top,
                          top_y - ring["top_thickness"] * scale * 0.5, ARM * em))
        glyf[ng_name] = make_glyph(parts)
        # Vowels under the ring, and ᅨ beside it.
        mapping = {}
        for vowel, (seq, (group, free), vowel_code) in plans.items():
            amount = drop - free
            if amount <= 0.5:
                continue
            indexes = [i for name, i, _ in group if name == vowel]
            new = lowered_vowel(glyf[vowel], glyf, indexes, amount)
            mapping[vowel] = make_glyph(new)
        for seq, vowel_code, _ in syllables[ng_name]:
            vowel = seq[1][0]
            if vowel_code == YE_VOWEL and vowel not in mapping:
                centre = bottom + height * scale / 2 - seq[1][2]
                new = centred_bars(glyf[vowel], glyf, centre)
                if new:
                    mapping[vowel] = make_glyph(new)
        names = {}
        for vowel, glyph in mapping.items():
            name = f"{vowel}.ng{len(new_glyphs)}"
            new_glyphs[name] = (glyph, vowel)
            names[vowel] = name
        alternates[ng_name] = names
    for name, (glyph, source) in new_glyphs.items():
        glyf[name] = glyph
        if name not in order:
            order.append(name)
        font["hmtx"][name] = font["hmtx"][source]
        if "vmtx" in font:
            font["vmtx"][name] = font["vmtx"][source]
    font.setGlyphOrder(order)
    glyf.setGlyphOrder(order)
    gsub_order = order
    append_vowel_lookups(gsub, alternates)
    report["vowel copies"] = len(new_glyphs)
    add_precomposed_ligatures(font, report)

    # Standalone ㆁ.
    cmap = font.getBestCmap()
    if NG_COMPAT in cmap and IEUNG_COMPAT in cmap:
        base = glyf[cmap[IEUNG_COMPAT]]
        parts = ring_parts(base, glyf)
        ring = ring_metrics(parts)
        stroke = ring["top_thickness"]
        drop = DROP * em
        new = [moved(c, drop) for c in parts]
        new.append(hook(ring["cx"], stroke, ring["top_thickness"], ring["y1"] + drop,
                        ring["y1"] - drop - ring["top_thickness"] * 0.5, ARM * em))
        glyf[cmap[NG_COMPAT]] = make_glyph(new)
        font["hmtx"][cmap[NG_COMPAT]] = font["hmtx"][cmap[IEUNG_COMPAT]]
        report["standalone"] = cmap[NG_COMPAT]
    for name in [*rings, *new_glyphs, cmap.get(NG_COMPAT)]:
        if name:
            glyf[name].recalcBounds(glyf)
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--compat-source", type=Path, help="Noto Sans KR, for missing compatibility jamo")
    args = parser.parse_args()
    font = TTFont(args.input, recalcTimestamp=False)
    report = hook_font(font, args.compat_source)
    font.flavor = "woff2" if args.output.suffix == ".woff2" else None
    font.save(args.output)
    for key, value in report.items():
        print(f"{key}: {value}")
    print(f"{args.output.name}: {args.output.stat().st_size} bytes")


if __name__ == "__main__":
    main()
