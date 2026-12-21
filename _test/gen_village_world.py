# Builds village-world.js (the live cozy village engine) from _test/village-cozy-big.html. Run from the repo root: python _test/gen_village_world.py
# Run from the repo root: python <this> ; asserts every replacement hits exactly once.
import re, json, sys, os
SRC = '_test/village-cozy-big.html'
html = open(SRC, encoding='utf-8').read()
css = html.split('<style>')[1].split('</style>')[0]
body = html.split('<body>')[1].split('<script>')[0]
s = html.split("<script>\n'use strict';\n")[1].split('</script>')[0]

def rep(a, b, n=1):
    global s
    c = s.count(a)
    assert c == n, ('COUNT', c, a[:110])
    s = s.replace(a, b)

def rep_line(prefix, b):
    """replace the whole line that starts with prefix"""
    global s
    lines = s.split('\n'); hit = [i for i, l in enumerate(lines) if l.startswith(prefix)]
    assert len(hit) == 1, ('LINE', len(hit), prefix[:90])
    lines[hit[0]] = b; s = '\n'.join(lines)

def cut(a, b, keep_b=True, repl=''):
    """remove from marker a up to marker b"""
    global s
    assert s.count(a) == 1, ('CUT A', a[:80]); i = s.index(a); j = s.index(b, i)
    s = s[:i] + repl + (s[j:] if keep_b else s[j + len(b):])

# ---------------- CSS / HTML ----------------
css = css.replace(':root{', ':host{')
css = re.sub(r'html,body\{[^}]*\}', ':host{position:absolute;inset:0;z-index:1;display:block;overflow:hidden;background:#1b1422;font-family:var(--t-font,Tahoma,sans-serif);color:var(--ink);font-size:14px;line-height:1.4}', css)
css += '\n#ov{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}\n#clock input,#clock button{display:none}\n#clock{padding:3px 12px}\n'
assert '<small style="font-weight:400;color:var(--muted)">· ตัวอย่าง 2</small>' in body
body = body.replace(' <small style="font-weight:400;color:var(--muted)">· ตัวอย่าง 2</small>', '')
body = body.replace('<canvas id="cv"></canvas>', '<canvas id="cv"></canvas><canvas id="ov"></canvas>')
assert '<canvas id="ov">' in body
# one chip at the top-left: place + clock (was two stacked chips), farm HUD moves up into the freed row
_clk = '<div class="chip" id="clock">🕒 <b id="tm"></b><input id="hour"'
assert body.count(_clk) == 1
body = re.sub(r'(<span id="where">หมู่บ้าน</span>)(</div>\s*)' + re.escape(_clk), r'\1 · 🕒 <b id="tm"></b>\2<div id="clock" hidden><input id="hour"', body)
assert body.count('id="tm"') == 1 and '<div id="clock" hidden>' in body
css += '#farmhud{top:60px}\n#toast{top:108px}\n#title{font-size:13px}\n'
css += '#title,#farmhud{display:none!important}\n'   # village.js status card carries place, time, coins, kindness, farm
css += '@media (min-width:720px){.side{top:60px}}\n'   # village.js puts the hub shortcuts row above the side buttons (2 Dec 2026)
css += '@media (max-width:719px){#hotwrap{bottom:70px}}\n'   # the phone's เล่นเกม button sits bottom-left
# smart tap (2 Dec 2026): no hot bar; the bottom shows one seed chip, only while you stand near farm plots
css += '.seedchip{min-height:44px;padding:4px 14px;font:inherit;font-weight:700;font-size:13px;background:#f3e2c2;border:2px solid #3a2a20;border-radius:999px;box-shadow:0 3px 0 #3a2a2066;cursor:pointer;color:var(--ink);display:flex;align-items:center;gap:6px}.seedchip img{width:24px;height:24px;image-rendering:pixelated}#selname{display:none}#tools{background:none;border:0;box-shadow:none;padding:0}.grid6.bag>.slot:nth-child(-n+6){background:#f3e2c2}\n'

# ---------------- wrapper ----------------
rep("(async () => {\n", "return (async () => {\n", 1)
s = s.rstrip()
tail = "})().catch(e => {"
i = s.rindex(tail); s = s[:i] + "@@API@@\n})();"

# ---------------- assets ----------------
rep("const S = Object.fromEntries(await Promise.all(['grass', 'house', 'maple', 'fences'].map(async n => [n, await img('farmrpg/' + n + '.png')])));",
    "// Tiny Farm RPG by Maeve Devs: the four sheets packed into one atlas (credit kept on screen; the raw pack is not shipped)\n"
    "const ATL = await img('assets/village/maeve-atlas.png'), cutA = (y, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(ATL, 0, y, w, h, 0, 0, w, h); return c; };\n"
    "const S = { grass: cutA(0, 192, 64), house: cutA(64, 224, 112), maple: cutA(176, 160, 48), fences: cutA(224, 48, 80) };\n"
    "if (typeof Fest !== 'undefined' && Fest.snow()) S.grass = Fest.snowGrass(S.grass);   // festival (festival.js): snow on the ground")
rep("await img('kenney/' + (n === 'cursor' ? 'cursor-pixel-pack' : 'tiny-' + n) + '/tilemap_packed.png')", "await img('assets/village/kenney-' + n + '.png')")
rep("const ktc = {};", "K.town = await img('assets/village/tinytown.png');   // Kenney Tiny Town (CC0): the forest's stone arch, wall, logs, mushrooms\nconst ktc = {};")
rep("img('../assets/mi/chars/' + w + '_' + a + '.png')", "img('assets/mi/chars/' + w + '_' + a + '.png')")
rep_line("const [farmSrc, soloSrc] = await Promise.all(", "// crops + palette come from farm.js / solo-games.js (globals)")
rep_line("const CROPS = new Function(", "")
rep_line("const PAL = new Function(", "const PAL = PXA_PAL;")

# ---------------- lots from the live game ----------------
cut("const LOTS = [];\n// 10 lots in a ring", "for (const L of LOTS) setG(L.x + 2, L.y + 3, 3);", keep_b=False,
    repl="// lots come from the live game (rooms/_vil/lots): {id, x, y, stage, owner, rc, wc, xs, building, pct, gN, mine, live}\n"
         "const LOTS = H.lots(), MY = LOTS.find(L => L.mine) || { x: -99, y: -99, stage: 0, rc: 'red', wc: 'wood', xs: '' };\n"
         "const BED_AT = new Map();\n"
         "for (const L of LOTS) setG(L.x + 2, L.y + 3, 3);")
# fixed room slots (lot rooms 0–11 by lot order, buildings 12+), so a rebuild never moves a room you are standing in
rep("function makeRoom(o) { const i = ROOMS.length, x0 = RX0 + 2 + (i % 8) * 16, y0 = 1 + (i >> 3) * 12, r = { ...o, x0, y0 };",
    "function makeRoom(o) { const i = o.slot ?? ROOMS.length, x0 = RX0 + 2 + (i % 8) * 16, y0 = 1 + (i >> 3) * 12, r = { ...o, x0, y0, slot: i };")
rep("  L.room = makeRoom({ kind: isBig(L)", "  L.room = makeRoom({ slot: LOTS.indexOf(L), kind: isBig(L)")
rep("B.room = makeRoom({ ...room, key, out, title });", "B.room = makeRoom({ ...room, key, out, title, slot: room.slot ?? 12 + BUILDINGS.length });")
rep("makeRoom({ kind: 'barn', key: 'barn',", "makeRoom({ slot: 15, kind: 'barn', key: 'barn',")
# the house garden = the live farm (farm.js plots): beds where the live game puts them, real crops drawn on them
rep("""  L.garden = gCells(L);   // real plots (added with the farm plots below); you can walk between the beds, like Stardew
  const fN = L.stage === 4 && L.building ? 3 : 5;
  for (let i = 0; i < fN; i++) fence(X + 5 + i, Y + 3, i === 0 ? 0 : i === 4 ? 2 : 1);""",
"""  L.garden = [];   // the live farm's beds (same cells as farm.js plots); crops drawn from the real save, tap = the lot card
  for (let i = 0; i < L.gN; i++) { const [x, y] = H.gCell(L.live, i); L.garden.push([x, y]); setBlk(x, y, 1);
    const p = { x, y, o: 'home', c: null, w: 0, fw: [] }; BED_AT.set(x + ',' + y, p);
    add(y * T + 14, g => { drawSoil(g, p, x * T, y * T); H.drawCrop(g, L.live, i, x * T, y * T); }); }
  if (L.garden.every(c => c[1] < Y + 3)) { const fN = L.stage === 4 && L.building ? 3 : 5;
    for (let i = 0; i < fN; i++) fence(X + 5 + i, Y + 3, i === 0 ? 0 : i === 4 ? 2 : 1); }""")
rep("""const OWNER_KEY = { 'พล': 'me', 'แพร': 'prae', 'ฝน': 'fon', 'ต้น': 'ton' };
for (const L of LOTS) if (L.garden) L.garden.forEach(([x, y]) => { const p = { x, y, o: OWNER_KEY[L.owner] || 'L' + L.id, c: null, t: 0, w: 0, fw: [], rt: 0, fx: -9, fk: '', home: L, nx: 0 };
  PLOTS.push(p); add(y * T + 14, (g, t) => drawPlot(g, p, t)); });
""", "")
# lots 5 + 8 moved out of the park to the east lane: no trees there, the side walk + lamp shift one column east
rep(", [57, 22, 67], [55, 27, 68], [51, 24, 67]]) tree(", "]) tree(")
rep("[[60, 13, 68], ", "[")   # 18 Nov 2026 (east side draft): that tree stood where the path to the lane now runs

# ---------------- 🕹️ ตึกเกม (12 Nov 2026): the arcade hall south of the lake — every solo game is a machine inside ----------------
# lessons: _test/references-arcade.md · machines from H.games(), tap = walk up + H.play(id); labels / live players drawn by village.js
rep(", [66, 30, 67]", ""); rep(", [63, 31, 68]", "")
_cafe = s[s.index("building('cafe', 50, 13"):].split('\n')[0]
rep(_cafe, _cafe + "\nbuilding('arcade', 61, 27, 8, 3, 'blue', 'red', [3, 'double'], '🕹️ ตึกเกม', { kind: 'arcade', w: 10, h: 9, wall: '#3d3478', floor: '#6a5aa8', slot: 16 });"
    "\nrect(60, 32, 69, 33, (x, y) => setG(x, y, 3));   // a small cobbled plaza in front of the hall")
rep("  if (r.kind === 'barn') {", """  if (r.kind === 'arcade') { lampW(1); lampW(7); rug('#ff6fa8', 1, 8, 8, 1);
    // 13 Nov 2026: 10 x 9 hall so it fits a phone at zoom 2 — three rows of cabinets with aisles between (stand on the row below a cabinet)
    // 18 Nov 2026: 12th spot at the far right of row 2, added last so the other cabinets keep their places (ซ้อนแฟ้มเสียดฟ้า had no cabinet, so it could not be played)
    // 30 Nov 2026: 13th spot [9, 6] (east end of the bottom row) for จัดโต๊ะ
    const SP = [[2, 2], [4, 2], [6, 2], [1, 4], [3, 4], [5, 4], [7, 4], [1, 6], [3, 6], [5, 6], [7, 6], [9, 4], [9, 6]];
    r.mach = []; H.games().slice(0, SP.length).forEach((gm, i) => { const x = X + SP[i][0], y = Y + SP[i][1], M = { id: gm.id, x, y }; r.mach.push(M); setBlk(x, y, 1);
      add(y * T + 14, (g, t) => drawCab(g, gm, x * T, y * T, t)); });
    r.board = [X + 8, Y + 2]; setBlk(X + 8, Y + 2, 1); add((Y + 2) * T + 14, g => drawTrophy(g, (X + 8) * T, (Y + 2) * T));
    // 🎰 gacha machine + 🎉 party room door (12 Nov 2026: ห้องรวม moved here — the door opens the party room)
    r.gacha = [X, Y + 2]; setBlk(X, Y + 2, 1); add((Y + 2) * T + 14, (g, t) => drawGachaM(g, X * T, (Y + 2) * T, t));
    r.party = [X + 9, Y + 2]; setBlk(X + 9, Y + 2, 1); add((Y + 2) * T + 14, (g, t) => drawPartyDoor(g, (X + 9) * T, (Y + 2) * T, t));
    // 📋 the game list sign, right next to where you walk in
    r.alist = [X + 6, Y + 8]; setBlk(X + 6, Y + 8, 1); add((Y + 8) * T + 14, g => drawListSign(g, (X + 6) * T, (Y + 8) * T)); }
  if (r.kind === 'barn') {""")
# arcade cabinet + trophy board, drawn live (featured glow pulses, screen flickers)
rep("/* ============ ground, painted in chunks the first time they come on screen ============ */", """function drawCab(g, gm, x, y, t) {
  const L = x + 1, B = y + 15, ft = H.featured() === gm.id, f = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(L + a, B - 26 + b, w, h); };
  if (ft) { g.fillStyle = `rgba(255,214,74,${.35 + .25 * Math.sin(t * 4)})`; g.fillRect(L - 2, B - 29, 18, 30); }
  const col = gm.color || '#ff8fbf';
  f(0, 0, 14, 26, O); f(1, 1, 12, 25, col); f(1, 4, 12, 22, 'rgba(25,18,55,.5)'); f(1, 4, 1, 22, 'rgba(255,255,255,.25)');   // body in the game's colour, bright marquee on top
  f(1, 1, 12, 3, col); f(2, 2, 10, 1, 'rgba(255,255,255,.55)');
  f(1, 4, 12, 12, '#141226'); f(2, 5, 10, 10, `hsl(${(t * 30 + gm.id.length * 47) % 360},55%,${20 + 5 * Math.sin(t * 3 + x)}%)`);
  g.font = '9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(gm.emoji, L + 7, B - 16);
  f(1, 16, 12, 3, '#3d3670'); f(3, 17, 1, 1, '#ff5c8a'); f(8, 17, 2, 1, '#4cc3ff'); f(10, 17, 2, 1, '#ffd23f'); f(2, 21, 10, 2, 'rgba(0,0,0,.35)');
  if (ft) { g.font = '6px sans-serif'; g.fillText('⭐', L + 7, B - 30); } }
function drawListSign(g, x, y) { const f = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); };
  f(7, 2, 2, 13, O); f(1, -9, 14, 13, O); f(2, -8, 12, 11, '#fff3c4'); for (let i = 0; i < 4; i++) { f(3, -6 + i * 2.5, 2, 1, '#c99a1a'); f(6, -6 + i * 2.5, 6, 1, '#a8643a'); } }
function drawGachaM(g, x, y, t) { const f = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); };
  f(1, -12, 14, 27, O); f(2, -11, 12, 11, '#dcefff'); f(2, 0, 12, 14, '#e8384f'); f(4, 3, 4, 3, '#2b2140'); f(10, 3, 3, 3, '#ffd23f'); f(3, 10, 10, 2, '#a81f33');
  ['#ff5c8a', '#3a86ff', '#ffd23f', '#21c07a', '#a06cff', '#ff9f1c'].forEach((c, i) => f(3 + (i % 3) * 3 + ((t * 2 + i) % 2 > 1 ? 0 : 1), -9 + (i >> 1 & 1) * 3 + (i > 3 ? 3 : 0), 2, 2, c)); }
function drawPartyDoor(g, x, y, t) { const f = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); };
  f(1, -14, 14, 29, O); f(2, -13, 12, 27, '#ff6fa8'); f(3, -11, 10, 24, '#7a2a55'); f(4, -10, 8, 22, '#a8396f'); f(10, 0, 2, 2, '#ffd23f');
  const c = ['#ffd23f', '#4cc3ff', '#7be07b', '#fff']; for (let i = 0; i < 5; i++) f(2 + i * 2.5, -15 + Math.round(Math.sin(t * 5 + i) * 1), 2, 2, c[(i + Math.floor(t * 3)) % 4]); }
function drawTrophy(g, x, y) { const f = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); };
  f(1, -10, 14, 25, O); f(2, -9, 12, 18, '#f7e3b5'); f(2, 9, 12, 5, '#a8643a'); f(5, -7, 6, 5, '#ffd23f'); f(7, -2, 2, 3, '#ffd23f'); f(5, 1, 6, 1, '#c99a1a');
  for (let i = 0; i < 3; i++) f(4, 3 + i * 2, 8, 1, '#c9a27a'); }
/* ============ ground, painted in chunks the first time they come on screen ============ */""")

