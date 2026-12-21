# Festival art (Christmas + New Year, Dec 2026): hand-drawn pixel grids in the game's own formats.
# Run: python _test/festival-art/build.py  -> writes festival-art.js (paste-ready data) + preview.png
import json, math, os, re
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
def pal_from(path, name):
    src = open(os.path.join(REPO, path), encoding='utf-8').read()
    body = re.search(name + r"\s*=\s*\{(.*?)\};", src, re.S).group(1)
    return dict(re.findall(r"(\w): '(#[0-9a-f]{6})'", body))
SX_PAL = pal_from('season-art.js', 'SX_PAL')      # room/lot decorations
PXA_PAL = pal_from('solo-games.js', 'PXA_PAL')    # accessories on characters and pets

def check(name, rows):
    w = {len(r) for r in rows}
    assert len(w) == 1, f'{name}: uneven rows {sorted(w)}'
    return rows

# ---------- decorations (SX format: [Thai name, kind f=floor w=wall, rows]) ----------
SX = {}
SX['fx_lights'] = ['💡 ไฟประดับบ้าน', 'w', [
    'kk....................kk',
    '..kk................kk..',
    '...Kkkk..........kkkK...',
    '..fr...kkkkkkkkkk..qp...',
    '..rr....K...K...K..pp...',
    '.......uY..ic..Ll.......',
    '.......YY..cc..ll.......']]
SX['fx_wreath'] = ['🎀 พวงหรีดคริสต์มาส', 'w', [
    '....kkkk....',
    '..kkhlLhkk..',
    '.khlLrhlgGk.',
    '.klhkkkkhgk.',
    'khLk....kgGk',
    'klhk....khgk',
    'khlk....klGk',
    'kgrk....kgGk',
    '.krrkkkkrrk.',
    '.kRrrfrrrRk.',
    '..kkRrRrkk..',
    '....kkkk....']]
SX['fx_ornament'] = ['🔴 ลูกบอลประดับ', 'w', [
    '...kk...',
    '...kK...',
    '..kyyk..',
    '.kffrrk.',
    'kfwfrrRk',
    'kffrrrRk',
    'krrrrRRk',
    'krRrrRRk',
    '.kRRRRk.',
    '..kkkk..']]
cane = ['..kkkkk..', '.kwrrwwk.', 'kwrkkkrrk', 'krwk.kwrk', 'kkkk.krwk']
for i in range(9):
    cane.append('.....k' + ('wr' if i % 2 else 'rw') + 'k')
cane += ['.....kkkk', '....zzzzz']
SX['fx_candycane'] = ['🍭 ไม้เท้าลูกกวาด', 'f', cane]
SX['fx_sparkler'] = ['✨ ไฟเย็น', 'f', [
    '.u.y.u.',
    '..uYu..',
    'yuYwYuy',
    '..uYu..',
    '.u.y.u.',
    '...k...',
    '...e...',
    '...e...',
    '...e...',
    '...E...',
    '...E...',
    '...b...',
    '...b...',
    '...B...']]

