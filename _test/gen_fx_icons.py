# Forest pixel icons (3 Dec 2026): original 16x16 sprites drawn here as text grids -> assets/pixel/fx-icons.png.
# Replaces emoji for forest items in the world (finds on the ground, tags, fish book, bag). Owner picked "pixel icons in world".
# Run: python _test/gen_fx_icons.py   (also writes verify/out/fx-icons-preview.png, 8x with labels, to eyeball the art)
# Order of ICONS = index in the sheet; icons.js reads the same list (the script rewrites its IDS line).
import pathlib, re
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
O = '#3a2a20'   # outline, same brown as the pills

def grid(rows, pal, dx=0, dy=0):
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y, r in enumerate(rows):
        assert len(r) <= 16, (r, len(r))
        for x, ch in enumerate(r):
            if ch == '.' or ch == ' ':
                continue
            c = O if ch == 'O' else pal[ch]
            X, Y = x + dx, y + dy
            if 0 <= X < 16 and 0 <= Y < 16:
                im.putpixel((X, Y), hexc(c))
    return im

def hexc(h):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)

# ---------- forage ----------
HED = ["", "",
       "....OOOO",
       "...OCCCCO",
       "..OCCHCCCO",
       "..OCCCCCCO",
       "..OCCCCCCO...OO",
       "...OOOOOO..OCCO",
       "...OSSSSO.OCHCCO",
       "...OSSSSO.OCCCCO",
       "...OSSSSO..OOOO",
       "...OSSSSO..OSSO",
       "..OSSSSSSO.OSSO",
       "..OOOOOOOO.OOOO"]
KHON = ["",
        "......OO",
        ".....OCCO",
        "....OCCCCO",
        "...OCCHCCCO",
        "..OCCCCCCCCO",
        "..OOOOOOOOOO",
        ".....OSSO",
        ".....OSSO",
        ".....OSSO",
        ".....OSSO",
        ".....OSSO",
        "....OSSSSO",
        "...OSSSSSSO",
        "...OOOOOOOO"]
TOEY = ["",
        "..O.......O",
        "..OGO....OGO",
        "...OGO..OGO..O",
        "...OGDO.OGO.OGO",
        "....OGDOGDOOGO",
        "....OGDOGDOGDO",
        ".O...OGDGDGDO",
        ".OGO.OGGDGGO",
        "..OGOOGDGGDO",
        "...OGGGGDGO",
        "....OGGGGO",
        ".....OGGO",
        ".....OBBO",
        ".....OOOO"]
TAKRAI = ["",
          "...O..O..O",
          "...OGOOGOOGO",
          "....OGOGOGO",
          "....OGOGOGO",
          "....OGGGGGO",
          "....OYGYGYO",
          "....OYYYYYO",
          "....OYYYYYO",
          "....OYPYPYO",
          "....OYPYPYO",
          "....OPPPPPO",
          "....OPPPPPO",
          "....OOOOOOO"]
NOR = ["",
       ".......OO",
       "......OGGO",
       "......OTTO",
       ".....OTBTTO",
       ".....OTTBTO",
       "....OTBTTTTO",
       "....OTTTBTTO",
       "...OTBTTTTBTO",
       "...OTTTBTTTTO",
       "..OTTBTTTTBTTO",
       "..OTTTTTBTTTTO",
       "..OWWWWWWWWWWO",
       "...OOOOOOOOOO"]
DOK = ["",
       ".....OO..OO",
       "....OYYOOYYO",
       "....OYYYYYYO",
       "..OOOYYCCYYOOO",
       ".OYYYYCCCCYYYYO",
       ".OYYYYCCCCYYYYO",
       "..OOOYYCCYYOOO",
       "....OYYYYYYO",
       "....OYYOOYYO",
       ".....OOGGOO",
       ".......OGO..OO",
       ".......OGO.OGGO",
       ".......OGOOGGO",
       ".......OGGGOO",
       "........OOO"]
NEST = ["", "", "",
        "....OOO..OOO",
        "...OEWEOOEWEO",
        "...OEEEOOEEEO",
        "..OOOOOOOOOOOO",
        ".OTBTBTBTBTBTBO",
        ".OBTBTBTBTBTBTO",
        "..OTBTBTBTBTBO",
        "...OOBTBTBTOO",
        ".....OOOOOO"]