# ---------------- 🌲 ป่าริมหมู่บ้าน (skills phase 2, 2 Dec 2026): a separate outdoor scene behind the west gate ----------------
# Owner: separate map behind a gate, opened by a village project (village.js decides when the gate is open).
# The scene sits right of the rooms strip, so the grid grows by 52 columns; the village's own coordinates do not change.
rep("RX0 = 76, C = RX0 + 8 * 16, R = VR + VM,", "RX0 = 76, C = RX0 + 8 * 16 + 52, R = VR + VM,")
rep("const sceneOf = c => ROOMS.find(r => c[0] >= r.x0 && c[0] < r.x0 + r.w && c[1] >= r.y0 && c[1] <= r.y0 + r.h) || null;",
    "const sceneOf = c => ROOMS.find(r => c[0] >= r.x0 && c[0] < r.x0 + r.w && c[1] >= r.y0 && c[1] <= r.y0 + r.h)\n"
    "  || (FOREST && c[0] >= FOREST.x0 && c[0] < FOREST.x0 + FOREST.w && c[1] >= FOREST.y0 && c[1] <= FOREST.y0 + FOREST.h ? FOREST : null);")
FOREST_JS = r"""/* ============ 🌲 ป่าริมหมู่บ้าน: river + pier, pond, paths, a closed mine, a camp clearing (skills phase 2, 2 Dec 2026) ============ */
// Local tiles lx 0..FW-1, ly 0..FH-1; the ring one tile outside is painted grass and blocked. The bottom middle (door) leads
// back to the village gate. Lists for village.js: FSPOTS fishing spots, FTREES shakeable trees, FCELLS forage cells.
// The layout itself is data: _test/forest_layout.py (one source for the engine and the plan picture), compiled into FL.
const FL = @@FL@@;
const FX0 = RX0 + 8 * 16 + 2, FY0 = 3, FW = FL.w, FH = FL.h;
const FOREST = { kind: 'forest', title: '🌲 ป่าริมหมู่บ้าน', x0: FX0, y0: FY0, w: FW, h: FH, out: [0, 9], door: [FX0 + FL.door, FY0 + FH], entry: [FX0 + FL.door, FY0 + FH - 1] };
const inF = (x, y) => x >= FX0 - 1 && x <= FX0 + FW && y >= FY0 - 1 && y <= FY0 + FH + 1, atF = (x, y) => inF(x, y) ? gAt(x, y) : 1;
const FSPOTS = [], FTREES = [], FCELLS = [], FPIER = [];
const FZ = (lx, ly) => FL.zones.find(z => lx >= z.box[0] && ly >= z.box[1] && lx <= z.box[2] && ly <= z.box[3]) || null;   // zone of a local tile
// zone decor painted with the ground: thick flowers in the meadow, mushrooms under the grove, tall grass on the river bank
function fdecor(g, x, y) { const lx = x - FX0, ly = y - FY0; if (gAt(x, y) !== 1 || blk(x, y) || lx < 0 || ly < 0 || lx >= FW || ly >= FH) return;
  const z = FZ(lx, ly), h = hashXY(x + 71, y + 13), X = x * T, Y = y * T;
  if (z && z.look === 'flowers') { if (h < .8) flower(g, X + 2 + (h * 97 | 0) % 10, Y + 2 + (h * 53 | 0) % 8); if (h < .45) flower(g, X + 9 - (h * 31 | 0) % 6, Y + 9); return; }
  if (z && z.look === 'grove') { g.fillStyle = 'rgba(20,60,30,.16)'; g.fillRect(X, Y, T, T);
    if (h < .06) g.drawImage(kt('town', 29), X + 4, Y + 6, 9, 9); return; }   // little mushrooms (Tiny Town, small so they don't look like a find)
  let wet = false; for (let d = 1; d <= 2 && !wet; d++) for (const [dx, dy] of [[0, -d], [0, d], [-d, 0], [d, 0]]) if (gAt(x + dx, y + dy) === 6) wet = true;
  if (wet && h < .18) g.drawImage(kt('farm', h < .09 ? 64 : 80), X, Y); }   // bank plants (Tiny Farm)
// map check (tests and the build): every point must sit inside the map, have its own id, stand on an open tile and be
// reachable from the entry. o = { x0, y0, w, h, blocked(x, y), entry: [x, y], points: [{ id, x, y }] } → problems (text)
function mapCheck(o) { const bad = [], seen = new Set([o.entry.join()]), q = [o.entry], ids = new Set();
  const inside = (x, y) => x >= o.x0 && y >= o.y0 && x < o.x0 + o.w && y < o.y0 + o.h;
  if (!inside(...o.entry) || o.blocked(...o.entry)) bad.push('entry: blocked or outside');
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
    if (!seen.has(k) && inside(nx, ny) && !o.blocked(nx, ny)) { seen.add(k); q.push([nx, ny]); } } }
  for (const p of o.points) { const at = `${p.id} at ${p.x - o.x0},${p.y - o.y0}`;
    if (ids.has(p.id)) bad.push('repeated id: ' + p.id); ids.add(p.id);
    if (!inside(p.x, p.y)) bad.push('outside the map: ' + at); else if (o.blocked(p.x, p.y)) bad.push('stand tile blocked: ' + at); else if (!seen.has(p.x + ',' + p.y)) bad.push('cannot walk there from the entry: ' + at); }
  return { bad, seen }; }
{ const sg = (lx, ly, v, b) => { setG(FX0 + lx, FY0 + ly, v); setBlk(FX0 + lx, FY0 + ly, b); }, lg = (lx, ly) => gAt(FX0 + lx, FY0 + ly), lb = (lx, ly) => blk(FX0 + lx, FY0 + ly);
  rect(-1, -1, FW, FH + 1, (x, y) => sg(x, y, 1, x < 0 || x >= FW || y < FL.top || y >= FH ? 1 : 0));
  for (const [x0, y0, x1, y1, v, b] of FL.ground) rect(x0, y0, x1, y1, (x, y) => sg(x, y, v, b));   // river, pond, paths, pier, cliff ...
  // fishing spots: stand here, face the water
  for (const s of FL.spots) FSPOTS.push({ id: s.id, kind: s.kind, x: FX0 + s.x, y: FY0 + s.y, face: s.face });
  for (const s of FSPOTS) { if (gAt(s.x, s.y) === 6) setG(s.x, s.y, 0); setBlk(s.x, s.y, 0); }   // a spot on grass stays grass
  rect(0, 0, FW - 1, FH - 1, (x, y) => { if (lg(x, y) === 7) FPIER.push([FX0 + x, FY0 + y]); });   // boards drawn by groundOver
  // mine face, camp fire, pier posts, lily pads
  const MX = (FX0 + FL.mine.x) * T, MY0 = (FY0 + FL.mine.y) * T;
  add(MY0 + 3 * T + 15, g => { g.fillStyle = O; g.fillRect(MX - 1, MY0 - 1, 9 * T + 2, 4 * T + 2);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) g.drawImage(kt('town', 126), MX + i * T, MY0 + j * T);           // stone wall (Tiny Town)
    g.fillStyle = '#1b1422'; g.fillRect(MX + 4 * T + 3, MY0 + 2 * T + 3, 2 * T - 6, 2 * T - 3);                          // dark inside the arch
    [[111, 0, 0], [112, 1, 0], [123, 0, 1], [124, 1, 1]].forEach(([id, i, j]) => g.drawImage(kt('town', id), MX + (4 + i) * T, MY0 + (2 + j) * T)); });   // barred arch: closed
  setBlk(FX0 + FL.camp.fire[0], FY0 + FL.camp.fire[1], 1);
  add((FY0 + FL.camp.fire[1]) * T + 14, (g, t) => { const x = (FX0 + FL.camp.fire[0]) * T, y = (FY0 + FL.camp.fire[1]) * T; g.fillStyle = '#77746f'; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; g.fillRect(x + 6 + Math.cos(a) * 6, y + 9 + Math.sin(a) * 4, 4, 3); }
    g.fillStyle = '#7a4a2c'; g.fillRect(x + 2, y + 8, 12, 3); g.fillRect(x + 5, y + 5, 3, 9); });
  for (const [x, y] of FL.camp.seats) ((x, y) => { setBlk(FX0 + x, FY0 + y, 1); add((FY0 + y) * T + 12, g => g.drawImage(kt('town', 106), (FX0 + x) * T, (FY0 + y) * T)); })(x, y);   // log seats (Tiny Town log)
  for (const [rx, ry, n] of FL.ropes) for (let i = 0; i < n; i++) fence(FX0 + rx + i, FY0 + ry, i === 0 ? 0 : i === n - 1 ? 2 : 1);   // a fence across a closed way (Maeve, like the village)
  // bamboo clumps in the bamboo zones (blocking, like trees)
  for (const z of FL.zones) if (z.look === 'bamboo') rect(z.box[0], z.box[1], z.box[2], z.box[3], (lx, ly) => { const x = FX0 + lx, y = FY0 + ly;
    // every other row and column (open lanes between, so nothing gets walled in), most of them filled, off the paths
    if ((lx - z.box[0]) % 2 || (ly - z.box[1]) % 2 || lg(lx, ly) !== 1 || lb(lx, ly) || hashXY(x + 5, y + 9) > .85) return;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (lg(lx + dx, ly + dy) !== 1) return;
    setBlk(x, y, 1); const h = hashXY(x, y + 3);
    add(y * T + 14, g => { const bx = x * T, by = y * T + 15; for (let i = 0; i < 4; i++) { const sx = bx + 2 + i * 3 + (i & 1), ht = 26 + ((h * 50 + i * 7) | 0) % 12;
      g.fillStyle = O; g.fillRect(sx - 1, by - ht - 1, 4, ht + 1); g.fillStyle = i & 1 ? '#7fbf45' : '#5f9f35'; g.fillRect(sx, by - ht, 2, ht);
      g.fillStyle = '#3f6f25'; for (let k = by - 6; k > by - ht; k -= 7) g.fillRect(sx, k, 2, 1);
      g.fillStyle = '#8fd65a'; g.fillRect(sx + 2, by - ht + 3 + i, 4, 2); g.fillRect(sx - 4, by - ht + 8, 4, 2); } }, { shadow: [x * T + 8, y * T + 14, 7] }); });
  // trees: a line round the edge, a few north of the river, then a scatter that keeps paths, banks and spots clear
  const near = (lx, ly, d, f) => { for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (f(lx + dx, ly + dy)) return true; return false; };
  const soft = (lx, ly) => lg(lx, ly) === 1 && !lb(lx, ly);
  const RG = FL.ring;
  for (let ly = RG.side_y0; ly < FH; ly += 2) for (const lx of [0, FW - 1]) if (soft(lx, ly)) tree(FX0 + lx, FY0 + ly, hashXY(lx, ly) < .7 ? 'big' : 'mid');
  for (let lx = 1; lx < FW - 1; lx += 2) if (Math.abs(lx - FL.door) > RG.door_gap && soft(lx, FH - 1)) tree(FX0 + lx, FY0 + FH - 1, hashXY(lx, 99) < .6 ? 'big' : 'mid');
  for (let lx = 1; lx < FW; lx += RG.top_step) if (soft(lx, RG.top_y)) tree(FX0 + lx, FY0 + RG.top_y, hashXY(lx, RG.top_y) < .5 ? 'big' : 'mid');
  const spotNear = (lx, ly) => FSPOTS.some(s => Math.abs(s.x - FX0 - lx) <= 1 && Math.abs(s.y - FY0 - ly) <= 1);
  for (let ly = FL.scatter.y0; ly < FH - 2; ly++) for (let lx = 2; lx < FW - 2; lx++) {
    const zn = FZ(lx, ly), dens = zn && zn.trees != null ? zn.trees : FL.scatter.density;
    if (!soft(lx, ly) || !soft(lx, ly + 1) || hashXY(lx + 300, ly) > dens || spotNear(lx, ly)) continue;
    if (near(lx, ly, 1, (x, y) => lg(x, y) !== 1) || near(lx, ly, 1, (x, y) => lb(x, y) && lg(x, y) === 1)) continue;   // off paths and water, not touching another tree
    const h = hashXY(lx, ly + 500) * (zn && zn.chop ? .8 : 1); tree(FX0 + lx, FY0 + ly, h < .55 ? 'big' : h < .85 ? 'mid' : 'sap');
    if (h < .85 && (zn && zn.chop || near(lx, ly, 2, (x, y) => lg(x, y) === 0))) FTREES.push({ x: FX0 + lx, y: FY0 + ly, k: h < .55 ? 'big' : 'mid' }); }
  // what you can reach from the gate (flood fill; walkable() is not defined yet while the world builds)
  const { seen } = mapCheck({ x0: FX0, y0: FY0, w: FW, h: FH, blocked: (x, y) => !!blk(x, y), entry: FOREST.entry, points: [] });
  FTREES.splice(0, FTREES.length, ...FTREES.filter(t => seen.has(t.x + ',' + (t.y + 1))).sort((a, b) => hashXY(a.x, a.y) - hashXY(b.x, b.y)).slice(0, 12));
  for (const k of seen) { const [x, y] = k.split(',').map(Number), lx = x - FX0, ly = y - FY0;
    if (lg(lx, ly) === 1 && ly > FL.forage_y0 && ly < FH - 3 && !near(lx, ly, 1, (a, b) => lg(a, b) === 6) && !spotNear(lx, ly) && !FTREES.some(t => t.x === x && t.y + 1 === y)) FCELLS.push([x, y]); } }
for (const z of FL.zones) if (z.finds.length && !FCELLS.some(([x, y]) => (FZ(x - FX0, y - FY0) || {}).id === z.id)) console.warn('forest: no forage cells in zone', z.id);
// the gate at the west end of the main road (border tiles x -2, y 8–11): two posts, a beam with leaves
add(11 * T + 14, g => { const X = -2 * T, f = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(X + a, b, w, h); };
  for (const py of [8, 11]) { f(4, py * T - 16, 8, 30, O); f(5, py * T - 15, 6, 28, '#8a5a36'); f(5, py * T - 15, 2, 28, '#a8703f'); }
  f(2, 8 * T - 22, 12, 4 * T + 2, O); f(3, 8 * T - 21, 10, 4 * T, '#a8703f'); f(3, 8 * T - 21, 10, 2, '#c99a62');
  for (let i = 0; i < 9; i++) { f(1 + (i % 3) * 4, 8 * T - 20 + i * 7, 5, 4, i % 2 ? '#4f8f3a' : '#5fae4a'); } }, { shadow: [-2 * T + 8, 11 * T + 13, 6] });
/* ============ ground, painted in chunks the first time they come on screen ============ */"""
rep("/* ============ ground, painted in chunks the first time they come on screen ============ */", FOREST_JS)
# painter: the forest's tiles get their own seed and real edges (outside the village, gr() used to call everything grass)
rep("gr = (x, y) => x < -VM || y < -VM || x >= VC + VM || y >= VR + VM || at(x, y) === 1 || at(x, y) === 6;",
    "gr = (x, y) => (at === tileV && (x < -VM || y < -VM || x >= VC + VM || y >= VR + VM)) || at(x, y) === 1 || at(x, y) === 6;")
