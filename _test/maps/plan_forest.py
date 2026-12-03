# plan_forest.py — draws the forest plan FROM _test/forest_layout.py (the same data the engine builds the map from), so
# the picture and the game cannot drift. Trees are placed by engine rules and are not drawn here.
# (The first hand-drawn draft is kept as forest-plan-draft.png.)
# Run from the repo root: python _test/maps/plan_forest.py  → _test/maps/forest-plan.png
import os, sys
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
from forest_layout import LAYOUT, compile_layout, MINE_W, MINE_H

L = compile_layout(); W, H, S = L['w'], L['h'], 20
FB, FR = 'C:/Windows/Fonts/leelawdb.ttf', 'C:/Windows/Fonts/LeelawUI.ttf'
f12, f14, f16, f22 = (ImageFont.truetype(FB, n) for n in (12, 14, 16, 22)); fr = ImageFont.truetype(FR, 14)
GC = {0: (200, 162, 112), 1: (120, 178, 92), 3: (128, 124, 120), 6: (74, 150, 214), 7: (140, 96, 56)}
ZC = {'bamboo': (150, 205, 80), 'flowers': (236, 214, 110), 'grove': (80, 128, 72)}

g = [[1] * W for _ in range(H)]
for x0, y0, x1, y1, v, bl in L['ground']:
    for y in range(max(0, y0), min(H - 1, y1) + 1):
        for x in range(max(0, x0), min(W - 1, x1) + 1): g[y][x] = v
for s in L['spots']:
    if g[s['y']][s['x']] == 6: g[s['y']][s['x']] = 0

img = Image.new('RGB', (W * S + 330, H * S + 70), (250, 247, 240)); d = ImageDraw.Draw(img); OX, OY = 10, 54
cx = lambda x: OX + x * S + S // 2; cy = lambda y: OY + y * S + S // 2
for y in range(H):
    for x in range(W):
        c = GC.get(g[y][x], (200, 0, 200))
        if g[y][x] == 1:
            z = next((z for z in L['zones'] if z['box'][0] <= x <= z['box'][2] and z['box'][1] <= y <= z['box'][3]), None)
            if z: c = ZC.get(z['look'], c)
        d.rectangle([OX + x * S, OY + y * S, OX + x * S + S - 1, OY + y * S + S - 1], fill=c)
grid = Image.new('RGBA', img.size, (0, 0, 0, 0)); gd = ImageDraw.Draw(grid)
for i in range(W + 1): gd.line([OX + i * S, OY, OX + i * S, OY + H * S], fill=(0, 0, 0, 70 if i % 5 == 0 else 22))
for j in range(H + 1): gd.line([OX, OY + j * S, OX + W * S, OY + j * S], fill=(0, 0, 0, 70 if j % 5 == 0 else 22))
img = Image.alpha_composite(img.convert('RGBA'), grid); d = ImageDraw.Draw(img)
for i in range(0, W, 5): d.text((OX + i * S + 2, OY - 16), str(i), font=f12, fill=(90, 90, 90))
for j in range(0, H, 5): d.text((OX + W * S + 4, OY + j * S + 2), str(j), font=f12, fill=(90, 90, 90))

def tag(x, y, t, col=(40, 30, 20), bg=(255, 255, 255, 220)):
    tw = d.textlength(t, font=f14); px, py = cx(x) - tw / 2, cy(y) - 10
    d.rounded_rectangle([px - 5, py - 1, px + tw + 5, py + 19], 5, fill=bg); d.text((px, py), t, font=f14, fill=col)
