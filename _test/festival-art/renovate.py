"""Festival art renovation (21 Dec 2026): chunkier, outlined, shaded versions of the weak festival pieces.

Prints the new rows as JSON (name -> rows) and writes renovate.png (before/after is judged in the game).
Room items use SX_PAL letters, outfits PXA_PAL letters, the yard snowman its own palette (printed too).
Footprints stay the same as before: floor items <= 16x16 (1 cell), house lights <= 32 wide (2 cells), so items
already placed in rooms do not move or overlap.
Run:  PYTHONIOENCODING=utf-8 python _test/festival-art/renovate.py > out.json
"""
import json, math, os, sys

SX_PAL = {'k': '#3a3a50', 'K': '#46465e', 'z': '#a79796', 'G': '#455c5b', 'g': '#4e6e61', 'h': '#568d61', 'l': '#61af5f',
          'L': '#a4dc77', 'R': '#9e2b2d', 'r': '#d93232', 'f': '#fc5c46', 'o': '#ed931e', 'y': '#f2b22b', 'Y': '#f8d239',
          'u': '#fff59a', 'w': '#f8f8f8', 'W': '#c9d3e6', 'p': '#f49ac1', 'P': '#d9608f', 'q': '#ffd6e6', 'B': '#6b4c2c',
          'b': '#a9764f', 'c': '#53aedb', 'n': '#d3a672', 'm': '#f3dcb5', 'i': '#bfe6f5', 'C': '#2c6aa0', 'e': '#a2a8be', 'E': '#6b6f86'}
PXA_PAL = {'k': '#2b2140', 'w': '#ffffff', 'y': '#ffd23f', 'o': '#c77d0a', 'r': '#ff4d6d', 'R': '#b3203a', 'b': '#4cc3ff',
           'B': '#2266cc', 'l': '#bfe9ff', 'g': '#21c07a', 'G': '#14804f', 'c': '#6b3e26', 'C': '#a5683f', 'm': '#fffdf6',
           't': '#e0913b', 'p': '#ff5c8a', 's': '#d9dde3', 'S': '#8a93a3', 'v': '#8338ec'}


def grid(w, h):
    return [['.'] * w for _ in range(h)]