rep("rnd() < (y > 11 && y < 33 && x > 48 ? .3 : .12)", "rnd() < (y > 11 && y < 33 && x > 48 && x < VC ? .3 : .12)")
rep("  RS = keep; groundOver(g, X0 * T,",
    "  for (let y = Math.max(Y0, FY0 - 1); y < Math.min(Y0 + CHUNK, FY0 + FH + 2); y++) for (let x = Math.max(X0, FX0 - 1); x < Math.min(X0 + CHUNK, FX0 + FW + 1); x++) { RS = 1 + Math.floor(hashXY(x, y) * 2147483645); groundTile(g, x, y, atF, blk); fdecor(g, x, y); }\n"
    "  RS = keep; groundOver(g, X0 * T,")
rep("    g.drawImage(wt(id), x * T, y * T); }\n",
    "    g.drawImage(wt(id), x * T, y * T); }\n"
    "  { const wf = (x, y) => !inF(x, y) || gAt(x, y) === 6;   // the forest's river and pond (the river runs on past both edges)\n"
    "    for (let y = Math.max(FY0 - 1, Math.floor(by0 / T)); y < Math.min(FY0 + FH + 2, Math.ceil(by1 / T)); y++) for (let x = Math.max(FX0 - 1, Math.floor(bx0 / T)); x < Math.min(FX0 + FW + 1, Math.ceil(bx1 / T)); x++) {\n"
    "      if (gAt(x, y) !== 6) continue; const n = !wf(x, y - 1), s = !wf(x, y + 1), w = !wf(x - 1, y), e = !wf(x + 1, y);\n"
    "      const id = n ? (w ? 18 : e ? 20 : 19) : s ? (w ? 54 : e ? 56 : 55) : w ? 36 : e ? 38\n"
    "        : !wf(x + 1, y - 1) ? 72 : !wf(x - 1, y - 1) ? 74 : !wf(x + 1, y + 1) ? 92 : !wf(x - 1, y + 1) ? 93 : 37;\n"
    "      g.drawImage(wt(id), x * T, y * T); }\n"
    "    for (const [px, y] of FPIER) { const X = px * T, Y = y * T; if (X >= bx1 || X + T <= bx0 || Y >= by1 || Y + T <= by0) continue;   // pier boards\n"
    "      g.fillStyle = '#a8703f'; g.fillRect(X, Y, T, T); g.fillStyle = '#7a4a2c'; for (let k = 0; k < 4; k++) g.fillRect(X, Y + k * 4 + 3, T, 1); g.fillStyle = O; g.fillRect(X, Y, 2, T); g.fillRect(X + 14, Y, 2, T); }\n"
    "    for (const [x, y] of FL.lilies) { const X = (FX0 + x) * T, Y = (FY0 + y) * T; if (X < bx0 - 8 || X > bx1 + 8 || Y < by0 - 8 || Y > by1 + 8) continue;\n"
    "      g.fillStyle = '#2f7d3a'; g.beginPath(); g.ellipse(X, Y, 5, 3, 0, .5, 6.1); g.lineTo(X, Y); g.fill(); g.fillStyle = '#5fbf5a'; g.beginPath(); g.ellipse(X, Y - 1, 4, 2, 0, .5, 6.1); g.lineTo(X, Y - 1); g.fill(); } }\n")
# the forest is outdoors: keep the village zoom, daylight, rides; the exit button says where it goes
rep("SC = s ? Math.max(2,", "SC = s && s.kind === 'forest' ? (outSC || SC) : s ? Math.max(2,")
rep("exitB.style.display = s ? 'block' : 'none';", "exitB.style.display = s ? 'block' : 'none'; exitB.textContent = s && s.kind === 'forest' ? '🏘️ กลับหมู่บ้าน' : '🚪 ออกไปข้างนอก';")
rep("function tint(h, inside) { const night", "function tint(h, inside) { inside = inside && !(scene && scene.kind === 'forest'); const night")
rep("const riding = P => P === me && F.ride !== 'walk' && !sceneOf(cellOf(me)) ? F.ride : '';",
    "const riding = P => P === me && F.ride !== 'walk' && (s => !s || s.kind === 'forest')(sceneOf(cellOf(me))) ? F.ride : '';")

# ---------------- world build → a function that can run again when lots change ----------------
A = "/* ============ world grid"; B = "/* ============ people ============ */"
i0 = s.index(A); i1 = s.index(B); region = s[i0:i1]

def stmt_end(t, i):
    """index just past the ';' that ends the statement starting at i (depth 0), skipping strings/comments/templates"""
    depth = 0; n = len(t); k = i; stack = []
    while k < n:
        ch = t[k]
        if stack and stack[-1] == '`':
            if ch == '\\': k += 2; continue
            if ch == '`': stack.pop(); k += 1; continue
            if t.startswith('${', k): stack.append('${'); depth += 1; k += 2; continue
            k += 1; continue
        if t.startswith('//', k): k = t.index('\n', k); continue
        if t.startswith('/*', k): k = t.index('*/', k) + 2; continue
        if ch in '\'"':
            q = ch; k += 1
            while t[k] != q: k += 2 if t[k] == '\\' else 1
            k += 1; continue
        if ch == '`': stack.append('`'); k += 1; continue
        if ch in '([{': depth += 1
        elif ch in ')]}':
            depth -= 1
            if ch == '}' and stack and stack[-1] == '${': stack.pop()
        elif ch == ';' and depth == 0: return k + 1
        k += 1
    raise ValueError('no end')

def decl_names(t):
    """names declared by 'a = 1, b = (x, y) => 2' at depth 0"""
    out = []; depth = 0; start = 0; k = 0; stack = []
    parts = []
    while k < len(t):
        ch = t[k]
        if stack and stack[-1] == '`':
            if ch == '\\': k += 2; continue
            if ch == '`': stack.pop()
            elif t.startswith('${', k): stack.append('${'); depth += 1; k += 2; continue
            k += 1; continue
        if t.startswith('//', k): k = t.index('\n', k); continue
        if ch in '\'"':
            q = ch; k += 1
            while t[k] != q: k += 2 if t[k] == '\\' else 1
            k += 1; continue
        if ch == '`': stack.append('`')
        elif ch in '([{': depth += 1
        elif ch in ')]}':
            depth -= 1
            if ch == '}' and stack and stack[-1] == '${': stack.pop()
        elif ch == ',' and depth == 0: parts.append(t[start:k]); start = k + 1
        k += 1
    parts.append(t[start:])
    for p in parts:
        m = re.match(r'\s*([A-Za-z_$][\w$]*)\s*=', p); assert m, ('DECL', p[:60]); out.append(m.group(1))
    return out

names = []; outp = []; k = 0
while k < len(region):
    at_line = k == 0 or region[k - 1] == '\n'
    if at_line and (region.startswith('const ', k) or region.startswith('let ', k)):
        kw = 'const ' if region.startswith('const ', k) else 'let '
        e = stmt_end(region, k); body_ = region[k + len(kw):e - 1]
        names += decl_names(body_); outp.append(body_ + ';'); k = e; continue
    if at_line and region.startswith('function ', k):
        m = re.match(r'function ([A-Za-z_$][\w$]*)', region[k:]); nm = m.group(1); names.append(nm)
        outp.append(nm + ' = function '); k += len('function '); continue
    outp.append(region[k]); k += 1
region2 = ''.join(outp)
assert len(set(names)) == len(names), [n for n in names if names.count(n) > 1]
# a name must not be declared again at the top level outside the region
rest = s[:i0] + s[i1:]
dup = [n for n in names if re.search(r'^(?:const|let|function)\s+' + re.escape(n) + r'\b', rest, re.M)]
assert not dup, ('DUP', dup)
s = s[:i0] + 'let ' + ', '.join(names) + ';\nfunction buildWorld() {\n' + region2 + '}\nbuildWorld();\n\n' + s[i1:]

# ---------------- people ----------------
rep("const me = person('พล (ฉัน)', 'me', 'adam', MY.x + 2, MY.y + 4);", "const me = person('⭐ ' + H.name(), 'me', 'adam', 5, 8);")
rep_line("const mates = [['แพร'", "const mates = [];")
# me = the player's own avatar + wardrobe (drawChar from solo-games.js); riding hides the legs like the prototype
rep("function drawPerson(g, P) { const rd = riding(P),", "function drawPerson(g, P) { if (P === me) return drawMeW(g, P); const rd = riding(P),")
rep("const me = person(", """function drawMeW(g, P) { const rd = riding(P), lift = rd ? 5 + (P.moving ? Math.round(Math.sin(P.t * 18) * .6) : 0) : 0, side = P.dir === 'left' || P.dir === 'right';
  if (rd) drawRide(g, P, rd, true);
  if (rd && side) drawRide(g, P, rd, false);
  H.drawMe(g, P, rd, lift);
  if (rd && P.dir === 'down') drawRide(g, P, rd, false); }
const me = person(""")
# rides at the live scale: bought with Prog coins, kept in progress (vil.rides) so they follow you to another device
rep("bike: ['🚲 จักรยาน', 400, 1.6,", "bike: ['🚲 จักรยาน', 3000, 1.6,")
rep("scoot: ['🛵 สกู๊ตเตอร์', 1200, 2.3,", "scoot: ['🛵 สกู๊ตเตอร์', 9000, 2.3,")
rep("F.coins -= R[1]; F.rides[sel] = 1; F.ride = sel; save();", "F.coins -= R[1]; F.rides[sel] = 1; F.ride = sel; H.rideBought(sel); save();")

# ---------------- villagers: friendship starts at 0 and is saved ----------------
rep("p: 640,", "p: 0,"); rep("p: 1310,", "p: 0,"); rep("p: 120,", "p: 0,")
rep_line("NPCS[1].known = ['cor'];", "")
rep("""    <div class="say">“${line}”</div>""", """    <div class="say">“${line}”</div>${H.jobsFor(NPCS.indexOf(N)) ? `<div class="row"><button class="pri" data-a="jobs">📦 งานส่งของ ×${H.jobsFor(NPCS.indexOf(N))} · ดู/ส่งของ</button></div>` : ''}""")
rep("    if (b.dataset.a === 'talk') { N.td = true;", "    if (b.dataset.a === 'jobs') { closeCard(); return H.jobs(NPCS.indexOf(N)); }\n    if (b.dataset.a === 'talk') { N.td = true;")

# ---------------- community farm: mine only, saved per player, capped ----------------
rep_line("const FARMER = { me: { n: 'พล',", "const FARMER = { me: { n: H.name(), col: '#ffd23f', P: me } };")
rep_line("for (const L of LOTS) if (L.owner && !OWNER_KEY[L.owner]) FARMER", "")
rep("const BOTS = ['prae', 'fon', 'ton'],", "const BOTS = [],")
rep("const F = { ride: 'walk', rides: { walk: 1 }, coins: 300, kind: 0,", "const F = { ride: 'walk', rides: { walk: 1 }, kind: 0,")
rep("\n/* ---- items: the backpack", "\n// coins are the arcade's own (Prog); not enumerable, so the farm save never stores them\nObject.defineProperty(F, 'coins', { get: () => H.coins(), set: v => H.setCoins(v), enumerable: false });\nconst MY_CAP = 8;   // my crops growing at once on the community farm\n/* ---- items: the backpack")
rep("    if (k === 'me') { if (!count(BAG, 's:' + seed))", "    if (k === 'me' && pub && COMM().filter(q => q.by === 'me' && q.c).length >= MY_CAP) return { m: `ไร่ชุมชนปลูกได้ทีละ ${MY_CAP} แปลงต่อคน · เก็บผักก่อนแล้วปลูกต่อ` };\n    if (k === 'me') { if (!count(BAG, 's:' + seed))")
rep("const yd = YIELD + (p.home === MY && gardenRank().t === 2 ? 1 : 0);", "const yd = YIELD;")
rep_line("const SAVE = 'cozyFarm3';", "const SAVE = 'vilCozy1';")
rep("function save() { try { localStorage.setItem(SAVE, JSON.stringify({ F, BAG, CHEST,", "function save() { try { localStorage.setItem(SAVE, JSON.stringify({ F, BAG, CHEST, npc: NPCS.map(N => ({ p: N.p, td: N.td, gn: N.gn, known: N.known })), day: H.day(), wk: H.week(),")
cut("function demo() {", "function load() {",
    repl="function fresh() { [['hoe', 1], ['can', 1], ['s:bok', 4]].forEach((x, i) => BAG[i] = { id: x[0], n: x[1] }); }   // a new player: hoe, can, 4 seeds\n")