m = L['mine']
d.rectangle([OX + m['x'] * S, OY + m['y'] * S, OX + (m['x'] + MINE_W) * S - 1, OY + (m['y'] + MINE_H) * S - 1], outline=(60, 50, 60), width=3)
d.rectangle([OX + (m['x'] + 4) * S - 4, OY + (m['y'] + 2) * S, OX + (m['x'] + 6) * S + 4, OY + (m['y'] + 4) * S - 1], fill=(40, 34, 48))
fx, fy = L['camp']['fire']; d.ellipse([cx(fx) - 9, cy(fy) - 9, cx(fx) + 9, cy(fy) + 9], fill=(240, 120, 40), outline=(120, 50, 10), width=2)
for x, y in L['camp']['seats']: d.rectangle([OX + x * S + 2, OY + y * S + 6, OX + x * S + S - 2, OY + y * S + 14], fill=(157, 106, 63))
for x, y, n in L['ropes']: d.line([OX + x * S, cy(y), OX + (x + n) * S, cy(y)], fill=(192, 57, 43), width=4)
d.polygon([(cx(L['door']), OY + H * S + 14), (cx(L['door']) - 10, OY + H * S + 2), (cx(L['door']) + 10, OY + H * S + 2)], fill=(200, 60, 40))
FD = {'up': (0, -1), 'down': (0, 1), 'left': (-1, 0), 'right': (1, 0)}
for s in L['spots']:
    dx, dy = FD[s['face']]
    for r in (5, 9): d.ellipse([cx(s['x'] + dx) - r, cy(s['y'] + dy) - r * .6, cx(s['x'] + dx) + r, cy(s['y'] + dy) + r * .6], outline=(255, 255, 255), width=2)
    d.ellipse([cx(s['x']) - 6, cy(s['y']) - 6, cx(s['x']) + 6, cy(s['y']) + 6], fill=(20, 70, 170) if s['kind'] == 'deep' else (60, 140, 230), outline=(40, 30, 20), width=2)
for x, y in L['closed']: d.text((cx(x) - 4, cy(y) - 11), '×', font=f16, fill=(192, 57, 43))
for z in L['zones']:
    nm = next(q['name'] for q in LAYOUT['zones'] if q['id'] == z['id']); bx = z['box']
    tag((bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2, nm)
tag(fx, fy + 2.2, 'แคมป์ + กองไฟ'); tag(m['x'] + 4.5, m['y'] - 1, 'ปากเหมือง (ปิด)', (255, 255, 255), (60, 50, 60, 220))
tag(L['door'], H - 2.4, 'ทางเข้า (ไปหมู่บ้าน)')
d.text((OX, 10), f'ผังป่า · สร้างจาก _test/forest_layout.py ชุดเดียวกับเกม · {W} × {H} ช่อง', font=f22, fill=(40, 30, 20))
LX, LY = OX + W * S + 40, OY
d.text((LX, LY), 'สัญลักษณ์', font=f16, fill=(40, 30, 20)); LY += 28
for c, t in [(GC[0], 'ทางเดิน / ลาน'), (GC[6], 'น้ำ (เดินไม่ได้)'), (GC[7], 'ท่าน้ำ / สะพาน'), (GC[3], 'หน้าผาเหมือง'), (ZC['bamboo'], 'ดงไผ่'),
             (ZC['flowers'], 'ทุ่งดอกไม้'), (ZC['grove'], 'ดงร่มไม้ (ตัดไม้)'), (GC[1], 'หญ้า (ต้นไม้วางตามกฎ engine)')]:
    d.rectangle([LX, LY + 2, LX + 18, LY + 18], fill=c, outline=(60, 60, 60)); d.text((LX + 26, LY), t, font=fr, fill=(40, 30, 20)); LY += 24
LY += 8
for col, t in [((60, 140, 230), 'จุดตกปลา + น้ำกระเพื่อม'), ((20, 70, 170), 'จุดตกปลาน้ำลึก')]:
    d.ellipse([LX + 3, LY + 4, LX + 15, LY + 16], fill=col, outline=(40, 30, 20), width=2); d.text((LX + 26, LY), t, font=fr, fill=(40, 30, 20)); LY += 24
d.line([LX, LY + 10, LX + 18, LY + 10], fill=(192, 57, 43), width=4); d.text((LX + 26, LY), 'เชือกกั้น (ฝั่งเหนือยังปิด)', font=fr, fill=(40, 30, 20)); LY += 24
d.text((LX + 4, LY - 2), '×', font=f16, fill=(192, 57, 43)); d.text((LX + 26, LY), 'ต้องเดินไปไม่ถึง (ตัวตรวจเช็ก)', font=fr, fill=(40, 30, 20))
img.convert('RGB').save(os.path.join(HERE, 'forest-plan.png')); print('ok')