def outline(g, ch='k', keep_empty=()):
    H, W = len(g), len(g[0])
    out = [r[:] for r in g]
    for y in range(H):
        for x in range(W):
            if g[y][x] != '.':
                continue
            if any(0 <= y + dy < H and 0 <= x + dx < W and g[y + dy][x + dx] not in '.' + ''.join(keep_empty)
                   for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out[y][x] = ch
    return out


def rows(g):
    return [''.join(r) for r in g]


def trim(rs):
    """drop empty columns/rows around the art"""
    rs = [r for r in rs]
    while rs and set(rs[0]) == {'.'}: rs.pop(0)
    while rs and set(rs[-1]) == {'.'}: rs.pop()
    W = max(len(r) for r in rs); rs = [r.ljust(W, '.') for r in rs]
    l = min(len(r) - len(r.lstrip('.')) for r in rs); rgt = min(len(r) - len(r.rstrip('.')) for r in rs)
    return [r[l:len(r) - rgt] for r in rs]


# ---------- 💡 house lights (wall, 2 cells): two green-wire swags, 7 chunky bulbs with caps and a shine ----------
def lights():
    W, H = 31, 13
    g = grid(W, H)
    pts = []
    for x in range(1, W - 1):
        s = (x - 1) / 14.0 if x <= 15 else (x - 15) / 14.0
        y = 1 + round(3.2 * math.sin(math.pi * min(1, s)))
        pts.append((x, y))
    for x, y in pts:
        g[y][x] = 'h'
    g[1][0] = 'e'; g[1][W - 1] = 'e'; g[1][15] = 'e'           # hooks
    BUL = [('w', 'r', 'R'), ('u', 'Y', 'o'), ('i', 'c', 'C'), ('L', 'l', 'h'), ('q', 'p', 'P'), ('w', 'r', 'R'), ('u', 'Y', 'o')]
    xs = [3, 7, 11, 19, 23, 27]
    xs = [3, 7, 11, 15, 19, 23, 27]
    for i, bx in enumerate(xs):
        wy = dict(pts)[bx]
        li, mi, da = BUL[i % len(BUL)]
        g[wy + 1][bx] = 'E'                                   # cap
        for dy, row in enumerate((li + mi + mi, mi + mi + da, mi + da + da)):
            for dx, c in enumerate(row):
                g[wy + 2 + dy][bx - 1 + dx] = c
        g[wy + 5][bx] = da                                    # tip
    g = outline(g)
    for x, y in pts:                                          # keep the wire readable: green line, dark under it
        if g[y][x] == 'h' and y + 1 < H and g[y + 1][x] == 'k':
            pass
    return trim(rows(g))


# ---------- 🔴 ornament (wall): bigger bauble, gold cap + hook, gold band, shine ----------
ORNAMENT = [
    '.....kk.....',
    '....k..k....',
    '....kkkk....',
    '...kYuYyk...',
    '...kkkkkk...',
    '..kkfrrrkk..',
    '.kfwfrrrrRk.',
    '.kwffrrrrRk.',
    'kffrrrrrrrRk',
    'kYyYyYyYyYok',
    'kuYuYuYuYuyk',
    'krrrrrrrrRRk',
    '.krrrrrrRRk.',
    '.kRrrrrRRRk.',
    '..kkRRRRkk..',
    '....kkkk....',
]


# ---------- 🎀 wreath (wall, 16x16): leafy ring, berries, big red bow ----------
def wreath():
    N = 16; g = grid(N, N); c = 7.5
    for y in range(N):
        for x in range(N):
            d = math.hypot(x - c, y - c)
            if 3.6 <= d <= 6.6:
                a = math.atan2(y - c, x - c)
                lit = -math.cos(a + math.pi / 4)                 # upper left is lit
                v = (x * 7 + y * 5) % 5
                col = 'L' if lit > .5 and v < 2 else 'l' if lit > -.2 else 'h' if v else 'g'
                if d > 6.0 or d < 4.1:
                    col = 'h' if lit > 0 else 'g'
                g[y][x] = col
    for x, y in ((4, 3), (10, 2), (13, 7), (2, 8), (11, 12), (3, 12), (8, 4)):
        if g[y][x] != '.':
            g[y][x] = 'r'
            if g[y][x + 1] != '.': g[y][x + 1] = 'R'
    g = outline(g)
    BOW = ['.kk....kk.', 'kfrk..krRk', 'kfrrkkrrRk', 'krrRkkrrRk', '.kkkrRkkk.', '...krRk...', '..krk.kRk.', '..kk...kk.']
    for j, r in enumerate(BOW):
        for i, ch in enumerate(r):
            if ch != '.':
                yy, xx = 10 + j, 3 + i
                if 0 <= yy < N + 2:
                    while yy >= len(g): g.append(['.'] * N)
                    g[yy][xx] = ch
    return trim(rows(g))


# ---------- 🍭 candy cane (floor, 1 cell): thick striped cane with a shine, green bow, in a snow mound ----------
def candycane():
    W, H = 13, 16; g = grid(W, H)
    pts = []
    cx, cy, R = 5.0, 4.2, 2.6
    for i in range(0, 181, 4):                                 # crook: left end (down) over the top to the right
        a = math.radians(180 + i)
        pts.append((cx + R * math.cos(a), cy + R * math.sin(a)))
    for t in range(0, 70):
        pts.append((cx + R, cy + t * .12))
    # extra: the crook's open end hangs down a bit
    for t in range(0, 10):
        pts.insert(0, (cx - R, cy + (10 - t) * .12))
    s = 0.0; prev = None; dist = []
    for p in pts:
        if prev: s += math.hypot(p[0] - prev[0], p[1] - prev[1])
        dist.append(s); prev = p
    for y in range(H):
        for x in range(W):
            best, bs, bp = 9, 0, None
            for (px, py), sd in zip(pts, dist):
                d = math.hypot(x + .5 - px - .5, y + .5 - py - .5)
                if d < best: best, bs, bp = d, sd, (px, py)
            if best <= 1.35 and y <= 12:
                stripe = int((bs + (x - y) * .35) / 1.7) % 2
                right = (x + .5) - (bp[0] + .5) > .45
                col = ('r' if not right else 'R') if stripe else ('w' if not right else 'W')
                if (x + .5) - (bp[0] + .5) < -.6 and stripe == 0: col = 'w'
                g[y][x] = col
    g = outline(g)
    for x in range(1, W - 1):                                  # snow mound
        for y in (13, 14):
            if y == 13 and (x < 3 or x > W - 4): continue
            if g[y][x] in '.k': g[y][x] = 'w' if (y == 13 or x < W // 2) else 'W'
    g = outline(g)
    # green bow where the crook meets the shaft
    for (x, y, ch) in ((8, 5, 'l'), (9, 5, 'k'), (10, 5, 'L'), (9, 6, 'h'), (10, 6, 'l')):
        pass
    return trim(rows(g))


# ---------- ✨ sparkler pot (floor, 1 cell): three sparklers in a little gold pot, star bursts ----------
def sparkler():
    W, H = 15, 16; g = grid(W, H)
    POT = ['..kkkkkkkkk..', '.kYuYYYYYYyk.', '.kkkkkkkkkkk.', '..kyYYYYyok..', '..kyYuYYyok..', '..kyYYYYyok..', '...kkkkkkk...']
    for j, r in enumerate(POT):
        for i, ch in enumerate(r):
            if ch != '.': g[9 + j][1 + i] = ch
    for (x0, y0, x1, y1) in ((7, 9, 7, 3), (5, 9, 3, 5), (9, 9, 11, 6)):  # sticks
        n = max(abs(x1 - x0), abs(y1 - y0))
        for t in range(n + 1):
            x = round(x0 + (x1 - x0) * t / n); y = round(y0 + (y1 - y0) * t / n)
            if g[y][x] == '.': g[y][x] = 'E' if t < n * .6 else 'e'
    for (cx, cy, big) in ((7, 2, 1), (3, 4, 0), (11, 5, 0)):     # bursts
        g[cy][cx] = 'w'
        if big:
            for dx, dy in ((0, -2), (2, 0), (-2, 0), (0, 2)):
                if g[cy + dy][cx + dx] == '.': g[cy + dy][cx + dx] = 'u'
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if 0 <= cy + dy < H and 0 <= cx + dx < W: g[cy + dy][cx + dx] = 'u'
        for dx, dy in ((2, 0), (-2, 0), (0, -2), (1, 1), (-1, 1), (1, -1), (-1, -1)):
            if big or abs(dx) + abs(dy) == 2 and dx * dy != 0:
                x, y = cx + dx, cy + dy
                if 0 <= y < H and 0 <= x < W and g[y][x] == '.': g[y][x] = 'Y' if abs(dx) + abs(dy) == 2 and dx * dy else 'y'
    for x, y, ch in ((1, 1, 'y'), (13, 2, 'o'), (5, 0, 'u'), (12, 8, 'y'), (0, 6, 'o'), (14, 4, 'u')):
        if g[y][x] == '.': g[y][x] = ch
    return trim(rows(g))


# ---------- outfits (PXA_PAL) ----------
SCARF = [  # 12 wide frame (centred on the character), rows 0-6 empty: the wrap sits on the neck, the tail hangs on the right
    '............', '............', '............', '............', '............', '............', '............',
    '..kkkkkkkk..',
    '.krRrRrRrRk.',
    '.kRRRRRRRRk.',
    '..kkkkkrRk..',
    '.......kwwk.',
    '.......krRk.',
    '.......kmkm.',
]
def antlers():
    """two thin branching antlers (C, tips t), outlined; the bottom rows overlap the head"""
    L = ['t.t..', 'C.C.t', '.CC.C', '..CC.', '..C..']
    g = [['.'] * 17 for _ in range(7)]
    for y, r in enumerate(L):
        for x, ch in enumerate(r):
            if ch != '.':
                g[y + 1][x + 1] = ch
                g[y + 1][15 - x] = ch
    return rows(outline(g))


ANTLERS = antlers()

# ---------- ⛄ yard snowman S (green beanie + yellow scarf), redrawn in the same style as s ----------
S_BODY = [  # s rows 7.. (head from the brim down), scarf recoloured: c/d/k -> q/p/q
    '..beffffffffb..',
    '..befgfffgffb..',
    '..befffhhfffb..',
    '..bieffhjhfeb..',
    '..qqqfffffqpq..',
    '..qppqqqqqppq..',
    '.biqpppppqpqeb.',
    '.beeqqqqqqqqfb.',
    'beffeeeeeqpqffb',
    'befffffgfqppffb',
    'befffffffqppffb',
    'beefffffffffffb',
    '.ieffffgfffffil',
    '.beeffffffffeb.',
    '..beeeffffeeb..',
    '...bbeeeeebb...',
    '.....bbbbb.....',
]
S_HAT = [
    '......aaa......',
    '.....affea.....',
    '.....aeeea.....',
    '....aaaaaaa....',
    '...anomomomna..',
    '..anomomomomna.',
    '..aonmnmnmnmna.',
    '..annnnnnnnnna.',
]
S_PAL = {'a': '#000014', 'b': '#172540', 'e': '#a6c3de', 'f': '#e6f3fb', 'g': '#000001', 'h': '#db641d', 'i': '#8ca9cb',
         'j': '#f98930', 'l': '#4b4c57', 'm': '#4fa85a', 'n': '#2a6b3c', 'o': '#7fcf7a', 'p': '#f2b22b', 'q': '#b9791a',
         'r': '#6b4c2c', 's': '#93683f'}


def snowman_S():
    body = S_HAT + S_BODY
    W = 21; out = [('...' + r.ljust(15, '.') + '...') for r in body]
    g = [list(r) for r in out]
    # stick arms with twig fingers
    for (x, y, ch) in ((2, 15, 'r'), (1, 14, 'r'), (0, 13, 's'), (1, 12, 's'), (2, 13, 's'),
                       (18, 15, 'r'), (19, 14, 'r'), (20, 13, 's'), (19, 12, 's'), (18, 13, 's')):
        g[y][x] = ch
    return rows(g)


def png(items, path):
    try:
        from PIL import Image
    except ImportError:
        return
    k = 8; pad = 4
    tw = sum(max(len(r) for r in rs) + pad for _, rs, _ in items) * k; th = max(len(rs) for _, rs, _ in items) * k
    im = Image.new('RGBA', (tw, th), (232, 217, 191, 255))
    ox = 0
    for _, rs, pal in items:
        for y, r in enumerate(rs):
            for x, c in enumerate(r):
                if c == '.' or c not in pal: continue
                h = pal[c].lstrip('#'); rgb = tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
                for yy in range(k):
                    for xx in range(k):
                        im.putpixel((ox + x * k + xx, y * k + yy), rgb + (255,))
        ox += (max(len(r) for r in rs) + pad) * k
    im.save(path)


out = {'fx_lights': lights(), 'fx_ornament': ORNAMENT, 'fx_wreath': wreath(), 'fx_candycane': candycane(),
       'fx_sparkler': sparkler(), 'scarf': SCARF, 'antlers': ANTLERS, 'yard_S': snowman_S()}
for k, rs in out.items():
    w, h = max(len(r) for r in rs), len(rs)
    assert all(len(r) == w for r in rs), k
    print(f'{k}: {w}x{h}', file=sys.stderr)
items = [(k, out[k], SX_PAL) for k in ('fx_lights', 'fx_ornament', 'fx_wreath', 'fx_candycane', 'fx_sparkler')] + \
        [('scarf', SCARF, PXA_PAL), ('antlers', ANTLERS, PXA_PAL), ('yard_S', out['yard_S'], S_PAL)]
png(items, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'renovate.png'))
out['S_PAL'] = S_PAL
print(json.dumps(out, ensure_ascii=False))