rep("if (p) Object.assign(p, q); }); } else demo();",
    "if (p) Object.assign(p, q); });\n    if (Array.isArray(s.npc)) s.npc.forEach((q, i) => { const N = NPCS[i]; if (N && q) Object.assign(N, { p: Math.min(2500, q.p | 0), td: q.td && s.day === H.day(), gn: s.wk === H.week() ? q.gn | 0 : 0, known: Array.isArray(q.known) ? q.known : [] }); }); }\n  else fresh();\n  Object.assign(F.rides, H.rides()); if (!F.rides[F.ride]) F.ride = 'walk';")

rep("if (s && s.plots) { Object.assign(F, s.F);", "if (s && s.plots) { const { coins, ...f } = s.F || {}; Object.assign(F, f);")
# ---------------- community farm goes online: rooms/_vil/cfarm + rooms/_vil/corder; bag / chest / hearts in Prog ----------------
# act() gets a dry run (rules only, no bag / coin changes) so a transaction can test the rules on the server's copy of a plot
rep("function act(k, p, tool, seed) {", "function act(k, p, tool, seed, dry) {")
rep("takeFrom(BAG, 's:' + seed, 1, F.sel); }", "if (!dry) takeFrom(BAG, 's:' + seed, 1, F.sel); }")
rep("F.fwN++; F.coins += 3; F.kind++; }", "if (!dry) { F.fwN++; F.coins += 3; F.kind++; typeof Skills !== 'undefined' && Skills.addN('farm', 2, 'fw', 10, 'water'); } }")
rep("if (k === 'me') addTo(BAG, c, yd);", "if (k === 'me' && !dry) { addTo(BAG, c, yd); if (typeof Skills !== 'undefined') { Skills.crop(c); Skills.add('farm', farmXP(c), 'harvest'); } }")
LIVE_JS = r"""// ---- live community farm: every player works the same plots (rooms/_vil/cfarm/{x_y}); plots are kept forever, anyone may pick a ripe crop.
// Each tap is a transaction that runs act() on the server's copy first (dry), and only after it commits runs again here for the bag / coins.
let LIVE = false, LIVEO = false, KEY = '', OFF = 0;
const PID = p => p.x + '_' + p.y, ONLINE_ERR = { m: '📡 ต่อไร่ชุมชนไม่ได้ ลองใหม่อีกที' };
const liveKey = () => { KEY = H.farmKey ? H.farmKey() : ''; OFF = H.farmOff ? +H.farmOff() || 0 : 0; };
const colOf = k => `hsl(${[...k].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % 360} 70% 62%)`;
function who(k, n) { if (k && k !== 'me') { if (!FARMER[k]) FARMER[k] = { n: n || 'เพื่อนบ้าน', col: colOf(k) }; else if (n) FARMER[k].n = n; } return k; }
const mapK = k => k === KEY ? 'me' : k;
function fromSrv(v) { if (!v) return { o: null, by: null, bn: '', c: null, t: 0, w: 0, fw: [], rt: 0 };
  const fw = Array.isArray(v.fw) ? v.fw : v.fw ? Object.values(v.fw) : [];
  return { o: v.o || null, by: v.by ? who(mapK(v.by), v.bn) : null, bn: v.bn || '', c: v.c || null, t: v.t ? v.t - OFF : 0, w: v.w | 0, fw: fw.filter(Boolean).map(mapK), rt: v.rt ? v.rt - OFF : 0 }; }
function toSrv(p) { if (!p.o) return null;
  return { o: p.o, by: p.by ? (p.by === 'me' ? KEY : p.by) : null, bn: p.by ? (p.by === 'me' ? FARMER.me.n : nameOf(p.by)) : null, c: p.c || null,
    t: p.c ? Math.round(p.t + OFF) : 0, w: p.w | 0, fw: p.fw.map(k => k === 'me' ? KEY : k), rt: Math.round((p.rt || Date.now()) + OFF) }; }
function applyPlots(all) { liveKey(); all = all || {}; const first = !LIVE; LIVE = true;
  for (const p of COMM()) { const v = all[PID(p)], n = fromSrv(v);
    if (!first && p.by === 'me' && p.c && !n.c && v && v.hk && v.hk !== KEY) { F.kind++; toast(`🧺 ${v.hn || 'เพื่อนบ้าน'}เก็บ${cropName(p.c)}ที่คุณปลูก · +1 น้ำใจ`); }
    if (!first && !p._tx && (n.c !== p.c || n.o !== p.o || n.fw.length !== p.fw.length || n.w !== p.w)) { p.fx = gameT; p.fk = n.c && n.c !== p.c ? 's' : n.c && n.c === p.c ? 'w' : 'h'; }
    Object.assign(p, n); }
  hud(); }
function liveAct(p, tool, seed) { if (p._tx) return Promise.resolve({ m: '⏳ รอสักครู่…' });
  liveKey(); let pre = null, r = null, nv = null; p._tx = 1;
  return H.farmTx(PID(p), cur => { pre = fromSrv(cur); const q = { ...p, ...pre, fw: [...pre.fw] }; r = act('me', q, tool, seed, true);
      if (!r.ok) return undefined; nv = toSrv(q); if (tool === 'hand') Object.assign(nv, { hk: KEY, hn: FARMER.me.n }); return nv; })
    .then(res => { if (!res || !res.committed) { if (r && !r.ok) { if (pre) Object.assign(p, pre); return r; } return ONLINE_ERR; }
      Object.assign(p, pre, { fw: [...pre.fw] }); const out = act('me', p, tool, seed); Object.assign(p, fromSrv(nv)); return out; })
    .catch(() => ONLINE_ERR).finally(() => { p._tx = 0; }); }
const doAct = (p, tool, seed) => LIVE && !p.home && H.farmTx ? liveAct(p, tool, seed) : Promise.resolve(act('me', p, tool, seed));
// ---- the village order online (rooms/_vil/corder): when the bar fills, the givers are written into h, and each player claims their own reward
function applyOrder(v) { liveKey(); v = v || {}; LIVEO = true; const by = {}, nm = v.nm || {};
  for (const [k, c] of Object.entries(v.by || {})) by[who(mapK(k), nm[k])] = c | 0;
  F.order = { i: v.i | 0, n: v.n | 0, by }; F.done = v.i | 0;
  const h = v.h || {}; let paid = false;
  for (const i of Object.keys(h).map(k => +k.slice(1)).filter(i => i >= 0).sort((a, b) => a - b)) { if (i < (F.paid | 0)) continue; F.paid = i + 1;
    const mine = (h['o' + i] || {})[KEY] | 0; if (mine) { paid = true; F.coins += 50 + mine * 8; F.kind += 3; toast(`🎉 ${ORDERS[i % ORDERS.length][2].split(':')[0]} ครบแล้ว! คุณได้ ${50 + mine * 8} 🪙 +3 น้ำใจ`); } }
  if (paid) save(); if (card.style.display === 'block' && card.dataset.k === 'order') orderCard(); hud(); }
function giveOrder(id, n) { if (!LIVEO || !H.orderTx) return contribute('me', n);
  liveKey(); let add = 0;
  H.orderTx(cur => { cur = cur || {}; const i = cur.i | 0, [oid, need] = ORDERS[i % ORDERS.length], have = cur.n | 0; add = oid === id ? Math.min(n, need - have) : 0; if (add <= 0) return undefined;
      const by = { ...(cur.by || {}) }, nm = { ...(cur.nm || {}) }; by[KEY] = (by[KEY] | 0) + add; nm[KEY] = FARMER.me.n;
      if (have + add < need) return { ...cur, i, n: have + add, by, nm };
      const h = { ...(cur.h || {}), ['o' + i]: by }; for (const k of Object.keys(h).sort((a, b) => +a.slice(1) - +b.slice(1)).slice(0, -10)) delete h[k];
      return { i: i + 1, n: 0, h }; })
    .then(res => res && res.committed ? add : 0, () => 0)
    .then(got => { if (got < n) { addTo(BAG, id, n - got); toast(got ? `📋 ส่งได้ ${got} · คืน ${n - got} เข้ากระเป๋า` : '📡 ส่งไม่ได้ (ออร์เดอร์เปลี่ยนแล้ว) · คืนผักเข้ากระเป๋า'); }
      save(); hud(); if (card.style.display === 'block' && card.dataset.k === 'order') orderCard(); }); }
"""
rep("// ---- HUD + hot bar (top row of the backpack) + plot tip ----", LIVE_JS + "// ---- HUD + hot bar (top row of the backpack) + plot tip ----")
# taps go through doAct (a promise: online plots answer after the transaction)
rep("    const r = act('me', p, tool, isSeed(id) ? seedOf(id) : null);\n    if (r.ok) say(me, EMO[tool], 900, true);\n    toast(r.m); if (!r.ok && r.hint) holdFor(r.hint);\n    tipP = p; tipUntil = performance.now() + 3000; save(); hud(); };",
    "    doAct(p, tool, isSeed(id) ? seedOf(id) : null).then(r => { if (r.ok) say(me, EMO[tool], 900, true);\n    toast(r.m); if (!r.ok && r.hint) holdFor(r.hint);\n    tipP = p; tipUntil = performance.now() + 3000; save(); hud(); }); };")
rep("const r = act('me', p, tool);\n", "doAct(p, tool).then(r => {\n")
rep("    hud(); runPlots(list, tool, n); };", "    hud(); runPlots(list, tool, n); }); };")
rep("contribute('me', n); save(); hud(); orderCard(); }", "giveOrder(id, n); save(); hud(); orderCard(); }")
# saves: bag, chest, hearts, farm counters go to Prog (prog.vil.cozy, a JSON string so empty slots survive); plots are online, never saved here
rep_line("function save() { try {", "let lastSave = '';\nfunction save() { const s = JSON.stringify({ F, BAG, CHEST, npc: NPCS.map(N => ({ p: N.p, td: N.td, gn: N.gn, known: N.known })), day: H.day(), wk: H.week() });\n  if (s === lastSave) return; lastSave = s; if (H.setCozy) return H.setCozy(s); try { localStorage.setItem(SAVE, s); } catch (e) { /* private window */ } }")
rep_line("function load() { let s = null;", "function load() { let s = null, old = false;   // old = the per-browser save from before the farm went online (moved into Prog once)\n  try { if (!/[?&]fresh=1\\b/.test(location.search)) { const c = H.cozy ? H.cozy() : ''; s = c ? JSON.parse(c) : null; if (!s) { s = JSON.parse(localStorage.getItem(SAVE)); old = !!s; } } } catch (e) { s = null; }")
rep("if (s && s.plots) { const { coins, ...f }", "if (s && s.BAG) { const { coins, ...f }")
rep("s.plots.forEach((q, i) => { const p = q.x === undefined ? PLOTS[i] : PLOTS.find(z => z.x === q.x && z.y === q.y); if (p) Object.assign(p, q); });",
    "if (old) for (const q of s.plots || []) if (q && q.c && (q.by === 'me' || q.o === 'me') && PLOTS.some(z => !z.home && z.x === q.x && z.y === q.y)) addTo(BAG, 's:' + q.c, 1);   // crops from the per-browser farm: their seeds come back")
rep("  const now = Date.now(); for (const p of COMM()) if (p.o && !p.c && now - p.rt > FREE_AFTER) p.o = null; }", "  if (old) save(); }   // plots are kept forever: no weeds come back")
rep("load(); hud(); if (/[?&]farm=1", "load(); hud(); if (H.farmLive) H.farmLive(applyPlots, applyOrder); if (/[?&]farm=1")
# ---------------- my house: the live lot card does it (prices, transactions) ----------------
cut("/* ---- my house: starter → big", "function rideCard(sel) {")
cut("function homeCard() { openN = null; card.dataset.k = 'home';", "/* ============ input")
rep_line("  if (MY.building) { MY.pct = Math.max(", "")
rep_line("    if (MY.pct >= 1 && !homeToldDone)", "")
rep_line("  if ((frame.homeT = (frame.homeT || 0) + dt) > 1)", "")
rep_line("const lotTags = LOTS.map(", "")
rep_line("  LOTS.forEach((L, i) => { const [sx, sy] = scr((L.x + 2) * T + 8, hasHouse(L)", "")

# ---------------- the live game's hooks in the frame ----------------
rep("function frame(now, fixed) {\n", "function frame(now, fixed) {\n  if (!fixed && !H.visible()) { frame.last = now; return; }\n")
rep("  keyMove(dt);\n", "  keyMove(dt);\n  H.tick(dt);\n")
rep("CARS.map(c => ({ y: c.y, c }))).sort(", "CARS.map(c => ({ y: c.y, c })), H.draw(scene).map(h => ({ y: h.y, h }))).sort(")
rep("    else { const c = it.c; g.save();", "    else if (it.h) it.h.d(g);\n    else { const c = it.c; g.save();")
rep("  view = { ox, oy };\n}", "  view = { ox, oy };\n  H.overlay(ox, oy, SC, scene);\n}")
rep("function closeCard() { card.style.display = 'none';", "function closeCard() { card.style.display = 'none'; card.dataset.k = '';")
rep("card.style.display = 'block'", "cardShow()", n=s.count("card.style.display = 'block'"))
rep("function closeCard() {", "function cardShow() { card.style.display = 'block'; H.cardOpened(); }\nfunction closeCard() {")
# guarded checks of card visibility stay valid
s = s.replace("card.style.display === cardShow()", "card.style.display === 'block'")

# ---------------- DOM inside the shadow root, sized by the host ----------------
s = re.sub(r'\bdocument\.getElementById\(', 'SR.getElementById(', s)
rep("document.body.append(", "SR.append(", n=s.count("document.body.append("))
s = re.sub(r'\binnerWidth\b', 'VW()', s); s = re.sub(r'\binnerHeight\b', 'VH()', s)
rep("resize(); addEventListener('resize', () => { SC = Math.max(SC, minSC()); resize(); });",
    "resize(); new ResizeObserver(() => { SC = Math.max(SC, minSC()); resize(); }).observe(host);")
rep("const worldAt = e => [e.clientX / SC + view.ox, e.clientY / SC + view.oy];",
    "const worldAt = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / SC + view.ox, (e.clientY - b.top) / SC + view.oy]; };")
rep("const SPEED = (m => m ? +m[1] : 1)(", "const SPEED = (m => m && window.__TEST__ ? +m[1] : 1)(")