WOOD = ["", "", "", "",
        "...OOOOOOOOOOO",
        "..OWWWOBBBBBBBO",
        ".OWRRRWOBDBBBBO",
        ".OWRWRWOBBBBDBO",
        ".OWRRRWOBBDBBBO",
        "..OWWWOBBBBBBBO",
        "...OOOOOOOOOOO",
        "........OGO",
        ".........O"]

# ---------- fish: one side-view body, species = colours + pattern ----------
FISH = ["", "", "",
        "......OOOO",
        "....OOFFFFOO",
        "...OBBBBBBBBO.OO",
        "..OBBBBBBBBBBOFO",
        ".OBEBBBBBBBBBOFO",
        ".OBBBBBBBBBBBFFO",
        ".OLLLLLLLLLLLOFO",
        "..OLLLLLLLLLLOFO",
        "...OLLLLLLLLO.OO",
        "....OOFFLLOO",
        "......OOOO"]
def fish(B, L, F, pat=None, S=None, extra=()):
    pal = {'B': B, 'L': L, 'F': F, 'E': '#1b1422'}
    im = grid(FISH, pal)
    px = im.load()
    def body(x, y): return px[x, y][3] and px[x, y][:3] in (hexc(B)[:3], hexc(L)[:3])
    if pat == 'stripes':
        for x in S[1]:
            for y in range(3, 14):
                if body(x, y): px[x, y] = hexc(S[0])
    if pat == 'spots':
        for x, y in S[1]:
            if body(x, y): px[x, y] = hexc(S[0])
    px[3, 7] = hexc('#1b1422'); px[3, 6] = hexc('#ffffff')   # eye with a glint
    for x, y, c in extra:
        px[x, y] = hexc(c)
    return im
KUNG = ["",
        "..K",
        "...K..OOOO",
        "....KOPPPPOO",
        "...OOPPPPPPPO",
        "CCOEPPOPPOPPO",
        "CCOPPPPPPPPPPO",
        "...OOPPOPPOPPO",
        "....O.OPPPPPPO",
        "......OOPPPPO",
        ".........OPPO",
        "........OFFFO",
        ".......OFFFFO",
        "........OOOO"]

# ---------- tools and signs ----------
AXE = ["",
       "...OOOO",
       "..OMMMMOO",
       ".OMWWMMMHO",
       ".OMWMMMOHHO",
       ".OMMMMO.OHHO",
       "..OMMO...OHHO",
       "...OO.....OHHO",
       "...........OHHO",
       "............OHO",
       ".............O"]
ROD = ["",
       ".............OO",
       "............OHO",
       "...........OHO.L",
       "..........OHO..L",
       ".........OHO...L",
       "........OHO....L",
       ".......OHO.....L",
       "......OHO......L",
       ".....OHO......OO",
       "....OHO.......OR",
       "...OHO........OW",
       "..OGGO.........O",
       "..OGO",
       "..OO"]
TREE = ["",
        ".....OOOOO",
        "...OOGGGGGOO",
        "..OGGLGGGGGGO",
        ".OGGGGGGGLGGGO",
        ".OGLGGGGGGGGGO",
        ".OGGGGGLGGGGGO",
        "..OGGGGGGGGGO",
        "...OOGOOGGOO",
        "....OOBBOO",
        ".....OBBO",
        ".....OBBO",
        "....OBBBBO",
        "....OOOOOO"]
ZZ = ["",
      "........OOOOOO",
      "........OWWWWO",
      "........OOOWOO",
      ".........OWO",
      "........OWOOOO",
      "........OWWWWO",
      "...OOOOOOOOOOO",
      "...OWWWWO",
      "...OOOWOO",
      "....OWO",
      "...OWOOOO",
      "...OWWWWO",
      "...OOOOOO"]
LOCK = ["",
        "......OOOO",
        ".....OGGGGO",
        "....OGO..OGO",
        "....OGO..OGO",
        "...OOOOOOOOOO",
        "...OYYYYYYYYO",
        "...OYHYYYYYYO",
        "...OYYYOOYYYO",
        "...OYYYOOYYYO",
        "...OYYYYYYYYO",
        "...OOOOOOOOOO"]
PICK = ["",
        "...OOOO",
        "..OMMMMOOO",
        ".OMO...OMMOO",
        ".OO....OHMMMO",
        "......OHO.OMMO",
        ".....OHO...OMO",
        "....OHO.....OO",
        "...OHO",
        "..OHO",
        ".OHO",
        ".OO"]
