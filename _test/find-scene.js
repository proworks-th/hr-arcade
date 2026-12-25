// "เพื่อนอยู่ไหน?" prototype — scene builder. One market scene per date seed, made only from art the project already has.
// FindScene.load() → FindScene.build(day, me) → { sprites, targets, crowd, ... }. Every target is checked by drawn pixels.
// Needs PXA_PAL (solo-games.js), DYE (season-art.js), ACC / drawAcc (wardrobe.js). Rules: _test/references-find.md
'use strict';
const FindScene = (() => {
  const W = 1664, H = 592, IM = {};
  const WHO = ['adam', 'alex', 'amelia', 'bob'], DIR = { right: 0, up: 1, left: 2, down: 3 };
  const V = 'assets/village/', M = 'assets/mi/', X = 'assets/pixel/';
  const MI = ('bench_cream bench_pink books_desk box_wood crate cake cake_cream cake_slice cake_straw jar jar_gold jar_pot jar_white lamp_beige lamp_blue lamp_red lamp_white ' +
    'floorlamp_blue floorlamp_red floorlamp_white globe globe_blue globe_gold fruit_basket fruit_bowl fruit_grape fruit_veg palm plant_pot plant_small pizza table_light table_wood tree ' +
    'chair_red chair_beige chair_dark chair_white chair_green armchair_wood2 armchair_dark2 sofa_red sofa_brown sofa_white bookshelf cabinet_glass cabinet_plates dresser wardrobe wardrobe2 ' +
    'vanity vanity2 shop_shelf shop_shelf2 shelf_white blackboard pc_desk desk_book desk_drawer mirror_gold pic_cat pic_sunset pic_land pic_fish cushion_blue cushion_yellow rug_blue rug_green rug_lblue fridge tv locker filing').split(' ');
  const PX = 'binder_red binder_blue binder_green box mug p_cat p_dog vending snack bin_blue bin_green bin_red postbox cooler printer sofa_green sofa_orange cactus plant'.split(' ');
  const load1 = (k, src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { IM[k] = i; ok(); }; i.onerror = () => no(new Error('ภาพโหลดไม่ได้: ' + src)); i.src = src; });
  const load = () => Promise.all([
    ...[['tt', 'tinytown'], ['tf', 'tinyfarm'], ['kc', 'kenney-city'], ['mv', 'maeve-atlas']].map(([k, f]) => load1(k, V + f + '.png')),
    ...WHO.map(w => load1('c_' + w, `${M}chars/${w}_idle_anim.png`)), ...MI.map(n => load1(n, M + n + '.png')), ...PX.map(n => load1(n, X + n + '.png'))]);

  // ---------- small tools ----------
  function rng(str) { let h = 1779033703 ^ str.length; for (const c of str) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
    return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; return [c, g]; };
  const memo = {}, once = (k, f) => memo[k] || (memo[k] = f());
  const tile = (g, sh, id, x, y) => g.drawImage(IM[sh], id % 12 * 16, Math.floor(id / 12) * 16, 16, 16, x, y, 16, 16);
  const tiles = (sh, rows) => once(sh + JSON.stringify(rows), () => { const [c, g] = cv(rows[0].length * 16, rows.length * 16); rows.forEach((r, y) => r.forEach((id, x) => id >= 0 && tile(g, sh, id, x * 16, y * 16))); return c; });
  const crop = (sh, x, y, w, h) => once([sh, x, y, w, h].join(), () => { const [c, g] = cv(w, h); g.drawImage(IM[sh], x, y, w, h, 0, 0, w, h); return c; });
  const art = (key, rows, pal) => once('art' + key, () => { const [c, g] = cv(rows[0].length, rows.length); rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } })); return c; });
  // opaque pixels of an image, cached: 1 = you can see (and tap) it
  function mask(im) { if (im._m) return im._m; const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, [, g] = cv(w, h); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); let n = 0; for (let i = 0; i < m.length; i++) if (d[i * 4 + 3] > 128) { m[i] = 1; n++; } return (im._m = { w, h, m, n }); }

  // ---------- people: real characters + real outfits, 6 idle frames each ----------
  const PW = 28, PH = 46;
  const lookKey = l => [l.who, l.h || '', l.f || '', l.dir].join('|');
  const person = l => once('p' + lookKey(l), () => [0, 1, 2, 3, 4, 5].map(f => { const [c, g] = cv(PW, PH);
    g.drawImage(IM['c_' + l.who], (DIR[l.dir] * 6 + f) * 16, 0, 16, 32, 6, PH - 34, 16, 32);
    for (const a of [l.f, l.h]) if (a) drawAcc(g, a, l.who, 'idle_anim', l.dir, f / 8 + .01, 14, PH - 2, 1); return c; }));

  // ---------- things made of parts ----------
  const INK = '#3b2333';
  const AWN = [['#e2574c', '#fff3e0'], ['#4f8fd0', '#fff3e0'], ['#f0b23e', '#fff3e0'], ['#5aa469', '#fff3e0'], ['#b57edc', '#fff3e0'], ['#ef8fb0', '#fff3e0']];
  const stallTop = (w, c) => once('awn' + w + c, () => { const [cc, g] = cv(w + 4, 52), [a, b] = AWN[c];
    g.fillStyle = INK; g.fillRect(2, 10, 3, 42); g.fillRect(w - 1, 10, 3, 42); g.fillStyle = '#a8683c'; g.fillRect(3, 11, 1, 40); g.fillRect(w, 11, 1, 40);
    g.fillStyle = INK; g.fillRect(1, 0, w + 2, 14);
    for (let x = 0; x < w; x += 6) { const q = Math.min(6, w - x); g.fillStyle = x / 6 % 2 ? b : a; g.fillRect(2 + x, 1, q, 12); g.fillStyle = INK; g.fillRect(2 + x, 13, q, 4); g.fillStyle = x / 6 % 2 ? b : a; g.fillRect(2 + x + 1, 12, q - 2, 4); g.fillRect(2 + x, 12, q, 2); }
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(2, 1, w, 2); g.fillStyle = 'rgba(59,35,51,.18)'; g.fillRect(2, 10, w, 2); return cc; });
  const counter = w => once('cnt' + w, () => { const [c, g] = cv(w, 15); g.fillStyle = INK; g.fillRect(0, 0, w, 15); g.fillStyle = '#e0a66a'; g.fillRect(1, 1, w - 2, 4); g.fillStyle = '#b87443'; g.fillRect(1, 6, w - 2, 8);
    g.fillStyle = '#9a5b35'; for (let x = 8; x < w - 2; x += 9) g.fillRect(x, 6, 1, 8); return c; });
  const building = (n, roof, wall, door) => once(['bld', n, roof, wall, door].join(), () => { const [c, g] = cv(n * 16, 64), at = i => i === 0 ? 0 : i === n - 1 ? 2 : 1;
    for (let i = 0; i < n; i++) { tile(g, 'kc', roof + at(i), i * 16, 0); tile(g, 'kc', roof + 24 + at(i), i * 16, 16);
      const end = i === 0 ? 0 : i === n - 1 ? 5 : 1 + i % 3; tile(g, 'kc', wall + end, i * 16, 32); tile(g, 'kc', wall + 12 + (i === 0 ? 0 : i === n - 1 ? 5 : 1), i * 16, 48);
      if (i && i < n - 1 && i % 2) tile(g, 'kc', wall + 4, i * 16, 32); }
    tile(g, 'kc', door, (n >> 1) * 16, 48); return c; });
  const balloons = once.bind(null, 'balloons', () => { const [c, g] = cv(30, 48); g.fillStyle = 'rgba(59,35,51,.7)'; [[7, 12], [15, 8], [23, 13], [11, 21], [19, 21]].forEach(([x, y]) => { for (let i = 0; i <= 20; i++) g.fillRect(Math.round(x + (15 - x) * i / 20), Math.round(y + (46 - y) * i / 20), 1, 2); });
    [[7, 11, '#ff5d6c'], [15, 7, '#ffd34d'], [23, 12, '#58b7ff'], [11, 20, '#7ed67a'], [19, 20, '#d38bff']].forEach(([x, y, k]) => { for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const d = i * i + j * j * .8; if (d <= 30) { g.fillStyle = d > 19 ? INK : k; g.fillRect(x + i, y + j, 1, 1); } } g.fillStyle = '#fff'; g.fillRect(x - 2, y - 3, 2, 2); }); return c; });
  const DUCK = () => art('duck', ['...kkkk....', '..kyyyyk...', '..kykyykk..', '.kooyyyk.k.', '..kyyyyykyk', '.kyyYYyyyyk', '.kyyyYYyyyk', '..kyyyyyyk.', '...kkkkkk..'], { k: INK, y: '#ffd84a', Y: '#e8a92c', o: '#ff8a3c' });
  const KEY = () => art('key', ['.kkkk......', 'kyyyykkkkkk', 'kykkyyyyyyk', 'kyyyykkykyk', '.kkkk..k.k.'], { k: INK, y: '#ffcf4a' });
  // festival stage: curtain, light bar, wooden floor
  const STAGE = () => once('stage', () => { const [c, g] = cv(168, 96), R = (k, x, y, w, h) => { g.fillStyle = k; g.fillRect(x, y, w, h); };
    R(INK, 4, 8, 160, 62); for (let x = 0; x < 156; x += 6) { R(x / 6 % 2 ? '#7b3fa0' : '#8f4fb8', 6 + x, 10, 6, 58); R('#6a3390', 6 + x, 10, 1, 58); }
    R(INK, 0, 0, 168, 9); R('#8a93a3', 1, 1, 166, 3); R('#626b80', 1, 5, 166, 3); for (let i = 0; i < 9; i++) { const x = 10 + i * 18; R(INK, x - 1, 8, 8, 7); R(['#ffd34d', '#ff5d6c', '#58b7ff', '#7ed67a'][i % 4], x, 9, 6, 5); R('#fff', x + 1, 10, 2, 2); }
    R(INK, 0, 66, 168, 30); R('#e0a66a', 1, 67, 166, 17); for (let y = 71; y < 84; y += 5) R('#c98b52', 1, y, 166, 1); R('#9a5b35', 1, 85, 166, 10); for (let x = 10; x < 166; x += 14) R('#7d4729', x, 85, 1, 10);
    for (const x of [3, 149]) { R(INK, x, 44, 16, 36); R('#46465e', x + 1, 45, 14, 34); for (const y of [48, 62]) { R(INK, x + 3, y, 10, 10); R('#8a93a3', x + 5, y + 2, 6, 6); R('#46465e', x + 7, y + 4, 2, 2); } } return c; });
  // a soft-edged patch of ground (grass island, pond) drawn straight on the ground picture
  function patch(g, r, x, y, w, h, fill, edge, round) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const dx = Math.max(round - i, i - (w - 1 - round), 0), dy = Math.max(round - j, j - (h - 1 - round), 0), d = Math.hypot(dx, dy) - round;
    if (d > 0) continue; const side = Math.min(i, j, w - 1 - i, h - 1 - j, -d); if (side < 2 && r() < .3) continue; g.fillStyle = side < 3 ? edge : fill; g.fillRect(x + i, y + j, 1, 1); } }

  // ---------- who works here (made-up coworkers for the prototype; the real game reads player profiles) ----------
  const FRIENDS = [
    { name: 'แพร', who: 'amelia', h: 'bow~8', f: '' }, { name: 'ต้น', who: 'bob', h: 'cap~6', f: '' }, { name: 'ฝน', who: 'alex', h: 'cat~7', f: '' },
    { name: 'โอ๊ต', who: 'adam', h: 'straw', f: '' }, { name: 'มายด์', who: 'amelia', h: 'beanie~4', f: '' }, { name: 'บอส', who: 'bob', h: 'tophat', f: 'shades' },
    { name: 'กิ๊ฟ', who: 'alex', h: 'bunny', f: '' }, { name: 'เจมส์', who: 'adam', h: 'phones~2', f: '' }];
  const KINDS = [['cat', 'แมวดำ', 'p_cat'], ['cake', 'เค้กสตรอว์เบอร์รี', 'cake_straw'], ['file', 'แฟ้มแดง', 'binder_red'], ['key', 'กุญแจตู้เอกสาร', null], ['dog', 'น้องหมาส้ม', 'p_dog'], ['mush', 'เห็ดแดง', null]];
  const itemIm = k => k === 'key' ? KEY() : k === 'mush' ? crop('tt', 5 * 16, 2 * 16, 16, 16) : k === 'duck' ? DUCK() : IM[KINDS.find(x => x[0] === k)[2]];
  const HATS = ['cap', 'flower', 'phones', 'party', 'cat', 'chef', 'tophat', 'beanie', 'bunny', 'straw', 'bow', 'nurse', 'laurel', 'sprout'], FACES = ['glasses', 'shades', 'mask'];
  const TALK = ['ไม่ใช่ผมครับ ผมแค่มาซื้อผัก', 'หาใครอยู่เหรอคะ?', 'อย่าเพิ่งบอกหัวหน้านะว่าเจอที่นี่', 'ขอชิมก่อนได้ไหม', 'พักเที่ยงเหลืออีกกี่นาที?', 'ผิดคนแล้วจ้า', 'ลดอีกนิดได้ไหมป้า', 'วันนี้วันศุกร์หรือยัง', 'เห็นคนใส่หมวกแถวโน้นนะ', 'ชู่ว... กำลังแอบอู้อยู่', 'คิวนี้ยาวถึงไหนเนี่ย', 'หนูไม่รู้ หนูไม่เห็น'];

  // ---------- build ----------
  // empty = the scene for the hiding step: no targets at all, so they can't affect or give away anything
  function build(day, me, empty) {
    const r = rng('market|' + day), ri = n => Math.floor(r() * n), pick = a => a[ri(a.length)], shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const S = [], solids = [], spots = [], zb = new Float32Array(W * H).fill(-1e9), id = new Int16Array(W * H).fill(-1);
    const [ground, gg] = cv(W, H);
    // paint a sprite into the "what is on top here" buffers
    const stamp = (s, i) => { const m = mask(s.frames ? s.frames[0] : s.im); for (let y = 0; y < m.h; y++) { const Y = s.y - m.h + y; if (Y < 0 || Y >= H) continue; for (let x = 0; x < m.w; x++) { const XX = s.x + x; if (XX < 0 || XX >= W || !m.m[y * m.w + x]) continue; const q = Y * W + XX; if (s.z >= zb[q]) { zb[q] = s.z; id[q] = i; } } } };
    const push = s => { const im = s.frames ? s.frames[0] : s.im; s.w = im.naturalWidth || im.width; s.h = im.naturalHeight || im.height; s.x = Math.round(s.x); s.y = Math.round(s.y); if (s.z == null) s.z = s.y; S.push(s); stamp(s, S.length - 1); return s; };
    // cx = centre, y = where it touches the ground; solid = people cannot stand on its base
    const put = (im, cx, y, o = {}) => { if (typeof im === 'string') im = IM[im]; const w = im.naturalWidth || im.width; const s = push({ im, x: cx - w / 2, y, z: o.z ?? y, flip: o.flip });
      if (o.solid !== 0) solids.push([s.x, s.y - (o.solid || 7), s.w, (o.solid || 7) + 1]); return s; };
    const spot = (x, y, z) => spots.push([Math.round(x), Math.round(y), z]);

    // ground: grass, a dirt market square, a park island, a pond
    for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) { const q = r(); tile(gg, 'tt', q < .8 ? 0 : q < .94 ? 1 : 2, x, y); }
    const gx0 = 1, gx1 = 102, gy0 = 5, gy1 = 35;
    for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) { const a = x === gx0 ? 0 : x === gx1 ? 2 : 1, b = y === gy0 ? 12 : y === gy1 ? 36 : 24; tile(gg, 'tt', a + b, x * 16, y * 16); }
    for (let i = 0; i < 520; i++) { gg.fillStyle = pick(['#d98f5c', '#f3bd8d', '#cf8453']); gg.fillRect(32 + ri(W - 66), 100 + ri(H - 130), 1 + ri(3), 1); }
    const grass = '#84c669', grassE = '#5f9c4c', park = [308, 196, 216, 134], pen = [36, 446, 160, 100], pond = [296, 452, 176, 92];
    patch(gg, r, ...park, grass, grassE, 26); patch(gg, r, ...pen, grass, grassE, 12);
    patch(gg, r, pond[0] - 8, pond[1] - 6, pond[2] + 16, pond[3] + 12, grass, grassE, 40); patch(gg, r, ...pond, '#5db4e6', '#3f86bd', 38);
    for (let i = 0; i < 26; i++) { gg.fillStyle = '#a5dcf7'; gg.fillRect(pond[0] + 24 + ri(pond[2] - 52), pond[1] + 12 + ri(pond[3] - 26), 4 + ri(6), 1); }
    solids.push([pond[0] - 2, pond[1], pond[2] + 4, pond[3]]);

    // the road between the two districts, with a crossing you can stand on
    const RX = 848, cross = [288, 320];
    for (let y = 0; y < H; y += 16) for (const i of [0, 1]) tile(gg, 'kc', (y >= cross[0] && y < cross[1] ? 73 : 61) + i, RX + i * 16, y);
    solids.push([RX - 2, 0, 36, cross[0]], [RX - 2, cross[1] + 6, 36, H]);
    patch(gg, r, 1196, 206, 236, 132, grass, grassE, 14); patch(gg, r, 908, 520, 250, 58, grass, grassE, 22);

    // shops along the top
    const row = [['m'], ['b', 5, 0, 36, 52], ['m'], ['b', 6, 6, 42, 58], ['b', 5, 0, 36, 52], ['m'], ['b', 5, 6, 42, 58], ['m']];
    let bx = 10; for (const b of [...shuffle(row), ...shuffle(row)]) { const im = b[0] === 'm' ? crop('mv', 144, 64, 80, 98) : building(b[1], b[2], b[3], b[4]); const w = im.width; if (bx < RX + 48 && bx + w > RX - 14) bx = RX + 50; if (bx + w > W - 6) continue; put(im, bx + w / 2, 96, { solid: 40 }); spot(bx + 10 + ri(w - 20), 96 - im.height + 10, 96.5); bx += w + 6 + ri(12); if (bx < W - 40 && (bx < RX - 26 || bx > RX + 46)) { put(pick([crop('mv', 70, 188, 24, 36), IM.tree, tiles('kc', [[68], [80]]), tiles('tt', [[4], [16]])]), bx + 6, 98, { solid: 8 }); bx += 20; } }

    // stalls
    let awn = shuffle([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5, 0, 1, 2]), vendors = [];
    const TYPES = ['veg', 'veg', 'fruit', 'cake', 'jar', 'lamp', 'book', 'globe', 'plant', 'pizza', 'veg', 'cake', 'fruit', 'jar', 'art', 'veg', 'book', 'lamp', 'plant', 'cake', 'fruit'];
    const kinds = shuffle(TYPES); let si = 0;
    const goods = { cake: ['cake', 'cake_cream', 'cake_slice', 'cake_cream', 'cake'], jar: ['jar', 'jar_gold', 'jar_pot', 'jar_white'], lamp: ['lamp_beige', 'lamp_blue', 'lamp_red', 'lamp_white'], book: ['binder_blue', 'binder_green', 'box', 'binder_blue'], globe: ['globe', 'globe_blue', 'globe_gold'], plant: ['plant_small', 'plant_pot', 'cactus', 'plant'], pizza: ['pizza', 'pizza', 'mug', 'pizza'], fruit: ['fruit_basket', 'fruit_bowl', 'fruit_grape', 'fruit_veg'], art: ['pic_cat', 'pic_sunset', 'pic_fish', 'mirror_gold'] };
    const stall = (x, y) => { const t = kinds[si % kinds.length], w = 52, a = awn[si % awn.length]; si++; x += ri(7) - 3; y += ri(5) - 2;
      put(stallTop(w, a), x, y, { solid: 0, z: y - 1 }); solids.push([x - w / 2, y - 14, w, 15]);
      if (t === 'veg') { const cr = shuffle([11, 23, 35, 47, 59, 71]); for (let i = 0; i < 3; i++) put(tiles('tf', [[cr[i]]]), x - 17 + i * 17, y, { solid: 0, z: y }); }
      else { put(counter(w - 4), x, y, { solid: 0, z: y }); const gs = goods[t]; let gx = x - w / 2 + 5; while (gx < x + w / 2 - 6) { const n = pick(gs), gw = IM[n].naturalWidth; if (gx + gw > x + w / 2 - 2) break; put(n, gx + gw / 2, y - 11 + (gw > 12 ? 1 : 0), { solid: 0, z: y + .2 }); gx += gw + 1 + ri(3); } }
      spot(x - 14 + ri(28), y - 48, y + .5); if (r() < .7) spot(x - 14 + ri(28), y - 11, y + .6);
      vendors.push([x - 8 + ri(17), y - 9]); };
    for (const x of [58, 122, 186, 250, 316, 456, 520, 584, 648, 712, 772, 930, 1216, 1280, 1344, 1408, 1472, 1536, 1600]) stall(x, 172);
    for (const x of [58, 122, 186, 250]) stall(x, 256);
    for (const x of [58, 122, 186, 250]) stall(x, 338);
    for (const x of [58, 122, 186]) stall(x, 420);
    for (const y of [418, 498]) for (const x of [934, 998, 1062, 1126]) stall(x, y);

    // park: big trees, benches, a well, flowers
    const big = () => crop('mv', 96, 176, 32, 48), mid = () => crop('mv', 70, 188, 24, 36);
    for (const [x, y] of [[334, 244], [372, 226], [494, 240], [452, 222], [336, 312], [500, 312], [410, 318]]) { put(r() < .6 ? big() : mid(), x + ri(9) - 4, y + ri(7) - 3, { solid: 8 }); }
    put(tiles('tt', [[92], [104]]), 416, 270, { solid: 14 }); put('bench_cream', 374, 280); put('bench_pink', 460, 282); put(balloons(), 440, 262, { solid: 0 });
    for (let i = 0; i < 16; i++) put(tiles('tf', [[pick([83, 80, 39, 78])]]), 322 + ri(188), 212 + ri(108), { solid: 4 });

    // flea market: second-hand furniture on the right
    const flea = shuffle(['bookshelf', 'cabinet_glass', 'cabinet_plates', 'dresser', 'wardrobe', 'wardrobe2', 'vanity', 'vanity2', 'shop_shelf', 'shop_shelf2', 'shelf_white', 'blackboard', 'pc_desk', 'desk_book', 'desk_drawer', 'sofa_red', 'sofa_brown', 'sofa_white', 'armchair_wood2', 'armchair_dark2', 'floorlamp_blue', 'floorlamp_red', 'floorlamp_white', 'fridge', 'tv', 'locker', 'books_desk', 'sofa_green', 'sofa_orange']);
    for (const [n, x, y] of [['rug_blue', 580, 262], ['rug_green', 660, 316], ['rug_lblue', 744, 268], ['rug_green', 620, 348]]) put(n, x, y, { solid: 0, z: -1 });
    let fi = 0; for (const y of [232, 282, 332, 374]) for (let x = 560 + ri(10); x < 790;) { const n = flea[fi++ % flea.length], w = IM[n].naturalWidth; put(n, x + w / 2, y + ri(9) - 4); if (r() < .3) spot(x + w / 2, y - IM[n].naturalHeight + 5, y + 5); x += w + 9 + ri(16); }

    // animal pen
    const fen = (id, x, y) => put(tiles('tt', [[id]]), x, y, { solid: 5 });
    for (let x = pen[0] + 8; x <= pen[0] + pen[2]; x += 16) { const e = x === pen[0] + 8 ? 0 : x > pen[0] + pen[2] - 16 ? 2 : 1; fen(44 + e, x, pen[1] + 12); fen([80, 81, 82][e], x, pen[1] + pen[3] + 2); }
    for (let y = pen[1] + 28; y < pen[1] + pen[3] - 6; y += 16) { fen(56, pen[0] + 8, y); fen(58, pen[0] + pen[2] - 8, y); }
    for (let i = 0; i < 13; i++) put(tiles('tf', [[pick([120, 121, 122, 122])]]), pen[0] + 28 + ri(pen[2] - 56), pen[1] + 30 + ri(pen[3] - 42), { solid: 5, flip: r() < .5 });
    for (const x of [70, 156]) { const a = pick([98, 110]); put(tiles('tf', [[a, a + 1]]), x, 480, { solid: 8 }); }

    // pond edge
    for (const [x, y] of [[292, 470], [476, 474], [300, 556], [470, 558], [388, 452]]) put(pick(['palm', 'tree']), x + ri(9) - 4, y, { solid: 7 });
    for (let i = 0; i < 9; i++) put(tiles('tf', [[pick([77, 89, 80, 83])]]), 288 + ri(196), pick([452, 562, 566]) + ri(5), { solid: 4 });

    // café corner
    for (const [x, y] of [[530, 448], [600, 456], [672, 446], [744, 454], [556, 532], [634, 540], [712, 530], [778, 540]]) { put(pick(['table_light', 'table_wood']), x, y, { solid: 30 }); spot(x - 8 + ri(16), y - 16 - ri(8), y + 1);
      put(pick(['cake', 'mug', 'pizza', 'cake_slice', 'mug', 'fruit_basket']), x - 9 + ri(18), y - 14 - ri(6), { solid: 0, z: y + .4 }); put(pick(['chair_red', 'chair_beige', 'chair_dark', 'chair_white']), x - 27, y - 6, { flip: 1 }); put(pick(['chair_red', 'chair_beige', 'chair_dark', 'chair_white']), x + 27, y - 4); }
    put('vending', 502, 420); put('snack', 528, 416); put('cooler', 548, 416);
    put(tiles('kc', [[110, 111], [122, 123]]), 238, 470, { solid: 12 }); put(tiles('kc', [[112, 113], [124, 125]]), 246, 548, { solid: 12 });

    // ---------- district 2, right of the road ----------
    // festival stage and the audience in front of it
    put(STAGE(), 1062, 222, { solid: 30 }); spot(1062 + ri(60) - 30, 131, 222.5); for (const x of [1012, 1046, 1080, 1112]) vendors.push([x + ri(9) - 4, 206 - ri(6), 222.4]);
    const audience = []; for (let y = 246; y <= 336; y += 18) for (let x = 978; x <= 1148; x += 17) if (r() < .72) audience.push([x + ri(5) - 2, y + ri(5) - 2]);
    // vegetable field, barn, hay
    for (let k = 0; k < 4; k++) { const y = 232 + k * 28, crop = pick([6, 18, 30, 42, 54, 66, 83]); for (let i = 0; i < 12; i++) { tile(gg, 'tf', i === 0 ? 60 : i === 11 ? 62 : 61, 1216 + i * 16, y - 12); if (r() < .86) put(tiles('tf', [[r() < .8 ? crop : pick([6, 18, 30, 42, 54, 66])]]), 1224 + i * 16, y + 1, { solid: 4 }); } }
    put(tiles('tf', [[90, 91, 92], [102, 103, 104], [126, 127, 128]]), 1478, 286, { solid: 14 }); spot(1478 + ri(24) - 12, 246, 286.5);
    for (const [x, y] of [[1520, 262], [1537, 264], [1528, 276], [1446, 304], [1580, 300], [1597, 302], [1590, 314]]) { put(tiles('tf', [[pick([96, 97])]]), x, y, { solid: 8 }); if (r() < .4) spot(x, y - 11, y + .5); }
    for (let i = 0; i < 6; i++) put(tiles('tf', [[pick([120, 121, 122])]]), 1500 + ri(130), 318 + ri(22), { solid: 5, flip: r() < .5 });
    // the outdoor office: somebody moved the whole department outside
    const desk = ['pc_desk', 'desk_book', 'desk_drawer', 'books_desk', 'pc_desk', 'desk_book'];
    for (const y of [404, 452, 500, 548]) for (let x = 1216 + ri(12); x < 1600; x += 58 + ri(14)) { const n = pick(desk); put(n, x, y, { solid: 9 }); if (r() < .35) spot(x, y - 14, y + .6); if (r() < .75) put(pick(['chair_dark', 'chair_white', 'chair_green', 'armchair_dark2']), x + 24, y + 3, { solid: 5 }); }
    for (const [n, x, y] of [['filing', 1240, 372], ['locker', 1290, 372], ['locker', 1306, 372], ['locker', 1322, 372], ['blackboard', 1370, 370], ['shelf_white', 1420, 374], ['bookshelf', 1628, 420], ['cooler', 1452, 370], ['printer', 1476, 368], ['vending', 1510, 374], ['snack', 1538, 374], ['cabinet_glass', 1626, 500]]) { put(n, x, y); if (r() < .3) spot(x, y - IM[n].naturalHeight + 5, y + 5); }
    // picnic on the grass, parked cars, trees along the road
    for (const [n, x] of [['rug_blue', 944], ['rug_lblue', 1004], ['rug_green', 1064], ['rug_blue', 1122]]) { const y = 556 + ri(8); put(n, x, y, { solid: 0, z: -1 }); put(pick(['fruit_basket', 'cake_slice', 'pizza', 'fruit_grape', 'mug']), x - 4 + ri(9), y - 5, { solid: 4 }); }
    put(tiles('kc', [[110, 111], [122, 123]]), RX + 16, 150, { solid: 10 }); put(tiles('kc', [[112, 113], [124, 125]]), RX + 16, 216, { solid: 10 }); put(tiles('kc', [[110, 111], [122, 123]]), RX + 16, 430, { solid: 10 }); put(tiles('kc', [[112, 113], [124, 125]]), RX + 16, 540, { solid: 10 });
    for (const y of [140, 236, 372, 452, 540]) { put(r() < .5 ? tiles('kc', [[68], [80]]) : tiles('kc', [[67], [79]]), RX - 14, y + ri(9), { solid: 7 }); put(tiles('kc', [[86], [98]]), RX + 48, y + 20 + ri(9), { solid: 5 }); }

    // free ground for people and clutter: feet box against solid bases
    const freeAt = (x, y, w = 10, h = 4) => x > 24 && x < W - 24 && y > 112 && y < H - 12 && !solids.some(([a, b, c, d]) => x + w / 2 > a && x - w / 2 < a + c && y > b && y - h < b + d);
    const freeSpot = (w, h, tries = 60) => { for (let i = 0; i < tries; i++) { const x = 26 + ri(W - 52), y = 114 + ri(H - 128); if (freeAt(x, y, w, h)) return [x, y]; } return null; };
    const junk = ['box_wood', 'crate', 'jar', 'jar_pot', 'plant_small', 'plant_pot', 'cushion_blue', 'cushion_yellow', 'bin_blue', 'bin_green', 'bin_red', 'binder_blue', 'binder_green', 'box', 'postbox', 'fruit_basket', 'chair_green'];
    for (let i = 0; i < 170; i++) { const p = freeSpot(18, 8); if (!p) continue; put(r() < .6 ? pick(junk) : tiles('tf', [[pick([72, 73, 74, 75, 85, 89, 9, 21, 33, 45, 57, 96, 97, 124])]]), p[0], p[1], { flip: r() < .5, solid: 5 }); }

    // ---------- crowd ----------
    const order = shuffle(FRIENDS), wanted = order.slice(0, 5).map(f => ({ ...f, dir: pick(['down', 'down', 'left', 'right']) }));
    const feet = [], near = (x, y, d) => feet.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.3) < d);
    const base = v => String(v || '').split('~')[0];
    // never the same person + the same kind of hat as someone you must find
    const clash = l => [...wanted].some(f => f.who === l.who && base(f.h) === base(l.h));
    const looks = []; for (const f of wanted) { for (const w of shuffle(WHO.filter(w => w !== f.who)).slice(0, 2)) looks.push({ who: w, h: f.h, f: '' }); for (let i = 0; i < 2; i++) looks.push({ who: f.who, h: pick(HATS), f: f.f }); }
    looks.splice(0, looks.length, ...shuffle(looks));
    const anyLook = () => ({ who: pick(WHO), h: r() < .62 ? pick(HATS) + (r() < .6 ? '~' + (1 + ri(12)) : '') : '', f: r() < .2 ? pick(FACES) : '' });
    const nextLook = () => { for (;;) { const l = looks.length ? looks.pop() : anyLook(); if (!clash(l)) return { ...l, dir: pick(['down', 'down', 'down', 'left', 'right', 'up']) }; } };
    const addPerson = (l, x, y, z, extra) => { feet.push([x, y]); return push({ frames: person(l), x: x - PW / 2, y: y + 2, z: z ?? y, look: l, ph: ri(6), ...extra }); };
    for (const [x, y, z] of vendors) { const l = nextLook(); l.dir = 'down'; addPerson(l, x, y, z ?? y, { kind: 'crowd', say: ri(TALK.length) }); }
    const targets = []; let meS = null;
    for (const [x, y] of audience) { const l = nextLook(); l.dir = r() < .75 ? 'up' : pick(['left', 'right', 'down']); addPerson(l, x, y, null, { kind: 'crowd', say: ri(TALK.length) }); }
    for (let i = 0; i < 235; i++) { let p; for (let k = 0; k < 30; k++) { p = freeSpot(10, 4); if (p && !near(p[0], p[1], 15)) break; p = null; } if (p) addPerson(nextLook(), p[0], p[1], null, { kind: 'crowd', say: ri(TALK.length) }); }
    // you come in after the crowd, so the scene you hid in yesterday is the scene everyone gets; a stranger dressed exactly like you changes hat
    if (me) { for (const s of S) if (s.kind === 'crowd' && s.look.who === me.who && base(s.look.h) === base(me.h)) { s.look = { ...s.look, h: me.h ? '' : 'cap' }; s.frames = person(s.look); }
      meS = addPerson({ who: me.who, h: me.h, f: me.f, dir: me.dir || 'down' }, me.x, me.y, me.y, { kind: 'me', name: me.name }); }

    // ---------- targets, checked against the pixels already on top ----------
    const probe = (im, x, y, z, head) => { const m = mask(im); let vis = 0, hv = 0, hn = 0, cover = 0; for (let j = 0; j < m.h; j++) { const Y = y - m.h + j; for (let i = 0; i < m.w; i++) { if (!m.m[j * m.w + i]) continue; const XX = x + i, inside = XX >= 0 && XX < W && Y >= 0 && Y < H, q = Y * W + XX, top = inside && z >= zb[q];
        if (top) { vis++; const o = S[id[q]]; if (o && (o.want || o.kind === 'me')) cover++; } if (head && j < head) { hn++; if (top) hv++; } } } return { vis: vis / m.n, head: hn ? hv / hn : 1, cover }; };
    const HEAD = 28;   // rows of a person's picture that hold hat + face
    const far = (x, y, d, k) => targets.every(t => (k && t.kind !== k) || Math.hypot(t.cx - x, t.cy - y) > d);
    if (!empty) for (const f of wanted) { let best = null; for (let k = 0; k < 500; k++) { const p = freeSpot(10, 4); if (!p || near(p[0], p[1], 11) || !far(p[0], p[1], k < 300 ? 260 : 130)) continue; const q = probe(person(f)[0], p[0] - PW / 2, p[1] + 2, p[1], HEAD);
        if (q.cover || q.head < .7 || q.vis < .5) continue; const sc = q.vis + (k > 200 ? 0 : r() * .1); if (!best || sc < best[0]) best = [sc, p, q]; if (best && best[0] < .8 && k > 40) break; }
      if (!best) throw new Error('no place for ' + f.name); const [, [x, y], q] = best; const s = addPerson(f, x, y, null, { kind: 'friend', want: 1, name: f.name }); targets.push(Object.assign(s, { cx: x, cy: y - 14, area: area(x, y), vis: q.vis, head: q.head })); }
    const addItem = (kind, n, want = .6) => { const im = itemIm(kind), w = im.naturalWidth || im.width; for (let c = 0; c < n; c++) { let done = false; for (let k = 0; k < 900 && !done; k++) { let x, y, z; if (kind !== 'duck' && r() < .35 && spots.length) { [x, y, z] = pick(spots); x += ri(9) - 4; } else { const p = freeSpot(w, 4); if (!p) continue; [x, y] = p; z = y; }
          if (!far(x, y - 5, 26) || !far(x, y - 5, k < 500 ? 210 : 70, kind)) continue; const q = probe(im, x - (w >> 1), y, z); if (q.cover || q.vis < want || (k < 500 && q.vis > .9 && z === y)) continue;
          const s = push({ im, x: x - (w >> 1), y, z, kind, want: 1 }); targets.push(Object.assign(s, { cx: x, cy: y - s.h / 2, vis: q.vis })); done = true; } if (!done) throw new Error('no place for ' + kind); } };
    if (!empty) { for (const [k] of KINDS) addItem(k, 5); addItem('duck', 1, .62); }

    S.forEach((s, i) => { s.i = i; });
    const draw = S.slice().sort((a, b) => a.z - b.z || a.i - b.i);
    // is this a fair place to hide? used by the hiding step (same scene, nothing hidden is shown)
    const tryMe = (l, x, y) => { x = Math.round(x); y = Math.round(y); const q = probe(person(l)[0], x - PW / 2, y + 2, y, HEAD); const crowd = feet.filter(([a, b]) => Math.hypot(a - x, b - y) < 60).length, twins = S.filter(s => s.kind === 'crowd' && (base(s.look.h) === base(l.h) && l.h || s.look.who === l.who) && Math.hypot(s.x + PW / 2 - x, s.y - y) < 110).length;
      return { free: freeAt(x, y) && !feet.some(([a, b]) => Math.abs(a - x) < 7 && Math.abs(b - y) < 5), vis: q.vis, head: q.head, crowd, twins, score: Math.max(0, Math.min(1, (1 - q.vis) * .8 + Math.min(crowd, 14) / 14 * .25 + Math.min(twins, 8) / 8 * .2)) }; };
    const at = (x, y) => { x |= 0; y |= 0; return x < 0 || y < 0 || x >= W || y >= H ? null : S[id[y * W + x]] || null; };
    return { W, H, day, ground, S, draw, targets, wanted, meS, tryMe, at, crowdN: S.filter(s => s.kind === 'crowd').length };
  }
  // named places for the clue under each coworker: [name, x0, y0, x1, y1]; a spot between places takes the nearest one
  const AREAS = [['ริมถนน', 815, 110, 912, 592], ['เวที', 965, 120, 1160, 346], ['สวน', 312, 206, 525, 330], ['แปลงผัก', 1196, 206, 1432, 338], ['โรงนา', 1440, 206, 1664, 345], ['คอกสัตว์', 36, 438, 200, 592],
    ['สระน้ำ', 280, 440, 488, 592], ['คาเฟ่', 500, 398, 812, 592], ['ของมือสอง', 545, 204, 812, 390], ['ปิกนิก', 915, 520, 1160, 592], ['ออฟฟิศ', 1196, 352, 1664, 592],
    ['แผงซ้าย', 24, 204, 285, 430], ['แผงขวา', 912, 366, 1160, 512], ['บนซ้าย', 24, 96, 812, 196], ['บนขวา', 1165, 96, 1664, 196], ['บนขวา', 900, 96, 962, 196]];
  const area = (x, y) => { let n = '', bd = 1e9; for (const [k, a, b, c, d] of AREAS) { const q = Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d)); if (q < bd) { bd = q; n = k; } } return n; };
  return { W, H, AREAS, area, load, build, person, itemIm, KINDS, FRIENDS, TALK, PW, PH, IM, mask };
})();
