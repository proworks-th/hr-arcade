# asset_swap.py — side-by-side: what the forest draws by hand now vs tiles we already own (Kenney CC0 + Maeve).
# Run from the repo root: python _test/maps/asset_swap.py → _test/maps/asset-swap.png
from PIL import Image, ImageDraw, ImageFont
A = 'assets/village/'
F = ImageFont.truetype('C:/Windows/Fonts/leelawdb.ttf', 18); f = ImageFont.truetype('C:/Windows/Fonts/LeelawUI.ttf', 15)
sh = {k: Image.open(A + v).convert('RGBA') for k, v in {'town': 'tinytown.png', 'farm': 'tinyfarm.png', 'dun': 'kenney-dungeon.png',
                                                         'bat': 'kenney-battle.png', 'mae': 'maeve-atlas.png'}.items()}
icons = Image.open('assets/pixel/fx-icons.png').convert('RGBA')
IDS = ['hed', 'toey', 'takrai', 'nor', 'dok', 'khon', 'nest', 'wood', 'nil', 'tub', 'tap', 'chon', 'duk', 'bu', 'kung', 'krai', 'suea', 'axe', 'rod', 'tree', 'zz', 'lock', 'pick', 'home', 'book', 'basket']
def tile(s, i, w=1, h=1, dx=0):
    im = sh[s]; c = im.width // 16; x, y = (i % c) * 16 + dx, (i // c) * 16; return im.crop((x, y, x + 16 * w, y + 16 * h))
def ic(n): i = IDS.index(n); return icons.crop(((i % 16) * 16, (i // 16) * 16, (i % 16) * 16 + 16, (i // 16) * 16 + 16))
fs = Image.open('_test/maps/forest-v2-full.png').convert('RGBA')
def fcrop(lx, ly, w, h): return fs.crop(((lx + 1) * 48, (ly + 1) * 48, (lx + 1 + w) * 48, (ly + 1 + h) * 48)).resize((w * 16, h * 16), Image.NEAREST)
rows = [
    ('ปากเหมือง / หน้าผา', fcrop(36, 12, 9, 5), [tile('town', 111, 2, 2), tile('dun', 9, 3, 2)], 'ซุ้มหิน Tiny Town / ประตูหิน Tiny Dungeon'),
    ('เชือกกั้นสะพาน', fcrop(27, 6, 6, 2), [tile('mae', 224, 3, 1), tile('town', 80, 3, 1)], 'รั้ว Maeve (แบบในหมู่บ้าน) / รั้ว Tiny Town'),
    ('ม้านั่งท่อนไม้', None, [tile('town', 106), tile('mae', 190, 1, 1, 8)], 'ท่อนไม้ Tiny Town / ตอไม้ Maeve'),
    ('เห็ดใต้ดงร่มไม้', None, [tile('town', 29)], 'เห็ดแดง Tiny Town'),
    ('หญ้าสูงริมน้ำ', None, [tile('farm', 64), tile('farm', 80)], 'ต้นอ่อน / ใบ Tiny Farm'),
    ('ไอคอน: ขวาน ไม้ อีเต้อ', None, [ic('axe'), ic('wood'), ic('pick'), None, tile('farm', 87), tile('town', 106), tile('town', 115)], 'ซ้าย = วาดเอง · ขวา = asset'),
    ('ไอคอน: เห็ด ดอกไม้ ต้นไม้ ล็อก', None, [ic('hed'), ic('dok'), ic('tree'), ic('lock'), None, tile('town', 29), tile('farm', 83), tile('town', 28), tile('bat', 193)], 'ซ้าย = วาดเอง · ขวา = asset'),
    ('ไม่มีใน asset (คงไว้)', None, [ic('nil'), ic('chon'), ic('rod'), ic('nest'), ic('zz'), ic('book')], 'ปลา 9 ชนิด คันเบ็ด รังนก zz สมุด · ไผ่ กองไฟ ใบบัว'),
]
K = 3; W = 1150
hs = [max(100, 16 * K * ((r[1].height // 16) if r[1] else 1) + 24) for r in rows]
img = Image.new('RGBA', (W, 90 + sum(hs)), (250, 247, 240, 255)); d = ImageDraw.Draw(img)
d.text((14, 12), 'ของที่วาดเองในป่า  >  ของที่มีอยู่แล้วใน asset (ขยาย 3 เท่า)', font=F, fill=(40, 30, 20))
d.text((300, 50), 'ตอนนี้ (วาดเอง)', font=f, fill=(120, 60, 40)); d.text((640, 50), 'จาก asset', font=f, fill=(40, 110, 40))
y = 80
for (name, cur, alts, note), h in zip(rows, hs):
    d.text((14, y + 8), name, font=F, fill=(40, 30, 20)); d.text((14, y + 36), note, font=f, fill=(110, 100, 90))
    x = 300
    if cur: img.alpha_composite(cur.resize((cur.width * K, cur.height * K), Image.NEAREST), (x, y)); x = 640
    for a in alts:
        if a is None: d.text((x + 6, y + 12), '>', font=F, fill=(40, 30, 20)); x += 40; continue
        a2 = a.resize((a.width * K, a.height * K), Image.NEAREST); bg = Image.new('RGBA', a2.size, (120, 178, 92, 255)); bg.alpha_composite(a2); img.alpha_composite(bg, (x, y)); x += a2.width + 14
    y += h; d.line([14, y - 8, W - 14, y - 8], fill=(220, 210, 195))
img.convert('RGB').save('_test/maps/asset-swap.png'); print('ok')