# ---------------- zoom with the mouse wheel / trackpad and two-finger pinch (12 Nov 2026), same steps as ＋ / － ----------------
rep("SR.getElementById('zout').onclick = () => { SC = Math.max(minSC(), SC - 1); resize(); };",
    """SR.getElementById('zout').onclick = () => { SC = Math.max(minSC(), SC - 1); resize(); };
const zoomBy = d => { const n = d > 0 ? Math.min(5, SC + 1) : Math.max(minSC(), SC - 1); if (n !== SC) { SC = n; resize(); } };
let wheelAcc = 0, wheelT = 0;
cv.addEventListener('wheel', e => { e.preventDefault(); const now = performance.now(); if (now - wheelT > 250) wheelAcc = 0;
  wheelAcc += e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; wheelT = now;
  if (Math.abs(wheelAcc) >= 60) { zoomBy(wheelAcc < 0 ? 1 : -1); wheelAcc = 0; wheelT = now + 120; } }, { passive: false });
const pinch = new Map(); let pinchD = 0;
const pDist = () => { const [a, b] = [...pinch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
cv.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; pinch.set(e.pointerId, [e.clientX, e.clientY]); if (pinch.size === 2) { pinchD = pDist(); me.path = []; me.after = null; } });
cv.addEventListener('pointermove', e => { if (!pinch.has(e.pointerId)) return; pinch.set(e.pointerId, [e.clientX, e.clientY]); if (pinch.size !== 2 || !pinchD) return;
  const r = pDist() / pinchD; if (r > 1.3 || r < .77) { zoomBy(r > 1 ? 1 : -1); pinchD = pDist(); } });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) cv.addEventListener(ev, e => { pinch.delete(e.pointerId); if (pinch.size < 2) pinchD = 0; });""")

# ---------------- input: live pills first, then the map; tower / board / lots go to the live game ----------------
rep("  if (scene) return null;\n  for (const B of BUILDINGS)",
    "  if (scene && scene.mach) { const cx = Math.floor(wx / T), on = (c, r) => cx === c && wy >= r * T - 13 && wy < (r + 1) * T;\n"
    "    const M = scene.mach.find(m => on(m.x, m.y)); if (M) return { mach: M }; if (on(...scene.board)) return { arank: 1 };\n"
    "    if (on(...scene.gacha)) return { gacha: 1 }; if (on(...scene.party)) return { party: 1 }; if (on(...scene.alist)) return { alist: 1 }; }\n"
    "  if (scene) return null;\n  if (wx >= TOWER.x * T && wx < (TOWER.x + TOWER.w) * T && wy > 0 && wy < 7 * T + 4) return { tower: 1 };\n  if (Math.floor(wx / T) === BOARD[0] && wy > BOARD[1] * T - 12 && wy < (BOARD[1] + 1) * T) return { board: 1 };\n  for (const B of BUILDINGS)")
rep("  const [wx, wy] = worldAt(e), hit = pick(wx, wy);\n",
    "  { const b = cv.getBoundingClientRect(); if (H.tap(e.clientX - b.left, e.clientY - b.top)) return; }\n  const [wx, wy] = worldAt(e), hit = pick(wx, wy);\n  if (hit?.tower) return H.tower();\n  if (hit?.board) return H.board();\n  if (hit?.mach) return playAt(hit.mach);\n  if (hit?.arank) return H.arcadeRank();\n  if (hit?.gacha) return playAt({ x: scene.gacha[0], y: scene.gacha[1] }, () => H.gacha());\n  if (hit?.party) return playAt({ x: scene.party[0], y: scene.party[1] }, () => H.party());\n")
rep("h?.lot || h?.plot", "h?.mach || h?.arank || h?.alist || h?.gacha || h?.party || h?.lot || h?.plot")
rep("  if (hit?.lot) return visit([hit.lot.x + 2, hit.lot.y + 3], () => lotCard(hit.lot), 3);", "  if (hit?.lot) return H.lot(hit.lot.live);")
rep("addEventListener('keydown', e => { const k = KEYS[e.key.toLowerCase()];", "addEventListener('blur', () => held.clear());\naddEventListener('keydown', e => { if (!e.key || !H.visible() || H.typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.key.toLowerCase()];")
rep_line("SR.getElementById('gohome').onclick = ", "SR.getElementById('gohome').onclick = () => { closeCard(); H.home(); };\nSR.getElementById('goarc').onclick = () => { closeCard(); if (H.arcGo) H.arcGo(); else warpArc(); };")


# leftovers of the prototype house section
cut("// a neighbour's house: visit, help water", "const helpNeed = p =>")
cut("function homeSim() {", "function botThink(k) {")
rep("  HOME, MY, homeCard, upCard, gardenCard, homeSim,\n", "  MY,\n")
rep("BUILDINGS, CARS, lotCard, rideCard, gardenRank, runPlots,", "BUILDINGS, CARS, rideCard, runPlots,")
rep("friendsCard, lotCard, give,", "friendsCard, give,")

# ---------------- arcade readability (13 Nov 2026): tight zoom for the hall, 📋 list sign ----------------
rep("  if (hit?.arank) return H.arcadeRank();\n", "  if (hit?.arank) return H.arcadeRank();\n  if (hit?.alist) return H.arcList();\n")
rep("const sceneRect = s => s ? {", "const sceneRect = s => s && s.kind === 'arcade' ? { x: s.x0 * T - 4, y: s.y0 * T - 8, w: s.w * T + 8, h: (s.h + 1) * T + 8 } : s ? {")   # hall: no dark margin, so it centres on a phone
rep("Math.floor(Math.min(VW() / ((s.w + 3) * T), (VH() - 120) / ((s.h + 3) * T)))",
    "Math.floor(s.kind === 'arcade' ? Math.min(VW() / (s.w * T + 8), (VH() - 24) / ((s.h + 1) * T + 8)) : Math.min(VW() / ((s.w + 3) * T), (VH() - 120) / ((s.h + 3) * T)))")

# ---------------- phone QoL (12 Nov 2026): ☰ side menu, compact chips, one big action button, stacked name tags, zoom memory, haptics ----------------
css += ('#more{display:none}\n'
        '@media (max-width:719px){#title{font-size:11px;padding:2px 8px;top:8px;left:8px;border-width:2px;border-radius:10px}'
        '#farmhud{font-size:11px;padding:2px 8px;top:36px;left:8px;border-width:2px;border-radius:10px}#toast{top:66px}'
        '.side{top:8px;right:8px;gap:6px}#more{display:block}.side:not(.open)>.btn:not(#more){display:none}.side.open .lbl{display:inline}}\n'
        '@media (pointer:coarse){#zin,#zout{display:none}}\n'
        '#act{position:absolute;right:10px;bottom:96px;z-index:4;display:none;width:66px;height:66px;border-radius:50%;padding:0;'
        'background:var(--pink);color:#fff;font-size:11px;line-height:1.1;white-space:normal;box-shadow:0 3px 0 var(--ink)}#act b{display:block;font-size:22px;line-height:1.1}\n')
assert body.count('<div class="side">') == 1
body = body.replace('<div class="side">', '<div class="side"><button class="btn" id="more" type="button" aria-label="เมนู">☰</button>', 1)
assert body.count('id="gohome"') == 1
body = body.replace('<button class="btn" id="gofarm"', '<button class="btn" id="goarc" type="button" aria-label="ไปตึกเกม">🕹️<span class="lbl"> ตึกเกม</span></button>\n  <button class="btn" id="gofarm"', 1)
assert 'id="goarc"' in body
body = body.replace('<canvas id="ov"></canvas>', '<canvas id="ov"></canvas><button class="btn" id="act" type="button"></button>', 1)
assert 'id="act"' in body

# the tap dispatch becomes useHit(hit) so the action button can reuse it
_a = "  const [wx, wy] = worldAt(e), hit = pick(wx, wy);\n"
_b = "  closeCard(); me.after = null; go(me, [Math.floor(wx / T), Math.floor(wy / T)]);\n"
assert s.count(_a) == 1 and s.count(_b) == 1
_i = s.index(_a) + len(_a); _j = s.index(_b, _i); _body = s[_i:_j]
assert _body.count('  if (hit?.') >= 10, _body[:200]
_fn = re.sub(r'return ([^;]+);', r'return (\1, true);', _body)
s = s[:_i] + "  if (useHit(hit)) return;\n" + s[_j:]
_k = s.index("cv.addEventListener('pointerdown', e => {", s.index('function pick('))
s = s[:_k] + "function useHit(hit) {\n" + _fn + "  return false;\n}\n" + s[_k:]

# name tags: me first, then the lowest on screen; a tag that would cover one already placed moves up
rep("  for (const P of people) { const [sx, sy] = scr(P.px, P.py - 31); show(P.el, sx, sy, sceneOf(cellOf(P)) === scene); }",
    """  { const L = []; TAGR = [];
    for (const P of people) { const [sx, sy] = scr(P.px, P.py - 31); show(P.el, sx, sy, sceneOf(cellOf(P)) === scene); if (P.el.style.display !== 'none') L.push([P, sx, sy]); }
    L.sort((a, b) => (b[0] === me) - (a[0] === me) || b[2] - a[2]);
    for (const [P, sx, sy0] of L) { const el = P.el; if (el._wt !== el.textContent || !el._w) { el._wt = el.textContent; el._w = el.offsetWidth; el._h = el.offsetHeight; }
      const w = el._w || 60, h = el._h || 20; let sy = sy0;
      for (let k = 0; k < 6; k++) { const o = TAGR.find(r => Math.abs(r[0] - sx) < (r[2] + w) / 2 + 2 && sy - h < r[1] && r[1] - r[3] < sy); if (!o) break; sy = o[1] - o[3] - 2; }
      if (sy !== sy0) el.style.top = sy + 'px'; TAGR.push([sx, sy, w, h]); } }""")
rep("if (r.ok) say(me, EMO[tool], 900, true);", "if (r.ok) { say(me, EMO[tool], 900, true); if (TOUCH && navigator.vibrate) navigator.vibrate(12); }")

MOBILE = r"""// ---- phone QoL: ☰ folds the side buttons, one big button does whatever is right next to you, zoom is remembered ----
{ const side = SR.querySelector('.side'), more = SR.getElementById('more');
  more.onclick = e => { e.stopPropagation(); side.classList.toggle('open'); };
  side.addEventListener('click', e => { if (e.target.closest('.btn') && e.target.closest('.btn') !== more) side.classList.remove('open'); });
  cv.addEventListener('pointerdown', () => side.classList.remove('open')); }
try { const z = +localStorage.getItem('vilZoom'); if (!scene && z >= minSC() && z <= 5) { SC = z; resize(); } } catch (e) {}
const actB = SR.getElementById('act');
const ACT_TH = { npc: ['💬', 'คุย'], mach: ['🕹️', 'เล่น'], gacha: ['🎰', 'กาชา'], party: ['🎉', 'ปาร์ตี้'], alist: ['📋', 'รายชื่อเกม'], arank: ['🏆', 'อันดับ'], plot: ['🌱', ''],
  enter: ['🚪', 'เข้า'], shop: ['🛒', 'ร้าน'], orders: ['📋', 'ออเดอร์'], chest: ['📦', 'กล่อง'], board: ['📌', 'บอร์ด'], tower: ['🏢', 'ตึก'], lot: ['🏠', 'บ้าน'] };
const ACT_ORDER = Object.keys(ACT_TH);
function nearAct() {
  const [cx, cy] = cellOf(me), [fx, fy] = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }[me.dir] || [0, 1], here = sceneOf(cellOf(me));
  const N = NPCS.find(N => sceneOf(cellOf(N.P)) === here && cdist(cellOf(N.P), [cx, cy]) <= 1); if (N) return { npc: N };
  if (!scene) { const p = frontPlot(); if (p) return { plot: p }; }
  let best = null, bs = 1e9;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const h = pick((cx + dx + .5) * T, (cy + dy + .5) * T); if (!h || h.plot || h.npc) continue;
    const k = ACT_ORDER.findIndex(n => h[n]); if (k < 0) continue;
    // the cell you face wins, then straight up (machines, doors and boards sit above where you stand), then the rest; type order breaks ties
    const sc = (dx === fx && dy === fy ? 0 : dx === 0 && dy === -1 ? 1 : Math.abs(dx) + Math.abs(dy) + 1) * 100 + k; if (sc < bs) { bs = sc; best = h; } }
  return best; }
let actH = null, actSig = '', zSaved = SC;
setInterval(() => {
  if (!scene && SC !== zSaved) { zSaved = SC; try { localStorage.setItem('vilZoom', SC); } catch (e) {} }
  const h = TOUCH && H.visible() && !me.path.length && card.style.display !== 'block' ? nearAct() : null; actH = h;
  let k = h ? ACT_ORDER.find(n => h[n]) : ''; let [em, lb] = k ? ACT_TH[k] : ['', ''];
  if (k === 'mach') { const gm = H.games().find(x => x.id === h.mach.id); if (gm) em = gm.emoji;
    const [cx, cy] = cellOf(me); if (cx === h.mach.x && cy === h.mach.y + 1) { k = ''; } }   // standing at it: village.js shows the cabinet card with ▶ เล่น
  if (k === 'plot') { lb = (selEl.textContent || '').replace(/\s*\(.*$/, '').slice(0, 10) || 'ใช้'; }
  const sig = k + lb; if (sig === actSig) return; actSig = sig;
  actB.style.display = k ? 'block' : 'none'; actB.innerHTML = k ? `<b>${em}</b>${lb}` : ''; }, 200);
actB.onclick = e => { e.stopPropagation(); if (actH) useHit(actH); };
"""
s = s.replace("@@API@@", MOBILE + "@@API@@")
# hoisted so the frame loop (defined earlier) can fill it
rep("const people = [];", "const people = [], TOUCH = matchMedia('(pointer:coarse)').matches; var TAGR = [];")
# ---------------- 🎨 ride colours (13 Nov 2026): every ride comes in 8 paints; pick free before buying, repaint later for RPAINT; coworkers see it ----------------
m = re.search(r"const RIDE_SPR = \(\(\) => \{(.*?)\} \}; \}\)\(\);", s, re.S)
assert m, 'RIDE_SPR'
mk = m.group(1)
mk_bike, mk_scoot = mk.split('    scoot:')
mk_bike = mk_bike.replace("'#3a86ff'", 'M').replace("'#2f6fd6'", 'Sd')
mk_scoot = mk_scoot.replace("'#ff5c8a'", 'M').replace("'#d94673'", 'Sd')
assert 'M' in mk_bike and 'Sd' in mk_scoot
s = s.replace(m.group(0), """const rideMk = (M, Sd) => {""" + mk_bike + '    scoot:' + mk_scoot + """} }; };
// paint list: [name, body colour]; the shade is derived. RDEF = each ride's factory colour (what it looked like before paints)
const RCOL = { blue: ['ฟ้า', '#3a86ff'], pink: ['ชมพู', '#ff5c8a'], red: ['แดง', '#e63946'], orange: ['ส้ม', '#ff9f1c'], yellow: ['เหลือง', '#f7c531'], green: ['เขียว', '#2ec27e'], purple: ['ม่วง', '#9b5de5'], black: ['ดำ', '#3d3a44'] };
const RDEF = { bike: 'blue', scoot: 'pink' }, RPAINT = 300, RSC = {};
const rShade = h => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .8).toString(16).padStart(2, '0')).join('');
const rcolOk = (k, c) => RCOL[c] ? c : RDEF[k] || 'blue';
const rideSpr = (k, c) => { c = rcolOk(k, c); const id = k + ':' + c; if (!RSC[id]) { const all = rideMk(RCOL[c][1], rShade(RCOL[c][1])); for (const r of Object.keys(all)) RSC[r + ':' + c] = all[r]; } return RSC[id]; };
const RIDE_SPR = rideMk('#3a86ff', '#2f6fd6');   // which rides have sprites (and their default look)""", 1)
rep("function drawRide(g, P, k, back) { const S = RIDE_SPR[k],",
    "function drawRide(g, P, k, back, col) { const S = rideSpr(k, col || (P === me ? F.rcol[k] : '')),")