HOME = ["",
        ".......OO",
        "......ORRO",
        ".....ORRRRO",
        "....ORRRRRRO",
        "...ORRRRRRRRO",
        "..OOOOOOOOOOOO",
        "...OWWWWWWWWO",
        "...OWBBWWDDWO",
        "...OWBBWWDDWO",
        "...OWWWWWDDWO",
        "...OOOOOOOOOO"]
BOOK = ["", "",
        "..OOOOOO.OOOOOO",
        ".OWWWWWWOWWWWWWO",
        ".OWLLLLWOWLLLLWO",
        ".OWWWWWWOWWWWWWO",
        ".OWLLLWWOWLLLLWO",
        ".OWWWWWWOWWWWWWO",
        ".OWLLLLWOWLLWWWO",
        ".OWWWWWWOWWWWWWO",
        ".OCCCCCCOCCCCCCO",
        "..OOOOOOOOOOOOO"]
BASKET = ["", "",
          ".....OOOOOO",
          "....OHO..OHO",
          "....OHO..OHO",
          "..OOOOOOOOOOOO",
          ".OTBTBTBTBTBTBO",
          ".OBTBTBTBTBTBTO",
          ".OTBTBTBTBTBTBO",
          "..OBTBTBTBTBTO",
          "..OTBTBTBTBTBO",
          "...OOOOOOOOOO"]

GREEN, GREEN_D, TRUNK = '#4f9a3a', '#2f6f2a', '#8a5a32'
ICONS = [
    ('hed', grid(HED, {'C': '#7d6b5d', 'H': '#a8978a', 'S': '#efe6d2'}, 1, 0)),
    ('toey', grid(TOEY, {'G': '#46a83e', 'D': GREEN_D, 'B': '#b5c96a'}, 1, 0)),
    ('takrai', grid(TAKRAI, {'G': '#5fae4a', 'Y': '#e3ecac', 'P': '#c9a3b8'}, 1, 0)),
    ('nor', grid(NOR, {'T': '#d2a45e', 'B': '#9a6a32', 'G': '#6fae4a', 'W': '#f3e6c0'}, 0, 0)),
    ('dok', grid(DOK, {'Y': '#ffd23f', 'C': '#e0702a', 'G': GREEN})),
    ('khon', grid(KHON, {'C': '#8a6a4a', 'H': '#b89a78', 'S': '#f6f0e2'}, 2, 0)),
    ('nest', grid(NEST, {'E': '#9fd8ff', 'W': '#ffffff', 'T': '#c48a52', 'B': TRUNK}, 0, 1)),
    ('wood', grid(WOOD, {'W': '#e8c48a', 'R': '#c48a52', 'B': TRUNK, 'D': '#6a4426', 'G': GREEN}, 0, 0)),
    ('nil', fish('#6f7f74', '#c9d2c6', '#4f5f56', 'stripes', ('#56645a', [5, 8, 11]))),
    ('tub', fish('#e8606a', '#ffb3a8', '#c8404f')),
    ('tap', fish('#cfd2c8', '#f4f4ec', '#e0a030', 'spots', ('#e8d79a', [(5, 6), (7, 6), (9, 6), (11, 6), (6, 8), (8, 8), (10, 8)]))),
    ('chon', fish('#5a4a3a', '#a89a80', '#3f3328', 'spots', ('#2e241c', [(4, 6), (5, 6), (8, 7), (9, 7), (11, 6), (6, 9), (10, 9), (7, 10)]))),
    ('duk', fish('#4a4f58', '#8a8f98', '#363a42', extra=[(0, 6, O), (0, 10, O), (1, 6, O), (1, 10, O)])),
    ('bu', fish('#9a7a52', '#d8c09a', '#7a5a3a', 'spots', ('#6a4a2a', [(5, 5), (8, 6), (11, 5), (6, 8), (9, 8), (12, 7), (7, 10), (10, 10)]))),
    ('kung', grid(KUNG, {'K': '#c86a3a', 'P': '#f08a4a', 'E': '#1b1422', 'F': '#e86a3a', 'C': '#3f7fd0'}, 1, 0)),
    ('krai', fish('#c8ccd4', '#eef0f4', '#9aa0aa', 'spots', ('#1b1422', [(4, 9), (7, 10), (10, 9), (12, 10)]),
                  extra=[(4, 8, '#ffffff'), (7, 9, '#ffffff'), (10, 8, '#ffffff')])),
    ('suea', fish('#f0c040', '#f8e090', '#d89a20', 'stripes', ('#2a2420', [4, 5, 8, 9, 12]))),
    ('axe', grid(AXE, {'M': '#b8c0c8', 'W': '#ffffff', 'H': '#c48a52'}, 1, 1)),
    ('rod', grid(ROD, {'H': '#c9a85a', 'G': '#6a4a2a', 'L': '#d8dce4', 'R': '#e8384f', 'W': '#ffffff'})),
    ('tree', grid(TREE, {'G': GREEN, 'L': '#7bd06b', 'B': TRUNK}, 1, 0)),
    ('zz', grid(ZZ, {'W': '#9fb8ff'})),
    ('lock', grid(LOCK, {'G': '#9aa0aa', 'Y': '#f0b43a', 'H': '#ffe08a'}, 0, 1)),
    ('pick', grid(PICK, {'M': '#b8c0c8', 'H': '#c48a52'}, 1, 2)),
    ('home', grid(HOME, {'R': '#d14d4d', 'W': '#f6ecd6', 'B': '#7fb8e8', 'D': '#8a5a32'}, 0, 1)),
    ('book', grid(BOOK, {'W': '#fffaf0', 'L': '#9aa0aa', 'C': '#4f8fd0'}, 0, 1)),
    ('basket', grid(BASKET, {'H': '#9a6a32', 'T': '#c48a52', 'B': TRUNK}, 0, 1)),
]
# 3 Dec 2026: where a tile we already own fits, use it instead of the hand-drawn grid (Kenney Tiny Farm / Tiny Town /
# Tiny Battle, all CC0 — fine to copy into our own sheet). Fish, rod, nest, zz, book, home, basket stay hand-drawn.
KENNEY = {'axe': ('tinyfarm', 87), 'wood': ('tinytown', 106), 'pick': ('tinytown', 115), 'hed': ('tinytown', 29),
          'dok': ('tinyfarm', 83), 'tree': ('tinytown', 28), 'lock': ('kenney-battle', 193)}
