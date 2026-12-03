# plan_village.py — village tweak plan drawn over the real full-map capture (village-full.png, 48 px per tile, origin tile -3).
# House lots stay where they are (players' houses and gardens are saved by lot). Run: python _test/maps/plan_village.py
from PIL import Image, ImageDraw, ImageFont
import os
HERE = os.path.dirname(os.path.abspath(__file__))
FB = 'C:/Windows/Fonts/leelawdb.ttf'; FR = 'C:/Windows/Fonts/LeelawUI.ttf'
f15, f17, f24 = ImageFont.truetype(FB, 15), ImageFont.truetype(FB, 17), ImageFont.truetype(FB, 24)
fr = ImageFont.truetype(FR, 15)

base = Image.open(os.path.join(HERE, 'village-full.png')).convert('RGBA').resize((1248, 864))   # 16 px per tile
base = Image.alpha_composite(base, Image.new('RGBA', base.size, (255, 255, 255, 70)))
P = lambda tx, ty: ((tx + 3) * 16, (ty + 3) * 16)          # tile → px (tile centre = +8)
OY = 50
img = Image.new('RGBA', (1248 + 360, 864 + OY + 10), (250, 247, 240, 255)); img.paste(base, (0, OY))
ov = Image.new('RGBA', img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
def box(x0, y0, x1, y1, col, a=55, w=4, dash=False):
    d.rounded_rectangle([x0, y0 + OY, x1, y1 + OY], 14, fill=col + (a,), outline=col + (230,), width=w)
def tag(x, y, t, col=(40, 30, 20), bg=(255, 255, 255, 230), f=None):
    f = f or f15; tw = d.textlength(t, font=f)
    d.rounded_rectangle([x - tw / 2 - 7, y + OY - 2, x + tw / 2 + 7, y + OY + 22], 6, fill=bg, outline=(60, 50, 40, 200), width=1)
    d.text((x - tw / 2, y + OY), t, font=f, fill=col)
def num(x, y, n, col=(200, 60, 40)):
    d.ellipse([x - 14, y + OY - 14, x + 14, y + OY + 14], fill=col + (255,), outline=(255, 255, 255, 255), width=3)
    tw = d.textlength(str(n), font=f17); d.text((x - tw / 2, y + OY - 12), str(n), font=f17, fill=(255, 255, 255))

# zones (tints)
box(58, 40, 400, 505, (120, 90, 200))          # residential west
box(828, 60, 1242, 232, (230, 140, 40))         # market NE
box(1000, 255, 1242, 592, (40, 140, 220))       # pond park + game hall E
box(60, 608, 1190, 772, (90, 170, 60))          # farm S
box(412, 222, 598, 418, (220, 60, 60), 70, 6)   # the plaza
# 1 main street: the top road, gate → plaza → market, 3 tiles, cobblestone + lamps
y = P(0, 10)[1] + OY
d.line([(14, y), (1240, y)], fill=(240, 190, 40, 235), width=14)
for x in range(60, 1240, 96): d.ellipse([x - 6, y - 22, x + 6, y - 10], fill=(255, 230, 120, 255), outline=(120, 80, 20, 255), width=2)
# 2 spawn moves: office door → fountain
a, b = (150, 182 + OY), (505, 300 + OY)
d.line([a, b], fill=(220, 40, 40, 255), width=5); d.polygon([(b[0], b[1]), (b[0] - 22, b[1] - 4), (b[0] - 10, b[1] - 20)], fill=(220, 40, 40, 255))
d.ellipse([a[0] - 9, a[1] - 9, a[0] + 9, a[1] + 9], outline=(220, 40, 40, 255), width=4)
d.regular_polygon((b[0], b[1] + 4, 13), 5, fill=(255, 220, 40, 255), outline=(150, 90, 0, 255))
# 3 forest gate: bigger arch + signpost in the plaza pointing west
d.rounded_rectangle([4, 150 + OY, 44, 232 + OY], 8, outline=(30, 120, 40, 255), width=5)
d.line([(412, 238 + OY), (60, 238 + OY)], fill=(30, 120, 40, 220), width=4)
d.polygon([(52, 238 + OY), (70, 228 + OY), (70, 248 + OY)], fill=(30, 120, 40, 255))
# 4 thick tree band → park strip with gaps, benches, short diagonal walks
for x0, x1 in [(62, 400), (412, 598), (608, 830)]:
    d.rectangle([x0, 505 + OY, x1, 562 + OY], fill=(60, 160, 90, 60), outline=(30, 120, 60, 230), width=3)
    for gx in range(x0 + 50, x1 - 20, 110): d.line([(gx, 508 + OY), (gx + 40, 560 + OY)], fill=(196, 150, 90, 255), width=6)
# 5 two rows of pines at the bottom → one row, room kept for later
d.rectangle([60, 772 + OY, 1190, 818 + OY], fill=(120, 120, 120, 50), outline=(110, 110, 110, 220), width=3)
# 6 side roads: narrower dirt lanes (marked on a few)
for p in [(400, 300), (600, 470), (825, 330), (300, 420), (700, 600)]:
    d.line([(p[0] - 12, p[1] + OY - 12), (p[0] + 12, p[1] + OY + 12)], fill=(130, 90, 50, 255), width=4)
    d.line([(p[0] - 12, p[1] + OY + 12), (p[0] + 12, p[1] + OY - 12)], fill=(130, 90, 50, 255), width=4)
img = Image.alpha_composite(img, ov); ov = Image.new('RGBA', img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)

num(230, 196, 1); num(330, 262, 2); num(24, 120, 3); num(230, 534, 4); num(640, 795, 5); num(700, 640, 6)
tag(505, 340, 'ลานกลาง = จุดเกิดใหม่', (180, 30, 30))
tag(230, 70, 'ย่านบ้าน (แปลงบ้านไม่ขยับ)', (90, 60, 170))
tag(1035, 238, 'ย่านตลาด', (170, 90, 10))
tag(1120, 438, 'บึง + ตึกเกม', (20, 100, 170))
tag(620, 690, 'ไร่ + ฟาร์มรวม', (50, 120, 30))
tag(150, 160, 'จุดเกิดเดิม', (180, 30, 30))
img = Image.alpha_composite(img, ov); d = ImageDraw.Draw(img)

d.text((10, 10), 'ผังปรับหมู่บ้าน · บนภาพแผนที่จริง · ไม่ขยับแปลงบ้าน', font=f24, fill=(40, 30, 20))
LX, LY = 1268, OY
for n, head, lines in [
    (1, 'ถนนหลักเส้นเดียว', ['ถนนบนสุด ประตูป่า > ลาน > ตลาด', 'กว้าง 3 ช่อง ปูหิน มีไฟทาง']),
    (2, 'ย้ายจุดเกิดมาที่ลานกลาง', ['จากหน้าตึกออฟฟิศ มาที่น้ำพุ', 'ทุกย่านห่างไม่เกิน ~25 ช่อง']),
    (3, 'ประตูป่าเห็นชัด', ['ซุ้มใหญ่ขึ้น + ป้ายในลาน', 'ชี้ไปทางตะวันตก']),
    (4, 'แนวต้นไม้ทึบ > สวน', ['เปิดช่อง ม้านั่ง ทางเดินทแยง', 'เดินลัดจากแถวบ้านลงไร่ได้']),
    (5, 'สนสองแถว > แถวเดียว', ['เก็บพื้นที่ไว้ใช้ทีหลัง']),
    (6, 'ถนนรองแคบลง', ['เป็นทางดินกว้าง 2 ช่อง', 'ให้ถนนหลักเด่นขึ้น'])]:
    d.ellipse([LX, LY, LX + 26, LY + 26], fill=(200, 60, 40), outline=(255, 255, 255), width=2)
    tw = d.textlength(str(n), font=f15); d.text((LX + 13 - tw / 2, LY + 3), str(n), font=f15, fill=(255, 255, 255))
    d.text((LX + 36, LY + 2), head, font=f17, fill=(40, 30, 20)); LY += 30
    for t in lines: d.text((LX + 36, LY), t, font=fr, fill=(70, 60, 50)); LY += 21
    LY += 12
LY += 6
for t in ['ไม่เปลี่ยน:', '· แปลงบ้านและแปลงว่างทุกแปลง', '· ตึกออฟฟิศ ร้าน บึง ฟาร์ม', '· บ้าน สวน การย้ายบ้านของผู้เล่น']:
    d.text((LX, LY), t, font=f15 if t.endswith(':') else fr, fill=(40, 30, 20)); LY += 22
img.convert('RGB').save(os.path.join(HERE, 'village-plan.png'))
print('ok')