# plaza tree in 4 stages: 0 plain, 1 + lights, 2 + snow, 3 + star
def plaza_tree(stage):
    W, tiers = 29, [(4, 2, 7), (11, 3, 10), (18, 4, 13)]   # (first row, top half-width, bottom half-width) per tier
    H, cx = 38, 14
    g = [['.'] * W for _ in range(H)]
    bot = 0
    for t, (y0, w0, w1) in enumerate(tiers):
        n = 8 if t < 2 else 10
        for i in range(n):
            y = y0 + i; hw = round(w0 + (w1 - w0) * i / (n - 1))
            for x in range(cx - hw, cx + hw + 1):
                rel = (x - (cx - hw)) / max(1, 2 * hw)
                c = 'L' if rel < .2 else 'l' if rel < .45 else 'h' if rel < .75 else 'g'
                if i == n - 1: c = 'G' if (x + t) % 3 else 'g'
                g[y][x] = c
            g[y][cx - hw - 1] = 'k'; g[y][cx + hw + 1] = 'k'
        bot = y0 + n
        for x in range(cx - w1 - 1, cx + w1 + 2):
            if g[bot][x] == '.': g[bot][x] = 'k'
    for y in range(4):           # tip
        for x in range(cx - 1, cx + 2): g[y + 1][x] = 'k' if x != cx or y == 0 else 'l'
    for y in range(bot + 1, bot + 4):
        g[y][cx - 2] = 'k'; g[y][cx + 2] = 'k'
        for x in range(cx - 1, cx + 2): g[y][x] = 'B' if x == cx + 1 else 'b'
    for x in range(cx - 4, cx + 5): g[bot + 4][x] = 'k'
    for x in range(cx - 7, cx + 8): g[bot + 5][x] = 'z'
    for y in range(H): # top of tiers: outline above
        pass
    # top outline of each tier
    for (y0, w0, _) in tiers:
        for x in range(cx - w0 - 1, cx + w0 + 2):
            if g[y0 - 1][x] == '.': g[y0 - 1][x] = 'k'
    if stage >= 1:   # lights: garlands of bulbs dipping across each tier
        cols = 'rYcpY'
        for t, (y0, w0, w1) in enumerate(tiers):
            n = 8 if t < 2 else 10
            for j, x in enumerate(range(cx - w1 + 1, cx + w1, 3)):
                y = y0 + n - 3 - (1 if j % 2 else 0)
                if g[y][x] in 'Llhg': g[y][x] = cols[(j + t) % len(cols)]
            for j, x in enumerate(range(cx - w0 - 2, cx + w0 + 3, 3)):
                y = y0 + 3
                if 0 <= x < W and g[y][x] in 'Llhg': g[y][x] = cols[(j + t + 2) % len(cols)]
    if stage >= 2:   # snow on the shoulders of each tier + drifts at the base
        for t, (y0, w0, w1) in enumerate(tiers):
            n = 8 if t < 2 else 10
            for i in range(n - 1):
                y = y0 + i; hw = round(w0 + (w1 - w0) * i / (n - 1))
                for x in (cx - hw, cx - hw + 1):
                    if g[y][x] in 'Llhg': g[y][x] = 'w'
                if i < 2:
                    for x in range(cx - hw, cx + hw + 1):
                        if g[y][x] in 'Llhg': g[y][x] = 'w' if x < cx + hw - 1 else 'W'
        for x in range(cx - 7, cx + 8): g[bot + 5][x] = 'W' if abs(x - cx) > 5 else 'w'
    if stage >= 3:   # gold star
        star = ['..k..', '.kYk.', 'kYuYk', '.kYk.', 'k.k.k']
        star = ['...k...', '..kYk..', 'kkYuYkk', '.kYuYk.', '.kYkYk.', 'kk...kk']
        g2 = [['.'] * W for _ in range(6)] + g
        for r, row in enumerate(star):
            for c, ch in enumerate(row):
                if ch != '.': g2[r][cx - 3 + c] = ch
        g = g2
    else:
        g = [['.'] * W for _ in range(6)] + g
    return [''.join(r) for r in g]
for s, nm in enumerate(['ต้นไม้ (ยังไม่ประดับ)', '+ ไฟ', '+ หิมะ', '+ ดาว']):
    SX[f'fx_plaza{s}'] = [f'🎄 ต้นไม้ลานกลาง {nm}', 'f', plaza_tree(s)]