rep("const F = { ride: 'walk', rides: { walk: 1 },", "const F = { ride: 'walk', rides: { walk: 1 }, rcol: {},")
a = s.index('function rideCard(sel) {'); b = s.index('let lastRide')
s = s[:a] + r"""function rideCard(sel, pick) { openN = null; card.dataset.k = 'rides'; card.anchor = null; sel = sel || F.ride; F.rcol = F.rcol || {};
  const R = RIDES[sel], own = F.rides[sel], ok = F.coins >= R[1], paint = !!RIDE_SPR[sel], cur = rcolOk(sel, F.rcol[sel]), pk = paint && RCOL[pick] ? pick : cur, repaint = own && paint && pk !== cur;
  const prev = (k, c) => { if (!RIDE_SPR[k]) return '<span style="font-size:26px">🚶</span>'; const im = rideSpr(k, c).side; return `<img src="${im.toDataURL()}" alt="" style="width:${im.width * 3}px;image-rendering:pixelated">`; };
  card.innerHTML = `<h3>🚲 ยานพาหนะ</h3><p class="sub">ซื้อครั้งเดียว ใช้ได้ตลอด · ขี่ได้เฉพาะนอกบ้าน · กดปุ่ม R สลับขี่/เดิน</p>
    <div class="opts">${Object.entries(RIDES).map(([k, r]) => `<button data-k="${k}" class="${k === sel ? 'pri' : ''}">${r[0]}<br><small>${F.rides[k] ? (F.ride === k ? '✅ ใช้อยู่' : 'มีแล้ว') : r[1].toLocaleString() + ' 🪙'} · ×${r[2]}</small></button>`).join('')}</div>
    <div class="pv" style="justify-content:center;align-items:center;gap:12px;margin-top:8px">${prev(sel, pk)}<div><b>${R[0]}</b>${paint ? ` · สี${RCOL[pk][0]}` : ''}<br><small>${R[3]}</small></div></div>
    ${paint ? `<div class="sws">${Object.entries(RCOL).map(([c, v]) => `<button class="sw${c === pk ? ' on' : ''}" data-c="${c}" title="${v[0]}" aria-label="สี${v[0]}" style="background:${v[1]}"></button>`).join('')}</div>
    <p class="sub" style="text-align:center">${own ? `แตะสีเพื่อดูก่อน · ทาสีใหม่ ${RPAINT} 🪙` : 'เลือกสีก่อนซื้อได้ฟรี'}</p>` : ''}
    <div class="row">${repaint ? `<button class="pri" data-a="paint" ${F.coins >= RPAINT ? '' : 'disabled'}>${F.coins >= RPAINT ? `🎨 ทาสี${RCOL[pk][0]} · ${RPAINT} 🪙` : `ขาดอีก ${(RPAINT - F.coins).toLocaleString()} 🪙`}</button><button data-c="${cur}">ไม่เอา</button>`
      : own ? (F.ride === sel ? '<button disabled>✅ ใช้อยู่</button>' : `<button class="pri" data-a="use">ใช้${R[0].split(' ')[1]}</button>`)
      : `<button class="pri" data-a="buy" ${ok ? '' : 'disabled'}>${ok ? `ซื้อ${paint ? 'สี' + RCOL[pk][0] : ''} · ${R[1].toLocaleString()} 🪙` : `ขาดอีก ${(R[1] - F.coins).toLocaleString()} 🪙`}</button>`}<button data-a="x">ปิด</button></div>`;
  cardShow();
  card.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.c) return rideCard(sel, b.dataset.c);
    if (b.dataset.k) return rideCard(b.dataset.k); const a = b.dataset.a; if (a === 'x') return closeCard();
    if (a === 'buy' && F.coins >= R[1]) { F.coins -= R[1]; F.rides[sel] = 1; F.ride = sel; if (paint) F.rcol[sel] = pk; H.rideBought(sel); save(); hud(); toast(`${R[0]} ของคุณแล้ว! ขี่ได้เลย`); return rideCard(sel); }
    if (a === 'paint' && F.coins >= RPAINT) { F.coins -= RPAINT; F.rcol[sel] = pk; if (H.ridePaint) H.ridePaint(sel, RPAINT); save(); hud(); toast(`🎨 ${R[0]} สี${RCOL[pk][0]}แล้ว −${RPAINT} 🪙`); return rideCard(sel); }
    if (a === 'use') { F.ride = sel; save(); toast(sel === 'walk' ? '🚶 ลงเดิน' : `${R[0]} ขึ้นขี่แล้ว`); return rideCard(sel); } }; }
""" + s[b:]
css += ('.sws{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:8px 0 2px}'
        '.sws .sw{width:44px;height:44px;min-width:0;border-radius:50%;padding:0;border:3px solid #fff;box-shadow:0 0 0 2px var(--ink)}'
        '.sws .sw.on{box-shadow:0 0 0 3px var(--ink),0 0 0 6px var(--pink)}\n')

# ---------------- 🌳 deco tree (12 Nov 2026): it was planted at X - 1, outside the lot, which is the walkway beside the park; now the yard's front-right corner past the garden fence ----------------
rep("  if (has('t')) tree(X - 1, Y + 2, 'sap');", "  if (has('t')) tree(X + 10, Y + 3, 'sap');")

# ---------------- 🎥 free camera (12 Nov 2026, like a MOBA): drag the map or rest the mouse at the edge to look around, tap/click = walk there;
# 🎯 button / C / Space snaps back. Taps now act on release, so a drag never walks or opens a card.
_eb = '<button class="btn" id="exit" type="button">🚪 ออกไปข้างนอก</button>'
assert body.count(_eb) == 1
body = body.replace(_eb, _eb + '<button class="btn" id="camb" type="button" hidden>🎯 กลับมาที่ตัวฉัน</button>')
css += '#camb{position:absolute;left:50%;top:10px;transform:translateX(-50%);z-index:3;min-height:44px;background:var(--pink);color:#fff}#camb[hidden]{display:none}\n'
# camera at eye level (2 Dec 2026): the farm tool bar is gone, so stop looking 26 px below you; on phones the status panel
# covers the top, so centre the player in the open area under it (H.topInset = CSS px the panel takes from the top)
rep("  const camY = me.py + (scene ? 0 : 26);   // at the farm look a little lower, so the tool bar doesn't hide the plots below you",
    "  const camY = me.py - (H.topInset ? H.topInset() : 0) / 2 / SC;   // player sits mid-way in the open area under the status panel")
rep("const cam = { x: me.px, y: me.py }, bubbles = [], held = new Set();",
    "const cam = { x: me.px, y: me.py, free: false, ex: 0, ey: 0, eT: 0 }, bubbles = [], held = new Set();")
rep("  cam.x += (me.px - cam.x) * Math.min(1, dt * 5); cam.y += (camY - cam.y) * Math.min(1, dt * 5);",
    "  if (!cam.free) { cam.x += (me.px - cam.x) * Math.min(1, dt * 5); cam.y += (camY - cam.y) * Math.min(1, dt * 5); }\n"
    "  else if ((cam.ex || cam.ey) && performance.now() - cam.eT > 350) { cam.x += cam.ex * 22 * T * dt; cam.y += cam.ey * 22 * T * dt; }   // edge pan after a short rest at the edge\n"
    "  if (camB.hidden === cam.free) camB.hidden = !cam.free;")
rep("  const ox = fit(cam.x, sr.w, sr.x, cv.width), oy = fit(cam.y, sr.h, sr.y, cv.height);",
    "  if (cam.free) { const cl = (c, a, len, b) => len <= b ? a + len / 2 : Math.max(a + b / 2, Math.min(a + len - b / 2, c)); cam.x = cl(cam.x, sr.x, sr.w, cv.width); cam.y = cl(cam.y, sr.y, sr.h, cv.height); }\n"
    "  const ox = fit(cam.x, sr.w, sr.x, cv.width), oy = fit(cam.y, sr.h, sr.y, cv.height);")
rep("scene = s; cam.x = me.px; cam.y = me.py;", "scene = s; cam.free = false; cam.x = me.px; cam.y = me.py;")
cut("cv.addEventListener('pointerdown', e => {\n  { const b = cv.getBoundingClientRect(); if (H.tap(", "cv.addEventListener('pointermove', e => { const [wx, wy] = worldAt(e), h = pick(wx, wy);", repl="""// press = maybe a drag; release without moving = the old tap (walk there / open what's under it)
let drag = null;
function tapAt(e) {
  { const b = cv.getBoundingClientRect(); if (H.tap(e.clientX - b.left, e.clientY - b.top)) return; }
  const [wx, wy] = worldAt(e), hit = pick(wx, wy);
  if (useHit(hit)) return;
  closeCard(); me.after = null; go(me, [Math.floor(wx / T), Math.floor(wy / T)]);
}
function camHome() { if (!cam.free) return false; cam.free = false; cam.ex = cam.ey = 0; return true; }
cv.addEventListener('pointerdown', e => { if (e.button > 0 || pinch.size >= 2) { drag = null; return; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, t: e.pointerType }; });
cv.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && !drag) { const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, E = 18;
    const ex = x < E ? -1 : x > b.width - E ? 1 : 0, ey = y < E ? -1 : y > b.height - E ? 1 : 0;
    if (ex !== cam.ex || ey !== cam.ey) { cam.ex = ex; cam.ey = ey; cam.eT = performance.now(); if (ex || ey) cam.free = true; } }
  if (!drag || drag.id !== e.pointerId) return; if (pinch.size >= 2) { drag = null; return; }
  if (!drag.moved) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < (drag.t === 'touch' ? 12 : 6)) return; drag.moved = true; cam.free = true; drag.cx = view.ox + cv.width / 2; drag.cy = view.oy + cv.height / 2; cv.style.cursor = 'grabbing'; try { cv.setPointerCapture(e.pointerId); } catch (_) {} }
  cam.x = drag.cx - (e.clientX - drag.x) / SC; cam.y = drag.cy - (e.clientY - drag.y) / SC; });
cv.addEventListener('pointerup', e => { const d = drag; drag = null; if (!d || d.id !== e.pointerId) return; if (d.moved) { cv.style.cursor = CUR.arrow; return; } tapAt(e); });
cv.addEventListener('pointercancel', () => { drag = null; });
cv.addEventListener('pointerleave', () => { cam.ex = cam.ey = 0; });
camB.onclick = () => camHome();
""")
rep("const k = KEYS[e.key.toLowerCase()]; if (k) { held.add(k); e.preventDefault(); return; }",
    "const k = KEYS[e.key.toLowerCase()]; if (k) { held.add(k); cam.free = false; e.preventDefault(); return; }")
rep("  if (scene) return; const n = '123456'.indexOf(e.key);",
    "  if ((e.key.toLowerCase() === 'c' || e.key === ' ' && !(!scene && frontPlot())) && camHome()) { e.preventDefault(); return; }\n  if (scene) return; const n = '123456'.indexOf(e.key);")
rep("exitB = SR.getElementById('exit'),", "exitB = SR.getElementById('exit'), camB = SR.getElementById('camb'),")

# ---------------- ✨ juice (12 Nov 2026): one small particle kit in world space — tap rings, dust under feet and wheels, farm-action bursts,
# coin pops (+N 🪙 rising from you with gold sparks), a ring when the camera snaps back, buttons that squish. village.js uses it through W.fx.
rep("const cam = { x: me.px, y: me.py, free: false, ex: 0, ey: 0, eT: 0 }, bubbles = [], held = new Set();",
    "const cam = { x: me.px, y: me.py, free: false, ex: 0, ey: 0, eT: 0 }, bubbles = [], held = new Set();\n"
    "const FX = [];   // { k: ring | puff | heart | spark, x, y, vx, vy, g (gravity), life, t (< 0 = waits), s (size), c }\n"
    "function fxAdd(o) { if (FX.length < 260) FX.push(Object.assign({ k: 'spark', t: 0, vx: 0, vy: 0, g: 0, life: .6, s: 2, c: '#fff' }, o)); }\n"
    "function fxBurst(x, y, n, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, sp = (o.sp || 40) * (.45 + Math.random() * .75);\n"
    "  fxAdd({ ...o, x: x + (Math.random() - .5) * (o.spread || 4), y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), c: Array.isArray(o.c) ? o.c[i % o.c.length] : o.c || '#fff' }); } }\n"
    "const fxRing = (x, y, c = '#fff') => { fxAdd({ k: 'ring', x, y, life: .5, c }); fxAdd({ k: 'ring', x, y, life: .5, t: -.12, c: '#ffd23f' }); };\n"
    "function fxDraw(g, dt) { for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t += dt; if (f.t >= f.life) { FX.splice(i, 1); continue; } if (f.t < 0) continue;\n"
    "  f.x += f.vx * dt; f.y += f.vy * dt; f.vy += f.g * dt; const k = f.t / f.life; g.globalAlpha = Math.min(1, (1 - k) * 1.6); g.fillStyle = f.c;\n"
    "  if (f.k === 'ring') { g.strokeStyle = f.c; g.lineWidth = 1.5; const r = 3 + k * 10; g.beginPath(); g.ellipse(f.x, f.y, r, r * .45, 0, 0, 7); g.stroke(); }\n"
    "  else if (f.k === 'puff') { g.beginPath(); g.arc(f.x, f.y, f.s * (1 + k * 1.2), 0, 7); g.fill(); }\n"
    "  else if (f.k === 'heart') { const x = Math.round(f.x), y = Math.round(f.y); g.fillRect(x - 2, y - 1, 2, 2); g.fillRect(x + 1, y - 1, 2, 2); g.fillRect(x - 2, y, 5, 2); g.fillRect(x - 1, y + 2, 3, 1); g.fillRect(x, y + 3, 1, 1); }\n"
    "  else { const s = f.s * (k < .5 ? 1 : 2 - k * 2); g.fillRect(Math.round(f.x - s / 2), Math.round(f.y - s / 2), Math.max(1, Math.ceil(s)), Math.max(1, Math.ceil(s))); } }\n"
    "  g.globalAlpha = 1; }\n"
    "const sfx = n => { try { if (typeof SFX !== 'undefined' && SFX[n]) SFX[n](); } catch (_) {} };\n"
    "function coinPop(d) { const el = document.createElement('div'); el.className = 'pop'; el.style.color = d > 0 ? '#d98a00' : '#8a6a55'; el.textContent = (d > 0 ? '+' : '−') + Math.abs(d).toLocaleString() + ' 🪙'; SR.append(el);\n"
    "  bubbles.push({ P: me, el, until: performance.now() + (d > 0 ? 1300 : 1000), pop: true }); requestAnimationFrame(() => { el.style.transform = 'translate(-50%,-180%)'; el.style.opacity = '0'; });\n"
    "  if (d > 0) { fxBurst(me.px, me.py - 16, Math.min(16, 5 + (d / 60 | 0)), { c: ['#ffd23f', '#fff3a0', '#ffb703'], sp: 55, up: 35, g: 110, life: .75, s: 2.2, spread: 8 }); sfx('good'); } }")
