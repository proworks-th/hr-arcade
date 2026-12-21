"""Big plaza Christmas tree for festival.js (21 Dec 2026).

Draws the tree pixel by pixel (no hand-typed rows), then prints `const FX_TREE = {...};` for festival.js:
  rows  - 4 stages (0 plain · 1 lights · 2 snow on the branches · 3 star on top), same size, one palette
  pal   - letter -> colour
  lights- [x, y, colour index] bulb spots, drawn and twinkled at run time (stage >= 1)
  star  - [x, y] centre of the star (stage 3), for its night glow
Run:  python _test/festival-art/tree_big.py > out.js   (also writes tree_big.png next to this file, 6x, all stages)
"""
import math, json, os

W, H = 48, 80
CX = 23.5
PAL = {
    'o': '#14261a',  # outline
    'd': '#1d4a2b',  # shadow green
    'm': '#2c7440',  # mid green
    'l': '#46a04f',  # light green
    'h': '#7fca68',  # highlight
    'T': '#3b2316', 't': '#6b4128',            # trunk
    'w': '#8a3b2a', 'W': '#c4553c', 'q': '#e98a5c',   # red tub
    'r': '#d8343f', 'R': '#ff7a7a',            # red bauble / gift
    'b': '#2f6fc0', 'B': '#8cc8ff',            # blue bauble / gift
    'y': '#e8a81c', 'Y': '#ffd84a', 'Z': '#fff6b8',   # gold
    'p': '#9a4fc4', 'P': '#d9a6ff',            # purple bauble
    's': '#f3f7ff', 'S': '#c3d1ea',            # snow
    'g': '#2f9a5a', 'G': '#8fe0a8',            # green gift
}
# tiers: (top y, bottom y, half width at top, half width at bottom); upper tiers are drawn in front
TIERS = [(9, 22, 1.0, 9.0), (17, 32, 4.0, 13.0), (26, 43, 6.0, 17.0), (36, 54, 8.0, 20.5), (46, 64, 10.0, 23.5)]
SC = 6  # scallop width


def tier_mask():
    tid = [[-1] * W for _ in range(H)]
    for i in range(len(TIERS) - 1, -1, -1):          # lower tiers first, upper ones overwrite (they are in front)
        a, b, wt, wb = TIERS[i]
        for y in range(a, b + 4):
            for x in range(W):
                dx = x + .5 - CX
                u = min(1, max(0, (y - a) / (b - a)))
                hw = wt + (wb - wt) * u
                if abs(dx) > hw:
                    continue
                droop = 1.5 + 2.2 * abs(math.sin((dx + 40) * math.pi / SC))   # scalloped lower edge
                if y > b + (3.2 - droop) * (abs(dx) / max(hw, 1)) + droop - 1.8:
                    continue
                tid[y][x] = i
    return tid