# countdown stage with a "2027" banner (3x5 digits)
DIG = {'0': ['YYY', 'Y.Y', 'Y.Y', 'Y.Y', 'YYY'], '2': ['YYY', '..Y', 'YYY', 'Y..', 'YYY'], '7': ['YYY', '..Y', '.Y.', '.Y.', '.Y.']}
def stage():
    W, H = 40, 24
    g = [['.'] * W for _ in range(H)]
    for y in range(0, 11):           # back panel (navy curtain) with banner
        for x in range(4, W - 4): g[y][x] = 'C' if (x // 3) % 2 else 'K'
        g[y][3] = g[y][W - 4] = 'k'
    for x in range(3, W - 3): g[0][x] = 'k'
    for y in range(2, 9):            # banner
        for x in range(9, W - 9): g[y][x] = 'R' if y in (2, 8) else 'r'
        g[y][8] = g[y][W - 9] = 'k'
    for i, d in enumerate('2027'):
        for r, row in enumerate(DIG[d]):
            for c, ch in enumerate(row):
                if ch != '.': g[3 + r][12 + i * 4 + c] = 'Y' if r < 3 else 'y'
    for x in range(4, W - 4, 4): g[10][x] = 'u'   # footlights
    for y in range(11, 18):          # deck
        for x in range(1, W - 1):
            g[y][x] = 'n' if y == 11 else ('B' if y == 17 else ('b' if (x + (y // 2) * 5) % 9 else 'B'))
        g[y][0] = g[y][W - 1] = 'k'
    for x in range(0, W): g[18][x] = 'k'
    for y in range(19, 22):
        for x in (2, 3, W - 4, W - 3, W // 2 - 1, W // 2): g[y][x] = 'k' if x in (2, W - 3, W // 2 - 1) else 'B'
    for x in range(1, W - 1): g[22][x] = 'z'
    for y in range(11, 18):          # bunting at the deck edge
        pass
    for x in range(2, W - 2, 3): g[12][x] = 'rYlc'[x % 4] if g[12][x] != 'k' else 'k'
    return [''.join(r) for r in g[:23]]
SX['fx_stage'] = ['🎆 เวทีนับถอยหลัง', 'f', stage()]

# fireworks burst, 4 frames, 15x15 (recolour 'r'/'f' at runtime for other colours)
def burst(f):
    N = 15; c = 7; g = [['.'] * N for _ in range(N)]
    if f == 0:
        for dx, dy in [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]: g[c + dy][c + dx] = 'w' if dx == dy == 0 else 'u'
    else:
        R = [0, 3, 5.5, 7][f]
        for a in range(16):
            ang = a * math.pi / 8
            for k in range(3 if f < 3 else 1):
                r = R - k * 1.2
                if r <= 0: continue
                x = round(c + r * math.cos(ang)); y = round(c + r * math.sin(ang))
                if 0 <= x < N and 0 <= y < N:
                    g[y][x] = ('w' if k == 0 else 'f' if k == 1 else 'r') if f == 1 else ('f' if k == 0 else 'r' if k == 1 else 'R')
                    if f == 3: g[y][x] = 'R' if a % 2 else 'f'
        if f == 1: g[c][c] = 'u'
    return [''.join(r) for r in g]
FX_BURST = [burst(i) for i in range(4)]

# ---------- wearables (ACC format, PXA_PAL: [slot, Thai name, unlock level (0 = shop/event), rows, overlap]) ----------
ACC = {
    'antlers': ['h', 'เขากวางเรนเดียร์', 0, [
        '.k.k....k.k.',
        'kCkCk..kCkCk',
        '.kCCk..kCCk.',
        '..kCk..kCk..',
        '..kkk..kkk..'], 2],
    'earmuff': ['h', 'ที่ปิดหูกันหนาว', 0, [
        '...kkkkkkkk...',
        '..kSssssssSk..',
        '.kS........Sk.',
        '.kS........Sk.',
        'kprk......kprk',
        'krrk......krRk',
        'krRk......krRk',
        '.kk........kk.'], 11],
    'scarf': ['f', 'ผ้าพันคอ', 0, [
        '............',
        '............',
        '............',
        '............',
        '............',
        '............',
        '............',
        '.kkkkkkkkkk.',
        'krrwrrwrrwrk',
        'kRRRRRRRRRRk',
        '.kkkkkkkkrwk',
        '........krRk',
        '........kwRk',
        '........kkkk'], 0],
}
# pet costumes: drawn centred on the pet's head point (hx, bottom row at hy)
PET = {
    'pet_santa': ['🎅 หมวกซานต้าสัตว์เลี้ยง', [
        '....kk.',
        '...kRwk',
        '..krRk.',
        '.krrrk.',
        'kwwwwwk',
        '.kkkkk.']],
    'pet_antlers': ['🦌 เขากวางสัตว์เลี้ยง', [
        'k.k...k.k',
        'kCk...kCk',
        '.kCk.kCk.',
        '..kk.kk..']],
}

for n, v in SX.items(): check(n, v[2])
for n, v in ACC.items(): check(n, v[3])
for n, v in PET.items(): check(n, v[1])
for i, f in enumerate(FX_BURST): check(f'burst{i}', f)

# ---------- JS out ----------
def js(o): return json.dumps(o, ensure_ascii=False).replace('"', "'")
with open(os.path.join(HERE, 'festival-art.js'), 'w', encoding='utf-8') as fh:
    fh.write('// Festival art (Dec 2026), generated by _test/festival-art/build.py — draft, not wired into the game yet.\n')
    fh.write('// FX: decorations in SX format (SX_PAL). FX_ACC: wearables in ACC format (PXA_PAL). FX_PET: pet costumes (PXA_PAL),\n')
    fh.write('// drawn centred on the pet head point with the last row at hy. FX_BURST: 4 firework frames (SX_PAL, recolour r/f/R).\n')
    fh.write('const FX = {\n' + ''.join(f'  {k}: {js(v)},\n' for k, v in SX.items()) + '};\n')
    fh.write('const FX_ACC = {\n' + ''.join(f'  {k}: {js(v)},\n' for k, v in ACC.items()) + '};\n')
    fh.write('const FX_PET = {\n' + ''.join(f'  {k}: {js(v)},\n' for k, v in PET.items()) + '};\n')
    fh.write('const FX_BURST = ' + js(FX_BURST) + ';\n')

# ---------- preview ----------
def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
def paint(rows, pal):
    im = Image.new('RGBA', (len(rows[0]), len(rows)), (0, 0, 0, 0))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in pal: im.putpixel((x, y), rgb(pal[ch]))
    return im
S, pad = 6, 18
tiles = []
for k, v in SX.items(): tiles.append((k, paint(v[2], SX_PAL)))
for i, f in enumerate(FX_BURST): tiles.append((f'burst{i}', paint(f, SX_PAL)))
# characters with accessories (adam, idle, facing down = frame 18; HEAD_TOP adam = 9)
sheet = Image.open(os.path.join(REPO, 'assets/mi/chars/adam_idle_anim.png')).convert('RGBA')
for k, v in ACC.items():
    fr = sheet.crop((18 * 16, 0, 19 * 16, 32))
    c = Image.new('RGBA', (24, 36), (0, 0, 0, 0)); c.paste(fr, (4, 4), fr)
    rows = v[3]; top = 9; w = len(rows[0])
    y = (top + 6) if v[0] == 'f' else (top - len(rows) + v[4])
    a = paint(rows, PXA_PAL); c.alpha_composite(a, (4 + 8 - w // 2, 4 + y))
    tiles.append(('on adam: ' + k, c))
for k, v in PET.items():
    for pt, file, hx, hy in (('cat', 'elthen_cat.png', 19, 20), ('dog', 'hra_dog.png', 20, 19)):
        fr = Image.open(os.path.join(REPO, 'assets/pixel', file)).convert('RGBA').crop((0, 0, 32, 32))
        c = Image.new('RGBA', (32, 36), (0, 0, 0, 0)); c.paste(fr, (0, 4), fr)
        rows = v[1]; a = paint(rows, PXA_PAL)
        c.alpha_composite(a, (hx - len(rows[0]) // 2, 4 + hy - len(rows) + 1))
        tiles.append((f'{pt}: {k}', c))
cols, x, y, rowh, lines = 1500, pad, 0, 0, [[]]
for n, im in tiles:
    w, h = im.width * S, im.height * S
    if x + w + pad > cols: lines.append([]); x = pad
    lines[-1].append((n, im)); x += w + pad
H = sum(max(im.height * S for _, im in L) + 34 for L in lines) + pad
out = Image.new('RGB', (cols, H), (86, 141, 97)); d = ImageDraw.Draw(out); y = pad
for L in lines:
    rh = max(im.height * S for _, im in L); x = pad
    for n, im in L:
        big = im.resize((im.width * S, im.height * S), Image.NEAREST)
        out.paste(big, (x, y + 14 + rh - big.height), big); d.text((x, y), n, fill=(15, 15, 25)); x += big.width + pad
    y += rh + 34
out.save(os.path.join(HERE, 'preview.png'))
print('ok', len(SX), 'decor,', len(ACC), 'wearables,', len(PET), 'pet costumes, 4 burst frames')