rep("\n  g.restore();\n  const tn = tint(hour, !!scene);", "\n  fxDraw(g, dt);\n  g.restore();\n  const tn = tint(hour, !!scene);")
rep("  if (camB.hidden === cam.free) camB.hidden = !cam.free;",
    "  if (camB.hidden === cam.free) camB.hidden = !cam.free;\n"
    "  { const mv = Math.hypot(me.px - (frame.lx ?? me.px), me.py - (frame.ly ?? me.py)), rd = riding(me); frame.lx = me.px; frame.ly = me.py;   // dust under your feet / wheels\n"
    "    if (mv > .05 && mv < 20 && (frame.dT = (frame.dT || 0) - dt) <= 0) { frame.dT = rd ? .07 : .26;\n"
    "      fxAdd({ k: 'puff', x: me.px + (Math.random() - .5) * 5, y: me.py + 1, vx: (Math.random() - .5) * 8, vy: -6, life: rd ? .45 : .35, s: rd ? 1.6 : 1.1, c: scene ? 'rgba(200,180,160,.45)' : 'rgba(236,222,196,.8)' }); } }\n"
    "  if ((frame.cT = (frame.cT || 0) - dt) <= 0) { frame.cT = .25; const c = H.coins() | 0; if (frame.c0 != null && c !== frame.c0) coinPop(c - frame.c0); frame.c0 = c; }   // every coin change pops")
rep("  closeCard(); me.after = null; go(me, [Math.floor(wx / T), Math.floor(wy / T)]);\n}",
    "  closeCard(); me.after = null; go(me, [Math.floor(wx / T), Math.floor(wy / T)]); fxRing(Math.floor(wx / T) * T + 8, Math.floor(wy / T) * T + 13); sfx('tick');\n}")
rep("function camHome() { if (!cam.free) return false; cam.free = false; cam.ex = cam.ey = 0; return true; }",
    "function camHome() { if (!cam.free) return false; cam.free = false; cam.ex = cam.ey = 0; fxRing(me.px, me.py + 2); sfx('tick'); return true; }")
rep("doAct(p, tool, isSeed(id) ? seedOf(id) : null).then(r => { if (r.ok) { say(me, EMO[tool], 900, true);",
    "doAct(p, tool, isSeed(id) ? seedOf(id) : null).then(r => { if (r.ok) { say(me, EMO[tool], 900, true); fxFarm(p, tool);")
rep("function frontPlot() {",
    "const FXT = { hoe: ['#8a5a3c', '#b98a5e', '#6b4429'], can: ['#7fd3ff', '#3f86c4', '#ffffff'], seed: ['#5fae4a', '#a8e07a'], hand: ['#ffd23f', '#ffffff', '#ff9f43', '#5fbf5a'] };\n"
    "function fxFarm(p, tool) { const x = p.x * T + 8, y = p.y * T + 10;\n"
    "  if (tool === 'hoe') fxBurst(x, y, 9, { k: 'puff', c: FXT.hoe, sp: 30, up: 18, g: 60, life: .45, s: 1.4, spread: 10 });\n"
    "  else if (tool === 'can') fxBurst(x, y - 8, 12, { c: FXT.can, sp: 22, up: -10, g: 160, life: .55, s: 1.6, spread: 12 });\n"
    "  else if (tool === 'seed') fxBurst(x, y, 7, { c: FXT.seed, sp: 30, up: 25, g: 90, life: .5, s: 1.6 });\n"
    "  else { fxBurst(x, y - 4, 16, { c: FXT.hand, sp: 60, up: 55, g: 140, life: .7, s: 2.2, spread: 8 }); fxRing(x, y + 3); }\n"
    "  sfx(tool === 'hand' ? 'good' : 'tick'); }\n"
    "function frontPlot() {")
css += ('button{transition:transform .08s}button:not(#exit):not(#camb):active{transform:scale(.93)}#exit:active,#camb:active{transform:translateX(-50%) scale(.93)}'
        '#camb:not([hidden]){animation:cbIn .28s cubic-bezier(.3,1.6,.5,1)}@keyframes cbIn{from{transform:translateX(-50%) scale(.4);opacity:0}}\n')

# ---------------- smart tap, no hot bar (owner, 2 Dec 2026) ----------------
# tapping a plot does its next step: weedy → till, tilled → plant your chosen seed, growing → water, ripe → harvest.
# Tools and seeds may sit anywhere in the bag. The first planting (or when that seed runs out) opens a seed picker.
rep("    const tool = ripe(p) ? 'hand' : id === 'hoe' || id === 'can' ? id : isSeed(id) ? 'seed' : 'hand';\n",
    "    const tool = smartTool(p), sd = tool === 'seed' ? pickSeed() : null;\n    if (tool === 'seed' && !sd) return seedCard(p);\n")
rep("doAct(p, tool, isSeed(id) ? seedOf(id) : null).then(r => {", "doAct(p, tool, sd).then(r => {")
rep("function useItem(p) { const id = heldId();",
    "const mayPlant = p => p.home ? p.o === 'me' : !!p.o;\n"
    "function smartTool(p) { return ripe(p) ? 'hand' : !p.o ? 'hoe' : !p.c ? (mayPlant(p) ? 'seed' : 'hand') : 'can'; }\n"
    "function pickSeed() { return F.seed && count(BAG, 's:' + F.seed) ? F.seed : null; }\n"
    "// seed picker: one button per seed kind in the bag; picking plants on the plot you tapped (if any) and is remembered\n"
    "function seedCard(p) { openN = null; card.dataset.k = 'seeds'; card.anchor = null;\n"
    "  const ids = [...new Set(BAG.filter(x => x && isSeed(x.id)).map(x => x.id))];\n"
    "  card.innerHTML = `<h3>🌱 เลือกเมล็ดที่จะปลูก</h3><p class=\"sub\">${ids.length ? 'แตะแปลงที่พรวนแล้ว จะปลูกเมล็ดนี้ให้เลย · เปลี่ยนได้ที่ปุ่มเมล็ดด้านล่าง' : 'ไม่มีเมล็ดในกระเป๋า — ซื้อที่ 🛒 ร้านเมล็ด'}</p>`\n"
    "    + (ids.length ? `<div class=\"grid6\">${ids.map(id => slotHTML(BAG, BAG.findIndex(x => x && x.id === id), 'sd', seedOf(id) === F.seed).replace('<button', `<button title=\"${cropName(seedOf(id))} ×${count(BAG, id)}\"`)).join('')}</div>` : '')\n"
    "    + `<div class=\"row\">${ids.length ? '' : '<button data-a=\"shop\">🛒 ไปร้านเมล็ด</button>'}<button data-a=\"x\">ปิด</button></div>`;\n"
    "  card.style.display = 'block';\n"
    "  card.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'x') return closeCard();\n"
    "    if (b.dataset.a === 'shop') { closeCard(); return travel(me, SPOTS.shop); }\n"
    "    if (b.dataset.k === 'sd') { const x = BAG[+b.dataset.i]; if (!x) return; F.seed = seedOf(x.id); save(); hud(); closeCard(); if (p) useItem(p); } }; }\n"
    "function useItem(p) {")
rep("  toolsEl.innerHTML = BAG.slice(0, HOT).map((x, i) => slotHTML(BAG, i, 'h').replace('class=\"slot', `class=\"slot${F.sel === i ? ' on' : ''}`).replace('</button>', typeof Phone !== 'undefined' && Phone.touch ? '</button>' : `<span class=\"k\">${i + 1}</span></button>`)).join('')   // no key numbers on touch (PRD phone-first 7.3)\n"
    "    + '<button class=\"slot bagb\" data-a=\"bag\" aria-label=\"กระเป๋า\">🎒</button>';\n"
    "  const s = BAG[F.sel]; selEl.textContent = s ? itemName(s.id) + (s.n > 1 ? ' ×' + s.n : '') : '✋ มือเปล่า'; }",
    "  const sd = pickSeed(), sn = sd ? count(BAG, 's:' + sd) : 0;\n"
    "  toolsEl.innerHTML = `<button class=\"seedchip\" type=\"button\" data-a=\"seeds\" aria-label=\"เลือกเมล็ด\">🌱 ${sd ? `${cropName(sd)} ×${sn}` : 'เลือกเมล็ด'} ▾</button>`; }")
rep("toolsEl.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'bag') return card.dataset.k === 'bag' && card.style.display === 'block' ? closeCard() : bagCard(); F.sel = +b.dataset.i; hud(); };",
    "toolsEl.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'seeds') return card.dataset.k === 'seeds' && card.style.display === 'block' ? closeCard() : seedCard(null); };")
rep("  hotEl.style.display = scene ? 'none' : 'flex';", "  hotEl.style.display = !scene && nearFarm() ? 'flex' : 'none';")
rep("function frontPlot() {", "function nearFarm() { const [cx, cy] = cellOf(me); return PLOTS.some(p => Math.abs(p.x - cx) <= 4 && Math.abs(p.y - cy) <= 4); }\nfunction frontPlot() {")
rep("<p class=\"sub\">แถวบน = แถบด่วน (กด 1–6) · แตะของเพื่อหยิบ", "<p class=\"sub\">แปลงผักไม่ต้องถือของ แตะแปลงได้เลย · แตะของเพื่อหยิบ")
rep("${x && bagPick >= HOT ? '<button data-a=\"hot\">⬆️ ย้ายไปแถบด่วน</button>' : ''}", "")
rep(" ช่อง · แถวบน = แถบด่วน</small>", " ช่อง</small>")
rep("addTo(BAG, 's:' + id, shopQty); holdFor('seed');", "addTo(BAG, 's:' + id, shopQty); F.seed = id;")
rep("function holdFor(h) {", "function holdFor(h) { return;   // no hot bar any more: a plot tap picks the tool itself\n")