def base_rows(tid):
    g = [['.'] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            i = tid[y][x]
            if i < 0:
                continue
            a, b, wt, wb = TIERS[i]
            u = (y - a) / (b - a)
            hw = wt + (wb - wt) * min(1, max(0, u))
            f = (x + .5 - CX) / max(hw, 1)          # -1 left edge .. 1 right edge (light comes from the upper left)
            c = 'l' if f < -.25 else 'd' if f > .45 else 'm'
            above = tid[y - 1][x] if y else -1
            if above != i and above >= 0:            # just under the tier in front: its shadow
                c = 'd'
            elif y >= 2 and tid[y - 2][x] != i and tid[y - 2][x] >= 0 and c != 'd':
                c = 'm' if c == 'l' else 'd'
            if c in 'lm' and (x * 3 + y * 2) % 7 == 0:    # needle texture
                c = 'm' if c == 'l' else 'd'
            if c == 'l' and f < -.45 and (x + y) % 4 == 0:
                c = 'h'
            g[y][x] = c
    # trunk + red tub
    for y in range(63, 71):
        for x in range(20, 28):
            if g[y][x] == '.':
                g[y][x] = 'T' if x in (20, 27) else 't' if x < 24 else 'T'
    for y in range(69, 79):
        k = y - 69
        half = 8 - (k > 2) * (k - 2) * .35
        for x in range(W):
            dx = x + .5 - CX
            if abs(dx) <= half:
                g[y][x] = 'q' if k in (1, 2) and dx < 3 else 'W' if k in (1, 2) else 'w' if dx > 2 else 'W'
    # gifts left and right of the tub
    def box(x0, y0, w, h, c, hi, rib):
        for y in range(y0, y0 + h):
            for x in range(x0, x0 + w):
                g[y][x] = hi if y == y0 else c
        for y in range(y0, y0 + h):
            g[y][x0 + w // 2] = rib
        for x in range(x0, x0 + w):
            g[y0 + 2][x] = rib
        g[y0 - 1][x0 + w // 2 - 1] = rib; g[y0 - 1][x0 + w // 2 + 1] = rib
    box(4, 70, 10, 9, 'r', 'R', 'Y')
    box(34, 72, 9, 7, 'b', 'B', 'Z')
    box(13, 74, 6, 5, 'g', 'G', 'Y')
    return g


def outline(g):
    out = [r[:] for r in g]
    for y in range(H):
        for x in range(W):
            if g[y][x] != '.':
                continue
            if any(0 <= y + dy < H and 0 <= x + dx < W and g[y + dy][x + dx] != '.' for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out[y][x] = 'o'
    return out


def baubles(g, tid):
    spots = [(21, 20, 'r'), (27, 27, 'b'), (17, 30, 'Y'), (24, 37, 'p'), (31, 40, 'r'), (14, 42, 'b'), (20, 47, 'Y'),
             (35, 50, 'p'), (11, 52, 'r'), (27, 55, 'b'), (16, 59, 'p'), (38, 60, 'Y'), (8, 61, 'b'), (30, 62, 'r')]
    hi = {'r': 'R', 'b': 'B', 'p': 'P', 'Y': 'Z'}
    for x, y, c in spots:
        if tid[y][x] < 0:
            continue
        g[y][x] = c; g[y][x + 1] = c; g[y + 1][x] = c; g[y + 1][x + 1] = c if c != 'Y' else 'y'
        g[y][x] = hi[c]
        g[y - 1][x] = 'y' if g[y - 1][x] in 'dmlh' else g[y - 1][x]     # tiny cap


def lights(tid):
    """garland arcs across each tier; a bulb every 4 px, colours cycle (index into the run-time colour list)"""
    out, n = [], 0
    for i, (a, b, wt, wb) in enumerate(TIERS):
        for k, (v0, sag) in enumerate(((.42, 3.0), (.8, 2.4)) if i >= 2 else ((.6, 2.5),)):
            yc = a + (b - a) * v0
            hw = wt + (wb - wt) * v0
            x = CX - hw + 2
            while x < CX + hw - 1:
                s = (x - (CX - hw)) / (2 * hw)
                y = int(round(yc + sag * math.sin(math.pi * s) + (k * 1.5)))
                xi = int(x)
                if 0 <= y < H and tid[y][xi] == i and tid[y][xi - 1] >= 0 and tid[y][xi + 1] >= 0:
                    out.append([xi, y, n % 5]); n += 1
                x += 4
    return out


def snow(g, tid):
    for y in range(1, H):
        for x in range(W):
            i = tid[y][x]
            if i < 0:
                continue
            up = tid[y - 1][x]
            if up != i:                        # top surface of this tier (or the very tip)
                f = (x + .5 - CX)
                g[y][x] = 's' if f < 6 or (x + y) % 3 else 'S'
                if y + 1 < H and tid[y + 1][x] == i and (x * 5 + y) % 3 != 0:
                    g[y + 1][x] = 'S' if f > 4 else 's'
    # snow on the gift tops
    for x in list(range(4, 14)) + list(range(34, 43)):
        y = 70 if x < 14 else 72
        if g[y][x] not in '.o':
            g[y][x] = 's'


STAR = ['.....o.....', '....oYo....', '....oYo....', 'oooooZYoooo', 'oZZYYZYYyyo', '.oyYZZZYyo.', '..oyYYYyo..',
        '..oyYoYyo..', '.oyyo.oyyo.', '.oyo...oyo.', '.oo.....oo.']


def star(g):
    x0, y0 = int(CX) - 5, 0
    for j, row in enumerate(STAR):
        for i, c in enumerate(row):
            if c != '.':
                g[y0 + j][x0 + i] = c
    return [int(CX), 5]


def rows(g):
    return [''.join(r) for r in g]


tid = tier_mask()
b0 = base_rows(tid)
baubles(b0, tid)
s0 = outline(b0)
# the tip of the top tier needs no star at stage 0-2: a small pointed top is already there
s1 = [r[:] for r in s0]                   # lights are drawn at run time; stage 1 art = stage 0
b2 = [r[:] for r in b0]; snow(b2, tid); s2 = outline(b2)
b3 = [r[:] for r in b2]; st = star(b3); s3 = outline(b3)
L = lights(tid)
data = {'rows': [rows(s0), rows(s1), rows(s2), rows(s3)], 'pal': PAL, 'lights': L, 'star': st}
print('// big plaza tree (generated by _test/festival-art/tree_big.py, 21 Dec 2026): 48x80, stages 0 plain · 1 lights · 2 snow · 3 star;')
print('// lights = [x, y, colour] bulbs twinkled at run time from stage 1; star = its centre (night glow).')
print('const FX_TREE = ' + json.dumps(data, separators=(',', ':')) + ';')

try:
    from PIL import Image
    k = 6
    im = Image.new('RGBA', ((W + 4) * 4 * k, H * k), (70, 84, 110, 255))
    for si, sr in enumerate(data['rows']):
        for y, r in enumerate(sr):
            for x, c in enumerate(r):
                if c != '.':
                    col = PAL[c].lstrip('#'); rgb = tuple(int(col[i:i + 2], 16) for i in (0, 2, 4))
                    for yy in range(k):
                        for xx in range(k):
                            im.putpixel(((si * (W + 4) + x) * k + xx, y * k + yy), rgb + (255,))
        if si >= 1:
            for (x, y, ci) in L:
                rgb = [(255, 243, 160), (255, 90, 90), (125, 255, 138), (127, 211, 255), (255, 178, 31)][ci]
                for yy in range(k):
                    for xx in range(k):
                        im.putpixel(((si * (W + 4) + x) * k + xx, y * k + yy), rgb + (255,))
    im.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tree_big.png'))
except ImportError:
    pass