def ktile(sheet, i):
    im = Image.open(ROOT / 'assets' / 'village' / (sheet + '.png')).convert('RGBA'); c = im.width // 16
    return im.crop(((i % c) * 16, (i // c) * 16, (i % c) * 16 + 16, (i // c) * 16 + 16))
ICONS = [(n, ktile(*KENNEY[n]) if n in KENNEY else im) for n, im in ICONS]
COLS = 16
rows = (len(ICONS) + COLS - 1) // COLS
sheet = Image.new('RGBA', (COLS * 16, rows * 16), (0, 0, 0, 0))
for i, (_, im) in enumerate(ICONS):
    sheet.paste(im, ((i % COLS) * 16, (i // COLS) * 16), im)
out = ROOT / 'assets' / 'pixel' / 'fx-icons.png'
sheet.save(out)
# preview for eyeballing
S, PW = 8, 6
pv = Image.new('RGBA', (PW * 16 * S + PW * 8, ((len(ICONS) + PW - 1) // PW) * (16 * S + 26)), (240, 232, 214, 255))
d = ImageDraw.Draw(pv)
for i, (n, im) in enumerate(ICONS):
    x, y = (i % PW) * (16 * S + 8), (i // PW) * (16 * S + 26)
    pv.paste(im.resize((16 * S, 16 * S), Image.NEAREST), (x, y), im.resize((16 * S, 16 * S), Image.NEAREST))
    d.text((x + 4, y + 16 * S + 4), n, fill=(40, 30, 20, 255))
(ROOT / 'verify' / 'out').mkdir(parents=True, exist_ok=True)
pv.save(ROOT / 'verify' / 'out' / 'fx-icons-preview.png')
# keep icons.js in step
js = ROOT / 'icons.js'
if js.exists():
    s = js.read_text(encoding='utf-8')
    ids = "  const IDS = [" + ", ".join(f"'{n}'" for n, _ in ICONS) + "], COLS = %d;" % COLS
    s2 = re.sub(r"^  const IDS = \[.*$", ids, s, count=1, flags=re.M)
    js.write_text(s2, encoding='utf-8', newline='')
print('ok', len(ICONS), 'icons ->', out)