# ---------------- start + API ----------------
rep("window.__cb = { DAY_MS,", "if (window.__TEST__) window.__cb = { DAY_MS,")
API = r"""// rebuild the static world when the live lots change (stage, colours, garden size); community plots and the room you stand in are kept
function relots() { const keep = {}; for (const p of PLOTS) if (!p.home) keep[p.x + ',' + p.y] = { o: p.o, by: p.by, bn: p.bn, c: p.c, t: p.t, w: p.w, fw: p.fw, rt: p.rt };
  const was = scene; buildWorld(); PLOT_AT = null;
  for (const p of PLOTS) Object.assign(p, keep[p.x + ',' + p.y] || {});
  if (was) { const s2 = was.kind === 'forest' ? FOREST : ROOMS.find(r => r.slot === was.slot) || null; scene = s2;
    if (!s2) { place(me, was.out); scene = null; enterScene(null); } else if (!walkable(...cellOf(me))) place(me, s2.entry); }
  else if (!walkable(...cellOf(me))) { const c = near(...cellOf(me)); if (c) place(me, c); } }
// 🕹️ arcade: walk up to a machine (from anywhere in the village), face it, then the live game starts that mini game
const arcRoom = () => ROOMS.find(r => r.kind === 'arcade') || null;
// 🕹️ quick trip: from anywhere outside the hall, fade straight to its entrance (no walking across the village)
function warpArc() { const r = arcRoom(); if (!r) return false; if (sceneOf(cellOf(me)) !== r) { me.after = null; place(me, r.entry); me.dir = 'up'; } return true; }
function warp(c) { me.after = null; place(me, c); cam.free = false; cam.x = me.px; cam.y = me.py; const s2 = sceneOf(c); if (s2 !== scene) enterScene(s2); }
function playAt(M, cb) { closeCard(); const st = M.st || [M.x, M.y + 1], here = () => cdist(cellOf(me), st) <= 0 && sceneOf(cellOf(me)) === sceneOf(st);
  const go2 = () => { if (!here()) return; me.dir = M.st ? 'right' : 'up'; if (cb) cb(); else if (M.id) H.play(M.id); };
  if (here() && !me.path.length) return go2(); travel(me, st, go2); }
return { me, held, C, R,
  // the village status card (village.js renderMMO) shows these, so the old place/time and coins chips are hidden (2 Dec 2026)
  info: () => ({ where: whereEl.textContent, tm: tmEl.textContent, kind: F.kind, grow: growingN(), comm: COMM().length }),
  // board deliveries (village.js) also use vegetables harvested here: count / take '<crop>' from the bag
  bag: () => card.dataset.k === 'bag' && card.style.display === 'block' ? closeCard() : bagCard(),
  bagN: id => count(BAG, id), bagTake(id, n) { if (count(BAG, id) < n) return false; takeFrom(BAG, id, n); save(); hud(); return true; },
  arcade: { room: arcRoom, walk(id, cb) { const r = arcRoom(); if (!r) return false; const M = r.mach.find(m => m.id === id); warpArc();
    if (M) playAt(M, cb); else if (id && H.games().some(g => g.id === id)) { closeCard(); H.play(id); }   // a game without a cabinet still starts
    else { closeCard(); me.after = null; travel(me, r.entry); } return true; },
    to(what, cb) { const r = arcRoom(); if (!r || !r[what]) return false; warpArc(); playAt({ x: r[what][0], y: r[what][1], st: what === 'alist' ? [r[what][0] - 1, r[what][1]] : null }, cb); return true; } }, // gAt / blk: tile and wall at (x, y), x and y may be negative (the border); the raw G / block rows start at WX0 / WY0, not 0
  gAt: (x, y) => gAt(x, y), blk: (x, y) => blk(x, y), hour: () => hour, setHour: h => { real = false; realB.classList.remove('on'); setHour(h, true); }, realClock: () => realB.onclick(), get G() { return G; }, get block() { return block; }, get ctx() { return ctx; }, ov: SR.getElementById('ov'),
  travel: c => { closeCard(); me.after = null; travel(me, c); }, place: c => place(me, c), warp: c => { closeCard(); warp(c); }, warpArc: () => { closeCard(); return warpArc(); },
  pos: () => cellOf(me), walkable: (x, y) => walkable(x, y), get ride() { return riding(me); }, rideMul: k => RIDES[k]?.[2] || 1,
  drawRide: (g, P, k, back, col) => { if (RIDE_SPR[k]) drawRide(g, P, k, back, col || ''); }, get rideCol() { const k = riding(me); return k ? rcolOk(k, F.rcol[k]) : ''; }, sceneOf, scene: () => scene, relots, closeCard,
  talk: i => { if (NPCS[i]) talkTo(NPCS[i]); }, enterLot: id => { const L = LOTS.find(l => l.id === id); if (L && L.room) enter(L.room); },
  hasRoom: id => !!(LOTS.find(l => l.id === id) || {}).room,
  lotTop: id => { const L = LOTS.find(l => l.id === id); return !L ? 0 : hasHouse(L) && !(L.stage === 2 && L.building) ? (L.y + 3) * T - (isBig(L) ? 130 : 98) : (L.y + 1) * T - 4; },
  fx: { burst: (x, y, n, o) => fxBurst(x, y, n, o), add: o => fxAdd(o), ring: (x, y, c) => fxRing(x, y, c) }, get SC() { return SC; }, NPCS, F, BAG, PLOTS: () => PLOTS, rideCard, friendsCard, hud,
  get LIVE() { return LIVE && LIVEO; }, doAct, giveOrder, tagRects: () => TAGR,
  // 🌲 the forest scene (skills phase 2): village.js opens the gate, places forage, runs fishing and tree shaking
  forest: { get room() { return FOREST; }, get spots() { return FSPOTS; }, get trees() { return FTREES; }, get cells() { return FCELLS; }, gate: [-2, 9],
    here: () => !!scene && scene.kind === 'forest', enter() { closeCard(); warp(FOREST.entry); me.dir = 'up'; }, leave() { if (scene && scene.kind === 'forest') { closeCard(); warp(FOREST.out); me.dir = 'right'; } },
    tapTile: (x, y) => useHit(pick((x + .5) * T, (y + .5) * T)),   // tests: tap a world tile like a finger would
    // tests: every tappable thing (scene, kind, box) and the ones another thing's box hides at their centre
    taps: () => TAPS.map(A => ({ sc: A.sc ? A.sc.kind || A.sc.key || 'room' : 'village', k: Object.keys(A.hit)[0], box: [A.x0, A.y0, A.x1, A.y1].map(v => Math.round(v)) })),
    tapHidden: () => TAPS.filter(A => { const cx = (A.x0 + A.x1) / 2, cy = (A.y0 + A.y1) / 2;
      return TAPS.some(B => B !== A && B.sc === A.sc && B.z > A.z && cx >= B.x0 && cx < B.x1 && cy >= B.y0 && cy < B.y1); }).map(A => Object.keys(A.hit)[0] + ' @' + Math.floor(A.x0 / T) + ',' + Math.floor(A.y0 / T))
      .concat(PLOTS.filter(p => TAPS.some(B => !B.sc && (p.x + .5) * T >= B.x0 && (p.x + .5) * T < B.x1 && (p.y + .5) * T >= B.y0 && (p.y + .5) * T < B.y1)).map(p => 'plot @' + p.x + ',' + p.y)),
    findsAt(x, y) { const z = FZ(x - FX0, y - FY0); return z && z.finds.length ? z.finds : null; },
    zoneAt: (x, y) => (FZ(x - FX0, y - FY0) || {}).id || '',
    closedReach() { const { seen } = mapCheck({ x0: FX0, y0: FY0, w: FW, h: FH, blocked: (x, y) => !!blk(x, y), entry: FOREST.entry, points: [] });
      return FL.closed.filter(([x, y]) => seen.has((FX0 + x) + ',' + (FY0 + y))); },
    get mine() { return { x: FX0 + FL.mine.x + 4.5, y: FY0 + FL.mine.y, stand: [FX0 + FL.mine.stand[0], FY0 + FL.mine.stand[1]] }; },
    points: () => [...FSPOTS.map(s => ({ id: 'spot ' + s.id, x: s.x, y: s.y })), ...FTREES.map((t, i) => ({ id: 'tree ' + i, x: t.x, y: t.y + 1 })),
      { id: 'mine', x: FX0 + FL.mine.stand[0], y: FY0 + FL.mine.stand[1] }, { id: 'door', x: FOREST.entry[0], y: FOREST.entry[1] }],
    check() { return mapCheck({ x0: FX0, y0: FY0, w: FW, h: FH, blocked: (x, y) => !!blk(x, y), entry: FOREST.entry, points: this.points() }).bad; },
    // a check on made-up data (tests): rows of text, '#' blocked; points [{ id, x, y }]
    checkGrid(rows, entry, points) { return mapCheck({ x0: 0, y0: 0, w: rows[0].length, h: rows.length, blocked: (x, y) => rows[y][x] === '#', entry, points }).bad; },
    dump() { const R = f => { const o = []; for (let y = FY0 - 1; y <= FY0 + FH + 1; y++) { let r = ''; for (let x = FX0 - 1; x <= FX0 + FW; x++) r += String(f(x, y) ?? '-'); o.push(r); } return o; };   // tests: the forest's grid as text
      return { g: R(gAt), b: R(blk), spots: FSPOTS, trees: FTREES, cells: FCELLS }; },
    walk(c, cb) { closeCard(); me.after = null; travel(me, c, cb || null); }, face(d) { me.dir = d; }, say: (t, ms) => say(me, t, ms || 1200, true) } };"""
# 3 Dec 2026: TAPS — everything you can tap in the world is ONE list, filled at the end of buildWorld (one line per thing:
# its scene, a box in world px, and the hit it gives). pick() takes the front-most box (largest z = drawn last) after the
# people; plots and house lots stay live checks (they change while you play). New tappable thing = one more line here.
TAPS_JS = r"""
  // ---- what you can tap (TAPS): scene (null = village), box in world px, the hit useHit() acts on; z = front-most wins ----
  TAPS = [];
  const tapOn = (sc, x0, y0, x1, y1, hit, z = y1) => TAPS.push({ sc, x0, y0, x1, y1, z, hit }),
    tileTap = (sc, x, y, up, hit) => tapOn(sc, x * T, y * T - up, (x + 1) * T, (y + 1) * T, hit);
  // village
  tapOn(null, -3 * T, 7 * T - 8, -T, 12 * T, { fgate: 1 });                                     // the forest gate arch
  tapOn(null, TOWER.x * T, 0, (TOWER.x + TOWER.w) * T, 7 * T + 4, { tower: 1 });                 // the office tower
  tileTap(null, BOARD[0], BOARD[1], 12, { board: 1 });                                          // the notice board
  for (const B of BUILDINGS) tapOn(null, B.x * T, B.y * T - 8, (B.x + B.w) * T, (B.y + B.h) * T, { enter: B.room });   // houses with a room
  tapOn(null, 36 * T, 35.3 * T, 39.5 * T, 39 * T, { shop: 1 });                                  // seed shop
  tapOn(null, 40 * T, 36.4 * T, 43 * T, 39 * T, { orders: 1 });                                  // order board
  tapOn(null, 35 * T, 39.2 * T, 36 * T, 41 * T, { chest: 1 });                                   // farm chest
  // arcade hall: cabinets, trophy, gacha, party door, game list
  for (const r of ROOMS) if (r.mach) { for (const M of r.mach) tileTap(r, M.x, M.y, 13, { mach: M });
    tileTap(r, ...r.board, 13, { arank: 1 }); tileTap(r, ...r.gacha, 13, { gacha: 1 }); tileTap(r, ...r.party, 13, { party: 1 }); tileTap(r, ...r.alist, 13, { alist: 1 }); }
  // forest: the way out, shake/chop trees (trunk + crown), fishing spots, the mine mouth
  tapOn(FOREST, (FOREST.door[0] - 1) * T, (FOREST.door[1] - 1) * T, (FOREST.door[0] + 3) * T, (FOREST.door[1] + 1) * T, { fgate: 1 });
  FTREES.forEach((t, i) => tapOn(FOREST, t.x * T - 6, (t.y - 2) * T, (t.x + 1) * T + 6, (t.y + 1) * T, { ftree: i + 1 }, t.y * T + 14));
  FSPOTS.forEach(s => tileTap(FOREST, s.x, s.y, 0, { fspot: s.id }));
  tapOn(FOREST, (FX0 + FL.mine.x + 4) * T, (FY0 + FL.mine.y + 2) * T, (FX0 + FL.mine.x + 6) * T, (FY0 + FL.mine.y + 4) * T, { fmine: 1 });
"""
rep("\n}\nbuildWorld();\n", TAPS_JS + "}\nbuildWorld();\n")
s = s.replace("let T, VC,", "let TAPS, T, VC,", 1)
i0 = s.index("function pick(wx, wy) {"); i1 = s.index("\nconst worldAt", i0)
old_pick = s[i0:i1]
keep_lots = old_pick[old_pick.index("  const pcx = Math.floor(wx / T)"):]
keep_lots = keep_lots.replace("  if (wx >= 36 * T && wx < 39.5 * T && wy >= 35.3 * T && wy < 39 * T) return { shop: 1 };\n", "") \
                     .replace("  if (wx >= 40 * T && wx < 43 * T && wy >= 36.4 * T && wy < 39 * T) return { orders: 1 };\n", "") \
                     .replace("  if (wx >= 35 * T && wx < 36 * T && wy >= 39.2 * T && wy < 41 * T) return { chest: 1 };\n", "")
assert 'shop' not in keep_lots and 'LOTS' in keep_lots, keep_lots[:200]
s = s[:i0] + ("function pick(wx, wy) {\n"
  "  for (const N of NPCS) if (sceneOf(cellOf(N.P)) === scene && Math.abs(N.P.px - wx) < 10 && wy > N.P.py - 30 && wy < N.P.py + 4) return { npc: N };\n"
  "  let best = null; for (const A of TAPS) if (A.sc === scene && wx >= A.x0 && wx < A.x1 && wy >= A.y0 && wy < A.y1 && (!best || A.z > best.z)) best = A;   // front-most\n"
  "  if (best) return best.hit;\n"
  "  if (scene) return null;\n") + keep_lots + s[i1:]
assert old_pick.count("return { npc: N }") == 1
rep("  if (hit?.tower) return (H.tower(), true);",
    "  if (hit?.fgate) return (H.forestGate && H.forestGate(), true);\n"
    "  if (hit?.ftree) return (H.forestTree && H.forestTree(hit.ftree - 1), true);\n"
    "  if (hit?.fspot) return !!(H.forestSpot && H.forestSpot(hit.fspot));   // locked spot: just walk there\n"
    "  if (hit?.fmine) return (H.forestMine && H.forestMine(), true);\n"
    "  if (hit?.tower) return (H.tower(), true);")
c0 = s.index("cv.style.cursor = CUR[h?.npc ? 'talk' : "); c1 = s.index("]; });", c0)
s = s[:c0] + "cv.style.cursor = CUR[h?.npc ? 'talk' : h?.enter || h?.fgate || h?.party ? 'door' : h ? 'hand' : 'arrow'" + s[c1:]
rep("tower: ['🏢', 'ตึก'], lot: ['🏠', 'บ้าน'] };", "tower: ['🏢', 'ตึก'], lot: ['🏠', 'บ้าน'],\n  fgate: ['🚪', 'ประตู'], ftree: ['🌳', 'ต้นไม้'], fspot: ['🎣', 'ตกปลา'], fmine: ['⛏️', 'เหมือง'] };")
# the 🎒 bag also shows what you gathered in the forest (forest.js keeps that basket; tap to open it)
rep("    <div class=\"info\">${x ? `<b>${itemName(x.id)}",
    "    ${H.bagExtra ? H.bagExtra() : ''}\n    <div class=\"info\">${x ? `<b>${itemName(x.id)}")
rep("  card.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'x') { bagPick = -1; return closeCard(); }\n    if (b.dataset.a === 'hot')",
    "  card.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'x') { bagPick = -1; return closeCard(); }\n    if (b.dataset.a === 'fxbag') { bagPick = -1; closeCard(); return H.fxBag && H.fxBag(); }\n    if (b.dataset.a === 'hot')")
s = s.replace("@@API@@", API)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forest_layout import compile_layout
assert s.count('@@FL@@') == 1
s = s.replace('@@FL@@', json.dumps(compile_layout(), separators=(',', ':')))

out = "// GENERATED by _test/gen_village_world.py from _test/village-cozy-big.html — the live village engine (map, rooms, NPCs, rides, community farm).\n" \
      "// Rendered in a shadow root inside .vil-wrap; village.js passes the hooks H (lots, presence, pets, jobs, coins) and draws its pills on #ov.\n" \
      "// Art: Kenney (CC0) · Tiny Farm RPG by Maeve Devs (packed atlas, credit on screen) · characters/crops: HR Arcade.\n" \
      "'use strict';\nconst VillageWorld = {\n  start(host, H) {\n    const SR = host.attachShadow({ mode: 'open' });\n" \
      "    SR.innerHTML = '<style>' + " + json.dumps(css, ensure_ascii=False) + " + '</style>' + " + json.dumps(body.strip(), ensure_ascii=False) + ";\n" \
      "    const VW = () => host.clientWidth || 800, VH = () => host.clientHeight || 560;\n" + s + "\n  }\n};\n"
open('village-world.js', 'w', encoding='utf-8').write(out)
print('ok', len(out), 'hoisted', len(names))
