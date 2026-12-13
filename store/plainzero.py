"""
Build 2: DM Mono with a plain zero.

DM Mono draws a slashed zero and has no plain alternate (no 'zero' feature,
no alternate glyph). On Brian's phone the slash read as a different
character in times and money (8:00, 0m, $0.00, 4:12:09), on screen and on
the PDF that goes to a boss. This rebuilds the zero from the font's own
outlines: the outer oval stays, and the two half counters the slash cut are
replaced by one whole counter, made from the two full quarters of the
counter that the slash does not touch (bottom to right, top to left),
mirrored left to right for the other two. Nothing else in
the font changes. The font is renamed DM Mono Plain Zero because it is
modified (SIL OFL 1.1; the licence file is unchanged).

Run:  python3 store/plainzero.py   (needs fonttools: pip install fonttools)
Reads store/fonts/DMMono-*.ttf, writes assets/fonts/DMMonoPlainZero-*.ttf
and docs/fonts/DMMonoPlainZero-Medium.ttf.
"""
import os
import shutil
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
from fontTools.ttLib.tables import ttProgram

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FAMILY = 'DM Mono Plain Zero'


def contours(g):
    coords = list(g.coordinates)
    flags = list(g.flags)
    out, start = [], 0
    for end in g.endPtsOfContours:
        out.append([(coords[i][0], coords[i][1], flags[i] & 1) for i in range(start, end + 1)])
        start = end + 1
    return out


def run_from(c, i0, stop):
    """Points of contour c from index i0 (an on-curve point) forward to the first on-curve point where stop(p) holds, inclusive."""
    n = len(c)
    out = [c[i0]]
    i = (i0 + 1) % n
    while True:
        out.append(c[i])
        if c[i][2] and stop(c[i]):
            return out
        i = (i + 1) % n
        if i == i0:
            raise SystemExit('counter quarter not found')


def plain_zero(font):
    glyf = font['glyf']
    g = glyf['zero']
    cs = contours(g)
    if len(cs) != 3:
        raise SystemExit('zero: expected an outer contour and two half counters, found %d contours' % len(cs))
    # The outer contour is the one with the largest box.
    cs.sort(key=lambda c: -(max(p[0] for p in c) - min(p[0] for p in c)) * (max(p[1] for p in c) - min(p[1] for p in c)))
    outer, a, b = cs
    # The half counter with the lowest on-curve point holds the full bottom to right quarter; the other, top to left.
    low = min(a + b, key=lambda p: (p[1] if p[2] else 1e9))
    br, tl = (a, b) if low in a else (b, a)
    bottom = min((p for p in br if p[2]), key=lambda p: p[1])
    right = max(p[0] for p in br if p[2])
    q1 = run_from(br, br.index(bottom), lambda p: p[0] == right)  # bottom to right
    top = max((p for p in tl if p[2]), key=lambda p: p[1])
    left = min(p[0] for p in tl if p[2])
    q3 = run_from(tl, tl.index(top), lambda p: p[0] == left)  # top to left
    # The counter is mirror symmetric left to right, so the two quarters the
    # slash cut are the full ones mirrored: right to top is top to left
    # mirrored and reversed; left to bottom is bottom to right mirrored and reversed.
    cx = (left + right) / 2
    mirror_x = lambda q: [(round(2 * cx - x), y, on) for x, y, on in q]
    q_rt = list(reversed(mirror_x(q3)))
    q_lb = list(reversed(mirror_x(q1)))
    # One counter, counterclockwise like the font's own: bottom, right, top, left, back to bottom.
    ring = q1[:-1] + q_rt[:-1] + q3[:-1] + q_lb[:-1]
    pts = [(x, y) for x, y, _ in outer] + [(x, y) for x, y, _ in ring]
    flags = [on for _, _, on in outer] + [on for _, _, on in ring]
    ng = Glyph()
    ng.numberOfContours = 2
    ng.coordinates = GlyphCoordinates(pts)
    ng.flags = bytearray(flags)
    ng.endPtsOfContours = [len(outer) - 1, len(pts) - 1]
    ng.program = ttProgram.Program()
    ng.program.fromBytecode(b'')
    glyf['zero'] = ng
    ng.recalcBounds(glyf)
    return ng


def rename(font, style):
    ps = 'DMMonoPlainZero-' + style
    for rec in font['name'].names:
        nid = rec.nameID
        if nid in (1, 16):
            rec.string = FAMILY
        elif nid == 3:
            rec.string = '1.0;' + ps
        elif nid == 4:
            rec.string = FAMILY + ' ' + style
        elif nid == 6:
            rec.string = ps


def build(style):
    font = TTFont(os.path.join(ROOT, 'store/fonts/DMMono-%s.ttf' % style))
    plain_zero(font)
    rename(font, style)
    out = os.path.join(ROOT, 'assets/fonts/DMMonoPlainZero-%s.ttf' % style)
    font.save(out)
    print('wrote', os.path.relpath(out, ROOT))
    return out


if __name__ == '__main__':
    build('Regular')
    medium = build('Medium')
    shutil.copy(medium, os.path.join(ROOT, 'docs/fonts/DMMonoPlainZero-Medium.ttf'))
    print('wrote docs/fonts/DMMonoPlainZero-Medium.ttf')
