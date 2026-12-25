// "หมู่บ้าน" — the home page's third view (village v2.0, see _test/gdd-village.md and _test/plan-village-build.md).
// Step 1 = groundwork: the map, 12 lots in 2 lanes, the office tower, walking with your own avatar.
// Step 2 = live: coworkers in the village walk around live (like ห้องรวม) and houses come from rooms/_vil/lots.
//   presence rooms/_hub/on/{sid}: g:'village' + vx,vy = the cell you are walking TO (own fields, so the ห้องรวม x,y
//   never mix with it); every client walks the others there itself, so one write per tap is enough.
// Step 3 = bricks: mini games give 1–3 (office.js Prog.brick, max 12 a day); + 3 bricks lie on the village roads each day
//   (same spots for everyone, from the date; each player can pick up each one once).
// Step 4 = build: tap a lot → card. Reserve (room 22 + Lv 12, 10,000) and every stage go through a transaction on
//   rooms/_vil/lots/{id}; coins/bricks/vegetables are only taken after it commits. Timers use the server clock.
//   Coworkers help: −2 h each, max 5 helpers a house a day, helper +5 🪙. No paid speed-up (decided 9 Nov 2026).
// Starter house (10 Nov): the farm moves to the lot at จองที่ดิน (prog.vil.g = rooftop size, 10), stage 2 is a small cottage you
//   live in once built (movedIn), stage 3 grows it into the big house, stage 4 finishes the garden at 14 plots. Lot fields
//   rc/wc/xs = roof colour, wall, front extras (first choice free, then PAINT / ITEM coins). Earlier note:
// Step 5 = the farm moves in: at the move-in party prog.vil.g = 14 and Farm.n() becomes the house garden (farm.js);
//   the same plots array, so every crop and friends' water carries over. The map draws the real crops in each garden
//   (rooms/_farm rows, mine from local progress); tapping a house garden opens that farm.
// Step 6 = pets: a cat for 6,000 (bar button 🐾). Food 150 / 400 keeps it fed for a day: it follows you, the first meal
//   of the day it brings 50 🪙, premium adds a party hat, a trick and digs up a vegetable. Hungry = it naps at home
//   (your house, or the tower door) — it never runs away, gets sick or dies. Dye 300, rename free.
//   prog.vil.pet = {n, coat, fed: ms, prem, fd: day}; others see it through presence (pe) and the lot record (pet).
// Step 7 = walking extras: the 📌 board lists 3 delivery jobs a day (same for everyone, seeded by the date): take N of a
//   crop to a neighbour (an NPC on the plaza or a coworker's moved-in house) for the canteen price +30% (sell ×1.2 ×1.3),
//   paid by the system so the owner owes nothing. Each player does each job once a day (prog.vil.jd/jp).
//   The roads also hold 4 small pickups a day next to the 3 bricks (2 × 15 🪙, 1 vegetable, 1 🍀 40 🪙; prog.vil.fp).
// The tab is open to everyone since 9 Nov 2026 (owner); ?village=0 hides it in that browser, ?village=1 shows it again.
// Step 8 (11 Nov 2026) = the cozy village: village-world.js (generated from _test/village-cozy-big.html) draws the 72×48 map,
//   enterable rooms, NPCs with friendship, rides, the community farm and night light; this file keeps every live system
//   (lots + transactions, presence, bricks, pets, jobs, pickups, gardens) and hands them to it through HOOKS. If the engine
//   can't start, the old Kenney map below is used. Lots 5 and 8 sit east of the park in the new map (49,20 / 49,27).
// Art: Kenney Tiny Town + Tiny Farm (CC0, assets/village/). Classic script after solo-games.js / office.js / tower.js
// (uses drawChar, drawAcc, meWho, myName, Prog, roomW, store, toast at run time).
'use strict';
const Village = (() => {
  const T = 16; let C = 48, R = 34;              // tile px, map columns, rows (the cozy engine's grid once it runs)
  const UNLOCK_W = 22, UNLOCK_LV = 12, LOT_PRICE = 10000;
  // read lazily: `store` is declared by index.html's inline script, which runs after this file
  let flagRead = false;
  const on = () => {
    if (!flagRead) { flagRead = true; const q = /[?&]village=([01])\b/.exec(location.search); if (q) store.set('vilFlag', q[1] === '1'); }
    return !!window.__TEST__ || store.get('vilFlag', true) !== false;   // open to everyone since 9 Nov 2026; ?village=0 hides it in that browser
  };

  // 2 lanes × 6 lots (a new lane opens when most lots are taken — later steps)
  const LANES = ['ซอยมะลิ', 'ซอยดาวเรือง'];
  const LOTS = [];
  [4, 12, 19, 26].forEach((y, r) => [11, 23, 35].forEach((x, c) => LOTS.push({ id: LOTS.length + 1, x, y, lane: LANES[r < 2 ? 0 : 1], stage: 0 })));
  // stage: 0 empty, 1 reserved, 2 foundation, 3 walls + roof, 4 garden being made, 5 moved in
  const STAGE_TH = ['ว่าง', 'จองที่ดินแล้ว', 'บ้านหลังแรก', 'บ้านหลังใหญ่', 'สวน 14 แปลง', 'ขึ้นบ้านใหม่'];
  // GDD §4: [icon, name, coins, bricks, vegetables, build hours] — index = stage − 1
  const STAGES = [['🪧', 'จองที่ดิน', LOT_PRICE, 0, 0, 0], ['🏡', 'บ้านหลังแรก', 5000, 8, 0, 12], ['🏠', 'ต่อเติมบ้านหลังใหญ่', 20000, 40, 0, 48],   // 10 Nov: move in sooner (was 10,000 + 🧱 20, 24 h), same 55,000 in total
    ['🌳', 'ขยายสวนเป็น 14 แปลง', 10000, 0, 30, 24], ['🎉', 'ขึ้นบ้านใหม่', 5000, 0, 0, 0]];
  // house colours: roof keys tint the blue-grey shingles (red = the sheet's own red tiles); painted walls tint the wood planks
  const ROOFS = { blue: ['ฟ้าเทา', '#8796ad'], red: ['แดงอิฐ', '#c8553d'], green: ['เขียว', '#5f9e4f'], purple: ['ม่วง', '#8b6bbf'],
    brown: ['น้ำตาล', '#8a5a3c'], pink: ['ชมพู', '#e98bab'], teal: ['เขียวน้ำทะเล', '#3f9e9b'], navy: ['กรมท่า', '#3d4f8a'] };
  const WALLS = { wood: ['ไม้', '#c98b54'], stone: ['หิน', '#aab3c0'], white: ['ขาว', '#efe7da'], yellow: ['เหลือง', '#f2cf63'], mint: ['มิ้นต์', '#a9dcc4'], peach: ['พีช', '#f4b38c'] };
  const XTRA = { t: ['🌳', 'ต้นไม้'], p: ['🏺', 'โอ่ง'], m: ['🪧', 'ป้ายชื่อ'], f: ['🪵', 'รั้ว'], o: ['🌼', 'ดอกไม้'] };
  // festival.js: two yard snowmen during the festival only (after it, they stop drawing and drop off at the next change)
  if (typeof Fest !== 'undefined' && Fest.on()) Object.assign(XTRA, { s: ['⛄', 'ตุ๊กตาหิมะหมวกสูง'], S: ['⛄', 'ตุ๊กตาหิมะหมวกไหมพรม'] });
  const PAINT = 300, ITEM = 200, RK = Object.keys(ROOFS), WK = Object.keys(WALLS);
  const roofOf = L => ROOFS[L.rc] ? L.rc : L.id % 2 === 0 ? 'red' : 'blue', wallOf = L => WALLS[L.wc] ? L.wc : L.h === 2 ? 'stone' : 'wood';
  const HELP_H = 2, HELP_CAP = 5, HELP_PAY = 5, FLOOR_N = 3;
  // pets (GDD §7). Elthen's cat sheet: 32x32 cells, rows = animations, faces right; coats = recoloured greys
  const PET_PRICE = 6000, FOOD = { b: [150, 'อาหารธรรมดา', '🍖'], p: [400, 'อาหารพรีเมียม', '🥩'] }, DYE = 300, PET_FIND = 50, MEAL = 24 * 3600e3;
  const COATS = { white: ['ขาว', '#e0e0e0', '#b5b5b5', '#2f2f2e'], orange: ['ส้ม', '#f4a640', '#d9772b', '#3a2416'], grey: ['เทา', '#9aa3ad', '#717b86', '#262a30'],
    black: ['ดำ', '#3d3a44', '#29262e', '#111013'], cream: ['ครีม', '#f3dfb8', '#d8bb8a', '#4a3524'], choc: ['ช็อกโกแลต', '#8a5a3c', '#663f28', '#24150d'], pink: ['ชมพูพาสเทล', '#ffc4d6', '#f293b2', '#4a2633'], mint: ['มิ้นต์', '#b8ecd6', '#82cdb0', '#1f3d33'] };
  const CATROW = { idle: [0, 4, 4], clean: [2, 4, 6], run: [4, 8, 14], sleep: [6, 4, 2.5], paw: [7, 6, 9], jump: [8, 7, 10], walk: [9, 8, 10] };   // row, frames, fps
  // 🐾 pet types: add a new animal here (sprite sheet + its 3 grey source tones) and every coat colour works for it automatically
  //   key = the sheet's [base, shade, outline] grey values the coats replace; rows = CATROW-style animation rows; collar = draw the cat collar/hat
  const PET_TYPES = { cat: { n: 'แมว', nm: 'เหมียว', icon: c => c === 'black' ? '🐈‍⬛' : '🐱', src: 'assets/pixel/elthen_cat.png', cell: 32, rows: CATROW, key: [224, 181, 47], collar: { r: 19, l: 13, y: 20, ry: 21 } },
    // our own dog (_test/gen_dog_sheet.py draws it in the cat's greys): rows idle · run · sleep · jump · sniff (plays as 'clean')
    dog: { n: 'หมา', nm: 'ตูบ', icon: () => '🐶', src: 'assets/pixel/hra_dog.png', cell: 32, rows: { idle: [0, 4, 4], run: [1, 6, 12], sleep: [2, 4, 2.5], jump: [3, 4, 8], clean: [4, 4, 5] }, key: [224, 181, 47], collar: { r: 20, l: 12, y: 19, ry: 18 } } };
  const petTy = y => PET_TYPES[y] ? y : 'cat';
  const PETIMG = {}, coatCache = {}, PETC = { pet: 1 };      // PETC = the pet card
  const petImg = y => { y = petTy(y); let im = PETIMG[y]; if (!im) { im = PETIMG[y] = new Image(); if (started) im.src = PET_TYPES[y].src; } return im; };
  let petPick = '', petTyPick = '', adoptPick = { y: 'cat', c: 'orange' };   // coat being previewed in the card (nothing is charged until the 🎨 button)
  // test mode only: ?vilFast=1 makes one build hour last one second
  const HOUR = () => { if (!window.__TEST__) return 3600e3; const f = Village._dbg.fast || (/[?&]vilFast=1\b/.test(location.search) ? 1000 : 0); return f ? (f === true ? 1000 : +f) : 3600e3; };   // _dbg.fast = ms per hour
  const fmtN = n => Math.round(n).toLocaleString('en-US'), escH = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TOWER = { x: 1, y: 1, w: 8, door: [5, 6] }, BOARD = [8, 12], WELL = [5, 13];
  // step 7: delivery jobs + road pickups
  const NPCS = [{ n: 'ป้าแม่ครัว', who: 'amelia', at: [2, 12] }, { n: 'ลุงยาม', who: 'bob', at: [7, 15] }, { n: 'น้องฝึกงาน', who: 'alex', at: [3, 16] }];
  const JOB_N = 3, JOB_CROPS = ['let', 'car', 'tom', 'chi', 'cor'], DELIVER = 1.2 * 1.3;
  const WHY = ['จะทำส้มตำเลี้ยงเพื่อน', 'ทำสลัดไปกินที่ออฟฟิศ', 'ต้มแกงจืดให้ที่บ้าน', 'เตรียมข้าวกล่องพรุ่งนี้', 'ทำกับข้าวใส่บาตร', 'ทำน้ำพริกฝากเพื่อน'];
  // road extras after the 3 bricks (index FLOOR_N + n): [emoji, name, coins] — 'veg' = one vegetable instead of coins
  const EXTRA = [['🪙', 'เหรียญ', 15], ['🪙', 'เหรียญ', 15], ['🥕', 'veg', 0], ['🍀', 'ใบโคลเวอร์สี่แฉก', 40]];
  const BOARDC = { board: 1 }, NPCC = NPCS.map((N, i) => ({ npc: i }));

  const town = new Image(), farm = new Image();
  let mmoEl = null, mmoSig = '', meAt = null; const topIn = { t: 0, v: 0 };
  let navEl = null, navOpen = false;   // hub shortcuts (กาชา/ห้องฉัน/ฟาร์ม/เซฟ + switch) mirrored over the map: the profile bar is hidden in the village   // meAt: your head on screen (wrap px), for the XP drops
  let el = null, cv, ctx, wrapEl, barEl, world = null, wctx, started = false, loaded = 0, bsT = 0, bsSig = '';
  let base, obj, block, Z = 2, dpr = 1, cam = { x: 0, y: 0 }, hits = [], t = 0, last = 0;
  const me = { x: TOWER.door[0], y: TOWER.door[1] + 1, path: [], dir: 'down', sp: 3.2, t: 0 };
  let O = null, people = [], lotsSig = '', sentSig = '', tags = [], offset = 0, cardEl, cardL = null, busy = false, cardTick = 0;
  let floor = [], floorDay = '', farms = {}, farmsT = 0;
  let W = null, ov = null, ovx = null, worldEl = null, tickAt = {};   // the cozy engine (village-world.js) and its overlay canvas
  /* ---------- pet ---------- */
  const myPet = () => (Prog.get().vil || {}).pet || null;
  // 🐾 pet book: every animal you've owned keeps its own name, coat and memories in prog.vil.pets[type]
  // (ad = adopted ms, find = coins it found, ml = meals, pm = premium meals); prog.vil.pet is the one walking with you, food is shared
  const PKEEP = ['n', 'coat', 'ad', 'find', 'ml', 'pm'];
  function petBook(p) { p.vil = p.vil || {}; const B = p.vil.pets = p.vil.pets || {}, pt = p.vil.pet;
    if (pt) { if (!pt.ad) pt.ad = Date.now(); const r = B[petTy(pt.type)] = {}; for (const k of PKEEP) if (pt[k] != null) r[k] = pt[k]; } return B; }
  const petDays = r => Math.max(1, Math.floor((Date.now() - ((r && r.ad) || Date.now())) / 864e5) + 1);
  const petFed = pt => !!pt && Date.now() < (pt.fed || 0);
  const coatOk = c => COATS[c] ? c : 'orange';
  const pm = { x: 0, y: 0, face: 1, moving: false, act: null, actT: 0, init: false };   // where my cat is on the map
  function coatSheet(k, y) {
    k = coatOk(k); y = petTy(y); const id = y + ':' + k; if (coatCache[id]) return coatCache[id];
    const im = petImg(y), [kb, ks, ko] = PET_TYPES[y].key, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), px = d.data, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), [, b, s, o] = COATS[k], B = hex(b), Sd = hex(s), Ou = hex(o);
    for (let i = 0; i < px.length; i += 4) { if (!px[i + 3]) continue; const v = px[i]; if (px[i + 1] !== v) continue; const m = v === kb ? B : v === ks ? Sd : v === ko ? Ou : null; if (m) { px[i] = m[0]; px[i + 1] = m[1]; px[i + 2] = m[2]; } }
    g.putImageData(d, 0, 0); return coatCache[id] = c;
  }
  // one still frame of a pet in a coat, for the card preview (before you pay)
  function petPrev(y, k) { const im = petImg(y); if (!im.complete || !im.width) return '<div style="height:96px"></div>'; const n = PET_TYPES[petTy(y)].cell, c = document.createElement('canvas'); c.width = n; c.height = n;
    const g = c.getContext('2d'); g.drawImage(coatSheet(k, y), 0, 0, n, n, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data; let x0 = n, y0 = n, x1 = -1, y1 = -1;      // crop to the sprite so it fills the preview box
    for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) if (d[(yy * n + xx) * 4 + 3]) { x0 = Math.min(x0, xx); y0 = Math.min(y0, yy); x1 = Math.max(x1, xx); y1 = Math.max(y1, yy); }
    if (x1 < 0) return ''; const w = x1 - x0 + 1, h = y1 - y0 + 1, z = Math.max(1, Math.floor(80 / Math.max(w, h))), o = document.createElement('canvas'); o.width = w; o.height = h;
    o.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, w, h); return `<span class="vil-petpv"><img src="${o.toDataURL()}" alt="" width="${w * z}" height="${h * z}"></span>`; }
  const homeOf = L => L && movedIn(L) ? [L.front[0] + 1, L.front[1]] : [TOWER.door[0] + 1, TOWER.door[1] + 1];
  // a cat walks after its owner while fed, otherwise back to its home spot
  function follow(pt, owner, fed, home, dt) {
    const tx = fed ? owner.x + (owner.dir === 'right' ? -1.1 : owner.dir === 'left' ? 1.1 : .95) : home[0], ty = fed ? owner.y + .15 : home[1];
    if (!pt.init) { pt.x = tx; pt.y = ty; pt.init = true; }
    const dx = tx - pt.x, dy = ty - pt.y, d = Math.hypot(dx, dy);
    if (d > 14) { pt.x = tx; pt.y = ty; pt.moving = false; return; }
    if (d > .15) { const mv = Math.min(d, (fed ? Math.max(owner.sp || 3.2, 3) * 1.15 : 1.5) * dt * (d > 3 ? 2 : 1)); pt.x += dx / d * mv; pt.y += dy / d * mv; if (Math.abs(dx) > .05) pt.face = dx > 0 ? 1 : -1; }
    pt.moving = d > .15;
  }
  function drawCat(pt, coat, prem, asleep, tag, ty) {
    ty = petTy(ty); const PT = PET_TYPES[ty], CR = PT.rows, im = petImg(ty); if (!im.complete || !im.width) return; const Cn = PT.cell;
    let a = asleep ? 'sleep' : pt.moving ? 'run' : (Math.floor((t + (pt.x | 0)) / 7) % 3 === 2 ? 'clean' : 'idle');
    if (pt.act && !CR[pt.act]) pt.act = null;
    if (pt.act) { const r = CR[pt.act]; if ((t - pt.actT) * r[2] < r[1] * (pt.act === 'jump' ? 2 : 1)) a = pt.act; else pt.act = null; }
    const [row, n, fps] = CR[a] || CR.idle, fr = Math.floor((pt.act ? t - pt.actT : t) * fps) % n;
    const s = S() * .9, cw = 32 * s, x = sx((pt.x + .5) * T) - cw / 2, y = sy((pt.y + 1) * T) - cw;
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x + cw / 2, y + 31.5 * s, 6 * s, 1.6 * s, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.imageSmoothingEnabled = false;
    if (pt.face < 0) { ctx.translate(x + cw, 0); ctx.scale(-1, 1); ctx.drawImage(coatSheet(coat, ty), fr * Cn, row * Cn, Cn, Cn, 0, y, cw, cw); } else ctx.drawImage(coatSheet(coat, ty), fr * Cn, row * Cn, Cn, Cn, x, y, cw, cw);
    ctx.restore();
    if (PT.collar && !asleep && a !== 'jump') { const K = PT.collar, hx = x + (pt.face > 0 ? K.r : K.l) * s; let hy = y + (a === 'run' || a === 'walk' ? K.ry : K.y) * s;   // collar; party hat with premium food
      ctx.fillStyle = '#e63946'; ctx.fillRect(hx - (pt.face > 0 ? 3 : 0) * s, hy + 4 * s, 3 * s, 1 * s); ctx.fillStyle = '#ffd84d'; ctx.fillRect(hx - (pt.face > 0 ? 2 : -1) * s, hy + 5 * s, 1 * s, 1 * s);
      if (prem & 2) { ctx.fillStyle = '#3b2316'; ctx.fillRect(hx - 3.5 * s, hy - 3 * s, 7 * s, 3 * s); ctx.fillStyle = '#ff9cc0'; ctx.fillRect(hx - 3 * s, hy - 2.5 * s, 6 * s, 2 * s);   // lotus crown (Loy Krathong, 5 stamps)
        for (const dx of [-3, -.5, 2]) { ctx.fillStyle = '#3b2316'; ctx.fillRect(hx + (dx - .5) * s, hy - (dx === -.5 ? 6 : 5) * s, 2 * s, 3 * s); ctx.fillStyle = dx === -.5 ? '#ffe3ee' : '#ff6fa8'; ctx.fillRect(hx + dx * s, hy - (dx === -.5 ? 5.5 : 4.5) * s, 1 * s, 2 * s); } }
      if (prem & 1) { if (prem & 2) hy -= 4 * s; ctx.fillStyle = '#ff5c8a'; ctx.beginPath(); ctx.moveTo(hx - 2.5 * s, hy); ctx.lineTo(hx + 2.5 * s, hy); ctx.lineTo(hx, hy - 6 * s); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(hx - 1.5 * s, hy - 3 * s, 3 * s, 1 * s); ctx.fillStyle = '#ffd84d'; ctx.fillRect(hx - s, hy - 7 * s, 2 * s, 2 * s); } }
    if (asleep) { const k = (t * .55 + (pt.x || 0) * .37) % 1; ctx.save(); ctx.globalAlpha = k < .8 ? 1 - k / .8 : 0; ctx.fillStyle = '#5b6b8c'; ctx.font = `bold ${Math.round(5 * s + k * 3 * s)}px "IBM Plex Sans Thai",Tahoma,sans-serif`; ctx.fillText('z', x + (pt.face < 0 ? 6 : 22) * s + Math.sin(k * 6) * 2 * s, y + 18 * s - k * 12 * s); ctx.restore(); }   // 💤 drifting z
    if (tag) { const top = y + 19 * s - (prem && !asleep ? 8 : 2) * s; tags.push([x + cw / 2, top, tag[0], { fs: 10, bg: tag[1], hit: tag[2] }]);
      if (tag[2]) hits.push({ l: x + 4 * s, t: y + 12 * s, w: 24 * s, h: 20 * s, hit: tag[2] }); }
  }
  // ✨ pet juice through the world's particle kit: hearts (feed / pat), magic sparkles (adopt / swap), coat-coloured sparks (dye)
  function petFx(kind, col) { if (!W || !W.fx) return; const x = (pm.x + .5) * T, y = (pm.y + .55) * T;
    try { if (kind === 'love') W.fx.burst(x, y - 6, col || 6, { k: 'heart', c: ['#ff5c8a', '#ff8fbf'], sp: 16, up: 26, g: -8, life: 1.1, spread: 10 });
      else if (kind === 'magic') { W.fx.burst(x, y - 6, 20, { c: ['#ffffff', '#ffd23f', '#b98cff', '#7fd3ff'], sp: 55, up: 30, g: 70, life: .85, s: 2, spread: 8 }); W.fx.ring(x, y + 2); }
      else W.fx.burst(x, y - 6, 16, { c: [col || '#fff', '#ffffff'], sp: 45, up: 25, g: 80, life: .7, s: 2, spread: 8 });
      if (typeof SFX !== 'undefined') (kind === 'magic' ? SFX.level : SFX.good)(); } catch (_) {} }
  const catIcon = (c, y) => PET_TYPES[petTy(y)].icon(coatOk(c));
  // what other players see: presence pe = [coat, name, fed 0/1, premium 0/1, type]; the lot record keeps {c, n, y} for the pet napping at home
  const petPres = () => { const pt = myPet(); return pt ? [coatOk(pt.coat), String(pt.n || '').slice(0, 12), petFed(pt) ? 1 : 0, (petFed(pt) && pt.prem ? 1 : 0) | (loyCrown() ? 2 : 0), petTy(pt.type)] : 0; };   // pe[3]: 1 party hat, 2 lotus crown
  function petToLot() { const pt = myPet(), L = myLot(); if (!O || !L || !pt) return; const mk = myKey(), y = petTy(pt.type), B = petBook(Prog.get());
    const v = { c: coatOk(pt.coat), n: String(pt.n || '').slice(0, 12), y, o: Object.entries(B).filter(([k]) => k !== y && PET_TYPES[k]).map(([k, r]) => [k, coatOk(r.coat), String(r.n || '').slice(0, 12)]) };
    if (!v.o.length) delete v.o;
    if (L.pet && JSON.stringify({ c: L.pet.c, n: L.pet.n, y: petTy(L.pet.y), o: L.pet.o }) === JSON.stringify({ c: v.c, n: v.n, y: v.y, o: v.o })) return;
    O.txLot(L.id, cur => cur && cur.k === mk ? { ...cur, pet: v } : cur ? undefined : null).catch(() => {}); }
  function petSave(pt, m) { const p = Prog.get(); p.vil = p.vil || {}; p.vil.pet = pt; petBook(p); Prog.put(p); if (m) toast(m); send(true); petToLot(); renderBar(); renderCard(); }
  // buy an animal you don't have yet; the one walking now goes home to nap and keeps its memories
  function adopt() {
    const p = Prog.get(), B = petBook(p), y = petTy(adoptPick.y), old = p.vil.pet; if (B[y]) return;
    if ((p.coins | 0) < PET_PRICE) return toast(`ต้องมี 🪙 ${fmtN(PET_PRICE)} ขาดอีก ${fmtN(PET_PRICE - (p.coins | 0))}`);
    const PT = PET_TYPES[y], c0 = coatOk(adoptPick.c);
    p.coins -= PET_PRICE; p.vil.pet = { n: PT.nm, type: y, coat: c0, ad: Date.now(), find: 0, ml: 0, pm: 0, fed: Date.now() + MEAL, prem: 0, fd: old ? old.fd || '' : '' }; Prog.put(p);   // the first day's food comes with it
    if (typeof Stats !== 'undefined') Stats.econ('out_pet', PET_PRICE);
    petPick = petTyPick = '';
    pm.init = false; pm.act = 'jump'; pm.actT = t; petFx('magic'); petSave(p.vil.pet, `${PT.icon(c0)} รับเลี้ยง${PT.nm}แล้ว! −${fmtN(PET_PRICE)} 🪙${old ? ` · ${old.n} ไปนอนพักที่บ้าน` : ''} · ตั้งชื่อได้เลย`);
    const nm = myName(); feed(`${PT.icon(c0)} ${nm} รับเลี้ยง${PT.n}ตัวใหม่!`);
  }
  // switch to another pet you own: free; its own name, coat and memories come back, today's food carries over
  function swapPet(y) {
    const p = Prog.get(), B = petBook(p), pt = p.vil.pet; if (!pt || !B[y] || petTy(pt.type) === y) return;
    const was = pt.n; for (const k of PKEEP) pt[k] = B[y][k]; pt.type = y; petPick = petTyPick = ''; Prog.put(p);
    pm.act = 'jump'; pm.actT = t; petFx('magic'); petSave(pt, `${catIcon(pt.coat, y)} พา${pt.n}ออกมาเดินแล้ว · ${was} ไปนอนพักที่บ้าน`);
  }
  function feedPet(k) {
    const pt = myPet(), f = FOOD[k], p = Prog.get(); if (!pt || !f) return;
    if ((pt.fed || 0) - Date.now() > MEAL / 2) return toast(`${pt.n} ยังอิ่มอยู่ ค่อยให้อาหารอีกทีตอนเหลือไม่ถึงครึ่ง`);
    if ((p.coins | 0) < f[0]) return toast('เหรียญไม่พอ');
    const fh = typeof Skills !== 'undefined' ? Skills.bonus('pet', 'fedH') : 0;   // pet care Lv 4/10/16/22: +1 h each
    p.coins -= f[0]; pt.fed = Date.now() + MEAL + fh * 3600e3; pt.prem = k === 'p' ? 1 : 0; pt.ml = (pt.ml | 0) + 1; if (k === 'p') pt.pm = (pt.pm | 0) + 1;
    let m = `${f[2]} ${pt.n} อิ่มแล้ว −${f[0]} 🪙`; const d = bkkDay(), extra = [];
    if (pt.fd !== d) { pt.fd = d; p.coins += PET_FIND; pt.find = (pt.find | 0) + PET_FIND; extra.push(`คาบเหรียญมาให้ +${PET_FIND} 🪙`); if (typeof Stats !== 'undefined') Stats.econ('in_petfind', PET_FIND); pt.fx5 = 1; }
    if (k === 'p' && typeof CROPS !== 'undefined') { const pool = ['car', 'tom', 'chi', 'cor'].filter(id => CROPS[id]), id = pool[Math.floor(Math.random() * pool.length)];
      if (id) { p.farm = p.farm || { plots: [], book: {}, fw: {}, bag: {} }; p.farm.bag = p.farm.bag || {}; p.farm.bag[id] = (p.farm.bag[id] || 0) + 1; extra.push(`ขุดเจอ${CROPS[id][0]} 1 ลูก`); } }
    const found = pt.fx5; delete pt.fx5;
    p.vil.pet = pt; Prog.put(p); if (typeof Stats !== 'undefined') Stats.econ('out_petfood', f[0]);
    if (typeof Skills !== 'undefined') Skills.add('pet', (k === 'p' ? 40 : 20) + (found ? 5 : 0), 'feed');   // plan-skills-phase1 §4
    pm.act = k === 'p' ? 'jump' : 'paw'; pm.actT = t; petFx('love', k === 'p' ? 10 : 6); petSave(pt, m + (extra.length ? ' · ' + extra.join(' · ') : ''));
  }
  function renamePet() {
    const pt = myPet(), inp = cardEl && cardEl.querySelector('#vilPetName'); if (!pt || !inp) return;
    const v = inp.value.replace(/[<>&"]/g, '').trim().slice(0, 12); if (!v) return toast('ใส่ชื่อก่อนนะ');
    if (v === pt.n) return; pt.n = v; petSave(pt, `✏️ ตอนนี้ชื่อ ${v} แล้ว`);
  }
  // new coat for the pet walking with you: taps only preview (petPick); the 🎨 button pays DYE
  function dyePet(k, pay) {
    const pt = myPet(), p = Prog.get(); if (!pt) return;
    if (k && COATS[k]) petPick = k;
    const nc = COATS[petPick] ? petPick : coatOk(pt.coat);
    if (nc === coatOk(pt.coat)) { petPick = ''; return petCard(); }
    if (!pay) return petCard();
    if ((p.coins | 0) < DYE) return toast('เหรียญไม่พอ');
    petPick = ''; p.coins -= DYE; pt.coat = nc; p.vil.pet = pt; Prog.put(p); if (typeof Stats !== 'undefined') Stats.econ('out_dye', DYE);
    pm.act = 'paw'; pm.actT = t; petFx('dye', COATS[nc][1]); petSave(pt, `🎨 ${pt.n} ย้อมเป็นสี${COATS[nc][0]}แล้ว −${DYE} 🪙`);
  }
  const coatBtns = (on, a) => Object.entries(COATS).map(([k, c]) => `<button class="vil-coat${k === on ? ' on' : ''}" type="button" data-a="${a}" data-k="${k}" title="${c[0]}" aria-label="สี${c[0]}" style="background:linear-gradient(135deg,${c[1]} 55%,${c[2]} 55%);border-color:${c[3]}"></button>`).join('');
  function petCard() {
    const pt = myPet(), coins = Prog.get().coins | 0; let h = `<button class="x" type="button" data-a="close" aria-label="ปิด">✕</button>`;
    if (!pt) {
      const ay = petTy(adoptPick.y), ac = coatOk(adoptPick.c), APT = PET_TYPES[ay], TY = Object.keys(PET_TYPES);
      h += `<h4>🐾 รับเลี้ยงสัตว์</h4><p class="muted">เดินตามคุณในหมู่บ้าน · มื้อแรกของวันคาบเหรียญมาให้ ${PET_FIND} 🪙<br>หิวแล้วแค่นอนรอที่บ้าน ไม่หนี ไม่ป่วย ไม่ตาย</p>
        ${TY.length > 1 ? `<div class="vil-chips">${TY.map(y => `<button class="vil-chip${y === ay ? ' on' : ''}" type="button" data-a="aty" data-k="${y}">${PET_TYPES[y].icon('orange')} ${PET_TYPES[y].n}</button>`).join('')}</div>` : ''}
        <div class="vil-petrow">${petPrev(ay, ac)}<div class="vil-coats">${coatBtns(ac, 'acoat')}</div></div>
        <small class="muted">สีขน${COATS[ac][0]} · เลือกสีตอนรับเลี้ยงได้ฟรี</small>
        <button class="btn primary" type="button" data-a="adopt"${coins < PET_PRICE ? ' disabled' : ''}>${APT.icon(ac)} รับเลี้ยง${APT.n}สี${COATS[ac][0]} · 🪙 ${fmtN(PET_PRICE)} (มีอาหารวันแรกให้)</button>${coins < PET_PRICE ? `<p class="vil-need">ขาดอีก 🪙 ${fmtN(PET_PRICE - coins)}</p>` : ''}`;
    } else {
      const fed = petFed(pt), left = Math.max(0, (pt.fed || 0) - Date.now()), full = Math.min(100, Math.round(left / MEAL * 100)), canEat = left <= MEAL / 2;
      if (!pt.ad) { const p0 = Prog.get(); petBook(p0); Prog.put(p0); pt.ad = p0.vil.pet.ad; }   // older saves: start the pet book today
      const B = petBook(Prog.get()), cy = petTy(pt.type), cc = coatOk(pt.coat), ty = PET_TYPES[petTyPick] ? petTyPick : cy, R = ty === cy ? pt : B[ty], TY = Object.keys(PET_TYPES);
      const pk = COATS[petPick] ? petPick : cc, ac = coatOk(adoptPick.c);
      h += `<h4>${catIcon(pt.coat, pt.type)} ${escH(pt.n)}</h4><p class="muted">${fed ? 'เดินตามคุณอยู่' : 'หิว เลยนอนรอที่บ้าน 💤'}${fed && pt.prem ? ' · 🎉 ใส่หมวกปาร์ตี้' : ''}</p>
        <div class="vil-pb"><i style="width:${full}%;background:#ffb703"></i></div><small class="muted">อิ่ม ${full}%${fed ? ` · อยู่ได้อีก ${leftTxt(left)}` : ''} · 1 มื้ออยู่ได้ 1 วัน</small>
        ${Object.entries(FOOD).map(([k, f]) => `<button class="btn${k === 'b' ? ' primary' : ''}" type="button" data-a="feed" data-k="${k}"${!canEat || coins < f[0] ? ' disabled' : ''}>${f[2]} ${f[1]} · 🪙 ${f[0]}</button>`).join('')}
        <p class="muted" style="font-size:12px">${canEat ? '' : 'ยังอิ่มอยู่ ให้อาหารได้อีกตอนเหลือไม่ถึงครึ่ง · '}พรีเมียม: หมวกปาร์ตี้ + ตีลังกา + ขุดเจอผักให้ 1 ลูก${pt.fd === bkkDay() ? ' · วันนี้คาบเหรียญมาให้แล้ว' : ` · มื้อแรกของวัน +${PET_FIND} 🪙`}</p>
        <div class="vil-name"><input id="vilPetName" maxlength="12" value="${escH(pt.n)}" aria-label="ชื่อสัตว์เลี้ยง"><button class="btn" type="button" data-a="rename">ตั้งชื่อ</button></div>
        <div class="vil-chips">${TY.map(y => `<button class="vil-chip${y === ty ? ' on' : ''}" type="button" data-a="pty" data-k="${y}">${B[y] ? `${catIcon(y === cy ? pt.coat : B[y].coat, y)} ${escH(y === cy ? pt.n : B[y].n)}${y === cy ? ' 🐾' : ''}` : `${PET_TYPES[y].icon('orange')} ${PET_TYPES[y].n} · 🪙 ${fmtN(PET_PRICE)}`}</button>`).join('')}</div>
        ${R ? `<p class="vil-mem">🗓️ อยู่ด้วยกัน ${petDays(R)} วัน · คาบเหรียญมาให้ ${fmtN(R.find | 0)} 🪙 · กินไป ${fmtN(R.ml | 0)} มื้อ${R.pm ? ` (พรีเมียม ${fmtN(R.pm)})` : ''}</p>` : ''}
        ${ty === cy ? `<div class="vil-petrow">${petPrev(cy, pk)}<div class="vil-coats">${coatBtns(pk, 'coat')}</div></div>
        ${pk !== cc ? `<div class="vil-dye"><button class="btn primary" type="button" data-a="dye"${coins < DYE ? ' disabled' : ''}>🎨 ย้อมเป็นสี${COATS[pk][0]} · 🪙 ${DYE}</button><button class="btn" type="button" data-a="coatx">ไม่เอา</button></div>${coins < DYE ? `<p class="vil-need">ขาดอีก 🪙 ${fmtN(DYE - coins)}</p>` : ''}`
          : `<small class="muted">${PET_TYPES[cy].n}สี${COATS[cc][0]} · แตะสีเพื่อดูก่อน · ย้อมสี ${DYE} 🪙 · เปลี่ยนชื่อฟรี${TY.length > 1 ? ' · แตะตัวอื่นด้านบนเพื่อสลับตัว' : ''}</small>`}`
        : R ? `<div class="vil-petrow">${petPrev(ty, coatOk(R.coat))}<p class="muted">${escH(R.n)} นอนพักอยู่ที่บ้าน<br><small>สลับตัวฟรี · ${escH(pt.n)} จะไปนอนพักแทน · อาหารที่ให้ไว้ยังอยู่</small></p></div>
        <div class="vil-dye"><button class="btn primary" type="button" data-a="swap" data-k="${ty}">🔄 พา${escH(R.n)}ออกมาเดิน · ฟรี</button><button class="btn" type="button" data-a="coatx">ไม่เอา</button></div>`
        : `<div class="vil-petrow">${petPrev(ty, ac)}<div class="vil-coats">${coatBtns(ac, 'acoat')}</div></div><small class="muted">${PET_TYPES[ty].n}สี${COATS[ac][0]} · เลือกสีตอนรับเลี้ยงได้ฟรี · ${escH(pt.n)} ยังอยู่กับคุณ (นอนพักที่บ้าน)</small>
        <div class="vil-dye"><button class="btn primary" type="button" data-a="adopt"${coins < PET_PRICE ? ' disabled' : ''}>${PET_TYPES[ty].icon(ac)} รับเลี้ยง${PET_TYPES[ty].n}สี${COATS[ac][0]} · 🪙 ${fmtN(PET_PRICE)}</button><button class="btn" type="button" data-a="coatx">ไม่เอา</button></div>${coins < PET_PRICE ? `<p class="vil-need">ขาดอีก 🪙 ${fmtN(PET_PRICE - coins)}</p>` : ''}`}`;

    }
    cardEl.innerHTML = h; cardEl.hidden = false;
  }
  // everyone's public garden (rooms/_farm), refreshed every minute while the village is open
  function loadFarms() { if (!O || !O.listFarms || Date.now() - farmsT < 60e3) return; farmsT = Date.now();
    O.listFarms().then(F => { const m = {}; for (const r of F || []) if (r && r.k) m[r.k] = r; farms = m; }).catch(() => {}); }
  const gardenPlots = L => L.k === myKey() ? (Prog.get().farm || {}).plots || [] : (farms[L.k] || {}).plots || [];
  // garden size bought in the farm screen → the lot record, so everyone's map shows the right number of beds
  function setGarden(g) { const L = myLot(); if (!O || !L || (L.g | 0) >= g) return; const mk = myKey();
    O.txLot(L.id, cur => cur && cur.k === mk ? { ...cur, g: Math.max(g, cur.g | 0) } : cur ? undefined : null).catch(() => {}); }
  // the farm lives on the lot from จองที่ดิน on (rooftop size, 10); the garden stage makes it 14; 18/24 are bought in the farm.
  // Also fixes saves from another device or from before this rule (lots reserved earlier, finished garden stages)
  const gDone = L => L.stage >= 5 || (L.stage === 4 && !building(L));
  const gSize = L => Math.min(24, Math.max(L.g | 0, gDone(L) ? 14 : 10));
  function syncHome() { const L = myLot(), p = Prog.get(); if (!L) return;
    const roof = typeof Farm !== 'undefined' && Farm.n ? Farm.n() : 10, g = Math.min(24, Math.max(gDone(L) ? 14 : 0, L.g | 0, (p.vil && p.vil.g) | 0, roof));
    if (((p.vil || {}).g | 0) < g) { p.vil = p.vil || {}; p.vil.g = g; Prog.put(p); if (typeof Farm !== 'undefined' && Farm.pub) Farm.pub(); }
    if ((L.g | 0) < g) setGarden(g); }
  function openGarden(L) { if (L.k !== myKey()) window.farmVisit = L.k; if (typeof startGame === 'function') startGame('farm'); }
  // with the PTR dev panel's pretend date (window.__devDT), Firebase measures its offset against the fake clock and so cancels
  // the date out (offset ≈ −devDT): add it back only when that happened (the test mock reports 0)
  const srvNow = () => { const F = window.__devDT || 0; return Date.now() + offset + (F && Math.abs(offset + F) < Math.abs(offset) ? F : 0); };
  const myLots = () => LOTS.filter(L => L.stage && ((L.k && L.k === myKey()) || (L.u && L.u === myUid())));
  const myLot = () => myLots().sort((a, b) => b.mv - a.mv)[0];   // after a move the newest (mv) is home, even before the old lot is freed
  const building = L => L.stage >= 2 && L.end > srvNow();
  const movedIn = L => L.stage > 2 || (L.stage === 2 && !building(L));   // the starter house is built
  const pctOf = L => { const h = STAGES[L.stage - 1][5]; return !h || !building(L) ? 1 : Math.max(0, Math.min(1, 1 - (L.end - srvNow()) / (h * HOUR()))); };
  const others = {};                              // sid -> walker of a live coworker in the village
  const key = n => O && O.nameKey ? O.nameKey(n) : (n || '').trim().toLowerCase().replace(/[.#$\[\]\/]/g, '_').slice(0, 24) || '_';
  const myKey = () => key(typeof myName === 'function' ? myName() : '');
  // the account id (Google, or the guest id that becomes Google): houses are matched by it too, so a rename never orphans a house
  const myUid = () => (typeof Cloud !== 'undefined' && Cloud.acct && Cloud.acct.uid) || '';
  const onlineKeys = () => new Set(people.filter(p => p.v !== 0).map(p => key(p.n)));

  /* ---------- map ---------- */
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const grid = v => Array.from({ length: R }, () => Array(C).fill(v));
  function rebuild() {
    const rnd = rng(7); base = grid(0); obj = grid(-1); block = grid(0);
    const gnd = (x, y, tl) => { base[y][x] = tl; }, put = (x, y, tl, b = 1) => { obj[y][x] = tl; block[y][x] = b; };
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const r = rnd(); gnd(x, y, r < .07 ? 1 : r < .1 ? 2 : 0); }
    const road = (x, y) => gnd(x, y, rnd() < .12 ? 40 + Math.floor(rnd() * 2) : 25);
    for (let x = 0; x < C; x++) { road(x, 9); road(x, 10); }
    for (let y = 7; y < 31; y++) { road(22, y); road(34, y); }
    for (const y of [16, 23, 30]) for (let x = 1; x <= 46; x++) road(x, y);
    for (let y = 11; y <= 17; y++) for (let x = 1; x <= 9; x++) gnd(x, y, 43);   // plaza
    for (let y = 7; y <= 8; y++) gnd(5, y, 43);
    put(WELL[0], WELL[1], 92); put(WELL[0], WELL[1] + 1, 104); put(BOARD[0], BOARD[1], 83);
    const { x: tx, y: ty, w } = TOWER, row = (y, a, m, b, extra = {}) => { for (let i = 0; i < w; i++) put(tx + i, y, extra[i] ?? (i === 0 ? a : i === w - 1 ? b : m)); };
    row(ty, 48, 49, 50, { 2: 51, 5: 51 }); row(ty + 1, 60, 61, 62, { 4: 63 });
    for (let k = 0; k < 3; k++) row(ty + 2 + k, 76, 77, 79, { 1: 88, 3: 88, 5: 88, 6: 88 });
    row(ty + 5, 76, 77, 79, { 1: 88, 2: 88, 4: 89, 6: 88 });
    for (const L of LOTS) lot(L, gnd, put);
    const inLot = (x, y) => LOTS.some(L => x >= L.x - 1 && x <= L.x + 10 && y >= L.y - 1 && y <= L.y + 3);
    const free = (x, y) => ![43, 25, 40, 41].includes(base[y][x]) && obj[y][x] < 0 && !inLot(x, y);
    const plant = (x, y) => { const r = rnd(); if (r < .45 && y + 1 < R && free(x, y + 1)) { const a = rnd() < .7 ? 4 : 3; put(x, y, a); put(x, y + 1, a + 12); } else put(x, y, r < .7 ? 28 : r < .85 ? 27 : 5); };
    for (let y = 31; y < R; y++) for (let x = 0; x < C; x++) if (free(x, y) && rnd() < (y > 31 ? .8 : .45)) plant(x, y);
    for (let y = 0; y < 31; y++) for (const x of [0, C - 1]) if (free(x, y) && rnd() < .65) plant(x, y);
    for (let x = 10; x < C - 1; x++) if (free(x, 0) && rnd() < .55) plant(x, 0);
    for (let i = 0; i < 46; i++) { const x = 1 + Math.floor(rnd() * (C - 2)), y = 1 + Math.floor(rnd() * 29); if (free(x, y) && free(x, y + 1)) plant(x, y); }
    for (const [x, y] of [[2, 18], [4, 18], [7, 18]]) if (free(x, y)) put(x, y, 1083);
    for (const N of NPCS) block[N.at[1]][N.at[0]] = 1;           // neighbours stand on the plaza
  }
  // a lot by stage (Tiny Town tiles: 96-122 foundation, 44-58 frame, 48-67 roofs, 72-89 walls; farm tiles = 1000+id;
  // 100000 + combo * 1000 + id = a town tile from the sheet tinted for that roof/wall combo, see tinted())
  function lot(L, gnd, put) {
    const X = L.x, Y = L.y, rk = roofOf(L), wk = wallOf(L), cb = RK.indexOf(rk) * 8 + WK.indexOf(wk), tt = id => 100000 + cb * 1000 + id;
    const row = (y, a, x0 = X) => a.forEach((tl, i) => tl >= 0 && put(x0 + i, y, tt(tl)));
    const xs = String(L.xs || ''), has = c => xs.includes(c), stone = wk === 'stone', red = rk === 'red';
    L.front = [X + 2, Y + 3]; gnd(X + 2, Y + 3, 43);
    if (!L.stage) { put(X + 2, Y + 1, 83); return; }                                    // empty = a sign
    garden(L, gnd);                                                                    // the farm is here from จองที่ดิน on
    const b = building(L);
    if (L.stage === 1) { [[12, 13, 13, 14], [24, 25, 25, 26], [36, 37, 37, 38]].forEach((a, j) => a.forEach((tl, i) => gnd(X + i, Y + j, tl))); put(X + 3, Y + 3, 83); return; }
    if (L.stage === 2 && b) { row(Y, [96, 97, 97, 98]); row(Y + 1, [108, 109, 109, 110]); row(Y + 2, [120, 121, 121, 122]); put(X + 4, Y + 2, 57); return; }
    const sRoof = red ? [52, 54] : [48, 50], sWall = stone ? [88, 89] : [84, 85], wall = stone ? [76, 88, 89, 79] : [72, 84, 85, 75];
    if (L.stage === 2) {                                                               // the starter cottage + its front extras
      row(Y + 1, sRoof, X + 1); row(Y + 2, sWall, X + 1);
      if (has('o')) { gnd(X + 3, Y + 1, 2); gnd(X, Y, 2); gnd(X + 3, Y, 2); }
      if (has('t')) put(X, Y + 1, 28); if (has('m')) put(X, Y + 2, 83); if (has('p')) put(X + 3, Y + 2, 107);
      if (has('f')) { put(X, Y + 3, 80); put(X + 1, Y + 3, 82); }
      return; }
    if (L.stage === 3 && b) { row(Y, [44, 45, 45, 46]); row(Y + 1, [56, -1, -1, 58]); row(Y + 1, sRoof, X + 1); row(Y + 2, wall); put(X + 4, Y + 2, 57); return; }   // scaffold round the cottage
    row(Y, red ? [52, 55, 53, 54] : [48, 51, 49, 50]); row(Y + 1, red ? [64, 65, 67, 66] : [60, 61, 63, 62]); row(Y + 2, wall);
    if (has('o')) { gnd(X, Y + 3, 2); gnd(X + 1, Y + 3, 2); }
    if (has('f')) { put(X, Y + 3, 80); put(X + 1, Y + 3, 82); }
    if (has('t')) put(X + 4, Y, 28); if (has('m')) put(X + 4, Y + 1, 83);
    if (L.stage === 4 && b) put(X + 4, Y + 2, 57); else if (has('p')) put(X + 4, Y + 2, 107);
    if (L.stage === 5) put(X + 4, Y + 3, 1085);
  }
  const gCell = (L, i) => { const per = gSize(L) >= 18 ? 6 : 5; return [L.x + 5 + i % per, L.y + Math.floor(i / per)]; };
  function garden(L, gnd) {                       // the beds; the crops on them are drawn live in frame()
    const n = gSize(L), per = n >= 18 ? 6 : 5, fx = L.x + 5;
    for (let i = 0; i < n; i++) { const r = Math.floor(i / per), c = i % per, k = Math.min(per, n - r * per);
      gnd(fx + c, L.y + r, 1000 + (k === 1 ? 0 : (c === 0 ? 48 : c === k - 1 ? 51 : 49 + (c % 2)) + 12)); block[L.y + r][fx + c] = 1; }
  }
  // rooms/_vil/lots -> houses on the map (repaint only when something changed)
  function applyLots(v) {
    const sig = JSON.stringify(v || {}); if (sig === lotsSig) return; lotsSig = sig; lotRaw = v || {};
    for (const L of LOTS) { const d = (v || {})[L.id] || {}; Object.assign(L, { stage: Math.max(0, Math.min(5, d.stage | 0)), k: d.k || '', n: d.n || '', who: d.who || '', g: d.g | 0, h: d.h | 0, end: +d.end || 0, hp: d.hp || null, pet: d.pet && d.pet.c ? d.pet : null, rc: d.rc || '', wc: d.wc || '', xs: typeof d.xs === 'string' ? d.xs.slice(0, 8) : '', cz: d.cz | 0, mv: +d.mv || 0, u: d.u || '', kk: Math.min(3, d.kk | 0) }); }
    healMove(); healOwner();
    if (W) relotW(); else if (base) { rebuild(); if (loaded >= 2) paintWorld(); }
    syncHome(); renderCard(); renderBar();
  }
  // town sheet recoloured for one roof/wall combo (cb = roof index * 8 + wall index), made once per combo in use
  const tintCache = {};
  function tinted(cb) {
    if (tintCache[cb]) return tintCache[cb];
    const c = document.createElement('canvas'); c.width = town.width; c.height = town.height; const g = c.getContext('2d'); g.drawImage(town, 0, 0);
    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rk = RK[Math.floor(cb / 8)], wk = WK[cb % 8];
    const tint = (tiles, col, test) => { const [tr, tg, tb] = hex(col);
      for (const t of tiles) { const x0 = t % 12 * T, y0 = Math.floor(t / 12) * T, d = g.getImageData(x0, y0, T, T), p = d.data;
        for (let i = 0; i < p.length; i += 4) { const r = p[i], gg = p[i + 1], b = p[i + 2]; if (!p[i + 3] || !test(r, gg, b)) continue;
          const f = .45 + (r + gg + b) / 765 * .85; p[i] = Math.min(255, tr * f); p[i + 1] = Math.min(255, tg * f); p[i + 2] = Math.min(255, tb * f); }
        g.putImageData(d, x0, y0); } };
    if (rk !== 'blue' && rk !== 'red') tint([48, 49, 50, 51, 60, 61, 62, 63], ROOFS[rk][1], (r, gg, b) => b > r + 8 && r + gg + b > 150);   // shingles, not the outline
    if (wk !== 'wood' && wk !== 'stone') tint([72, 73, 74, 75, 84, 85, 86, 87], WALLS[wk][1], (r, gg, b) => r > b + 40 && r + gg + b > 330);  // planks, not doors
    return tintCache[cb] = c;
  }
  const tile = (g, tl, x, y) => { if (tl >= 100000) { const n = tl % 1000; g.drawImage(tinted(Math.floor(tl / 1000) - 100), (n % 12) * T, Math.floor(n / 12) * T, T, T, x * T, y * T, T, T); return; }
    const s = tl >= 1000 ? farm : town, n = tl % 1000; g.drawImage(s, (n % 12) * T, Math.floor(n / 12) * T, T, T, x * T, y * T, T, T); };
  function paintWorld() {
    world = document.createElement('canvas'); world.width = C * T; world.height = R * T; wctx = world.getContext('2d');
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { tile(wctx, base[y][x], x, y); if (obj[y][x] >= 0) tile(wctx, obj[y][x], x, y); }
  }

  /* ---------- walking ---------- */
  const walk = (x, y) => W ? W.walkable(x, y) : x >= 0 && y >= 0 && x < C && y < R && !block[y][x];   // the world's grid has a border, read it through W
  function bfs(from, to) {
    const k = (x, y) => y * C + x, prev = new Map([[k(...from), -1]]), q = [from];
    while (q.length) { const [x, y] = q.shift(); if (x === to[0] && y === to[1]) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (walk(nx, ny) && !prev.has(k(nx, ny))) { prev.set(k(nx, ny), k(x, y)); q.push([nx, ny]); } } }
    if (!prev.has(k(...to))) return null; const out = []; for (let c = k(...to); c !== k(...from) && c >= 0; c = prev.get(c)) out.unshift([c % C, Math.floor(c / C)]); return out;
  }
  function nearestWalk(tx, ty) { for (let r = 0; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && walk(tx + dx, ty + dy)) return [tx + dx, ty + dy]; return null; }
  function goTo(cell) { if (!cell) return; if (W) { W.travel(cell); send(); return; } const p = bfs([Math.round(me.x), Math.round(me.y)], cell); if (p) { me.path = p; send(); } }
  // keyboard: arrows / WASD walk one cell at a time while held (presence is written when you stop, or every 1.5 s)
  const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }, held = [];
  let keyWalk = false, keySendT = 0;
  const typing = e => { const t = e.target; return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); };
  function onKey(e) {
    if (W) return;                                // the engine walks smoothly with its own keys
    const k = KEYS[e.key] ? e.key : KEYS[e.key && e.key.toLowerCase()] ? e.key.toLowerCase() : null;
    if (!k || e.ctrlKey || e.metaKey || e.altKey || typing(e) || !visible()) return;
    e.preventDefault(); const i = held.indexOf(k);
    if (e.type === 'keydown') { if (i < 0) held.push(k); if (me.path.length > 1) me.path.length = 1; }   // stop a tap-walk after the current step
    else if (i >= 0) held.splice(i, 1);
  }
  function keyStep(dt) {
    if (!held.length) { if (keyWalk && !me.path.length) { keyWalk = false; send(); } return; }
    keyWalk = true; if ((keySendT -= dt) < 0) { keySendT = 1.5; send(); }
    if (me.path.length) return;
    const [dx, dy] = KEYS[held[held.length - 1]], nx = Math.round(me.x) + dx, ny = Math.round(me.y) + dy;
    if (walk(nx, ny)) me.path = [[nx, ny]]; else me.dir = dx ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }
  // life skills in the village (MMORPG mode, 2 Dec 2026): the title you wear shows over your head, a level-up rings you for everyone
  const skPres = () => { const sk = Prog.get().sk || {}, tt = typeof Skills !== 'undefined' ? Skills.title() || '' : ''; return { tt, up: sk.upT || 0, au: sk.au ? 1 : 0 }; };
  function skRing(px, py, since, sc) {             // a gold ring that grows and fades for 3.5 s after a skill level-up
    const a = (Date.now() - since) / 3500; if (!(a >= 0 && a < 1)) return;
    ctx.save(); ctx.globalAlpha = 1 - a; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3 * dpr; ctx.shadowColor = '#fff3a0'; ctx.shadowBlur = 10 * dpr;
    for (const k of [0, .35]) { const r = (8 + (a + k) % 1 * 22) * sc; ctx.beginPath(); ctx.ellipse(px, py, r, r * .45, 0, 0, 7); ctx.stroke(); }
    ctx.restore();
  }
  function skAura(px, py, sc) {                    // Lv 25 in any skill: a soft gold glow under your feet, for good
    ctx.save(); ctx.globalAlpha = .45 + .15 * Math.sin(t * 2.4); const g = ctx.createRadialGradient(px, py, 0, px, py, 14 * sc);
    g.addColorStop(0, '#fff3a0'); g.addColorStop(1, 'rgba(255,210,63,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py, 14 * sc, 6 * sc, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  function send(force) {                          // one write per new target cell (or tab shown/hidden)
    if (!O) return; const tg = me.path.length ? me.path[me.path.length - 1] : [Math.round(me.x), Math.round(me.y)];
    const v = document.hidden || !visible() ? 0 : 1, pe = petPres(), rd = (W && W.ride) || '', rc = rd ? W.rideCol || '' : '', sk = skPres(), sig = `${tg[0]},${tg[1]},${v},${pe},${rd},${rc},${sk.tt},${sk.up},${sk.au}`; if (!force && sig === sentSig) return; sentSig = sig;
    O.setPresence({ vx: tg[0], vy: tg[1], v, pe, rd, rc, ...sk });   // tt / up / au: worn title, last skill level-up, Lv 25 aura (skills.js)   // rd = the bike/scooter you're on, so coworkers see it too
  }
  // live coworkers: walk each one to the cell they last sent
  // 🕹️ ตึกเกม: the solo games are machines inside; a coworker playing one keeps standing at it (presence g = game id, vx/vy = the machine)
  const arcGames = () => typeof GAMES === 'undefined' ? [] : GAMES.filter(g => !g.online && g.mount);
  const arcIds = () => new Set(arcGames().map(g => g.id));
  // short cabinet names (13 Nov 2026): the full title is on the card when you stand at a machine
  const ARC_SHORT = { spot: 'จับผิด', run: 'วิ่ง', whack: 'สายด่วน', tetris: 'Tetris', stamp: 'ปั๊มตรา', barista: 'กาแฟ', toss: 'ปาถัง', slack: 'มือถือ', conga: 'ขบวน', prism: 'ปริซึม', stack: 'ซ้อนแฟ้ม', desk: 'จัดโต๊ะ' };   // fits the 2-tile gap at zoom 2
  const arcShort = g => ARC_SHORT[g.id] || g.title;
  const scoreTxt = n => (n = Number(n) || 0) >= 1e4 ? Math.round(n / 1e3) + 'k' : n.toLocaleString('en-US');
  const ARCC = { arcList: 1 };
  const inArc = p => { const r = W && W.arcade && W.arcade.room(); return !!r && p.vx >= r.x0 && p.vx < r.x0 + r.w && p.vy >= r.y0 && p.vy < r.y0 + r.h; };
  const arcTop = {};                               // today's #1 per game, refreshed while the hall is open
  function arcRank(id) { const c = arcTop[id]; if (c && Date.now() - c.t < 90e3) return c.top; arcTop[id] = { t: Date.now(), top: c ? c.top : null };
    if (typeof loadRank === 'function') loadRank().then(R => R.board(id, 'd')).then(rows => { arcTop[id].top = rows && rows[0] || null; }).catch(() => {}); return arcTop[id].top; }
  // 🎉 the party room (old ห้องรวม) is behind the pink door in ตึกเกม: party games, chat, office level, gacha
  const partyN = () => people.filter(p => !p.me && p.g === 'hub' && p.v !== 0).length;
  function partyIn() { if (typeof Tower === 'undefined') return; Tower.setView('room'); typeof Stats !== 'undefined' && Stats.open('room'); scrollTo(0, 0); }
  function arcPlay(id) { if (typeof Tower !== 'undefined') store.set('hubView', 'village'); if (typeof startGame === 'function') startGame(id); }
  function syncOthers() {
    const ids = arcIds(), here = people.filter(p => !p.me && p.vx != null && ((p.g === 'village' && p.v !== 0) || (ids.has(p.g) && inArc(p))));
    for (const id of Object.keys(others)) if (!here.some(p => p.id === id)) delete others[id];
    if (!block) return;
    for (const p of here) {
      const tx = Math.max(0, Math.min(C - 1, p.vx | 0)), ty = Math.max(0, Math.min(R - 1, p.vy | 0));
      let a = others[p.id]; if (!a) a = others[p.id] = { x: tx, y: ty, path: [], dir: 'down', sp: 3.2, t: Math.random() * 3, to: '' };
      a.p = p; const to = tx + ',' + ty;
      if (a.to !== to) { a.to = to; const c = walk(tx, ty) ? [tx, ty] : nearestWalk(tx, ty), path = c && bfs([Math.round(a.x), Math.round(a.y)], c); if (path) a.path = path; else if (c) { a.x = c[0]; a.y = c[1]; a.path = []; } }
    }
  }
  function step(a, dt) {
    if (!a.path.length) return false; const [nx, ny] = a.path[0], dx = nx - a.x, dy = ny - a.y, d = Math.hypot(dx, dy), mv = a.sp * dt;
    a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (d <= mv) { a.x = nx; a.y = ny; a.path.shift(); } else { a.x += dx / d * mv; a.y += dy / d * mv; }
    a.t += dt; return true;
  }

  /* ---------- unlock (room 22 AND Lv 12) ---------- */
  function lock() { const p = Prog.get(), w = roomW(p.room || {}); return { w, lv: p.lv || 1, ok: w >= UNLOCK_W && (p.lv || 1) >= UNLOCK_LV }; }
  // MMORPG status card (Ragnarok's info window, small) + a button column + today's goals (2 Dec 2026: the old bar
  // under the map and the engine's top chips are folded in here, so the village has one HUD in the top-left)
  let goalOpen = null;
  const goalsOpen = () => { if (goalOpen === null) { try { const v = localStorage.getItem('hra_vgoal'); goalOpen = v ? v === '1' : !(typeof Phone !== 'undefined' && Phone.touch); } catch (e) { goalOpen = true; } } return goalOpen; };
  function goalRows() {
    const Sk = typeof Skills !== 'undefined' ? Skills : null, L = lock(), mL = myLot(), jd = jobsDone().length, B = Prog.bricks(), pt = myPet(), inf = W && W.info ? W.info() : null, rows = [];
    const r = (a, ic, t, done) => rows.push(`<button class="vm-gr${done ? ' ok' : ''}" type="button"${a ? ` data-a="${a}"` : ''}><span>${ic}</span><span>${t}</span>${done ? '<b>✓</b>' : ''}</button>`);
    if (loyOn()) r('loy', '🪷', 'ลอยกระทง · ไปที่บึง'); else if (loyPhase() === 'clean') r('loy', '🪷', 'เก็บกระทงหลังงาน');
    r('board', '📦', `งานส่งของ <b class="${jd < JOB_N ? 'vil-n' : ''}">${jd}/${JOB_N}</b>`, jd >= JOB_N);
    if (Sk) { const f = Sk.todayLeft('farm'); r('skfarm', '🌱', f ? `การเกษตร ได้อีก ${f} XP` : 'การเกษตร ครบวันนี้', !f); }
    r('pet', pt ? catIcon(pt.coat, pt.type) : '🐾', pt ? (petFed(pt) ? `${escH(pt.n)} อิ่มอยู่${Sk && Sk.todayLeft('pet') ? ` · ได้อีก ${Sk.todayLeft('pet')} XP` : ''}` : `${escH(pt.n)} หิวแล้ว 💤`) : 'รับเลี้ยงสัตว์', !!pt && petFed(pt) && !(Sk && Sk.todayLeft('pet')));
    r('', '🧱', `อิฐ เกม ${B.today}/${B.cap} · ถนน ${bricksGot()}/${FLOOR_N}`, B.today >= B.cap && bricksGot() >= FLOOR_N);
    if (inf && inf.comm) r('skfarm', '🌾', `ไร่ชุมชน ปลูกอยู่ ${inf.grow}/${inf.comm}`);
    r(mL ? 'home' : '', mL ? '🏠' : L.ok ? '🪧' : '🔒', mL ? `บ้านแปลง ${mL.id} · ${STAGE_TH[mL.stage]}${building(mL) ? ` ${Math.round(pctOf(mL) * 100)}%` : ''}`
      : L.ok ? 'จองที่ดินได้แล้ว · แตะป้าย 🪧' : `บ้าน: ห้อง ${L.w}/${UNLOCK_W} · Lv ${L.lv}/${UNLOCK_LV}`);
    return rows;
  }
  function renderMMO() {
    if (!mmoEl || typeof Skills === 'undefined') return; const Sk = Skills, p = Prog.get(), id = Sk.last() || 'farm', d = Sk.DEF[id], x = Sk.next(id), pt = myPet(), g = Sk.unseen().length;
    const nm = (typeof myName === 'function' && myName()) || 'คุณ', tt = Sk.title() || Prog.title(p.lv || 1), need = typeof needXP === 'function' ? needXP(p.lv || 1) : 0, pf = need ? Math.min(1, (p.xp || 0) / need) : 0;
    const inf = W && W.info ? W.info() : {}, full = !!(document.fullscreenElement || document.webkitFullscreenElement), fsOK = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), mL = myLot(), open = goalsOpen(), gr = goalRows();
    // 🕵️ ใครแอบเข้าห้องฉัน?: a labelled button of its own (the icon in the top menu was not found, 22 Dec 2026)
    const pkW = typeof Prank !== 'undefined' && Prank.waiting(), pk = typeof Prank === 'undefined' ? '' : `<button class="vm-pk${pkW ? ' on' : ''}" type="button" data-a="prank"><span aria-hidden="true">🕵️</span><span><b>${Prank.dot() ? 'มีคนแอบเข้าห้องคุณ!' : 'ใครแอบเข้าห้อง?'}</b><small>${pkW ? 'แตะเพื่อไขคดี' : Prank.madeToday() ? 'อ่านหนังสือพิมพ์' : 'ไปแกล้งห้องเพื่อน'}</small></span></button>`, fd = typeof Find === 'undefined' ? '' : Find.button();
    const left = gr.filter(h => !h.includes(' ok"')).length;
    const sig = [pt && petFed(pt), nm, tt, p.lv, Math.round(pf * 1000), id, x.lv, Math.round(x.frac * 1000), g, p.coins | 0, inf.kind, inf.where, inf.tm, full, !!mL, open, pt && pt.coat, gr.join(''), pk, fd].join('|'); if (sig === mmoSig) return; mmoSig = sig;
    mmoEl.innerHTML = `<div class="vm-col"><button class="vm-card" type="button" data-mmo="sk" aria-label="เปิดโปรไฟล์ · ความชำนาญ"><span class="vm-n"><b>${escH(nm)}</b><i>${escH(tt)}</i></span>
      <span class="vm-l"><span class="vm-k">Lv ${p.lv || 1}</span><span class="vm-bar"><i style="width:${pf * 100}%"></i></span><small>${(pf * 100).toFixed(1)}%</small></span>
      <span class="vm-l"><span class="vm-k">${d[3]} Lv ${x.lv}</span><span class="vm-bar sk"><i style="width:${(x.hi ? x.frac : 1) * 100}%"></i></span><small>${x.hi ? (x.frac * 100).toFixed(1) + '%' : 'MAX'}</small></span>
      <span class="vm-r"><span>🪙 ${fmtN(p.coins | 0)}</span>${inf.kind != null ? `<span title="น้ำใจ">💗 ${fmtN(inf.kind)}</span>` : ''}<span title="อิฐ">🧱 ${fmtN(Prog.bricks().n)}</span></span>
      ${inf.where ? `<span class="vm-p">${escH(inf.where)}${inf.tm ? ` · ${escH(inf.tm)}` : ''}</span>` : ''}</button>
      ${pk}${fd}
      <div class="vm-goals${open ? ' open' : ''}"><button class="vm-gh" type="button" data-a="goals" aria-expanded="${open}">🎯 เป้าวันนี้ <b>${left ? `เหลือ ${left}` : 'ครบ ✓'}</b><span>${open ? '▴' : '▾'}</span></button>${open ? gr.join('') : ''}</div></div>
      <div class="vm-btns"><button class="vm-star${g ? ' glow' : ''}" type="button" data-mmo="sk" aria-label="ความชำนาญ${g ? ' · มีของปลดล็อกใหม่' : ''}" title="ความชำนาญ (K)">⭐</button>
      <button class="vm-b" type="button" data-a="bag" title="กระเป๋า (B)" aria-label="กระเป๋า">🎒</button>
      <button class="vm-b" type="button" data-a="pet" title="สัตว์เลี้ยง" aria-label="สัตว์เลี้ยง${pt && !petFed(pt) ? ' · หิวแล้ว' : ''}">${pt ? catIcon(pt.coat, pt.type) + (petFed(pt) ? '' : '<i class="vm-z">💤</i>') : '🐾'}</button>
      ${mL ? '<button class="vm-b" type="button" data-a="home" title="บ้านฉัน" aria-label="บ้านฉัน">📍</button>' : ''}
      ${fsOK ? `<button class="vm-b" type="button" data-a="full" aria-pressed="${full}" title="${full ? 'ออกจากเต็มจอ' : 'เต็มจอ'}" aria-label="${full ? 'ออกจากโหมดเต็มจอ' : 'เต็มจอ ซ่อนแถบเบราว์เซอร์'}">${full ? '🗗' : '⛶'}</button>` : ''}</div>`;
  }
  // the hub's profile bar is hidden while the village is open (the status card has the same facts); its shortcut buttons
  // are mirrored here, top-right on PC, behind one button on phones. Clicks go to the real buttons, so nothing else changes.
  function renderNav() {
    if (!navEl) return; const hub = document.getElementById('hub'), src = [...document.querySelectorAll('#hub .me-nav > button')].filter(b => !b.hidden && b.id !== 'findBtn'),   // เพื่อนอยู่ไหน? has its own labelled button on the left
      hd = ['rankBtn', 'newsBtn', 'helpBtn', 'muteBtn', 'setBtn', 'bossBtn'].map(id => document.getElementById(id)).filter(b => b && !b.hidden);   // the page header is hidden in the village
    hub?.classList.toggle('vil-named', !!((typeof myName === 'function' && myName()) || document.getElementById('nameIn')?.value));
    const tw = document.querySelector('#hub .room-h [data-view=tower]'), dot = src.some(b => /\b(dot|free)\b/.test(b.className) || b.querySelector('i:not([hidden])'));
    navEl.classList.toggle('open', navOpen);
    navEl.innerHTML = `<button class="vn-more${dot ? ' vn-dot' : ''}" type="button" data-nav="more" aria-expanded="${navOpen}" aria-label="เมนู ห้องฉัน ฟาร์ม กาชา อันดับ ตั้งค่า">🧭</button><div class="vn-row">`
      + (tw && !tw.hidden ? `<button class="vn-sw" type="button" data-nav="tower" title="ไปตึกออฟฟิศ">🏢<span class="bl"> ตึกออฟฟิศ</span></button>` : '')
      + `<button type="button" data-px="avaBtn" title="แต่งตัว" aria-label="แต่งตัว">👕<span class="bl">แต่งตัว</span></button>`
      + src.map(b => `<button type="button" class="${b.className.replace(/\b(dot|free)\b/g, 'vn-dot')}" data-px="${b.id}" title="${escH(b.getAttribute('aria-label') || '')}" aria-label="${escH(b.getAttribute('aria-label') || '')}">${b.innerHTML}</button>`).join('')
      + (hd.length ? '<i class="vn-sep" aria-hidden="true"></i>' + hd.map(b => { const t = b.getAttribute('aria-label') || ''; return `<button type="button" data-px="${b.id}" title="${escH(t)}" aria-label="${escH(t)}">${escH(b.childNodes[0].textContent.trim())}<span class="bl">${escH(b.title || t)}</span></button>`; }).join('') : '') + '</div>';
  }
  function navAct(e) {
    const b = e.target.closest('[data-nav],[data-px]'); if (!b) return;
    if (b.dataset.nav === 'more') { navOpen = !navOpen; renderNav(); return; }
    navOpen = false; renderNav();
    if (b.dataset.nav === 'tower') { document.querySelector('#hub .room-h [data-view=tower]')?.click(); return; }
    document.getElementById(b.dataset.px)?.click();
  }
  // one handler for the HUD and the phone bar
  function hudAct(e) {
    const a = e.target.closest('[data-a]'); if (!a) return false; const k = a.dataset.a;
    if (k === 'loy') act(loyOn() ? LOYC : CLEANC); else if (k === 'play') act({ alist: 1 }); else if (k === 'home') { const L = myLot(); if (L) act(L); }
    else if (k === 'pet') act('pet'); else if (k === 'bag') { if (W && W.bag) W.bag(); } else if (k === 'board') act('board'); else if (k === 'full') setFull(); else if (k === 'skfarm') goSkill('farm'); else if (k === 'prank') Prank.go(); else if (k === 'find') Find.go();
    else if (k === 'goals') { goalOpen = !goalsOpen(); try { localStorage.setItem('hra_vgoal', goalOpen ? '1' : '0'); } catch (_) {} mmoSig = ''; renderMMO(); }
    else return false; return true;
  }
  // "ไปที่…" from the profile page (Ragnarok Origin's Go): walk to the place; no auto-play
  function goSkill(id) {
    if (id === 'farm') { if (W) { W.travel([28, 36]); send(); } else toast('🌾 ไร่ชุมชนอยู่ทางทิศใต้ของหมู่บ้าน'); return; }
    if (id === 'pet') { if (!myPet()) { toast('ยังไม่มีสัตว์เลี้ยง · รับเลี้ยงได้ที่การ์ด 🐾'); } act('pet'); return; }
    if (id === 'combat') { Village.arcade('dungeon'); return; }
    if ((id === 'forage' || id === 'fish') && typeof Forest !== 'undefined') { if (W && W.forest && W.forest.here()) toast('🌲 อยู่ในป่าแล้ว'); else Forest.tap({ fx: 'gate' }); return; }
  }
  function renderBar() {
    if (!barEl) return; const ph = typeof Phone !== 'undefined' && Phone.touch;
    barEl.hidden = !ph; barEl.innerHTML = ph ? '<button class="btn primary vil-play" type="button" data-a="play">เล่นเกม</button>' : '';
    mmoSig = ''; renderMMO(); renderNav();
  }

  /* ---------- bricks on the roads (3 a day, same spots for everyone) ---------- */
  function floorSpots() {
    const d = bkkDay(); if (floorDay === d || !(base || W)) return floor; floorDay = d;
    const rnd = rng(+d.replace(/-/g, '') % 2147483646 + 1), cells = [];
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) if ((W ? x < 72 && W.gAt(x, y) === 0 && !W.blk(x, y + 1) && !W.blk(x, y) : [25, 40, 41].includes(base[y][x]) && !block[y][x]) && Math.hypot(x - 5, y - 8) > 6) cells.push([x, y]);
    for (let i = 0; i < 5; i++) rnd();
    floor = [];
    while (floor.length < FLOOR_N + EXTRA.length && cells.length) { const [x, y] = cells.splice(Math.floor(rnd() * cells.length), 1)[0]; if (floor.every(f => Math.hypot(f.x - x, f.y - y) > (floor.length < FLOOR_N ? 8 : 4))) floor.push({ x, y, i: floor.length }); }
    return floor;
  }
  const floorGot = () => { const v = Prog.get().vil || {}; return v.fd === bkkDay() ? v.fp || [] : []; };
  const bricksGot = () => floorGot().filter(i => i < FLOOR_N).length;
  const floorIcon = f => f.i < FLOOR_N ? '🧱' : EXTRA[f.i - FLOOR_N][0];
  function pickFloor(f) {
    const p = Prog.get(), v = p.vil || (p.vil = {}), d = bkkDay();
    if (v.fd !== d) { v.fd = d; v.fp = []; } if (v.fp.includes(f.i)) return;
    v.fp.push(f.i);
    if (f.i < FLOOR_N) { v.bricks = (v.bricks || 0) + 1; Prog.put(p); if (typeof Stats !== 'undefined') Stats.econ('brick_map', 1);
      toast(`🧱 เก็บอิฐบนถนน +1 · วันนี้ ${bricksGot()}/${FLOOR_N}`); }
    else { const x = EXTRA[f.i - FLOOR_N];
      if (x[1] === 'veg') { const pool = ['car', 'tom', 'let'].filter(cropOk), id = pool[(f.x + f.y) % pool.length] || 'car';
        p.farm = p.farm || { plots: [], book: {}, fw: {}, bag: {} }; p.farm.bag = p.farm.bag || {}; p.farm.bag[id] = (p.farm.bag[id] || 0) + 1; Prog.put(p);
        if (typeof Stats !== 'undefined') Stats.econ('pickup_veg', 1);
        toast(`${cropEmo(id)} เจอ${cropName(id)}บนถนน +1 · เข้าตะกร้าแล้ว`); }
      else { Prog.put(p); Prog.give(x[2], 0, 'pickup'); toast(`${x[0]} เก็บ${x[1]}บนถนน +${x[2]} 🪙`); } }
    renderBar(); renderCard();
  }

  /* ---------- deliveries (board jobs, same for everyone that day) ---------- */
  const cropOk = id => typeof CROPS !== 'undefined' && !!CROPS[id];
  const cropName = id => cropOk(id) ? CROPS[id][0] : id;
  const cropEmo = id => ({ bok: '🥬', let: '🥗', car: '🥕', tom: '🍅', chi: '🌶️', cor: '🌽', pum: '🎃', wat: '🍉' })[id] || '🥬';
  const unitPay = id => cropOk(id) ? Math.round(CROPS[id][3] * DELIVER) : 0;
  // who can receive: the NPCs on the plaza + every moved-in house (lots in id order, so everyone gets the same list)
  // the day's list is frozen the first time it is made (after the lots loaded), so a neighbour moving in / moving house
  // can't swap a job you are on the way to deliver (prog.vil.jl = { d, a: [[crop, qty, whyIdx, 'n0' | 'L12'], ...] })
  function jobs() {
    const d = bkkDay(), v = Prog.get().vil || {}, jl = v.jl;
    if (jl && jl.d === d && Array.isArray(jl.a)) return jl.a.map(([c, q, w, t], j) => {
      const L = t[0] === 'L' ? LOTS.find(x => x.id === +t.slice(1) && x.k && movedIn(x)) : null, to = L ? { L } : { npc: t[0] === 'n' ? +t.slice(1) % NPCS.length : j % NPCS.length };
      return { j, c, q, why: WHY[w] || WHY[0], to, pay: q * unitPay(c), name: to.L ? to.L.n || '?' : NPCS[to.npc].n }; });
    const out = jobsMake(d);
    if (lotsSig) { const p = Prog.get(); p.vil = p.vil || {}; p.vil.jl = { d, a: out.map(J => [J.c, J.q, Math.max(0, WHY.indexOf(J.why)), J.to.L ? 'L' + J.to.L.id : 'n' + J.to.npc]) }; Prog.put(p); }
    return out;
  }
  function jobsMake(d) {
    const rnd = rng(+d.replace(/-/g, '') % 2147483646 + 7), houses = LOTS.filter(L => L.k && movedIn(L)), mk = myKey(), out = [], N = NPCS.length + houses.length, used = new Set();
    for (let i = 0; i < 3; i++) rnd();
    for (let j = 0; j < JOB_N; j++) {
      const c = JOB_CROPS[Math.floor(rnd() * JOB_CROPS.length)], q = 3 + Math.floor(rnd() * 4), why = WHY[Math.floor(rnd() * WHY.length)];
      let ri = Math.floor(rnd() * N); while (used.has(ri) && used.size < N) ri = (ri + 1) % N; used.add(ri);
      let to = ri < NPCS.length ? { npc: ri } : { L: houses[ri - NPCS.length] };
      if (to.L && to.L.k === mk) to = { npc: j % NPCS.length };          // never a job to your own house
      out.push({ j, c, q, why, to, pay: q * unitPay(c), name: to.L ? to.L.n || '?' : NPCS[to.npc].n });
    }
    return out;
  }
  const jobsDone = () => { const v = Prog.get().vil || {}; return v.jd === bkkDay() ? v.jp || [] : []; };
  const jobsFor = g => jobs().filter(J => !jobsDone().includes(J.j) && (g.npc != null ? J.to.npc === g.npc : J.to.L === g));
  // vegetables count from BOTH bags: the farm basket (farm.js) and the village bag (community farm harvests, engine BAG)
  const farmHave = id => { const bag = (Prog.get().farm || {}).bag || {}; return Object.keys(bag).filter(k => k.split('.')[0] === id).reduce((a, k) => a + (bag[k] | 0), 0); };
  const vilHave = id => W && W.bagN ? W.bagN(id) : 0;
  function haveCrop(id) { return farmHave(id) + vilHave(id); }
  function deliver(j) {
    const J = jobs().find(x => x.j === j); if (!J || jobsDone().includes(j)) return renderCard();
    if (haveCrop(J.c) < J.q) return toast(`มี${cropName(J.c)} ${haveCrop(J.c)}/${J.q} · ปลูกเพิ่มที่สวน แล้วค่อยมาส่งนะ`);
    const fromVil = Math.max(0, J.q - farmHave(J.c));             // farm basket first (plain ones before mutations), the rest from the village bag
    if (fromVil && !(W && W.bagTake && W.bagTake(J.c, fromVil))) return toast('ส่งไม่สำเร็จ ลองใหม่อีกครั้งนะ');
    const p = Prog.get(), bag = (p.farm = p.farm || {}).bag = p.farm.bag || {}, v = p.vil || (p.vil = {}); let left = J.q - fromVil;
    if (left) for (const k of Object.keys(bag).filter(k => k.split('.')[0] === J.c).sort((a, z) => (typeof bagPrice === 'function' ? bagPrice(a) - bagPrice(z) : 0))) {
      const u = Math.min(left, bag[k] | 0); bag[k] -= u; if (!bag[k]) delete bag[k]; left -= u; if (!left) break; }
    if (v.jd !== bkkDay()) { v.jd = bkkDay(); v.jp = []; } v.jp.push(j); Prog.put(p);
    Prog.give(J.pay, 10, 'delivery'); if (typeof Stats !== 'undefined') Stats.econ('delivery', 1);
    toast(`📦 ส่งให้${J.name}แล้ว +${fmtN(J.pay)} 🪙 ❤️`);
    if (navigator.vibrate && matchMedia('(pointer:coarse)').matches) navigator.vibrate([15, 40, 15]);
    renderBar(); renderCard();
  }
  const jobRow = (J, here) => { const done = jobsDone().includes(J.j), n = haveCrop(J.c), ok = n >= J.q;
    return `<div class="vil-stg${done ? ' done' : ''}"><span>${cropEmo(J.c)}</span><span>${cropName(J.c)} ${J.q} → ${escH(J.name)}<br><small>${J.why} · ${done ? 'ส่งแล้ว ขอบคุณน้า ❤️' : `มี ${Math.min(n, 999)}/${J.q}`}</small></span><span>${done ? '✔'
      : here ? `<button class="btn sm${ok ? ' primary' : ''}" type="button" data-a="deliver" data-k="${J.j}"${ok ? '' : ' disabled'}>📦 ส่ง +${fmtN(J.pay)}</button>`
      : `<button class="btn sm" type="button" data-a="goto" data-k="${J.j}">ไปส่ง → +${fmtN(J.pay)}</button>`}</span></div>`; };
  // 📋 every game in the hall: tap one to walk to its cabinet (and start it)
  function arcListCard() {
    const ft = typeof featuredId === 'function' ? featuredId() : '';
    return `<h4>📋 เกมในตึกเกม</h4><p class="muted">แตะเกมที่อยากเล่น เดินไปที่ตู้ให้เลย · ⭐ = วันนี้เหรียญ ×2</p><div class="vil-arcl">` + arcGames().map(g => {
      const top = arcRank(g.id), best = typeof store !== 'undefined' ? store.get('best_' + g.id, 0) : 0;
      return `<button type="button" data-a="arcgo" data-k="${g.id}" style="--c:${g.color || '#eee'}"><span class="e">${g.emoji}</span><span class="t"><b>${escH(g.title)}${g.id === ft ? ' ⭐×2' : ''}</b>`
        + `<small>${best ? `สถิติคุณ ${scoreTxt(best)}` : 'ยังไม่เคยเล่น'}${top ? ` · 👑 ${escH(String(top.n || '?').slice(0, 10))} ${scoreTxt(top.s)}` : ''}</small></span><span class="go">▶</span></button>`; }).join('') + '</div>';
  }
  // the small card when you stand at a cabinet: full name, today's #1, your best, ▶ play
  let nearEl = null, nearSig = '';
  function arcNear(scn) {
    if (!nearEl) { nearEl = document.createElement('div'); nearEl.className = 'vil-arc'; nearEl.hidden = true; wrapEl.append(nearEl);
      nearEl.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b && W) W.arcade.walk(b.dataset.k); }); }
    let M = null;
    if (scn && scn.mach && W && W.me && !W.me.path.length) { const cx = Math.floor(W.me.px / T), cy = Math.floor(W.me.py / T); M = scn.mach.find(m => m.x === cx && m.y + 1 === cy) || null; }
    const g = M && arcGames().find(x => x.id === M.id);
    if (!g) { if (!nearEl.hidden) { nearEl.hidden = true; nearSig = ''; } return; }
    const top = arcRank(g.id), best = typeof store !== 'undefined' ? store.get('best_' + g.id, 0) : 0, ft = typeof featuredId === 'function' && featuredId() === g.id;
    const low = Math.floor(W.me.py / T) - scn.y0 >= 5;   // standing in the lower half of the hall → card at the top
    const sig = [g.id, top && top.n, top && top.s, best, ft, low, wrapEl.clientWidth, W.SC].join('|'); if (sig === nearSig) return; nearSig = sig;
    const side = (wrapEl.clientWidth - scn.w * T * (W.SC || 2)) / 2 >= 215;   // wide screen: beside the hall, never over it
    nearEl.classList.toggle('top', low && !side); nearEl.classList.toggle('side', side); nearEl.style.setProperty('--c', g.color || '#eee');
    nearEl.innerHTML = `<span class="e">${g.emoji}</span><span class="t"><b>${escH(g.title)}${ft ? ' ⭐×2' : ''}</b><small>${escH(g.desc || '')}</small>`
      + `<small>${top ? `👑 วันนี้: ${escH(String(top.n || '?').slice(0, 12))} ${scoreTxt(top.s)}` : '👑 วันนี้ยังไม่มีใครเล่น'}${best ? ` · สถิติคุณ ${scoreTxt(best)}` : ''}</small></span>`
      + `<button class="btn primary" type="button" data-k="${g.id}">▶ เล่น</button>`;
    nearEl.hidden = false;
  }
  function boardCard() {
    const L = jobs(), nd = jobsDone().length;
    return `<h4>📌 บอร์ดประกาศ · งานส่งของวันนี้</h4><p class="muted">ได้มากกว่าส่งโรงอาหาร 30% · เจ้าของบ้านไม่เสียอะไร · ส่งแล้ว ${nd}/${JOB_N}</p>${L.map(J => jobRow(J, false)).join('')}
      <p class="muted" style="font-size:12px">งานใหม่ทุกวัน เหมือนกันทุกคน · ใช้ผักในตะกร้าฟาร์มก่อน (ผักธรรมดาก่อนผักกลายพันธุ์) แล้วต่อด้วยผักในกระเป๋าหมู่บ้าน</p>`;
  }
  function npcCard(i) {
    const N = NPCS[i], L = jobsFor({ npc: i });
    return `<h4>👋 ${N.n}</h4>${L.length ? `<p class="muted">รอของจากคุณอยู่</p>${L.map(J => jobRow(J, true)).join('')}` : '<p class="muted">สวัสดีจ้า วันนี้ไม่มีอะไรฝาก · ดูงานส่งของได้ที่ 📌 บอร์ด</p>'}`;
  }

  // what the farm basket should keep: today's open deliveries (crop -> qty) and the vegetables the next house stage takes.
  // The lots only load once the village has been opened, so the house part is cached for the farm screen.
  function needs() {
    if (!on()) return null; const job = {}, done = jobsDone();
    for (const J of jobs()) if (!done.includes(J.j)) job[J.c] = (job[J.c] || 0) + J.q;
    const L = myLot(), lot = (Prog.get().vil || {}).lot; let house = null;
    if (L) { const s = STAGES[L.stage]; house = s && s[4] ? { veg: s[4], stage: s[0] + ' ' + s[1] } : null; try { localStorage.setItem('vilNeed', JSON.stringify({ lot: L.id, house })); } catch (e) {} }
    else if (lot) { try { const c = JSON.parse(localStorage.getItem('vilNeed') || 'null'); if (c && c.lot === lot) house = c.house; } catch (e) {} }
    return { job, house };
  }

  /* ---------- reserve / build / help ---------- */
  const vegKeys = bag => Object.keys(bag || {}).filter(k => typeof CROPS === 'undefined' || CROPS[k.split('.')[0]]);
  function have() { const p = Prog.get(), bag = (p.farm && p.farm.bag) || {}; return { coins: p.coins | 0, bricks: (p.vil && p.vil.bricks) | 0, veg: vegKeys(bag).reduce((a, k) => a + (bag[k] | 0), 0) }; }
  // take the cost (after the transaction committed); vegetables: plain/cheapest ones first
  function pay(c, b, v) {
    const p = Prog.get(); p.coins -= c; p.vil = p.vil || {}; p.vil.bricks = (p.vil.bricks || 0) - b;
    if (v) { const bag = p.farm.bag; let left = v;
      for (const k of vegKeys(bag).sort((a, z) => typeof bagPrice === 'function' ? bagPrice(a) - bagPrice(z) : 0)) { const u = Math.min(left, bag[k]); bag[k] -= u; if (!bag[k]) delete bag[k]; left -= u; if (!left) break; } }
    Prog.put(p);
    if (typeof Stats !== 'undefined') { Stats.econ('out_house', c); if (b) Stats.econ('brick_use', b); if (v) Stats.econ('veg_house', v); }
  }
  const costTxt = s => [s[2] ? `🪙 ${fmtN(s[2])}` : '', s[3] ? `🧱 ${s[3]}` : '', s[4] ? `🥬 ${s[4]}` : ''].filter(Boolean).join(' + ') + (s[5] ? ` · ${s[5]} ชม.` : '');
  function missing(s) {
    const H = have(), m = [];
    if (H.coins < s[2]) m.push(`🪙 ${fmtN(s[2] - H.coins)}`); if (H.bricks < s[3]) m.push(`🧱 ${s[3] - H.bricks} (มี ${H.bricks}/${s[3]})`); if (H.veg < s[4]) m.push(`🥬 ${s[4] - H.veg} (มี ${H.veg}/${s[4]})`);
    return m;
  }
  const feed = m => { const nm = myName(); if (O && nm) O.pushFeed(m, nm, typeof myAva === 'function' ? myAva() : ''); };
  async function tx(L, fn) {                       // fn(cur) → new value, or undefined to give up; ok = our change was the one written
    if (!O || busy) return false; busy = true; renderCard(); let ok = false;
    try { const r = await O.txLot(L.id, cur => { ok = false; const nv = fn(cur); if (nv && nv !== cur) ok = true; return nv; }); return !!(r && r.committed && ok); }
    catch (e) { return false; } finally { busy = false; }
  }
  async function reserve(L) {
    const mk = myKey(), nm = myName(), s = STAGES[0];
    if (!nm) return toast('ตั้งชื่อเล่นที่แถบบนก่อน แล้วค่อยจองที่ดิน');
    if (!lock().ok || myLot() || L.stage || missing(s).length) return renderCard();
    const gN = Math.min(24, Math.max(10, typeof Farm !== 'undefined' && Farm.n ? Farm.n() : 10));   // the rooftop farm moves here now
    const ok = await tx(L, cur => cur && cur.k ? undefined : { k: mk, n: nm.slice(0, 20), who: typeof meWho === 'function' ? meWho() : 'adam', stage: 1, end: 0, t: srvNow(), g: gN, ...(myUid() ? { u: myUid() } : {}) });
    if (!ok) { toast('😅 แปลงนี้มีคนจองไปแล้ว ลองแปลงอื่นนะ'); return renderCard(); }
    pay(s[2], 0, 0); const p = Prog.get(); p.vil.lot = L.id; p.vil.g = Math.max(gN, p.vil.g | 0); Prog.put(p); if (typeof Farm !== 'undefined' && Farm.pub) Farm.pub();
    toast(`🪧 จองแปลง ${L.id} แล้ว! 🌱 ฟาร์มย้ายมาข้างที่ดินแล้ว −${fmtN(s[2])} 🪙`); feed(`🪧 ${nm} จองที่ดินแปลง ${L.id} ใน${L.lane} เตรียมสร้างบ้าน!`);
    renderCard(); renderBar();
  }
  async function next(L) {
    const mk = myKey(), st = L.stage, s = STAGES[st];
    if (!s || L.k !== mk || building(L) || missing(s).length) return renderCard();
    const ok = await tx(L, cur => {
      if (!cur) return null;                       // not loaded yet: Firebase retries with the server value
      if (cur.k !== mk || (cur.stage | 0) !== st || +cur.end > srvNow()) return undefined;
      return { ...cur, stage: st + 1, end: s[5] ? srvNow() + s[5] * HOUR() : 0, hp: null, g: cur.g || 10 };
    });
    if (!ok) { toast('ยังทำขั้นนี้ไม่ได้ ลองใหม่อีกครั้ง'); return renderCard(); }
    pay(s[2], s[3], s[4]);
    if (st + 1 === 5) { syncHome();
      toast('🎉 ขึ้นบ้านใหม่!'); feed(`🎉 ${myName()} ขึ้นบ้านใหม่ที่${L.lane} แปลง ${L.id}! แวะไปเยี่ยมกันได้`); }
    else toast(`${s[0]} เริ่ม${s[1]} · เสร็จใน ${s[5]} ชม.${st + 1 === 2 ? ' แล้วย้ายเข้าได้เลย' : ''} · ชวนเพื่อนมาช่วยให้เร็วขึ้น`);
    renderCard(); renderBar();
  }
  // colours + front extras: the first choice is free (cz = 0), then a repaint PAINT and each extra added ITEM; removing is free
  function decorCost(L, rc, wc, xs) { const add = [...xs].filter(c => !String(L.xs || '').includes(c)).length;
    return (L.cz && (rc !== roofOf(L) || wc !== wallOf(L)) ? PAINT : 0) + (L.cz ? add * ITEM : 0); }
  async function decorate(L, ch) {
    const mk = myKey(); if (!L || L.k !== mk || !movedIn(L) || busy) return;
    let rc = roofOf(L), wc = wallOf(L), xs = String(L.xs || '');
    if (ch.r && ROOFS[ch.r]) rc = ch.r; if (ch.w && WALLS[ch.w]) wc = ch.w;
    if (ch.x && XTRA[ch.x]) xs = xs.includes(ch.x) ? xs.replace(ch.x, '') : xs + ch.x;
    xs = Object.keys(XTRA).filter(c => xs.includes(c)).join('');
    if (rc === roofOf(L) && wc === wallOf(L) && xs === (L.xs || '')) return;
    const cost = decorCost(L, rc, wc, xs); if (cost > (Prog.get().coins | 0)) { toast(`🪙 ไม่พอ ต้องใช้ ${cost}`); return; }
    const ok = await tx(L, cur => !cur ? null : cur.k !== mk ? undefined : { ...cur, rc, wc, xs, cz: 1 });
    if (!ok) { toast('ยังแต่งบ้านไม่ได้ ลองใหม่อีกครั้ง'); return renderCard(); }
    if (cost) { const p = Prog.get(); p.coins -= cost; Prog.put(p); if (typeof Stats !== 'undefined') Stats.econ('out_hdecor', cost); }
    toast(`🎨 แต่งบ้านแล้ว${cost ? ` −${cost} 🪙` : ' (ครั้งแรกฟรี)'}`); renderBar();
  }
  function decorBox(L) {
    const rc = roofOf(L), wc = wallOf(L), xs = String(L.xs || ''), coins = Prog.get().coins | 0, dis = busy ? ' disabled' : '';
    const pr = L.cz ? PAINT : 0, it = L.cz ? ITEM : 0;
    return `<div class="vil-deco"><b>🎨 แต่งบ้าน</b> <small class="muted">${L.cz ? `เปลี่ยนสี ${PAINT} 🪙 · ของแต่งชิ้นละ ${ITEM} 🪙 · เอาออกฟรี` : 'เลือกครั้งแรกฟรี!'}</small>
      <div class="vil-coats">${RK.map(k => `<button class="vil-coat${k === rc ? ' on' : ''}" type="button" data-a="roof" data-k="${k}" title="หลังคา${ROOFS[k][0]}" aria-label="หลังคาสี${ROOFS[k][0]}" style="background:${ROOFS[k][1]};border-color:#3a2a20"${k !== rc && coins < pr ? ' disabled' : dis}></button>`).join('')}</div>
      <div class="vil-chips">${WK.map(k => `<button class="vil-chip${k === wc ? ' on' : ''}" type="button" data-a="wall" data-k="${k}"${k !== wc && coins < pr ? ' disabled' : dis}><i style="background:${WALLS[k][1]}"></i>${WALLS[k][0]}</button>`).join('')}</div>
      <div class="vil-chips">${Object.entries(XTRA).map(([k, v]) => `<button class="vil-chip${xs.includes(k) ? ' on' : ''}" type="button" data-a="xtra" data-k="${k}"${!xs.includes(k) && coins < it ? ' disabled' : dis}>${v[0]} ${v[1]}</button>`).join('')}</div></div>`;
  }
  const helpers = L => (L.hp && L.hp.d === bkkDay() && L.hp.by) || {};
  async function help(L) {
    const mk = myKey(), nm = myName(), day = bkkDay();
    if (!nm) return toast('ตั้งชื่อเล่นที่แถบบนก่อน แล้วค่อยช่วยเพื่อน');
    if (!building(L) || L.k === mk) return renderCard();
    const ok = await tx(L, cur => {
      if (!cur) return null;
      const now = srvNow(); if (!(+cur.end > now) || cur.k === mk) return undefined;
      const by = cur.hp && cur.hp.d === day && cur.hp.by || {}; if (by[mk] || Object.keys(by).length >= HELP_CAP) return undefined;
      return { ...cur, end: Math.max(now, +cur.end - HELP_H * HOUR()), hp: { d: day, by: { ...by, [mk]: 1 } } };
    });
    if (!ok) { toast('วันนี้ช่วยบ้านนี้ไม่ได้แล้ว (ช่วยแล้ว หรือครบ 5 คน)'); return renderCard(); }
    Prog.give(HELP_PAY, 0, 'vhelp'); if (typeof Awards !== 'undefined') Awards.add('help', 1);
    toast(`🔨 ช่วย${L.n}สร้างบ้าน −${HELP_H} ชม. · +${HELP_PAY} 🪙`); renderCard();
  }

  /* ---------- moving house (11 Nov 2026): tap an empty 🪧 lot → "ย้ายบ้านมาที่นี่" shows what moves (preview), a second tap moves it.
     The whole lot record moves (stage, colours, extras, garden size, pet); the old lot becomes free. First move free, then MOVE_FEE,
     at most once every 7 days (prog.vil.mvN / mvT). Two writes: claim the new lot (only if still empty), then free the old one;
     if the second write fails, healMove() frees the older lot on the next lots update (the newer one has the bigger mv). ---------- */
  const MOVE_FEE = 5000, MOVE_GAP = 7 * 864e5;
  let moveArm = 0, moving = false, lotRaw = {}, healing = '';
  function moveInfo() { const v = Prog.get().vil || {}, n = v.mvN | 0; return { n, fee: n ? MOVE_FEE : 0, wait: n ? Math.max(0, (+v.mvT || 0) + MOVE_GAP - Date.now()) : 0 }; }
  function moveBox(mL, L) {
    const m = moveInfo(), coins = Prog.get().coins | 0, arm = moveArm === L.id, poor = coins < m.fee;
    if (building(mL)) return `<p class="muted">🚚 ย้ายบ้านมาที่นี่ได้เมื่อสร้างขั้นนี้เสร็จ</p>`;
    if (m.wait) return `<p class="muted">🚚 ย้ายบ้านได้สัปดาห์ละครั้ง · อีก ${Math.ceil(m.wait / 864e5)} วัน</p>`;
    return (arm ? `<p>🚚 ย้ายบ้านจากแปลง ${mL.id} มาแปลง ${L.id}<br><small class="muted">ย้ายไปด้วย: ${STAGE_TH[mL.stage]} · สีและของแต่ง · สวน ${gSize(mL)} แปลงกับผักที่ปลูกอยู่${mL.pet ? ' · น้องแมว' : ''}<br>แปลง ${mL.id} จะว่างให้คนอื่นจองได้</small></p>` : '')
      + `<button class="btn${arm ? ' primary' : ''}" type="button" data-a="move"${poor || busy ? ' disabled' : ''}>🚚 ${arm ? 'ยืนยันย้ายบ้าน' : 'ย้ายบ้านมาที่นี่'} · ${m.fee ? `🪙 ${fmtN(m.fee)}` : 'ครั้งแรกฟรี'}</button>`
      + (poor ? `<p class="vil-need">ขาดอีก 🪙 ${fmtN(m.fee - coins)}</p>` : `<p class="muted">ย้ายได้สัปดาห์ละครั้ง${m.n ? '' : ' · ครั้งต่อไป 🪙 ' + fmtN(MOVE_FEE)}</p>`);
  }
  async function moveHouse(L) {
    const mk = myKey(), old = myLot(), m = moveInfo(), rec = old && lotRaw[old.id];
    if (!old || !rec || rec.k !== mk || L.stage || building(old) || m.wait || (Prog.get().coins | 0) < m.fee || !O || busy) { moveArm = 0; return renderCard(); }
    if (moveArm !== L.id) { moveArm = L.id; return renderCard(); }             // first tap: the preview
    moveArm = 0; moving = true;
    try {
      const ok = await tx(L, cur => cur && cur.k ? undefined : { ...rec, end: 0, hp: null, mv: srvNow() });
      if (!ok) { toast('😅 แปลงนี้มีคนจองไปแล้ว ลองแปลงอื่นนะ'); return renderCard(); }
      const p = Prog.get(); p.coins -= m.fee; p.vil = p.vil || {}; p.vil.lot = L.id; p.vil.mvN = m.n + 1; p.vil.mvT = Date.now(); Prog.put(p);
      if (m.fee && typeof Stats !== 'undefined') Stats.econ('out_hmove', m.fee);
      try { await O.txLot(old.id, cur => cur && cur.k === mk ? null : undefined); } catch (e) { /* healMove frees it later */ }
      toast(`🚚 ย้ายบ้านมาแปลง ${L.id} แล้ว!${m.fee ? ` −${fmtN(m.fee)} 🪙` : ' (ครั้งแรกฟรี)'}`); feed(`🚚 ${myName()} ย้ายบ้านไปแปลง ${L.id} ใน${L.lane}`);
    } finally { moving = false; }
    renderBar(); openCard(L);
  }
  // two lots with my name (a move whose second write failed): free the older one, never one with the same mv
  // your house carries your account id: after a rename it is relabelled with the new name; an older house without an id
  // is adopted the first time its owner (same name) is here signed in. Runs on lot updates and every 15 s (the account
  // may sign in after the village loaded).
  let ownSig = '';
  function healOwner() {
    // paused while the hub moves your records to a new name, or it would relabel the house back to the old one
    const uid = myUid(), mk = myKey(), nm = typeof myName === 'function' ? myName() : ''; if (!O || !uid || !mk || mk === '_' || window.__renaming) return;
    const todo = LOTS.filter(L => L.stage && ((L.u === uid && L.k !== mk) || (L.k === mk && !L.u)));
    const sig = todo.map(L => L.id + ':' + L.k + ':' + L.u).join(); if (!todo.length || sig === ownSig) return; ownSig = sig;
    for (const L of todo) O.txLot(L.id, cur => !cur ? undefined : cur.u === uid && cur.k !== mk ? { ...cur, k: mk, n: nm.slice(0, 20) }
      : cur.k === mk && !cur.u ? { ...cur, u: uid } : undefined).catch(() => {});
  }
  setInterval(() => { try { healOwner(); } catch (e) {} }, 15000);
  function healMove() {
    const mine = myLots(); if (mine.length < 2 || !O || moving) return; const keep = myLot(), mk = myKey(), sig = mine.map(L => L.id).join();
    if (healing === sig) return; healing = sig;
    for (const L of mine) if (L !== keep && L.mv < keep.mv) O.txLot(L.id, cur => cur && cur.k === mk && (+cur.mv || 0) < keep.mv ? null : undefined).catch(() => {});
  }

  /* ---------- lot card ---------- */
  const leftTxt = ms => { const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return h ? `${h} ชม. ${m % 60} นาที` : `${m} นาที`; };
  // ---------------- Loy Krathong 2569 (23–27 Nov 2026): float a krathong on the east pond ----------------
  // online.js rooms/_loy2569: k = floated krathongs (latest 60 on the pond; each drifts across and down the stream, gone after
  // loyLife), n = how many the office floated, by = names, to/{key} = a friend's krathong for you, c = picked up in the clean-up.
  // Three ways to float (loyM): 0 a wish, 1 letting go (the text never leaves this phone; the krathong sinks), 2 for a friend
  // (they get a notice; anyone who taps it on the pond reads it). Every krathong is made first at the ทำกระทง table beside
  // the pier: the mini game is free to play as often as you like; keeping a krathong costs LOY_PRICE coins (none free,
  // a coin sink) and puts it in your bag (LOY_BAG at most). 1–3 stars and a lit or unlit candle change how it looks.
  // LOY_CAP floats a day. Krathongs still in the bag after the event become a keepsake by your front door (lot record kk).
  // Office goal ladder: 25 lanterns along the paths, 50 fireworks at village night (from 24 Nov), 100 everyone's names in the
  // sky on Friday night. Stamp card: one task a day, 5 stamps = a lotus crown for your pet. Title on the first float.
  // After the event (28 Nov – 6 Dec) the krathongs wait at the end of the stream for the clean-up: picking one up shows its
  // wish and who floated it. The park plaque lists everyone who took part, from 28 Nov on, for good.
  // PTR host or ?loy=1: the event is on early (dev panel: on / off / by date / clean-up).
  const LOY_FROM = Date.UTC(2026, 10, 22, 17), LOY_TO = Date.UTC(2026, 10, 27, 17), LOY_FIRE = Date.UTC(2026, 10, 23, 17), LOY_END = Date.UTC(2026, 11, 6, 17);   // Bangkok 23 Nov, 28 Nov, 24 Nov, 7 Dec 00:00
  const LOY_PRICE = 200, LOY_GOLD = 1000, LANT_PRICE = 300, LANT_CAP = 10, LANT_LIFE = 3 * 60e3, LANT_AT = [28, 17], LANTC = { loyX: 'lant' }, LOY_CAP = 5, LOY_GOAL = 50, LOY_LIFE = 30 * 60e3, LOY_VENT = 3 * 60e3, PIER = [62, 18], LOYC = { loy: 1 };
  const MAKE_AT = [57, 18], TABLE = [57, 17], MAKEC = { loyX: 'make' }, LOY_BAG = 3, CLEAN_AT = [71, 17], CLEAN_CAP = 10, PLAQUE = [30, 26], CLEANC = { loyX: 'clean' }, PLAQUEC = { loyX: 'plaque' };
  const LOY_LADDER = [[25, 'โคมไฟเรียงทางเดินทุกเส้น', 'โคมไฟ'], [50, 'ดอกไม้ไฟเหนือบึง ทุกค่ำของหมู่บ้าน', 'ดอกไม้ไฟ'], [100, 'ฉลองใหญ่คืนวันศุกร์: ชื่อทุกคนขึ้นบนฟ้า', 'ชื่อทุกคนบนฟ้า']];
  const LOY_DAYS = [['จันทร์ 23', 'ลอยกระทงใบแรก'], ['อังคาร 24 · คืนเพ็ญ', 'ลอยตอนกลางคืนในหมู่บ้าน'], ['พุธ 25', 'ลอยให้เพื่อน 1 คน'], ['พฤหัส 26', 'ทำกระทงให้ได้ 3 ดาว'], ['ศุกร์ 27', 'อยู่ในหมู่บ้านตอนกลางคืน (คืนส่งท้าย)']];
  const LOY_MOON = [.98, 1, .98, .93, .86];   // how full the moon is, Mon–Fri (full on Tuesday, Loy Krathong night)
  const LOY_MODES = [['ขอพร', 'คำอธิษฐาน', 'เช่น ขอให้สุขภาพแข็งแรง'], ['ปล่อยความเครียด', 'เรื่องที่อยากปล่อยไปกับสายน้ำ', 'เช่น ประชุมเช้าวันจันทร์'], ['ลอยให้เพื่อน', 'ข้อความถึงเพื่อน', 'เช่น ขอให้งานปีหน้าราบรื่น']];
  const loyTest = /^hr-arcade-ptr\./.test(location.hostname) || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]loy=1\b/.test(location.search));   // never early on live
  const DEV = /^hr-arcade-ptr\./.test(location.hostname) || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]dev=1\b/.test(location.search));   // never on live   // the PTR dev panel's switches
  let loyMode = DEV ? (() => { try { return localStorage.getItem('hra_dev_loy') || ''; } catch (e) { return ''; } })() : '', loyNDev = null;   // '' | on | off | date | clean
  // the event's phase: off (before) | on (23–27 Nov) | clean (28 Nov – 6 Dec) | after; the PTR runs it early
  const loyPhase = () => { if (loyMode === 'on') return 'on'; if (loyMode === 'off') return 'off'; if (loyMode === 'clean') return 'clean';
    const n = srvNow(); if (n < LOY_FROM) return loyTest && loyMode !== 'date' ? 'on' : 'off'; return n < LOY_TO ? 'on' : n < LOY_END ? 'clean' : 'after'; };
  const loyOn = () => loyPhase() === 'on', loyPost = () => { const ph = loyPhase(); return ph === 'clean' || ph === 'after'; };
  const loyEvDay = () => { const d = Math.floor((srvNow() - LOY_FROM) / 864e5); return d >= 0 && d <= 4 ? d : -1; };   // 0 = Mon 23 … 4 = Fri 27
  const loyCount = () => loyNDev ?? loyN;
  const LOY_STY = [['ใบตอง', '#5fae4a', ['#ffb21f', '#ff7a1a', '#ffb21f']], ['ดอกบัว', '#ff9cc0', ['#ffe3ee', '#ff6fa8', '#ffe3ee']], ['ขนมปัง', '#d9a35f', ['#ff5c8a', '#4cc3ff', '#ffd23f']], ['ทอง', '#e0b13a', ['#fff3a0', '#ffd23f', '#fff8e0']]];
  const loyPrice = s => s === 3 ? LOY_GOLD : LOY_PRICE;   // the gold krathong is the premium one
  const LOY_BAD = ['ควย', 'เหี้ย', 'เหี่ย', 'สัส', 'สัด', 'เย็ด', 'หี', 'แตด', 'มึง', 'ไอ้สัตว์', 'อีสัตว์', 'ระยำ', 'ชิบหาย', 'ส้นตีน', 'ตีน', 'อีดอก', 'ดอกทอง', 'กะหรี่', 'แม่ง', 'เชี่ย', 'พ่องตาย', 'พ่อมึง', 'แม่มึง', 'ห่าน', 'อีห่า', 'ไอ้ห่า', 'จัญไร', 'fuck', 'shit', 'bitch', 'dick', 'pussy', 'asshole', 'cunt', 'bastard'];
  const loyPolite = s => { const z = String(s).toLowerCase().replace(/[\s.\-_*!?,'"~0-9]/g, ''); return !LOY_BAD.some(b => z.includes(b)); };
  const hashS = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h >>> 0; };
  const popc = n => { let c = 0; for (n |= 0; n; n &= n - 1) c++; return c; };
  const dayOf = ms => new Date((ms || 0) + 7 * 3600e3).toISOString().slice(0, 10);   // Bangkok day of a timestamp
  let loyK = {}, loyN = 0, loyNames = null, loySty = 0, loyW = '', loyBusy = false, loyGo = 0, loyGoTo = null;   // loyGo: when a float / pick-up waits for you to get there
  let loyM = 0, loyF = null, loyQ = null, loyView = '', loyFq = '', loyProfs = null, loyInbox = {}, loyAllK = null, loyPicked = {}, loyGot = null, loyLamps = null, loyNamesT = 0;
  let loyOM = null, loyWatched = '', loySel = 0, loyKeepT = 0, loyLant = {}, loyLikes = {}, loyBest = {}, loyLantC = 0, loyBestT = 0;   // online module, which watchers are running
  const onCell = c => { const m = W && W.me; if (!m) return false; const x = Math.floor(m.px / T), y = Math.floor(m.py / T); return y === c[1] && x >= c[0] - (c === PIER ? 1 : 0) && x <= c[0]; };
  const onPier = () => onCell(PIER);   // standing at the end of the pier
  const loyHide = new Set(), loyMine = new Set();
  const loyDay = p => { const d = bkkDay(); p.loy = p.loy && p.loy.d === d ? p.loy : { d, n: 0 }; return p.loy; };
  const loyLife = k => k.m === 1 ? LOY_VENT : k.q === 3 ? LOY_LIFE * 1.5 : LOY_LIFE;   // letting go sinks soon; a 3-star krathong glows longer
  const loyCrown = () => popc(Prog.get().loyS) >= 5;
  // starts what the current phase needs (called on load and every few seconds, so midnight switches over by itself)
  function loyEnsure() { const M = loyOM; if (!M || !M.watchLoy) return; const ph = loyPhase();
    if ((ph === 'on' || DEV) && !loyWatched.includes('k')) { loyWatched += 'k';
      M.watchLoy(v => { loyK = Object.fromEntries(Object.entries(v).map(([id, k]) => [id, { ...k, id }])); });
      M.watchLoyCount(n => { loyN = n | 0; if (cardL === LOYC && !loyTyping()) renderCard(); }); }
    if ((ph === 'on' || DEV) && !loyWatched.includes('t') && M.watchLoyTo && loyNm()) { loyWatched += 't'; M.watchLoyTo(myKey(), v => { loyInbox = v || {}; }); }
    if ((ph !== 'off' || DEV) && !loyWatched.includes('a') && M.loyAll) { loyWatched += 'a';   // every krathong: the day's best, the clean-up, the plaque
      M.loyAll().then(v => { loyAllK = v || {}; }).catch(() => { loyWatched = loyWatched.replace('a', ''); }); }
    if ((ph === 'clean' || ph === 'after') && !loyWatched.includes('c') && M.watchLoyPicked) { loyWatched += 'c'; M.watchLoyPicked(v => { loyPicked = v || {}; if (cardL === CLEANC) renderCard(); }); }
    if ((ph !== 'off' || DEV) && !loyWatched.includes('x') && M.watchLoyLikes) { loyWatched += 'x';
      M.watchLoyLikes(v => { loyLikes = v || {}; if (cardL && cardL.loyK) renderCard(); }); M.watchLoyBest(v => { loyBest = v || {}; }); }
    if ((ph === 'on' || DEV) && !loyWatched.includes('l') && M.watchLanterns) { loyWatched += 'l'; M.watchLanterns(v => { loyLant = Object.fromEntries(Object.entries(v).map(([id, l]) => [id, { ...l, id }])); }); }
    if ((ph !== 'off' || DEV) && M.loyNames && Date.now() - loyNamesT > 120e3) { loyNamesT = Date.now(); M.loyNames().then(a => { loyNames = a; if ((cardL === LOYC || cardL === PLAQUEC) && !loyTyping()) renderCard(); }).catch(() => {}); } }
  function loyWatch(M) { loyOM = M; loyEnsure(); }
  const LOY_INPUTS = ['vilLoyWish', 'vilLoyFq'];
  const loyTyping = () => { const f = document.activeElement; return !!(f && LOY_INPUTS.includes(f.id) && cardEl && cardEl.contains(f)); };
  function loyOpen() { loyView = ''; goTo(PIER); openCard(LOYC); loyNamesT = 0; loyEnsure(); }
  // one stamp a day: only on that day, never later
  function loyStamp(i) { if (loyEvDay() !== i) return; const p = Prog.get(); if ((p.loyS | 0) & (1 << i)) return;
    p.loyS = (p.loyS | 0) | (1 << i); Prog.put(p); const n = popc(p.loyS);
    setTimeout(() => toast(n >= 5 ? 'ได้แสตมป์ครบ 5 ดวง · สัตว์เลี้ยงได้มงกุฎดอกบัว' : `ได้แสตมป์วัน${LOY_DAYS[i][0].split(' ')[0]} (${n}/5)`), 1600);
    if (n >= 5) { send(true); feed(`🪷 ${loyNm()} สะสมแสตมป์ลอยกระทงครบ 5 ดวง`); } if (cardL === LOYC) renderCard(); }
  const row = (v, l, r) => `<button class="vil-loy-row" type="button" data-a="loyView" data-v="${v}"><span>${l}</span><span>${r} ›</span></button>`;
  const back = '<button class="btn sm vil-loy-back" type="button" data-a="loyView" data-v="">‹ กลับ</button>';
  const loyNext = () => LOY_LADDER.find(g => loyCount() < g[0]);
  const loyBag = () => { const b = Prog.get().loyBag; return Array.isArray(b) ? b : []; };
  const styN = k => (LOY_STY[k.s] || LOY_STY[0])[0];
  function loyCard() {
    if (loyView === 'friend') return loyFriendCard(); if (loyView === 'stamps') return loyStampCard(); if (loyView === 'goal') return loyGoalCard();
    const p = Prog.get(), st = loyDay(p), left = LOY_CAP - st.n, dis = loyBusy ? ' disabled' : '', M = LOY_MODES[loyM], nx = loyNext(), bag = loyBag();
    if (loySel >= bag.length) loySel = 0;
    let h = `<h4>ลอยกระทง 2569</h4><p class="muted">บึงหมู่บ้าน · 23–27 พ.ย.</p>`;
    h += row('goal', `ทั้งออฟฟิศลอยแล้ว ${fmtN(loyCount())}`, nx ? `ถัดไป ${nx[0]}: ${nx[2]}` : 'ครบทุกขั้นแล้ว');
    { const yb = loyBest[dayOf(srvNow() - 864e5)], tb = loyBestToday(); if (yb || tb) h += `<div class="vil-loy-st">${yb ? `<span class="muted">งามเมื่อวาน</span><span>${escH(yb.n)}</span><span>${yb.p}%</span>` : ''}${tb ? `<span class="muted">งามสุดวันนี้</span><span>${escH(tb.n)}</span><span>${tb.p | 0}%</span>` : ''}</div>`; }
    if (!bag.length) h += `<p>ยังไม่มีกระทง ทำได้ที่โต๊ะทำกระทงข้างสะพาน · เล่นมินิเกมฟรี จ่าย ${LOY_PRICE} เหรียญตอนรับกระทง</p><button class="btn primary" type="button" data-a="loyToMake">ไปที่โต๊ะทำกระทง</button>`;
    else {
      h += `<p class="vil-loy-h">กระทงของคุณ ${bag.length}/${LOY_BAG}</p><div class="vil-loy-sty" role="group" aria-label="เลือกกระทง">${bag.map((k, i) => `<button class="btn sm" type="button" data-a="loySel" data-i="${i}" aria-pressed="${i === loySel}">${styN(k)}<br><small>${k.q} ดาว${k.u ? ' · ไม่มีไฟ' : ''}</small></button>`).join('')}</div>`;
      h += `<div class="vil-loy-sty" role="group" aria-label="ลอยแบบไหน">${LOY_MODES.map((m, i) => `<button class="btn sm" type="button" data-a="loyM" data-i="${i}" aria-pressed="${i === loyM}">${m[0]}</button>`).join('')}</div>`;
      if (loyM === 2) h += row('friend', `ลอยให้: ${loyF ? escH(loyF.n) : 'เลือกเพื่อน'}`, '');
      h += `<label class="vil-loy-lbl" for="vilLoyWish"><span>${M[1]}</span><span class="muted" data-loy-len>${(loyW || '').length}/40</span></label><input id="vilLoyWish" type="text" maxlength="40" placeholder="${M[2]}" value="${escH(loyW)}" autocomplete="off">`;
      if (loyM === 1) h += '<p class="muted">ข้อความนี้ไม่ถูกบันทึกและไม่มีใครเห็น กระทงจะลอยออกไปแล้วค่อย ๆ จมหายไป</p>';
      if (left <= 0) h += '<p>วันนี้ลอยครบ 5 ใบแล้ว พรุ่งนี้มาลอยใหม่ได้ กระทงในกระเป๋ายังอยู่</p>';
      else if (loyGo && loyGoTo === 'float') h += '<button class="btn primary" type="button" disabled>กำลังเดินไปที่สะพาน…</button><p class="muted">ถึงปลายสะพานแล้วจะลอยให้เลย</p>';
      else { const cta = loyM === 1 ? 'ปล่อยไปเลย' : loyM === 2 ? `ลอยให้${loyF ? escH(loyF.n) : 'เพื่อน'}` : 'ลอยกระทง';
        h += `<button class="btn primary" type="button" data-a="loyStart"${dis}>${cta}</button><p class="muted">วันนี้ลอยได้อีก ${left} ใบ</p>`; }
      if (bag.length < LOY_BAG) h += '<button class="btn" type="button" data-a="loyToMake">ทำกระทงเพิ่มที่โต๊ะ</button>'; }
    h += row('stamps', `บัตรแสตมป์ ${popc(p.loyS)}/5`, '');
    if (loyNames && loyNames.length) { const ns = loyNames.slice().sort((a, b) => (b.c | 0) - (a.c | 0)).map(r => escH(r.n));
      h += `<p class="muted">ร่วมลอยแล้ว ${ns.length} คน: ${ns.slice(0, 24).join(', ')}${ns.length > 24 ? ' …' : ''}</p>`; }
    return h; }
  // pick a friend: who is in the village now, then everyone with a profile (they see it next time they open the village)
  function loyFriendCard() { const mk = myKey(), seen = new Set([mk]), on = [], past = [];
    for (const a of Object.values(others)) { const n = a.p && a.p.n; if (!n || seen.has(key(n))) continue; seen.add(key(n)); on.push(n); }
    for (const r of loyProfs || []) { if (!r.n || seen.has(key(r.n))) continue; seen.add(key(r.n)); past.push(r.n); }
    const q = loyFq.trim().toLowerCase(), btn = n => `<button class="vil-loy-pick" type="button" data-a="loyPick" data-n="${escH(n)}" aria-pressed="${!!loyF && loyF.k === key(n)}"${q && !n.toLowerCase().includes(q) ? ' hidden' : ''}><span>${escH(n)}</span><span>${loyF && loyF.k === key(n) ? 'เลือกแล้ว' : ''}</span></button>`;
    let h = back + '<h4>ลอยให้เพื่อน</h4><p class="muted">เพื่อนจะได้รับแจ้ง · ใครแตะกระทงในบึงก็อ่านข้อความได้</p>';
    h += `<input id="vilLoyFq" type="search" placeholder="ค้นชื่อเพื่อน" value="${escH(loyFq)}" autocomplete="off">`;
    h += `<p class="vil-loy-h">ออนไลน์อยู่ในหมู่บ้าน</p>${on.length ? on.map(btn).join('') : '<p class="muted">ตอนนี้ไม่มีใครอยู่ในหมู่บ้าน</p>'}`;
    h += `<p class="vil-loy-h">คนในออฟฟิศ <small class="muted">จะเห็นตอนเข้าหมู่บ้านครั้งถัดไป</small></p>${loyProfs ? past.slice(0, 60).map(btn).join('') || '<p class="muted">ยังไม่มีรายชื่อ</p>' : '<p class="muted">กำลังโหลดรายชื่อ…</p>'}`;
    return h; }
  function loyStampCard() { const S1 = Prog.get().loyS | 0, d = loyEvDay();
    let h = back + `<h4>บัตรแสตมป์ลอยกระทง</h4><p class="muted">วันละ 1 ดวง · จันทร์ 23 – ศุกร์ 27 พ.ย.</p><div class="vil-loy-st">`;
    LOY_DAYS.forEach(([dn, task], i) => { const got = S1 & (1 << i), s = got ? 'ได้แล้ว' : i === d ? 'วันนี้' : d > i || loyPost() ? 'พลาด' : 'รอวันนั้น';
      h += `<i class="vil-loy-dot${got ? ' on' : i === d ? ' now' : ''}" aria-hidden="true"></i><span><b>${dn}</b><br>${task}</span><span class="muted">${s}</span>`; });
    h += `</div><p><b>ครบ 5 ดวง</b> · มงกุฎดอกบัวให้สัตว์เลี้ยง${popc(S1) >= 5 ? ' (ได้แล้ว)' : ''}</p><p class="muted">ฉายา "ลอยกระทง 2569" ได้ตั้งแต่ลอยใบแรก · วันที่ผ่านไปแล้วทำย้อนหลังไม่ได้ · ภารกิจของวันนี้นับถึงเที่ยงคืน</p>`;
    return h; }
  // a moon as a small svg: f = how full (1 = full), the dark side grows from the right as it wanes
  const moonSvg = (f, id) => `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><defs><clipPath id="lm${id}"><circle cx="11" cy="11" r="9"/></clipPath></defs><circle cx="11" cy="11" r="9" fill="#fff3b0" stroke="#3b2316"/>${f < 1 ? `<circle cx="${(11 + 18 * f).toFixed(1)}" cy="11" r="9" fill="#3d4a6b" clip-path="url(#lm${id})"/>` : ''}</svg>`;
  function loyGoalCard() { const n = loyCount(), nx = loyNext(), d = loyEvDay();
    let h = back + `<h4>เป้าหมายทั้งออฟฟิศ</h4><p class="muted">ลอยแล้ว ${fmtN(n)} ใบ · ทุกใบนับ ไม่ว่าใครลอย${nx ? ` · อีก ${nx[0] - n} ใบถึง${nx[2]}` : ''}</p><div class="vil-loy-st">`;
    LOY_LADDER.forEach(([g, txt]) => { const on = n >= g; h += `<b class="vil-loy-n">${g}</b><span>${txt}${g === 50 ? '<br><small class="muted">เริ่ม 24 พ.ย.</small>' : ''}</span><span class="${on ? '' : 'muted'}">${on ? 'เปิดแล้ว' : nx && nx[0] === g ? 'ถัดไป' : 'ยังไม่ถึง'}</span>`; });
    h += `</div><p class="vil-loy-h">พระจันทร์สัปดาห์นี้</p><div class="vil-loy-moon">${['จ.', 'อ. เพ็ญ', 'พ.', 'พฤ.', 'ศ.'].map((l, i) => `<span${i === d ? ' class="on"' : ''}>${moonSvg(LOY_MOON[i], i)}<small>${l}</small></span>`).join('')}</div><p class="muted">ตอนกลางคืนของหมู่บ้าน พระจันทร์ส่องอยู่ในบึง</p>`;
    return h; }
  function loyKCard(k) { const mine = loyMine.has(k.id) || (k.k && k.k === myKey()), m = k.m | 0;
    const title = m === 2 ? `กระทงจาก${escH(k.n)} ถึง${escH(k.f || 'เพื่อน')}` : m === 1 ? `กระทงปล่อยความเครียดของ${escH(k.n)}` : `กระทงของ${escH(k.n)}`;
    const body = m === 1 ? '<p class="muted">ข้อความไม่ได้ถูกบันทึก กำลังจมหายไปกับสายน้ำ</p>' : `<p>${k.w ? `"${escH(k.w)}"` : 'ไม่ได้เขียนคำอธิษฐาน'}</p>`;
    const nl = loyLikeN(k.id), liked = !!(loyLikes[k.id] && loyLikes[k.id][myKey()]);
    return `<h4>${title}</h4>${body}<p class="muted">แบบ${(LOY_STY[k.s] || LOY_STY[0])[0]}${k.q ? ` · ${k.q} ดาว (ตรง ${k.p | 0}%)` : ''}</p>`
      + (m === 1 ? '' : mine ? `<p class="muted">มีคนบอกว่าสวย ${nl} คน</p>` : `<button class="btn${liked ? '' : ' primary'}" type="button" data-a="loyLike"${liked ? ' disabled' : ''}>${liked ? 'ถูกใจแล้ว' : 'สวย'} · ${nl}</button>`)
      + (mine && m !== 1 ? '<button class="btn" type="button" data-a="loySink">เก็บกระทงขึ้นจากน้ำ</button>' : !mine ? '<button class="btn sm" type="button" data-a="loyHide">ซ่อนใบนี้ (เฉพาะเครื่องนี้)</button>' : ''); }
  const loyBestToday = () => { const d = dayOf(srvNow()); let b = null; for (const k of Object.values(loyK)) if (k.q && dayOf(k.t) === d && (!b || (k.p | 0) > (b.p | 0))) b = k; return b; };
  const loyLikeN = id => Object.keys(loyLikes[id] || {}).length;
  // the press on the float button: checks first, then the mini game (wish / friend) or straight to the pier (letting go)
  function loyCheck() { const nm = loyNm(); if (!nm) return 'ตั้งชื่อก่อนแล้วค่อยลอยนะ';
    if (!loyBag().length) return 'ยังไม่มีกระทง ไปทำที่โต๊ะทำกระทงก่อนนะ';
    if (loyM !== 1 && !loyPolite(loyW || '')) return 'ข้อความมีคำไม่สุภาพ ลองเขียนใหม่นะ';
    if (loyM === 2 && !loyF) { loyView = 'friend'; loyFriendLoad(); renderCard(); return 'เลือกเพื่อนก่อนนะ'; }
    if (loyM === 2 && loyF.k === myKey()) return 'ลอยให้ตัวเองไม่ได้ เลือกเพื่อนอีกคนนะ';
    if (loyDay(Prog.get()).n >= LOY_CAP) return 'วันนี้ลอยครบ 5 ใบแล้ว';
    if (!O || !O.floatLoy) return 'ยังต่อออนไลน์ไม่ได้ ลองใหม่อีกครั้ง'; return ''; }
  function loyStart() { const e = loyCheck(); if (e) return toast(e); loyFloat(); }
  async function loyFloat() {
    const e = loyCheck(); if (e) { loyGo = 0; renderCard(); return toast(e); }
    if (!onPier()) { loyGo = Date.now(); loyGoTo = 'float'; goTo(PIER); renderCard(); return; }   // step onto the pier first; liveTick floats it on arrival
    loyGo = 0; loyBusy = true; renderCard();
    const nm = loyNm(), m = loyM, f = m === 2 ? loyF : null, kr = loyBag()[loySel] || loyBag()[0], night = loyNight(), w = m === 1 ? '' : (loyW || '').trim().slice(0, 40);
    try { const id = await O.floatLoy(nm, kr.s | 0, w, { m, f: f ? f.n : '', q: kr.q | 0, p: kr.p, u: kr.u ? 1 : 0 }); if (!id) throw new Error('no id');
      const p2 = Prog.get(); loyDay(p2).n++; p2.loyBag = loyBag().filter(k => k.t !== kr.t); Prog.put(p2);
      loyMine.add(id); loyW = ''; loySel = 0; const t1 = typeof Skills !== 'undefined' && Skills.evAdd && Skills.evAdd('loy2569');
      toast((m === 1 ? 'ปล่อยไปกับสายน้ำแล้ว' : m === 2 ? `ลอยให้ ${f.n} แล้ว` : 'ลอยกระทงแล้ว') + (t1 ? ' · ได้ฉายา "ลอยกระทง 2569" ใส่ได้ที่หน้าทักษะ' : ''));
      feed(m === 1 ? `🪷 ${nm} ปล่อยความเครียดไปกับสายน้ำที่บึงหมู่บ้าน` : m === 2 ? `🪷 ${nm} ลอยกระทงให้ ${f.n} ที่บึงหมู่บ้าน` : `🪷 ${nm} ลอยกระทงที่บึงหมู่บ้านแล้ว`);
      loyStamp(0); if (night) loyStamp(1); if (m === 2) loyStamp(2); if ((kr.q | 0) === 3) loyStamp(3); }
    catch (err) { toast('ลอยไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    finally { loyBusy = false; if (cardL === LOYC) renderCard(); } }
  // the table: walk up to it, then play (the game opens on arrival)
  function loyPlay() { if (!loyOn()) return; if (loyBag().length >= LOY_BAG) return toast(`กระเป๋าใส่กระทงได้ ${LOY_BAG} ใบ ไปลอยก่อนนะ`);
    if (!onCell(MAKE_AT)) { loyGo = Date.now(); loyGoTo = 'make'; goTo(MAKE_AT); renderCard(); return; } loyGo = 0; kgOpen(); }
  function loyFriendLoad() { if (loyProfs || !O || !O.listProfiles) return; O.listProfiles(120).then(L => { loyProfs = L || []; if (cardL === LOYC && loyView === 'friend' && !loyTyping()) renderCard(); }).catch(() => { loyProfs = []; }); }
  function loyAct(a, b) {
    if (a === 'loySty') { loySty = +b.dataset.i || 0; return renderCard(); }
    if (a === 'loyM') { loyM = +b.dataset.i || 0; return renderCard(); }
    if (a === 'loyView') { loyView = b.dataset.v || ''; if (loyView === 'friend') loyFriendLoad(); return renderCard(); }
    if (a === 'loyPick') { const n = b.dataset.n; loyF = { n, k: key(n) }; loyView = ''; return renderCard(); }
    if (a === 'loyStart') return loyStart();
    if (a === 'loySel') { loySel = +b.dataset.i || 0; return renderCard(); }
    if (a === 'loyToMake') return loyXOpen(MAKEC);
    if (a === 'loyToPier') return loyOpen();
    if (a === 'loyPlay') return loyPlay();
    if (a === 'loyLike' && cardL && cardL.loyK) { const nm = loyNm(); if (!nm) return toast('ตั้งชื่อก่อนนะ'); const id = cardL.loyK; loyLikes[id] = { ...(loyLikes[id] || {}), [myKey()]: 1 }; renderCard(); if (O && O.likeLoy) O.likeLoy(id, nm).catch(() => {}); return; }
    if (a === 'loyLant') return loyLantGo();
    if (a === 'loyLantC') { loyLantC = +b.dataset.i || 0; return renderCard(); }
    if (a === 'loySink' && cardL && cardL.loyK) { const id = cardL.loyK; closeCard(); if (O && O.sinkLoy) O.sinkLoy(id); delete loyK[id]; return toast('เก็บกระทงขึ้นแล้ว'); }
    if (a === 'loyHide' && cardL && cardL.loyK) { loyHide.add(cardL.loyK); closeCard(); }
    if (a === 'loySee') { closeCard(); return goTo(PIER); }
    if (a === 'loyBack' && cardL && cardL.from) { loyM = 2; loyF = { n: cardL.from, k: key(cardL.from) }; loyView = ''; return loyOpen(); }
    if (a === 'loyPickUp') return loyPickUp();
  }
  // cards that are not the main one: a friend's notice, the clean-up, the plaque
  function loyXCard(c) {
    if (c.loyX === 'make') { const bag = loyBag(), full = bag.length >= LOY_BAG;
      let h = `<h4>โต๊ะทำกระทง</h4><p class="muted">เล่นมินิเกมฟรีกี่รอบก็ได้ · พอใจใบไหนจ่ายแล้วรับใบนั้นใส่กระเป๋า</p>`;
      h += `<div class="vil-loy-sty two" role="group" aria-label="แบบกระทง">${LOY_STY.map((s1, i) => `<button class="btn sm" type="button" data-a="loySty" data-i="${i}" aria-pressed="${i === loySty}">${s1[0]}<br><small>🪙 ${fmtN(loyPrice(i))}</small></button>`).join('')}</div>`;
      if (loySty === 3) h += '<p class="muted">กระทงทอง: ขอบทองทุกใบ เรืองแสงกว้างกว่า และเห็นประกายตอนกลางวันด้วย</p>';
      h += `<p class="muted">กระทงในกระเป๋า ${bag.length}/${LOY_BAG}${full ? ' · เต็มแล้ว ไปลอยก่อนนะ' : ''}</p>`;
      if (!loyOn()) h += '<p>งานลอยกระทงปิดแล้ว</p>';
      else if (loyGo && loyGoTo === 'make') h += '<button class="btn primary" type="button" disabled>กำลังเดินไปที่โต๊ะ…</button>';
      else h += `<button class="btn primary" type="button" data-a="loyPlay"${full ? ' disabled' : ''}>เริ่มทำกระทง</button>`;
      if (bag.length) h += '<button class="btn" type="button" data-a="loyToPier">ไปลอยที่สะพาน</button>';
      return h + '<p class="muted">5 ชั้นใน 25 วินาที วางเบี้ยวมากชั้นจะตกน้ำ ต้องวางใหม่ · ปิดท้ายด้วยจุดเทียน</p>'; }
    if (c.loyX === 'to') { const v = loyInbox[c.id]; if (!v) return ''; const k = loyK[c.id], left = k ? loyLife(k) - (srvNow() - (k.t || 0)) : 0;
      return `<h4>${escH(v.n)} ลอยกระทงให้คุณ</h4><p>${v.w ? `"${escH(v.w)}"` : 'ไม่ได้เขียนข้อความ'}</p><p class="muted">${left > 60e3 ? `ลอยอยู่ที่บึงหมู่บ้านอีกราว ${Math.ceil(left / 60e3)} นาที` : 'กระทงลอยไปตามลำธารแล้ว'}</p>`
        + (left > 60e3 ? '<button class="btn primary" type="button" data-a="loySee">ไปดูที่บึง</button>' : '') + (loyOn() ? `<button class="btn" type="button" data-a="loyBack">ลอยกลับให้ ${escH(v.n)}</button>` : '')
        + '<p class="muted">ใครแตะกระทงในบึงก็อ่านข้อความได้ · ฟีดแสดงแค่ชื่อ</p>'; }
    if (c.loyX === 'clean') { const p = Prog.get(), d = bkkDay(), got = p.loyC && p.loyC.d === d ? p.loyC.n : 0, left = loyLeft();
      let h = `<h4>เก็บกระทงหลังงาน</h4><p class="muted">เสาร์ 28 พ.ย. – อาทิตย์ 6 ธ.ค. · ช่วยกันทั้งออฟฟิศ</p><div class="vil-loy-st two"><span>ยังค้างในลำธาร</span><b>${loyAllK ? `${fmtN(left.length)} ใบ` : '…'}</b><span>คุณเก็บแล้ววันนี้</span><b>${got} / ${CLEAN_CAP}</b></div>`;
      if (loyGot) { const g = loyGot; h += `<div class="vil-loy-got"><b>${g.m === 2 ? `กระทงจาก${escH(g.n)} ถึง${escH(g.f || 'เพื่อน')}` : `กระทงของ${escH(g.n)}`}</b><p>${g.w ? `"${escH(g.w)}"` : 'ไม่ได้เขียนคำอธิษฐาน'}</p><small class="muted">ลอยเมื่อ ${g.t ? new Date(g.t).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' }) : ''}</small></div>`; }
      if (loyPhase() !== 'clean') h += '<p class="muted">เก็บครบแล้ว ขอบคุณที่ช่วยกัน</p>';
      else if (!left.length && loyAllK) h += '<p>ลำธารสะอาดแล้ว ขอบคุณทุกคน</p>';
      else if (got >= CLEAN_CAP) h += '<p>วันนี้เก็บครบ 10 ใบแล้ว พรุ่งนี้มาช่วยกันใหม่</p>';
      else if (loyGo) h += '<button class="btn primary" type="button" disabled>กำลังเดินไปที่ปลายลำธาร…</button>';
      else h += `<button class="btn primary" type="button" data-a="loyPickUp"${loyBusy ? ' disabled' : ''}>เก็บกระทง 1 ใบ</button><p class="muted">เก็บแล้วได้อ่านคำอธิษฐานบนกระทงใบนั้น</p>`;
      return h; }
    if (c.loyX === 'plaque') { const ns = (loyNames || []).map(r => r.n).filter(Boolean).sort((a, b) => a.localeCompare(b, 'th')), days = Object.keys(loyBest).sort(), ml = loyMostLiked();
      let h = `<h4>ป้ายลอยกระทง 2569</h4><p class="muted">ขอบคุณทุกคนที่ร่วมลอยกระทงที่บึงหมู่บ้าน 23–27 พ.ย. 2569${ns.length ? ` · ${ns.length} คน` : ''}</p>`;
      if (days.length) h += `<p class="vil-loy-h">กระทงงามประจำวัน</p><div class="vil-loy-st">${days.map(d => `<span class="muted">${loyDayTh(d)}</span><span>${escH(loyBest[d].n)}</span><span>${loyBest[d].p}%</span>`).join('')}</div>`;
      if (ml) h += `<p class="vil-loy-h">กระทงที่คนบอกว่าสวยที่สุด</p><div class="vil-loy-st two"><span>${escH(ml.n)}</span><b>${ml.l} คน</b></div>`;
      return h + `<p class="vil-loy-h">ผู้ร่วมงาน</p><p class="vil-loy-names">${loyNames ? ns.map(escH).join(' · ') || 'ยังไม่มีรายชื่อ' : 'กำลังโหลดรายชื่อ…'}</p>`; }
    if (c.loyX === 'lant') { const p = Prog.get(), d = bkkDay(), n = p.lant && p.lant.d === d ? p.lant.n : 0, coins = p.coins | 0;
      let h = `<h4>โคมลอย</h4><p class="muted">ปล่อยจากสวนกลาง ลอยขึ้นฟ้าให้ทุกคนเห็น สวยที่สุดตอนกลางคืน · ดวงละ ${LANT_PRICE} เหรียญ</p>`;
      h += `<div class="vil-loy-sty" role="group" aria-label="สีโคม">${LANT_COL.map((c1, i) => `<button class="btn sm" type="button" data-a="loyLantC" data-i="${i}" aria-pressed="${i === loyLantC}">${c1[0]}</button>`).join('')}</div>`;
      if (!loyOn()) h += '<p>งานลอยกระทงปิดแล้ว</p>';
      else if (n >= LANT_CAP) h += `<p>วันนี้ปล่อยครบ ${LANT_CAP} ดวงแล้ว</p>`;
      else if (loyGo && loyGoTo === 'lant') h += '<button class="btn primary" type="button" disabled>กำลังเดินไปที่สวนกลาง…</button>';
      else h += `<button class="btn primary" type="button" data-a="loyLant"${loyBusy || coins < LANT_PRICE ? ' disabled' : ''}>ปล่อยโคมลอย · 🪙 ${LANT_PRICE}</button>${coins < LANT_PRICE ? `<p class="vil-need">ขาดอีก ${fmtN(LANT_PRICE - coins)}</p>` : `<p class="muted">วันนี้ปล่อยได้อีก ${LANT_CAP - n} ดวง</p>`}`;
      return h; }
    if (c.loyX === 'lantOne') { const l = loyLant[c.id]; return l ? `<h4>โคมลอยของ${escH(l.n)}</h4><p class="muted">ลอยขึ้นจากสวนกลาง</p>` : ''; }
    return ''; }
  const LANT_COL = [['ส้ม', '#ffb21f', '#ffe08a'], ['ชมพู', '#ff6fa8', '#ffd0e2'], ['ขาว', '#fff8e0', '#ffffff']];
  const loyDayTh = d => new Date(d + 'T12:00:00+07:00').toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
  // the krathong most people called สวย (from every krathong, the clean-up's list)
  function loyMostLiked() { let best = null; for (const [id, k] of Object.entries(loyAllK || {})) { if ((k.m | 0) === 1) continue; const l = loyLikeN(id); if (l && (!best || l > best.l)) best = { n: k.n, l }; } return best; }
  // the best krathong of a day: highest accuracy, then most likes, then the earliest; written once by whoever sees the day first
  function loyBestOf(day) { let b = null; for (const [id, k] of Object.entries(loyAllK || {})) { if (!k.q || dayOf(k.t) !== day) continue; const c = { ...k, id, l: loyLikeN(id) };
      if (!b || (c.p | 0) > (b.p | 0) || ((c.p | 0) === (b.p | 0) && (c.l > b.l || (c.l === b.l && (c.t || 0) < (b.t || 0))))) b = c; } return b; }
  function loyBestCheck() { if (!loyAllK || !O || !O.setLoyBest || Date.now() - loyBestT < 60e3) return; loyBestT = Date.now();
    const yday = dayOf(srvNow() - 864e5), inEv = srvNow() - 864e5 >= LOY_FROM && srvNow() - 864e5 < LOY_TO; if (!(inEv || loyTest) || loyBest[yday]) return;
    const b = loyBestOf(yday); if (!b) return;
    O.setLoyBest(yday, { n: b.n, k: b.k, p: b.p, s: b.s, q: b.q }).then(ok => { if (ok && O.pushFeed) O.pushFeed(`🪷 กระทงงามประจำวัน${loyDayTh(yday)}: ${b.n} (ตรง ${b.p | 0}%)`, b.n, ''); }).catch(() => {}); }
  // sky lanterns: walk to the park, pay, release; LANT_CAP a day
  async function loyLantGo() { const nm = loyNm(); if (!nm) return toast('ตั้งชื่อก่อนนะ'); if (!O || !O.releaseLantern) return toast('ยังต่อออนไลน์ไม่ได้');
    const p = Prog.get(), d = bkkDay(); p.lant = p.lant && p.lant.d === d ? p.lant : { d, n: 0 }; if (p.lant.n >= LANT_CAP) return toast(`วันนี้ปล่อยครบ ${LANT_CAP} ดวงแล้ว`);
    if ((p.coins | 0) < LANT_PRICE) return toast(`เหรียญไม่พอ (ต้องใช้ 🪙 ${LANT_PRICE})`);
    if (!onCell(LANT_AT)) { loyGo = Date.now(); loyGoTo = 'lant'; goTo(LANT_AT); renderCard(); return; }
    loyGo = 0; loyBusy = true; renderCard();
    try { const id = await O.releaseLantern(nm, loyLantC); if (!id) throw new Error('no id');
      const q = Prog.get(); q.lant = q.lant && q.lant.d === d ? q.lant : { d, n: 0 }; const first = !q.lant.n; q.lant.n++; q.coins -= LANT_PRICE; Prog.put(q); if (typeof Stats !== 'undefined') Stats.econ('out_lantern', LANT_PRICE);
      loyLant[id] = { id, n: nm, k: myKey(), c: loyLantC, t: srvNow() }; renderBar(); toast(`ปล่อยโคมลอยแล้ว −${LANT_PRICE} 🪙`); if (first) feed(`🏮 ${nm} ปล่อยโคมลอยที่สวนกลาง`); }
    catch (e) { toast('ปล่อยไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    finally { loyBusy = false; if (cardL === LANTC) renderCard(); } }
  // lanterns rise from the park fountain, drift with the breeze, shrink and fade; overlay px so they glow after dark
  function loyLantDraw(g) { const now = srvNow(), S1 = S(), night = loyNight();
    for (const l of Object.values(loyLant)) { const a = (now - (l.t || now)) / LANT_LIFE; if (a < -.02 || a >= 1) continue; const u = Math.max(0, a), h = hashS(l.id), C = LANT_COL[l.c | 0] || LANT_COL[0];
      const wx = 28.5 + ((h % 9) - 4) * .35 + Math.sin(now / 2400 + h) * .6 + u * (((h >> 4) % 7) - 3) * 1.2, wy = 15.6 - u * 15 - Math.min(1, u * 8) * .4;
      const x = sx(wx * T), y = sy(wy * T), k = S1 * (1 - u * .55), al = u > .8 ? (1 - u) / .2 : Math.min(1, u * 20 + .3);
      g.save(); g.globalAlpha = al; if (night) { g.globalAlpha = al * .4; g.fillStyle = '#ffcf6a'; g.beginPath(); g.arc(x, y, 12 * k, 0, 7); g.fill(); g.globalAlpha = al; }
      g.fillStyle = '#3b2316'; g.fillRect(x - 5 * k, y - 7 * k, 10 * k, 12 * k); g.fillStyle = C[1]; g.fillRect(x - 4 * k, y - 6 * k, 8 * k, 10 * k); g.fillStyle = C[2]; g.fillRect(x - 2 * k, y - 4 * k, 4 * k, 5 * k);
      g.fillStyle = night ? '#fff3a0' : '#ff9a1f'; g.fillRect(x - 1.5 * k, y + 3 * k, 3 * k, 2 * k); g.restore();
      hits.push({ l: x - 9 * k, t: y - 10 * k, w: 18 * k, h: 18 * k, hit: { loyX: 'lantOne', id: l.id } }); } }
  // the event popup: every time the game opens during the event (or the clean-up), unless ticked off for today
  function loyPopup(n = 0) {
    if (window.__TEST__ && !/[?&]ann=1\b/.test(location.search)) return;
    const ph = loyPhase(); if (ph !== 'on' && ph !== 'clean') return;
    if ((typeof store !== 'undefined' ? store.get('loyPop', '') : '') === bkkDay()) return;
    if (document.querySelector('.overlay') || !loyNm() || n < 4) { if (n < 120) setTimeout(() => loyPopup(n + 1), 1000); return; }   // after the news and first-visit screens, once the counts are in
    const p = Prog.get(), d = loyEvDay(), nx = loyNext(), yb = loyBest[dayOf(srvNow() - 864e5)], clean = ph === 'clean';
    const ov = document.createElement('div'); ov.className = 'overlay';
    ov.innerHTML = `<div class="panel popin vil-ann" role="dialog" aria-label="${clean ? 'เก็บกระทงหลังงาน' : 'ลอยกระทง 2569'}">
      <h2>${clean ? 'เก็บกระทงหลังงาน' : 'ลอยกระทง 2569'}</h2><p class="muted">${clean ? 'เสาร์ 28 พ.ย. – อาทิตย์ 6 ธ.ค. · ปลายลำธารบึงหมู่บ้าน' : 'จันทร์ 23 – ศุกร์ 27 พ.ย. · บึงหมู่บ้าน'}</p>
      <ul>${clean ? `<li><b>เก็บกระทง</b> ที่ค้างอยู่ปลายลำธาร วันละ ${CLEAN_CAP} ใบ ได้อ่านคำอธิษฐานบนกระทงที่เก็บ</li><li><b>ป้ายลอยกระทง</b> ที่สวนกลาง มีชื่อทุกคนที่ร่วมงาน</li>`
        : `<li><b>ทำกระทง</b> ที่โต๊ะข้างสะพาน เล่นมินิเกมฟรี รับกระทงใบละ ${LOY_PRICE} เหรียญ (กระทงทอง ${fmtN(LOY_GOLD)})</li>
        <li><b>ลอย</b> ขอพร ปล่อยความเครียด หรือลอยให้เพื่อน · แตะกระทงในบึงเพื่ออ่านและกดสวย</li>
        <li><b>โคมลอย</b> ปล่อยที่สวนกลาง ดวงละ ${LANT_PRICE} เหรียญ</li>
        ${d >= 0 ? `<li><b>แสตมป์วันนี้</b> ${LOY_DAYS[d][1]} (สะสมแล้ว ${popc(p.loyS)}/5)</li>` : ''}
        <li><b>ทั้งออฟฟิศลอยแล้ว ${fmtN(loyCount())} ใบ</b>${nx ? ` · ครบ ${nx[0]} ได้${nx[2]}` : ''}</li>`}
        ${yb ? `<li><b>กระทงงามเมื่อวาน</b> ${escH(yb.n)} (ตรง ${yb.p}%)</li>` : ''}</ul>
      <label class="vil-ann-skip"><input type="checkbox"> ไม่ต้องแสดงอีกวันนี้</label>
      <div class="row"><button class="btn" type="button" data-k="x">ปิด</button><button class="btn primary" type="button" data-k="go">${clean ? 'ไปเก็บกระทง' : 'ไปทำกระทง'}</button></div></div>`;
    const done = go => { if (ov.querySelector('input').checked && typeof store !== 'undefined') store.set('loyPop', bkkDay()); ov.remove();
      if (go) { try { if (typeof hub !== 'undefined' && hub.hidden && typeof goHome === 'function') goHome(); if (typeof Tower !== 'undefined') Tower.setView('village'); } catch (e) {} loyGoWhenReady(clean ? CLEANC : MAKEC); } };
    ov.addEventListener('click', e => { if (e.target === ov) return done(false); const b = e.target.closest('[data-k]'); if (b) done(b.dataset.k === 'go'); });
    document.body.appendChild(ov); }
  function loyGoWhenReady(g, n = 0) { if (W && W.me) return loyXOpen(g); if (n < 80) setTimeout(() => loyGoWhenReady(g, n + 1), 150); }
  const loyLeft = () => loyAllK ? Object.keys(loyAllK).filter(id => (loyAllK[id].m | 0) !== 1 && !loyPicked[id]) : [];
  async function loyPickUp() { const nm = loyNm(); if (!nm) return toast('ตั้งชื่อก่อนนะ'); if (!O || !O.pickLoy) return toast('ยังต่อออนไลน์ไม่ได้');
    const p = Prog.get(), d = bkkDay(); p.loyC = p.loyC && p.loyC.d === d ? p.loyC : { d, n: 0 }; if (p.loyC.n >= CLEAN_CAP) return toast('วันนี้เก็บครบ 10 ใบแล้ว');
    if (!onCell(CLEAN_AT)) { loyGo = Date.now(); loyGoTo = 'pick'; goTo(CLEAN_AT); renderCard(); return; }
    loyGo = 0; loyBusy = true; renderCard();
    try { for (let n = 0; n < 4; n++) { const L = loyLeft(); if (!L.length) break; const id = L[Math.floor(Math.random() * L.length)];
        if (await O.pickLoy(id, nm)) { loyPicked[id] = 1; loyGot = loyAllK[id]; const q = Prog.get(); q.loyC = q.loyC && q.loyC.d === d ? q.loyC : { d, n: 0 }; q.loyC.n++; Prog.put(q); break; }
        loyPicked[id] = 1; } }
    catch (e) { toast('เก็บไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    finally { loyBusy = false; if (cardL === CLEANC) renderCard(); } }
  function loyXOpen(g) { if (g.loyX === 'lant') goTo(LANT_AT); if (g.loyX === 'make') { loyView = ''; goTo(MAKE_AT); } if (g.loyX === 'clean') { loyEnsure(); goTo(CLEAN_AT); } if (g.loyX === 'plaque') { loyNamesT = 0; loyEnsure(); goTo(nearestWalk(PLAQUE[0], PLAQUE[1] + 1)); } openCard(g); }
  // every few seconds: a friend's krathong you have not seen yet opens its notice; Friday night in the village is a stamp
  function loyTick() { loyEnsure(); loyBestCheck();
    if (loyPost()) { const p = Prog.get(); if (Array.isArray(p.loyBag) && p.loyBag.length) { p.loyKeep = Math.max(p.loyKeep | 0, ...p.loyBag.map(k => k.q | 0)); p.loyBag = []; Prog.put(p);
      toast(myLot() ? 'กระทงที่ยังไม่ได้ลอย กลายเป็นของที่ระลึกหน้าบ้านแล้ว' : 'กระทงที่ยังไม่ได้ลอยเก็บไว้เป็นของที่ระลึก มีบ้านเมื่อไรจะวางไว้หน้าบ้าน'); } }
    { const kq = Prog.get().loyKeep | 0, L = myLot(); if (kq && L && O && O.txLot && (L.kk | 0) !== kq && Date.now() - loyKeepT > 30e3) { loyKeepT = Date.now(); const mk = myKey();   // the keepsake by your front door, seen by everyone
        O.txLot(L.id, cur => cur && cur.k === mk ? { ...cur, kk: kq } : cur ? undefined : null).catch(() => {}); } }
    if (loyOn() && loyEvDay() === 4 && loyNight() && W && !W.scene()) loyStamp(4);
    if (!cardL && !kg && loyNm()) { const p = Prog.get(), seen = p.loySeen || [], ids = Object.keys(loyInbox).filter(id => !seen.includes(id));
      if (ids.length) { const id = ids.sort((a, b) => (loyInbox[b].t || 0) - (loyInbox[a].t || 0))[0]; p.loySeen = [...seen, ...ids].slice(-60); Prog.put(p); openCard({ loyX: 'to', id, from: loyInbox[id].n }); } } }
  // where a krathong is now: across the pond from the pier, then down the stream east; fades out at the end.
  // A letting-go krathong drifts out a little and sinks (the 4th value: how far under it is)
  function loyPos(k, now) { const life = loyLife(k), age = (now - (k.t || now)) / life, h = hashS(k.id); if (age >= 1 || age < -.02) return null;
    const a = Math.max(0, age); let x, y;
    if (k.m === 1) { const e = 1 - (1 - Math.min(1, a / .5)) ** 2; x = 63.8 + e * 2.4; y = 18.5 + (((h >> 3) % 3) - 1) * .5 * e; return [x * T, (y + Math.sin(now / 1700 + h) * .06) * T, a > .5 ? 1 - (a - .5) / .5 : 1, a > .5 ? (a - .5) / .5 : 0]; }
    if (a < .6) { const u = a / .6, e = 1 - (1 - u) * (1 - u);   // eases out: moves off the pier quickly, then drifts
      x = 63.8 + e * 5.8; y = 18.5 + (((h >> 3) % 3) - 1) * .45 * (1 - u) + Math.sin(u * Math.PI) * ((h % 5) - 2) * .8; }
    else { const u = (a - .6) / .4; x = 69.6 + u * 5.4; y = 18.5; }
    return [x * T, (y + Math.sin(now / 1700 + h) * .08) * T, a > .85 ? 1 - (a - .85) / .15 : 1, 0]; }
  // one krathong in px at (x, y); q stars: 2 = five flowers, 3 = gold rim and a brighter glow; sink 0–1 = how far under it is
  function drawKr(g, k, x, y, al, night, sink = 0, lit = true) { if (k.u) lit = false; const S1 = LOY_STY[k.s] || LOY_STY[0], h = hashS(k.id || 'x'), q = k.q | 0, bx = Math.round(x) - 6, by = Math.round(y) - 5, fl = Math.floor(srvNow() / 160 + h) % 3 === 0 ? 1 : 0, rim = q === 3 || k.s === 3 ? '#c99700' : '#3b2316';
    g.save(); g.globalAlpha = al;
    if (sink) { g.beginPath(); g.rect(bx - 8, by - 12, 30, 20 - sink * 10); g.clip(); }   // the water line rises over it
    if (night && lit) { g.globalAlpha = al * (q === 3 || k.s === 3 ? .45 : .3); g.fillStyle = '#ffcf6a'; g.beginPath(); g.arc(bx + 6, by - 3, k.s === 3 ? 19 : q === 3 ? 15 : 11, 0, 7); g.fill(); g.globalAlpha = al; }
    else if (k.s === 3 && lit) { g.globalAlpha = al * .25; g.fillStyle = '#ffe58a'; g.beginPath(); g.arc(bx + 6, by + 2, 11, 0, 7); g.fill(); g.globalAlpha = al; }   // the gold one shines by day too
    g.fillStyle = '#ffffff66'; g.fillRect(bx - 1, by + 8, 14, 1);
    g.fillStyle = rim; g.fillRect(bx, by + 3, 12, 5); g.fillStyle = S1[1]; g.fillRect(bx + 1, by + 4, 10, 3); g.fillStyle = '#0003'; for (let i = 2; i < 11; i += 3) g.fillRect(bx + i, by + 4, 1, 3);
    if (q === 3) { g.fillStyle = '#ffd84d'; g.fillRect(bx + 1, by + 4, 10, 1); }
    const fls = q >= 2 ? [0, 2.5, 5, 7.5, 10].map((dx, i) => [dx - 1, i % 2 ? 1 : 0, S1[2][i % 3]]) : S1[2].map((c, i) => [i * 3.5, 0, c]);
    for (const [dx, dy, c] of fls) { g.fillStyle = rim; g.fillRect(bx + 1 + dx, by + dy, 4, 4); g.fillStyle = c; g.fillRect(bx + 2 + dx, by + 1 + dy, 2, 2); }
    if (lit) { g.fillStyle = '#3b2316'; g.fillRect(bx + 5, by - 4, 3, 5); g.fillStyle = '#fff8e0'; g.fillRect(bx + 6, by - 3, 1, 3);
      g.fillStyle = '#ff9a1f'; g.fillRect(bx + 5, by - 7 + fl, 3, 3); g.fillStyle = '#fff3a0'; g.fillRect(bx + 6, by - 6 + fl, 1, 2); }
    g.restore();
    if (sink > .05) { g.save(); g.globalAlpha = al * .7; g.strokeStyle = '#e8f6ff'; g.lineWidth = 1; g.beginPath(); g.ellipse(bx + 6, by + 8, 7 + sink * 6, 2 + sink, 0, 0, 7); g.stroke(); g.restore(); } }
  const loyNm = () => typeof myName === 'function' ? myName() : '';
  const loyNight = () => { const h = W && W.hour ? W.hour() : 12; return h < 6 || h >= 18.75; };
  // lanterns for the 25 goal: on the grass beside every path, spaced out (worked out once from the world grid)
  function loyLampList() { if (loyLamps || !W || !W.gAt) return loyLamps || []; const P = (x, y) => { const g = W.gAt(x, y); return g === 0 || g === 3; }, out = [], used = new Set();
    for (let y = 1; y < 46; y++) for (let x = 1; x < 72; x++) { if (!P(x, y)) continue;
      for (const [dx, dy, sp] of [[0, -1, x], [-1, 0, y]]) { const cx = x + dx, cy = y + dy, k = cx + ',' + cy;
        if (sp % 4 || P(cx, cy) || used.has(k) || !W.walkable(cx, cy) || W.gAt(cx, cy) === 6) continue;
        if ([...used].some(u => { const [ux, uy] = u.split(',').map(Number); return Math.abs(ux - cx) + Math.abs(uy - cy) < 3; })) continue;
        used.add(k); out.push([cx, cy]); } }
    return loyLamps = out; }
  function loyDraw(out) { const now = srvNow(), night = loyNight(), on = loyOn(), post = loyPost(), d = loyEvDay();
    if (on) for (const k of Object.values(loyK)) { if (loyHide.has(k.id)) continue; const p = loyPos(k, now); if (!p) continue;
      out.push({ y: p[1] + 2, d: () => drawKr(W.ctx, k, p[0], p[1], p[2], night, p[3]) });
      hits.push({ l: p[0] - 9, t: p[1] - 12, w: 18, h: 18, hit: { loyK: k.id } }); }
    if (on && night) out.push({ y: -1e6, d: () => { const g = W.ctx, f = LOY_MOON[d < 0 ? 1 : d], x = 66.5 * T, y = 16.2 * T + Math.sin(now / 2200) * 1.5;   // the moon in the pond
      g.save(); g.globalAlpha = .55; g.fillStyle = '#fff3b0'; g.beginPath(); g.ellipse(x, y, 9, 7, 0, 0, 7); g.fill(); if (f < 1) { g.globalAlpha = .5; g.fillStyle = '#2f4f7a'; g.beginPath(); g.ellipse(x + 18 * f, y, 9, 7, 0, 0, 7); g.fill(); }
      g.globalAlpha = .35; g.fillStyle = '#fff8d6'; for (let i = 0; i < 3; i++) g.fillRect(x - 6 + i * 4 + Math.round(Math.sin(now / 600 + i) * 2), y + 9 + i * 2, 5, 1); g.restore(); } });
    if (on && loyCount() >= LOY_LADDER[0][0]) for (const [lx, ly] of loyLampList()) out.push({ y: ly * T + 14, d: () => { const g = W.ctx, x = lx * T + 8, y = ly * T + 14, c = ['#ff6fa8', '#ffb21f', '#ffd23f'][(lx + ly) % 3];
      if (night) { g.save(); g.globalAlpha = .3; g.fillStyle = '#ffcf6a'; g.beginPath(); g.arc(x, y - 10, 10, 0, 7); g.fill(); g.restore(); }
      g.fillStyle = '#3b2316'; g.fillRect(x - 1, y - 8, 2, 8); g.fillRect(x - 4, y - 15, 8, 8); g.fillStyle = c; g.fillRect(x - 3, y - 14, 6, 6); g.fillStyle = night ? '#fff3a0' : '#fff8e0'; g.fillRect(x - 1, y - 12, 2, 2); } });
    // the ทำกระทง table beside the pier: banana trunk slices, leaves and flowers on it
    if (on) { const x = TABLE[0] * T + 8, y = TABLE[1] * T + 15;
      out.push({ y, d: () => { const g = W.ctx; g.fillStyle = '#3b2316'; g.fillRect(x - 15, y - 12, 30, 4); g.fillRect(x - 13, y - 8, 3, 8); g.fillRect(x + 10, y - 8, 3, 8);
        g.fillStyle = '#c4864f'; g.fillRect(x - 14, y - 11, 28, 2); g.fillStyle = '#e2c48f'; g.fillRect(x - 12, y - 15, 7, 3); g.fillStyle = '#5fae4a'; g.fillRect(x - 3, y - 16, 8, 4); g.fillStyle = '#ffb21f'; g.fillRect(x + 7, y - 15, 3, 3); g.fillStyle = '#ff6fa8'; g.fillRect(x + 10, y - 16, 3, 3); } });
      hits.push({ l: x - 16, t: y - 20, w: 32, h: 22, hit: MAKEC }); }
    // the park's festival lights, strung across the plaza where the bunting was
    if (on) out.push({ y: 1e6, d: () => { const g = W.ctx, cols = ['#ffd23f', '#ff6fa8', '#ffb21f', '#7fd3ff'];
      for (const [x0, x1, y0, sag] of [[25.5, 31.5, 13.7, 8], [25.5, 31.5, 18.2, 6]]) { g.strokeStyle = '#3b2316'; g.lineWidth = 1; g.beginPath();
        for (let i = 0; i <= 12; i++) { const u = i / 12, x = (x0 + (x1 - x0) * u) * T, y = y0 * T + Math.sin(u * Math.PI) * sag; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
        for (let i = 1; i < 12; i++) { const u = i / 12, x = Math.round((x0 + (x1 - x0) * u) * T), y = Math.round(y0 * T + Math.sin(u * Math.PI) * sag);
          if (night) { g.globalAlpha = .35; g.fillStyle = cols[i % 4]; g.beginPath(); g.arc(x, y + 2, 5, 0, 7); g.fill(); g.globalAlpha = 1; }
          g.fillStyle = '#3b2316'; g.fillRect(x - 2, y, 4, 4); g.fillStyle = cols[i % 4]; g.fillRect(x - 1, y + 1, 2, 2); } } } });
    // after the event: the krathongs caught at the end of the stream, and the plaque in the park
    if (loyPhase() === 'clean') { const left = loyLeft(), n = Math.min(9, left.length);
      for (let i = 0; i < n; i++) { const k = loyAllK[left[i]], h = hashS(left[i]), x = (71.9 + (h % 23) / 10) * T, y = (18.15 + ((h >> 5) % 13) / 10) * T;
        out.push({ y: y + 2, d: () => drawKr(W.ctx, { ...k, id: left[i], q: 1 }, x, y, .9, false, 0, false) }); }
      if (n) hits.push({ l: 71.5 * T, t: 17.6 * T, w: 3.5 * T, h: 2.2 * T, hit: CLEANC }); }
    if (post) { const x = PLAQUE[0] * T + 8, y = PLAQUE[1] * T + 15;
      out.push({ y, d: () => { const g = W.ctx; g.fillStyle = '#3b2316'; g.fillRect(x - 2, y - 12, 4, 12); g.fillRect(x - 11, y - 24, 22, 14); g.fillStyle = '#c4864f'; g.fillRect(x - 10, y - 23, 20, 12);
        g.fillStyle = '#ff9cc0'; g.fillRect(x - 3, y - 21, 6, 3); g.fillStyle = '#5fae4a'; g.fillRect(x - 5, y - 18, 10, 2); g.fillStyle = '#8a5a36'; g.fillRect(x - 7, y - 15, 14, 1); g.fillRect(x - 6, y - 13, 12, 1); } });
      hits.push({ l: x - 12, t: y - 26, w: 24, h: 28, hit: PLAQUEC }); } }
  // fireworks over the east pond at village night, once the office goal is reached (from 24 Nov), in overlay px
  function loyFire(g) { const t = srvNow() / 1000, S1 = S(), cx = sx(65 * T), cy = sy(16.5 * T), cols = ['#ffd23f', '#ff6fa8', '#7fd3ff', '#9cff8a', '#ffb21f'];
    for (let j = 0; j < 3; j++) { const n = Math.floor(t / 1.3) - j, u = (t / 1.3 - Math.floor(t / 1.3) + j) / 2; if (u > 1) continue; const r1 = hashS('fw' + n);
      const x0 = cx + ((r1 % 9) - 4) * 16 * S1, y0 = cy - ((r1 >> 4) % 5) * 9 * S1, c = cols[r1 % cols.length]; g.globalAlpha = Math.max(0, 1 - u); g.fillStyle = c;
      for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, rr = (6 + 36 * Math.sqrt(u)) * S1; g.fillRect(x0 + Math.cos(a) * rr - S1, y0 + Math.sin(a) * rr + u * u * 14 * S1 - S1, 2 * S1, 2 * S1); } }
    g.globalAlpha = 1; }
  // the 100 goal: on Friday night everyone's names rise from the pond like lanterns, a few at a time, in overlay px
  function loySky(g) { const ns = (loyNames || []).map(r => r.n).filter(Boolean); if (!ns.length) return; const t = srvNow() / 1000, S1 = S(), cx = sx(65.5 * T), cy = sy(18 * T), per = 16, slots = Math.min(10, ns.length);
    g.save(); g.textAlign = 'center'; g.font = `600 ${Math.round(5.5 * S1)}px "IBM Plex Sans Thai",Tahoma,sans-serif`;
    for (let i = 0; i < slots; i++) { const run = Math.floor(t / per + i / slots), u = t / per + i / slots - run, nm = ns[(run * slots + i) % ns.length], h = hashS(nm + run);
      const x = cx + (((h % 13) - 6) * 7 + Math.sin(t / 2 + i) * 3) * S1, y = cy - u * 70 * S1; g.globalAlpha = u < .15 ? u / .15 : u > .8 ? (1 - u) / .2 : 1;
      g.fillStyle = '#ffcf6a'; g.fillRect(x - 2 * S1, y + 2 * S1, 4 * S1, 5 * S1); g.fillStyle = '#fff8e0'; g.fillText(nm, x, y); }
    g.restore(); }
  // ---- เทศกาลปลายปี (festival.js, 13 Dec – 1 Jan): the office tree in the plaza and fireworks anyone can launch ----
  // The tree fund: people put coins into the tree. Each tier needs coins AND different people, so one rich player can't
  // finish it alone (_test/references-festival.md). Tiers: lights · snow · star on top · fireworks over the plaza every village night.
  // Fireworks: 🪙 FW_PRICE a launch (a coin sink for rich players), FW_CAP a day, everyone in the village sees them.
  const FEST_TIERS = [[50000, 4, 'ไฟประดับทั้งต้น'], [100000, 7, 'หิมะบนกิ่ง'], [150000, 10, 'ดาวทองบนยอด'], [200000, 12, 'ดอกไม้ไฟทุกค่ำ']];
  const FEST_GIVE = [500, 1000, 5000], FW_PRICE = 1000, FW_CAP = 20, FW_LIFE = 3400, FEST_AT = [28, 19], FESTC = { festX: 'tree' }, FWC = { festX: 'fw' };
  const FW_COL = [['ทอง', 'o', 'y', 'u'], ['แดง', 'R', 'r', 'f'], ['ฟ้า', 'C', 'c', 'i'], ['ชมพู', 'P', 'p', 'q']];   // SX_PAL letters dark · mid · light
  const festOn = () => typeof Fest !== 'undefined' && Fest.on();
  let festBy = {}, festFw = {}, festW = false, festBusy = false, festAmt = 1000, fwC = 0;
  const festSum = () => Object.values(festBy).reduce((a, r) => a + (r && r.c | 0), 0), festPpl = () => Object.keys(festBy).length;
  const festStage = (s = festSum(), pp = festPpl()) => { let n = 0; for (const [c, p] of FEST_TIERS) { if (s >= c && pp >= p) n++; else break; } return n; };
  function festEnsure(M) { if (festW || !festOn() || !M || !M.watchFestFund) return; festW = true;
    M.watchFestFund(v => { festBy = v || {}; Fest.setStage(Math.min(3, festStage())); if (cardL && cardL.festX) renderCard(); });
    M.watchFireworks(v => { festFw = Object.fromEntries(Object.entries(v || {}).map(([id, f]) => [id, { ...f, id }])); }); }
  const fwToday = () => { const p = Prog.get(), d = bkkDay(); return p.fw && p.fw.d === d ? p.fw.n | 0 : 0; };
  const festBar = (v, max) => `<div style="height:12px;border:2px solid currentColor;border-radius:8px;background:#fff;overflow:hidden;margin:3px 0 6px"><i style="display:block;height:100%;width:${Math.min(100, Math.round(v / max * 100))}%;background:#3f9e5a"></i></div>`;
  function festCard(c) {
    const coins = Prog.get().coins | 0;
    if (c.festX === 'tree') { const s = festSum(), pp = festPpl(), st = festStage(s, pp), nx = FEST_TIERS[st], mine = (festBy[myKey()] || {}).c | 0;
      let h = `<h4>🎄 ต้นไม้ออฟฟิศ</h4><p class="muted">ช่วยกันใส่เหรียญ ต้นไม้กลางหมู่บ้านจะสวยขึ้นทีละขั้น · ทุกขั้นต้องมีทั้งเหรียญและจำนวนคนช่วย</p>`;
      if (nx) h += `<p style="margin:6px 0 0"><b>ขั้นต่อไป: ${nx[2]}</b></p><small>🪙 ${fmtN(s)} / ${fmtN(nx[0])}</small>${festBar(s, nx[0])}<small>👥 ${pp} / ${nx[1]} คน</small>${festBar(pp, nx[1])}`;
      else h += `<p><b>ครบทุกขั้นแล้ว 🎉</b> ดอกไม้ไฟขึ้นเหนือสวนกลางทุกค่ำจนจบเทศกาล</p>`;
      h += `<ul style="list-style:none;padding:0;margin:4px 0">${FEST_TIERS.map(([cc, p, nm], i) => `<li>${i < st ? '✅' : '⬜'} ${nm} <small class="muted">· 🪙 ${fmtN(cc)} + ${p} คน</small></li>`).join('')}</ul>`;
      if (!festOn()) return h + '<p>เทศกาลจบแล้ว ขอบคุณทุกคนที่ช่วยกัน</p>';
      h += `<div class="vil-loy-sty" role="group" aria-label="จำนวนเหรียญ">${FEST_GIVE.map(a => `<button class="btn sm" type="button" data-a="festAmt" data-i="${a}" aria-pressed="${a === festAmt}">🪙 ${fmtN(a)}</button>`).join('')}</div>`;
      h += `<button class="btn primary" type="button" data-a="festGive"${festBusy || coins < festAmt ? ' disabled' : ''}>ใส่เหรียญ ${fmtN(festAmt)} ให้ต้นไม้</button>${coins < festAmt ? `<p class="vil-need">ขาดอีก ${fmtN(festAmt - coins)}</p>` : ''}`;
      h += `<p class="muted">${mine ? `คุณช่วยแล้ว 🪙 ${fmtN(mine)} · ` : ''}<button class="btn sm" type="button" data-a="festToFw">🎆 จุดพลุ</button></p>`;
      const top = Object.values(festBy).filter(r => r && r.n).sort((a, b) => (b.c | 0) - (a.c | 0));
      if (top.length) h += `<p class="vil-loy-h">ผู้ช่วย ${top.length} คน</p><p class="vil-loy-names">${top.map(r => escH(r.n)).join(' · ')}</p>`;
      return h; }
    if (c.festX === 'fw') { const n = fwToday();
      let h = `<h4>🎆 จุดพลุ</h4><p class="muted">ยิงขึ้นจากสวนกลาง ทุกคนในหมู่บ้านเห็นพร้อมกัน สวยที่สุดตอนกลางคืน · ลูกละ ${fmtN(FW_PRICE)} เหรียญ</p>`;
      h += `<div class="vil-loy-sty" role="group" aria-label="สีพลุ">${FW_COL.map((c1, i) => `<button class="btn sm" type="button" data-a="festFwC" data-i="${i}" aria-pressed="${i === fwC}">${c1[0]}</button>`).join('')}</div>`;
      if (!festOn()) h += '<p>เทศกาลจบแล้ว</p>';
      else if (n >= FW_CAP) h += `<p>วันนี้จุดครบ ${FW_CAP} ลูกแล้ว</p>`;
      else h += `<button class="btn primary" type="button" data-a="festFw"${festBusy || coins < FW_PRICE ? ' disabled' : ''}>จุดพลุ · 🪙 ${fmtN(FW_PRICE)}</button>${coins < FW_PRICE ? `<p class="vil-need">ขาดอีก ${fmtN(FW_PRICE - coins)}</p>` : `<p class="muted">วันนี้จุดได้อีก ${FW_CAP - n} ลูก</p>`}`;
      return h + `<p class="muted"><button class="btn sm" type="button" data-a="festToTree">🎄 ต้นไม้ออฟฟิศ</button></p>`; }
    if (c.festX === 'fwOne') { const f = festFw[c.id]; return f ? `<h4>🎆 พลุของ${escH(f.n)}</h4><p class="muted">จุดจากสวนกลาง</p>` : ''; }
    return ''; }
  function festOpen(g) { if (g.festX === 'tree' || g.festX === 'fw') goTo(FEST_AT); openCard(g); }
  async function festGive() { const nm = loyNm(); if (!nm) return toast('ตั้งชื่อก่อนนะ'); if (!O || !O.giveFest) return toast('ยังต่อออนไลน์ไม่ได้');
    const a = festAmt; if ((Prog.get().coins | 0) < a) return toast(`เหรียญไม่พอ (ต้องใช้ 🪙 ${fmtN(a)})`);
    const st0 = festStage(), first = !(festBy[myKey()] || {}).c; festBusy = true; renderCard();
    try { const row = await O.giveFest(nm, a); if (!row) throw new Error('not saved');
      const q = Prog.get(); q.coins -= a; Prog.put(q); if (typeof Stats !== 'undefined') Stats.econ('out_fest', a); renderBar();
      const had = (festBy[myKey()] || {}).c | 0; festBy[myKey()] = { n: nm, c: Math.max(had, (row && row.c) | 0) };   // the saved row; the watcher may already have it, so never add twice const st1 = festStage(); Fest.setStage(Math.min(3, st1));
      toast(`ใส่เหรียญให้ต้นไม้แล้ว −${fmtN(a)} 🪙`);
      if (st1 > st0) feed(`🎄 ต้นไม้ออฟฟิศถึงขั้น "${FEST_TIERS[st1 - 1][2]}" แล้ว ขอบคุณ ${nm} และทุกคน`); else if (first) feed(`🎄 ${nm} ช่วยใส่เหรียญให้ต้นไม้ออฟฟิศ`); }
    catch (e) { toast('ใส่ไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    finally { festBusy = false; if (cardL && cardL.festX) renderCard(); } }
  async function festFire() { const nm = loyNm(); if (!nm) return toast('ตั้งชื่อก่อนนะ'); if (!O || !O.launchFirework) return toast('ยังต่อออนไลน์ไม่ได้');
    if (fwToday() >= FW_CAP) return toast(`วันนี้จุดครบ ${FW_CAP} ลูกแล้ว`); if ((Prog.get().coins | 0) < FW_PRICE) return toast(`เหรียญไม่พอ (ต้องใช้ 🪙 ${fmtN(FW_PRICE)})`);
    festBusy = true; renderCard();
    try { const id = await O.launchFirework(nm, fwC); if (!id) throw new Error('no id');
      const q = Prog.get(), d = bkkDay(); q.fw = q.fw && q.fw.d === d ? q.fw : { d, n: 0 }; const first = !q.fw.n; q.fw.n++; q.coins -= FW_PRICE; Prog.put(q);
      if (typeof Stats !== 'undefined') Stats.econ('out_firework', FW_PRICE); renderBar();
      festFw[id] = { id, n: nm, k: myKey(), c: fwC, t: srvNow() }; toast(`จุดพลุแล้ว −${fmtN(FW_PRICE)} 🪙`); if (first) feed(`🎆 ${nm} จุดพลุที่สวนกลาง`); }
    catch (e) { toast('จุดไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    finally { festBusy = false; if (cardL && cardL.festX) renderCard(); } }
  function festAct(a, b) {
    if (a === 'festAmt') { festAmt = +b.dataset.i || 1000; return renderCard(); }
    if (a === 'festGive') return festGive();
    if (a === 'festFwC') { fwC = +b.dataset.i || 0; return renderCard(); }
    if (a === 'festFw') return festFire();
    if (a === 'festToFw') return openCard(FWC);
    if (a === 'festToTree') return openCard(FESTC);
  }
  // one firework: a spark rises from the plaza for the first third, then bursts (FX_BURST frames, recoloured) and fades
  const fwArt = {};
  const fwImg = (f, c) => fwArt[f + ':' + c] ??= (() => { const [, d, m, l] = FW_COL[c] || FW_COL[0];
    return Fest.art(FX_BURST[f].map(r => r.replace(/[Rrfwu]/g, ch => ch === 'R' ? '1' : ch === 'r' ? '2' : ch === 'f' ? '3' : '4')), { 1: SX_PAL[d], 2: SX_PAL[m], 3: SX_PAL[l], 4: '#ffffff' }); })();
  function fwDraw(g, x0, y0, u, c, nm, S1, id) {   // u 0..1 through FW_LIFE; x0, y0 = burst centre in overlay px
    if (u < .32) { const v = u / .32, y = y0 + (1 - v) * 70 * S1; g.fillStyle = '#fff3a0'; g.fillRect(x0 - S1, y - S1, 2 * S1, 3 * S1); g.globalAlpha = .5; g.fillStyle = '#ffb21f'; g.fillRect(x0 - .5 * S1, y + 2 * S1, S1, 4 * S1); g.globalAlpha = 1; return; }
    const v = (u - .32) / .68, f = Math.min(3, Math.floor(v * 4.5)), im = fwImg(f, c), k = S1 * (2.6 + v * 1.2);
    g.globalAlpha = v > .7 ? Math.max(0, (1 - v) / .3) : 1; g.drawImage(im, x0 - im.width * k / 2, y0 - im.height * k / 2 + v * v * 8 * S1, im.width * k, im.height * k);
    if (nm && v < .8) { g.font = `600 ${Math.round(5 * S1)}px "IBM Plex Sans Thai",Tahoma,sans-serif`; g.textAlign = 'center'; g.fillStyle = '#fff8e0'; g.fillText(nm, x0, y0 + 14 * S1); }
    g.globalAlpha = 1; if (id) hits.push({ l: x0 - 10 * S1, t: y0 - 10 * S1, w: 20 * S1, h: 20 * S1, hit: { festX: 'fwOne', id } }); }
  function festOverlay() {
    const now = srvNow(), S1 = S(), cx = 28.5 * T, top = 11 * T, fy = y => Math.max(70 * dpr + 10 * S1, sy(y));   // just above the tree, never above the screen
    for (const f of Object.values(festFw)) { const u = (now - (f.t || now)) / FW_LIFE; if (u < -.02 || u >= 1) continue; const h = hashS(f.id);
      fwDraw(ctx, sx(cx + ((h % 11) - 5) * 9), fy(top - ((h >> 4) % 5) * 6), Math.max(0, u), f.c | 0, f.n, S1, f.id); }
    if (festStage() >= 4 && loyNight()) { const t = now / 1000;   // the top tier: a show every village night
      for (let j = 0; j < 3; j++) { const n = Math.floor(t / 1.4) - j, u = (t / 1.4 - Math.floor(t / 1.4) + j) / 2.4; if (u > 1) continue; const r = hashS('fs' + n);
        fwDraw(ctx, sx(cx + ((r % 13) - 6) * 12), fy(top - 8 - ((r >> 4) % 6) * 7), u, r % 4, '', S1, ''); } }
    const st = festStage();
    pill(sx(cx + 3.4 * T), sy(14.2 * T), `🎄 ต้นไม้ออฟฟิศ · ${st < 4 ? `ขั้น ${st}/4` : 'ครบแล้ว'}`, { fs: 10, bg: '#e2f5e4', line: '#2f7a45', hit: FESTC });   // beside the tall tree, clear of its star
    pill(sx(26.2 * T), sy(18.6 * T), '🎆 จุดพลุ', { fs: 10, bg: '#fff1c4', hit: FWC }); }   // beside the path below the plaza, clear of where you stand
  // ---- ทำกระทง: the mini game at the table. Five layers slide over the water, each narrower and faster; tap to drop.
  // A layer whose middle lands past the edge of the one below falls in the water ("ตกน้ำ!") and you drop it again,
  // which eats the 25 s. Gusts of wind push the sliding layer; one surprise a game (a frog hops on and nudges the stack, or
  // a fish jumps); two dead-centre drops in a row make the gecko chirp. Last, a swinging match: tap to light the candle
  // (miss = no light at night). Accuracy = how close each layer sits to the middle of the one below; the average gives
  // the stars (90% 3, 70% 2, else 1). Playing is free; keeping the krathong costs LOY_PRICE.
  const KG_L = [['ฐานต้นกล้วย', 120, 16], ['กลีบใบตอง', 104, 12], ['ดาวเรือง', 84, 12], ['ดอกบัว', 56, 14], ['ธูปเทียน', 24, 22]], KG_A = 100, KG_T = 25, KG_W = 240, KG_H = 196, KG_B = 176;
  let kg = null;
  function kgOpen() { kgClose(); closeCard(); const el = document.createElement('div'); el.className = 'vil-kg'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'มินิเกมทำกระทง');
    const now = performance.now();
    kg = { el, i: 0, x: -KG_A, dir: 1, stack: [], t0: now, raf: 0, res: null, last: now, phase: 'stack', fall: null, fx: [], streak: 0, gecko: 0, lit: false,
      wind: { dir: 0, until: 0, next: now + 2500 + Math.random() * 2500 }, ev: { kind: Math.random() < .5 ? 'frog' : 'fish', at: 1 + Math.floor(Math.random() * 3), t: 0, dx: 0 }, mt: 0 };
    wrapEl.appendChild(el);
    el.addEventListener('pointerdown', e => { if (!kg || kg.res || e.target.closest('[data-k]')) return; e.preventDefault(); kgTap(); });
    el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b || !kg) return; const k = b.dataset.k;
      if (k === 'drop') return kgTap(); if (k === 'again') return kgOpen(); if (k === 'close') { kgClose(); return openCard(MAKEC); } if (k === 'take') return kgTake(); });
    el.tabIndex = -1; el.addEventListener('keydown', e => { if (kg && !kg.res && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); kgTap(); } if (e.key === 'Escape') { kgClose(); openCard(MAKEC); } });
    kgPlay(); kg.raf = requestAnimationFrame(kgLoop); el.focus(); }
  function kgClose() { if (!kg) return; cancelAnimationFrame(kg.raf); kg.el.remove(); kg = null; }
  function kgPlay() { kg.el.innerHTML = `<div class="vil-kg-in"><div class="vil-kg-top"><b>ทำกระทง</b><span class="vil-kg-time" aria-label="เวลาที่เหลือ">0:${KG_T}</span><button class="btn sm" type="button" data-k="close" aria-label="ปิด">✕</button></div>
      <ol class="vil-kg-steps">${KG_L.map(l => `<li>${l[0]}</li>`).join('')}</ol>
      <canvas width="${KG_W}" height="${KG_H}"></canvas><p class="vil-kg-fb" aria-live="polite">วาง 5 ชั้นให้ตรงกลางชั้นล่าง</p>
      <button class="btn primary vil-kg-go" type="button" data-k="drop">แตะเพื่อวาง</button><p class="muted vil-kg-note">แตะตรงไหนบนจอก็ได้ · เล่นฟรี จ่ายตอนรับกระทง</p></div>`;
    kg.cv = kg.el.querySelector('canvas'); kg.g = kg.cv.getContext('2d'); kgSteps(); }
  const kgSay = t => { const f = kg && kg.el.querySelector('.vil-kg-fb'); if (f) f.textContent = t; };
  function kgSteps() { kg.el.querySelectorAll('.vil-kg-steps li').forEach((li, j) => { const a = kg.stack[j]; li.className = j < kg.i ? 'done' : j === kg.i ? 'now' : ''; li.textContent = KG_L[j][0] + (a ? ` ${Math.round(a.acc * 100)}%` : ''); }); }
  const kgY = j => { let y = KG_B; for (let i = 0; i < j; i++) y -= KG_L[i][2] - (i === 3 ? 4 : 0); return y - KG_L[j][2]; };   // top of layer j on the stack
  function kgLoop(now) { if (!kg || kg.res) return; const dt = Math.min(.05, (now - kg.last) / 1000); kg.last = now; const left = KG_T - (now - kg.t0) / 1000;
    if (left <= 0) { if (kg.phase === 'candle') { kg.lit = false; kgSay('หมดเวลา เทียนไม่ติด'); return kgEnd(); } kgSay('หมดเวลา กระทงยังไม่เสร็จ'); return kgFail(); }
    const W8 = kg.wind; if (now > W8.next && kg.phase === 'stack') { W8.dir = Math.random() < .5 ? -1 : 1; W8.until = now + 1400; W8.next = now + 3500 + Math.random() * 2500; }
    if (kg.phase === 'stack' && !kg.fall) { const gust = now < W8.until ? W8.dir : 0, sp = (105 + kg.i * 38) * (gust ? Math.max(.45, 1 + .75 * gust * kg.dir) : 1);
      kg.x += kg.dir * sp * dt + gust * 26 * dt; if (kg.x > KG_A) { kg.x = KG_A; kg.dir = -1; } if (kg.x < -KG_A) { kg.x = -KG_A; kg.dir = 1; } }
    if (kg.fall) { const f = kg.fall; f.vy += 520 * dt; f.y += f.vy * dt; f.r += f.spin * dt; if (f.y > KG_B + 8) { kgSplash(f.x, KG_B + 10, 12, 1); kg.fall = null; } }
    if (kg.phase === 'candle') kg.mt += dt;
    kg.fx = kg.fx.filter(p => (p.t += dt) < p.life); for (const p of kg.fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; }
    const tm = kg.el.querySelector('.vil-kg-time'); if (tm) tm.textContent = `0:${String(Math.ceil(left)).padStart(2, '0')}`;
    kgDraw(now, left); kg.raf = requestAnimationFrame(kgLoop); }
  const kgSplash = (x, y, n, snd) => { for (let i = 0; i < n; i++) kg.fx.push({ x, y, vx: (Math.random() - .5) * 110, vy: -60 - Math.random() * 90, t: 0, life: .5 + Math.random() * .3 }); if (snd && typeof SFX !== 'undefined') try { (SFX.bad || SFX.tap || (() => {}))(); } catch (e) {} };
  function kgTap() { if (!kg || kg.res) return; if (kg.phase === 'candle') return kgLight(); if (kg.fall) return; const j = kg.i; if (j >= 5) return;
    const cx = KG_W / 2, x = cx + Math.round(kg.x), ref = j ? kg.stack[j - 1].x : cx, half = j ? KG_L[j - 1][1] / 2 : KG_A, off = x - ref;
    if (j && Math.abs(off) > half) { kg.fall = { j, x, y: 30, vy: 40, r: 0, spin: (off > 0 ? 1 : -1) * 4 }; kg.streak = 0; kgSay('ตกน้ำ! วางชั้นนี้ใหม่'); kg.x = kg.dir > 0 ? -KG_A : KG_A; return; }
    const acc = Math.max(0, 1 - Math.abs(off) / half); kg.stack.push({ x, acc }); kg.i++;
    kg.streak = acc >= .95 ? kg.streak + 1 : 0; if (kg.streak >= 2) { kg.gecko = performance.now(); kg.streak = 0; }
    kgSay(acc >= .95 ? 'ตรงเป๊ะ!' : `${KG_L[j][0]}: ตรง ${Math.round(acc * 100)}%`);
    if (typeof SFX !== 'undefined') try { (acc >= .9 ? SFX.good : SFX.tap || SFX.good)(); } catch (e) {}
    if (kg.i === kg.ev.at) { kg.ev.t = performance.now(); if (kg.ev.kind === 'frog') { const top = kg.stack[kg.stack.length - 1], d = Math.random() < .5 ? -6 : 6; top.x += d; kg.ev.dx = d; setTimeout(() => kgSay('กบกระโดดขึ้นมา! กระทงขยับนิดนึง'), 350); }
      else setTimeout(() => kgSay('ปลากระโดด! อย่าตกใจ'), 200); }
    kg.x = kg.i % 2 ? KG_A : -KG_A; kg.dir = kg.i % 2 ? -1 : 1; kgSteps();
    if (kg.i >= 5) { kg.phase = 'candle'; kg.mt = 0; const b = kg.el.querySelector('[data-k=drop]'); if (b) b.textContent = 'แตะเพื่อจุดเทียน'; setTimeout(() => kgSay('จุดเทียน: แตะตอนไม้ขีดอยู่ตรงไส้เทียน'), 500); } }
  // the match swings over the candle; its head is at the wick when the swing is near the middle
  const kgMatch = () => { const a = Math.sin(kg.mt * 3.1) * .95, cx = kg.stack[4].x, top = kgY(4); return { a, hx: cx + Math.sin(a) * 46, hy: top - 4 - Math.cos(a) * 6, px: cx, py: top - 52 }; };
  function kgLight() { const m = kgMatch(); kg.lit = Math.abs(m.hx - kg.stack[4].x) < 7; kgSay(kg.lit ? 'เทียนติดแล้ว!' : 'พลาด เทียนไม่ติด'); kgEnd(); }
  function kgEnd() { kg.phase = 'done'; kgDraw(performance.now(), 0); setTimeout(kgResult, 650); }
  function kgFail() { kg.res = { fail: 1 }; kg.el.innerHTML = `<div class="vil-kg-in"><div class="vil-kg-top"><b>หมดเวลา</b><button class="btn sm" type="button" data-k="close" aria-label="ปิด">✕</button></div>
      <p>กระทงยังไม่เสร็จ วางได้ ${kg.stack.length} จาก 5 ชั้น</p><p class="muted">เล่นใหม่ได้ฟรี ไม่เสียเหรียญ</p><button class="btn primary" type="button" data-k="again">เล่นใหม่</button></div>`; }
  function kgLayer(g, j, cx, y, al = 1) { const [, w, h] = KG_L[j], S1 = LOY_STY[loySty] || LOY_STY[0], x = Math.round(cx - w / 2), O1 = '#3b2316'; g.globalAlpha = al;
    if (j === 0) { g.fillStyle = O1; g.fillRect(x, y, w, h); g.fillStyle = '#e2c48f'; g.fillRect(x + 2, y + 2, w - 4, h - 4); g.fillStyle = '#c9a56a'; for (let i = 8; i < w - 4; i += 9) g.fillRect(x + i, y + 3, 2, h - 6); g.fillStyle = '#f3dfb4'; g.fillRect(x + 2, y + 2, w - 4, 2); }
    if (j === 1) { for (let i = 0; i < w; i += 13) { g.fillStyle = O1; g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + 6.5, y); g.lineTo(x + i + 13, y + h); g.fill(); g.fillStyle = S1[1]; g.beginPath(); g.moveTo(x + i + 2, y + h - 1); g.lineTo(x + i + 6.5, y + 3); g.lineTo(x + i + 11, y + h - 1); g.fill(); } }
    if (j === 2) { for (let i = 0; i < 7; i++) { const fx = x + 2 + i * (w - 14) / 6, dy = i % 2 ? 2 : 0; g.fillStyle = O1; g.fillRect(fx, y + dy, 10, 10); g.fillStyle = i % 2 ? '#ff9a1f' : '#ffc21f'; g.fillRect(fx + 2, y + 2 + dy, 6, 6); g.fillStyle = '#c96a00'; g.fillRect(fx + 4, y + 4 + dy, 2, 2); } }
    if (j === 3) { g.fillStyle = O1; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w / 2, y - 4); g.lineTo(x + w, y + h); g.fill(); g.fillStyle = S1[2][1]; g.beginPath(); g.moveTo(x + 3, y + h - 1); g.lineTo(x + w / 2, y - 1); g.lineTo(x + w - 3, y + h - 1); g.fill();
      g.fillStyle = S1[2][0]; for (const d of [-14, 0, 14]) g.fillRect(x + w / 2 + d - 2, y + 4 + Math.abs(d) / 3, 4, 6); }
    if (j === 4) { g.fillStyle = O1; g.fillRect(x + 8, y + 6, 8, h - 6); g.fillStyle = '#fff8e0'; g.fillRect(x + 10, y + 8, 4, h - 9); g.fillStyle = O1; g.fillRect(x + 11, y + 3, 2, 4);
      g.fillStyle = '#8a5a36'; g.fillRect(x + 1, y + 2, 2, h - 2); g.fillRect(x + w - 3, y + 2, 2, h - 2); g.fillStyle = '#d14d72'; g.fillRect(x, y, 4, 3); g.fillRect(x + w - 4, y, 4, 3); }
    g.globalAlpha = 1; }
  function kgDraw(now, left) { const g = kg.g, cx = KG_W / 2; g.imageSmoothingEnabled = false;
    const bob = kg.ev.t && now - kg.ev.t < 900 ? Math.sin((now - kg.ev.t) / 60) * 2 * (1 - (now - kg.ev.t) / 900) : 0;
    g.fillStyle = '#6fb4dc'; g.fillRect(0, 0, KG_W, KG_H); g.fillStyle = '#5aa0cb'; for (let y = 12; y < KG_H; y += 14) for (let x = ((y / 14) % 2) * 12 + (now / 90 % 24); x < KG_W + 24; x += 24) g.fillRect(x - 24, y, 10, 2);
    g.fillStyle = '#ffffff33'; g.fillRect(cx, 40, 1, KG_B - 40);
    g.fillStyle = '#3b2316'; g.fillRect(0, 0, KG_W, 5); g.fillStyle = left > 8 ? '#5fae4a' : '#d14d72'; g.fillRect(1, 1, Math.max(0, (KG_W - 2) * left / KG_T), 3);   // time left
    const W8 = kg.wind, gust = now < W8.until; g.fillStyle = gust ? '#fff' : '#ffffff88'; g.font = '600 10px "IBM Plex Sans Thai",Tahoma,sans-serif'; g.textAlign = 'right';
    g.fillText(gust ? (W8.dir > 0 ? 'ลมแรง →' : '← ลมแรง') : 'ลมสงบ', KG_W - 6, 18); g.textAlign = 'left';
    g.fillStyle = '#ffffff44'; g.fillRect(cx - 70, KG_B + 2, 140, 2);
    kg.stack.forEach((L, j) => kgLayer(g, j, L.x, kgY(j) + bob));
    if (kg.phase === 'stack' && !kg.fall && kg.i < 5) { const j = kg.i, y = 30 + (j === 4 ? 0 : 4); kgLayer(g, j, cx + kg.x, y); g.fillStyle = '#ffffff99'; g.fillRect(cx + kg.x - 1, y + KG_L[j][2] + 2, 2, Math.max(0, kgY(j) - y - KG_L[j][2] - 4)); }
    if (kg.fall) { const f = kg.fall; g.save(); g.translate(f.x, f.y + KG_L[f.j][2] / 2); g.rotate(f.r * .2); kgLayer(g, f.j, 0, -KG_L[f.j][2] / 2, Math.max(.2, 1 - (f.y - 30) / 220)); g.restore(); }
    // the surprise: a frog sits on the stack for a moment, or a fish leaps across
    if (kg.ev.t && now - kg.ev.t < 1600) { const u = (now - kg.ev.t) / 1600;
      if (kg.ev.kind === 'frog') { const top = kg.stack[kg.ev.at - 1], ty = kgY(kg.ev.at - 1) - 7, fx = u < .25 ? KG_W - 10 - (KG_W - 10 - top.x) * (u / .25) : u > .75 ? top.x - (u - .75) / .25 * 140 : top.x, fy = u < .25 || u > .75 ? ty - Math.sin(((u < .25 ? u : u - .75) / .25) * Math.PI) * 30 : ty;
        g.fillStyle = '#3b2316'; g.fillRect(fx - 7, fy - 1, 14, 9); g.fillStyle = '#6cc04a'; g.fillRect(fx - 6, fy, 12, 7); g.fillStyle = '#fff'; g.fillRect(fx - 5, fy - 3, 3, 3); g.fillRect(fx + 2, fy - 3, 3, 3); g.fillStyle = '#000'; g.fillRect(fx - 4, fy - 2, 1, 1); g.fillRect(fx + 3, fy - 2, 1, 1); }
      else { const fx = 20 + u * 200, fy = KG_B - Math.sin(u * Math.PI) * 110; g.fillStyle = '#3b2316'; g.fillRect(fx - 9, fy - 4, 18, 9); g.fillStyle = '#ff9a1f'; g.fillRect(fx - 8, fy - 3, 14, 7); g.fillRect(fx + 6, fy - 2, 4, 5); g.fillStyle = '#000'; g.fillRect(fx - 5, fy - 1, 2, 2);
        if (u > .95 || u < .05) kgSplash(fx, KG_B, 3); } }
    if (kg.gecko && now - kg.gecko < 1500) { const gx = 14, gy = 60; g.fillStyle = '#3b2316'; g.fillRect(gx - 2, gy - 3, 16, 6); g.fillStyle = '#b08a4f'; g.fillRect(gx - 1, gy - 2, 14, 4); g.fillRect(gx + 12, gy, 6, 2); g.fillStyle = '#000'; g.fillRect(gx + 1, gy - 1, 1, 1);
      g.fillStyle = '#fff'; g.fillRect(gx - 4, gy - 22, 40, 14); g.fillStyle = '#3b2316'; g.font = '700 10px "IBM Plex Sans Thai",Tahoma,sans-serif'; g.fillText('จุ๊ๆ', gx + 2, gy - 11); }
    if (kg.phase === 'candle' || (kg.phase === 'done' && kg.stack.length === 5)) { const c = kg.stack[4], top = kgY(4) + bob;
      if (kg.phase === 'candle') { const m = kgMatch(); g.strokeStyle = '#8a5a36'; g.lineWidth = 2; g.beginPath(); g.moveTo(m.px, m.py); g.lineTo(m.hx, m.hy - 2); g.stroke(); g.fillStyle = '#d14d72'; g.fillRect(m.hx - 2, m.hy - 4, 4, 4); g.fillStyle = '#ffcf6a'; g.fillRect(m.hx - 1, m.hy - 7, 2, 3); }
      if (kg.lit) { const fl = Math.floor(now / 120) % 2; g.fillStyle = '#ffcf6a55'; g.beginPath(); g.arc(c.x, top + 1, 14, 0, 7); g.fill(); g.fillStyle = '#ff9a1f'; g.fillRect(c.x - 2, top - 3 + fl, 4, 5); g.fillStyle = '#fff3a0'; g.fillRect(c.x - 1, top - 1 + fl, 2, 2); } }
    g.fillStyle = '#e8f6ff'; for (const p of kg.fx) { g.globalAlpha = 1 - p.t / p.life; g.fillRect(p.x, p.y, 3, 3); } g.globalAlpha = 1; }
  function kgResult() { if (!kg) return; const p = Math.round(kg.stack.reduce((a, b) => a + b.acc, 0) / 5 * 100), q = p >= 90 ? 3 : p >= 70 ? 2 : 1; kg.res = { q, p, u: kg.lit ? 0 : 1 };
    const today = dayOf(srvNow()), best = {}, mk = myKey();
    for (const k of Object.values(loyK)) { if (!k.q || dayOf(k.t) !== today || k.k === mk) continue; if (!best[k.k] || (k.p | 0) > best[k.k].p) best[k.k] = { n: k.n, p: k.p | 0 }; }
    const myBest = Math.max(p, ...Object.values(loyK).filter(k => k.q && k.k === mk && dayOf(k.t) === today).map(k => k.p | 0));
    const top = [...Object.values(best), { n: 'คุณ', p: myBest, me: 1 }].sort((a, b) => b.p - a.p).slice(0, 3);
    const tiers = [[1, 'กระทงธรรมดา'], [2, 'ดอกไม้เต็ม (ตรง 70% ขึ้นไป)'], [3, 'ขอบทอง เรืองแสงนานขึ้น · นับแสตมป์วันพฤหัส (ตรง 90% ขึ้นไป)']];
    const price = loyPrice(loySty), coins = Prog.get().coins | 0, full = loyBag().length >= LOY_BAG, can = coins >= price && !full;
    kg.el.innerHTML = `<div class="vil-kg-in"><div class="vil-kg-top"><b>กระทงของคุณเสร็จแล้ว</b><button class="btn sm" type="button" data-k="close" aria-label="ปิด">✕</button></div>
      <p>ความตรงเฉลี่ย ${p}% · <b>${q} ดาว</b> · ${kg.lit ? 'เทียนติด' : 'เทียนไม่ติด (ไม่มีไฟตอนกลางคืน)'}</p><div class="vil-kg-stars" aria-hidden="true">${[1, 2, 3].map(i => `<i class="${i <= q ? 'on' : ''}"></i>`).join('')}</div>
      <canvas class="vil-kg-prev" width="64" height="54"></canvas>
      <div class="vil-loy-st">${tiers.map(([s1, t1]) => `<b class="vil-loy-n${s1 === q ? ' on' : ''}">${s1} ดาว</b><span${s1 === q ? '' : ' class="muted"'}>${t1}</span><span>${s1 === q ? 'ใบนี้' : ''}</span>`).join('')}</div>
      <p class="vil-loy-h">สวยที่สุดวันนี้</p><div class="vil-loy-st">${top.map((r, i) => `<b class="vil-loy-n">${i + 1}</b><span>${r.me ? '<b>คุณ</b>' : escH(r.n)}</span><span>${r.p}%</span>`).join('')}</div>
      <button class="btn primary" type="button" data-k="take"${can ? '' : ' disabled'}>รับกระทง${loySty === 3 ? 'ทอง' : 'ใบนี้'} · 🪙 ${fmtN(price)}</button>${full ? `<p class="vil-need">กระเป๋าใส่กระทงได้ ${LOY_BAG} ใบ ไปลอยก่อนนะ</p>` : coins < price ? `<p class="vil-need">เหรียญไม่พอ ขาดอีก ${fmtN(price - coins)}</p>` : ''}
      <button class="btn" type="button" data-k="again">เล่นใหม่ (ไม่เสียเหรียญ)</button></div>`;
    const c = kg.el.querySelector('.vil-kg-prev'), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.scale(3, 3); drawKr(g, { id: 'prev', s: loySty, q, u: kg.lit ? 0 : 1 }, 10.7, 12, 1, true); }
  // keep it: pay, into the bag, then off to the pier with the float card open
  function kgTake() { if (!kg || !kg.res || kg.res.fail) return; const p = Prog.get(), bag = loyBag();
    const price = loyPrice(loySty); if (bag.length >= LOY_BAG) return toast(`กระเป๋าใส่กระทงได้ ${LOY_BAG} ใบ ไปลอยก่อนนะ`); if ((p.coins | 0) < price) return toast(`เหรียญไม่พอ (ต้องใช้ 🪙 ${fmtN(price)})`);
    p.coins -= price; p.loyBag = [...bag, { s: loySty, q: kg.res.q, p: kg.res.p, u: kg.res.u, t: Date.now() }]; Prog.put(p); if (typeof Stats !== 'undefined') Stats.econ(loySty === 3 ? 'out_loygold' : 'out_loy', price);
    loySel = p.loyBag.length - 1; const q = kg.res.q; kgClose(); renderBar(); toast(`ได้กระทง${LOY_STY[loySty][0]} ${q} ดาว −${fmtN(price)} 🪙 · เดินไปลอยที่ปลายสะพาน`); loyOpen(); }
  function openCard(L) { if (W) W.closeCard(); if (cardL !== L) moveArm = 0; cardL = L; renderCard(); }
  function closeCard() { cardL = null; if (cardEl) cardEl.hidden = true; }
  function renderCard() {
    if (!cardEl) return; if (!cardL) { cardEl.hidden = true; return; }
    if (cardL === PETC) { const f = document.activeElement; if (f && f.id === 'vilPetName' && cardEl.contains(f)) return; return petCard(); }   // never wipe a name being typed
    const X = `<button class="x" type="button" data-a="close" aria-label="ปิด">✕</button>`;
    if (cardL === BOARDC) { cardEl.innerHTML = X + boardCard(); cardEl.hidden = false; return; }
    if (cardL === ARCC) { cardEl.innerHTML = X + arcListCard(); cardEl.hidden = false; return; }
    if (cardL === LOYC) { if (loyTyping()) return; cardEl.innerHTML = X + loyCard(); cardEl.hidden = false; return; }
    if (cardL.fx) { const h = typeof Forest !== 'undefined' ? Forest.card(cardL) : ''; if (!h) return closeCard(); cardEl.innerHTML = X + h; cardEl.hidden = false; return; }   // 🌲 forest.js
    if (cardL.festX) { const h = festCard(cardL); if (!h) return closeCard(); cardEl.innerHTML = X + h; cardEl.hidden = false; return; }   // 🎄 festival
    if (cardL.loyX) { const h = loyXCard(cardL); if (!h) return closeCard(); cardEl.innerHTML = X + h; cardEl.hidden = false; return; }
    if (cardL.loyK) { const k = loyK[cardL.loyK]; if (!k) return closeCard(); cardEl.innerHTML = X + loyKCard(k); cardEl.hidden = false; return; }
    if (cardL.npc != null) { cardEl.innerHTML = X + npcCard(cardL.npc); cardEl.hidden = false; return; }
    const L = cardL, mk = myKey(), mine = L.stage && L.k === mk, mL = myLot(), dis = busy ? ' disabled' : '';
    let h = X;
    if (!L.stage) {
      const lk = lock(), s = STAGES[0], miss = missing(s);
      h += `<h4>🪧 แปลง ${L.id} · ${L.lane}</h4><p class="muted">ที่ดินว่าง · จองแล้วฟาร์มย้ายมาข้างที่ดินทันที · บ้านหลังแรกย้ายเข้าได้เลย · ครบ 5 ขั้น 🪙 50,000 + 🧱 60 + 🥬 30</p>`;
      if (mL) h += `<p>คุณมีบ้านที่แปลง ${mL.id} แล้ว (1 คน 1 หลัง)</p>` + moveBox(mL, L);
      else if (!lk.ok) h += `<p>🔒 จองได้เมื่อมีห้อง ${UNLOCK_W} + Lv ${UNLOCK_LV}<br>ตอนนี้ ห้อง ${lk.w}/${UNLOCK_W} ${lk.w >= UNLOCK_W ? '✓' : ''} · Lv ${lk.lv}/${UNLOCK_LV} ${lk.lv >= UNLOCK_LV ? '✓' : ''}</p>`;
      else h += `<button class="btn primary" type="button" data-a="reserve"${miss.length || busy ? ' disabled' : ''}>🪧 จองที่ดินนี้ · ${costTxt(s)}</button>${miss.length ? `<p class="vil-need">ขาดอีก ${miss.join(' · ')}</p>` : ''}`;
    } else {
      const hp = helpers(L), nh = Object.keys(hp).length;
      const door = W && W.hasRoom(L.id), dl = mine ? 'เข้าบ้าน' : 'แวะเยี่ยมบ้าน';   // the door sits next to ✕ so the card stays as short as before
      if (door) h += `<button class="x" type="button" data-a="enter" style="right:44px" title="${dl}" aria-label="${dl}">🚪</button>`;
      h += `<h4${door ? ' style="margin-right:82px"' : ''}>${mine ? '⭐ บ้านคุณ' : `🏠 บ้าน${escH(L.n)}`} · แปลง ${L.id}</h4><p class="muted">${L.lane}${movedIn(L) ? ' · ย้ายเข้าแล้ว 🎉' : ''}${door ? ` · 🚪 ${dl}ได้` : ''}</p>`;
      h += STAGES.map((s, i) => { const k = i + 1, cur = k === L.stage, done = k < L.stage || (cur && !building(L));
        return `<div class="vil-stg${done ? ' done' : cur ? ' cur' : ''}"><span>${s[0]}</span><span>${s[1]}${cur && building(L) ? `<div class="vil-pb"><i style="width:${Math.round(pctOf(L) * 100)}%"></i></div><small>เหลือ ${leftTxt(L.end - srvNow())} · เพื่อนช่วยวันนี้ ${nh}/${HELP_CAP}</small>`
          : mine && !done ? `<br><small>${costTxt(s)}</small>` : ''}</span><span>${done ? '✔' : cur ? '⏳' : '🔒'}</span></div>`; }).join('');
      if (mine) {
        const s = STAGES[L.stage];
        if (building(L)) h += `<p class="muted">ไม่มีปุ่มเร่ง · ชวนเพื่อนมาแตะ "ช่วยสร้าง" ได้วันละ ${HELP_CAP} คน คนละ −${HELP_H} ชม.</p>`;
        else if (s) { const miss = missing(s); h += `<button class="btn primary" type="button" data-a="next"${miss.length || busy ? ' disabled' : ''}>${s[0]} เริ่ม${s[1]} · ${costTxt(s)}</button>${miss.length ? `<p class="vil-need">ขาดอีก ${miss.join(' · ')}${s[3] && have().bricks < s[3] ? '<br>🧱 เล่นมินิเกมไหนก็ได้ ได้อิฐเกมละ 1–3 ก้อน (วันละ 12) + เก็บบนถนนวันละ 3' : ''}${s[4] ? ' · ผักได้จากฟาร์ม' : ''}</p>` : ''}`; }
        h += `<p>🌱 ฟาร์มของคุณ ${Math.max(gSize(L), Farm.home ? Farm.home() : 0)} แปลง อยู่ข้างบ้านแล้ว</p><button class="btn${s && !building(L) ? '' : ' primary'}" type="button" data-a="garden">🌱 ไปที่สวน</button>`;
        if (movedIn(L)) h += decorBox(L);
        if (!building(L)) h += `<button class="btn" type="button" data-a="movehint"${busy ? ' disabled' : ''}>🚚 ย้ายบ้าน${moveInfo().n ? '' : ' · ครั้งแรกฟรี'}</button>`;
      } else if (movedIn(L) && !building(L)) {
        const fr = farms[L.k], gp = (fr && fr.plots || []).filter(x => x && x.c).length;
        const jl = jobsFor(L); if (jl.length) h += `<p class="muted">📦 รอของจากคุณ</p>${jl.map(J => jobRow(J, true)).join('')}`;
        h += `<p>🌱 สวนข้างบ้าน ${gSize(L)} แปลง${fr ? ` · ปลูกอยู่ ${gp}` : ''}</p><button class="btn${jl.length ? '' : ' primary'}" type="button" data-a="garden">🌱 ไปดูสวน · รดน้ำช่วย</button>`;
      } else if (building(L)) {
        const can = !hp[mk] && nh < HELP_CAP;
        h += `<button class="btn primary" type="button" data-a="help"${can && !busy ? '' : ' disabled'}>🔨 ช่วยสร้าง −${HELP_H} ชม. · +${HELP_PAY} 🪙</button>${hp[mk] ? '<p class="muted">วันนี้คุณช่วยบ้านนี้แล้ว ขอบคุณ 💛</p>' : nh >= HELP_CAP ? `<p class="muted">วันนี้มีคนช่วยครบ ${HELP_CAP} คนแล้ว</p>` : ''}`;
        h += `<button class="btn" type="button" data-a="garden">🌱 ดูสวน ${gSize(L)} แปลง · รดน้ำช่วย</button>`;
      } else h += `<button class="btn" type="button" data-a="garden">🌱 ดูสวน ${gSize(L)} แปลง · รดน้ำช่วย</button>`;
    }
    cardEl.innerHTML = h; cardEl.hidden = false;
  }
  function cardAct(a, b) {
    if (a === 'close') return closeCard();
    if (a.startsWith('loy')) return loyAct(a, b);
    if (a.startsWith('fest')) return festAct(a, b);
    if (a === 'fxPull') return;   // forest.js pulls on pointerdown (timing)
    if (a.startsWith('fx')) return typeof Forest !== 'undefined' && Forest.act(a, b);
    if (a === 'adopt') return adopt(); if (a === 'feed') return feedPet(b && b.dataset.k); if (a === 'rename') return renamePet(); if (a === 'coat') return dyePet(b && b.dataset.k); if (a === 'dye') return dyePet(b && b.dataset.k, true);
    if (a === 'coatx') { petPick = petTyPick = ''; return petCard(); }
    if (a === 'pty') { petTyPick = b.dataset.k; petPick = ''; if (!(petBook(Prog.get()))[petTyPick]) adoptPick.y = petTyPick; return petCard(); }
    if (a === 'swap') return swapPet(b && b.dataset.k);
    if (a === 'acoat') { adoptPick.c = b.dataset.k; return petCard(); } if (a === 'aty') { adoptPick.y = b.dataset.k; return petCard(); }
    if (a === 'deliver') return deliver(+(b && b.dataset.k));
    if (a === 'arcgo') { closeCard(); if (W) W.arcade.walk(b && b.dataset.k); return; }
    if (a === 'roof' || a === 'wall' || a === 'xtra') return decorate(cardL, { [a[0]]: b && b.dataset.k });
    if (a === 'goto') { const J = jobs().find(x => x.j === +(b && b.dataset.k)); if (!J) return;
      if (W && J.to.npc != null && W.NPCS[J.to.npc]) { const P = W.NPCS[J.to.npc].P; goTo(nearestWalk(Math.floor(P.px / T) + 1, Math.floor(P.py / T))); openCard(NPCC[J.to.npc]); return; }   // straight to the deliver button
      act(J.to.L || NPCC[J.to.npc]); return; }
    const L = cardL; if (!L) return;
    if (a === 'enter') { closeCard(); if (W) W.enterLot(L.id); return; }
    if (a === 'movehint') { closeCard(); return toast('🚚 แตะป้าย 🪧 ที่ดินว่างที่อยากย้ายไป แล้วกด "ย้ายบ้านมาที่นี่"'); }
    if (a === 'move') return moveHouse(L);
    if (a === 'reserve') reserve(L); else if (a === 'next') next(L); else if (a === 'help') help(L); else if (a === 'garden') openGarden(L);
  }

  /* ---------- drawing ---------- */
  const S = () => Z * dpr, sx = wx => (wx - cam.x) * S(), sy = wy => (wy - cam.y) * S();
  function resize() {
    if (!cv || !el) return; dpr = Math.min(2, window.devicePixelRatio || 1);
    // full-screen map: the page is locked in village view, so fill everything below the tabs and above the bar
    if (!el.hidden) wrapEl.style.height = Math.max(280, innerHeight - (wrapEl.getBoundingClientRect().top + scrollY) - barEl.offsetHeight - 22) + 'px';
    const r = wrapEl.getBoundingClientRect(); if (!r.width) return;
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); Z = r.width < 720 ? 1.5 : 2;
  }
  function camTarget() {
    const vw = cv.width / S(), vh = cv.height / S(), cl = (v, lo, hi) => hi < lo ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v));
    return { x: cl((me.x + .5) * T - vw / 2, 0, C * T - vw), y: cl((me.y + .5) * T - vh / 2, 0, R * T - vh) };
  }
  const icW = (o, fs) => o.ic && typeof Icon !== 'undefined' && Icon.ready() && Icon.has(o.ic) ? Math.round(fs * 1.5) + 3 * dpr : 0;   // pixel icon slot (forest signs)
  function pill(x, y, text, o = {}) {
    const fs = (o.fs || 12) * dpr; ctx.font = `600 ${fs}px "IBM Plex Sans Thai", sans-serif`;
    const ic = icW(o, fs), w = ctx.measureText(text).width + 14 * dpr + ic, h = fs + 9 * dpr, l = o.keep ? Math.max(6 * dpr, Math.min(cv.width - w - 6 * dpr, x - w / 2)) : x - w / 2, tp = y - h;   // keep: stay on screen (edge signs)
    ctx.fillStyle = o.bg || '#fff'; ctx.strokeStyle = o.line || '#3a2a20'; ctx.lineWidth = 2 * dpr;
    ctx.beginPath(); ctx.roundRect(l, tp, w, h, 7 * dpr); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2a20'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, l + (w + ic) / 2, tp + h / 2 + dpr);
    if (ic) Icon.draw(ctx, o.ic, l + 7 * dpr + (ic - 3 * dpr) / 2, tp + h / 2, ic - 3 * dpr);   // pixel icon before the text
    if (o.hit) hits.push({ l, t: tp, w, h, hit: o.hit }); return { l, t: tp, w, h };
  }
  function drawMe() {
    const who = typeof meWho === 'function' ? meWho() : 'adam', an = me.path.length ? 'run' : 'idle_anim', k = S() * .75;
    const px = sx((me.x + .5) * T), py = sy((me.y + 1) * T - 1);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(px, sy((me.y + 1) * T - 2), 6 * S(), 2.2 * S(), 0, 0, 7); ctx.fill();
    drawChar(ctx, who, an, me.dir, me.t + t, px, py, k);
    if (typeof drawAcc === 'function' && typeof Wardrobe !== 'undefined') for (const sl of ['f', 'h']) drawAcc(ctx, Wardrobe.eq(sl), who, an, me.dir, me.t + t, px, py, k);
    const nm = (typeof myName === 'function' && myName()) || 'คุณ';
    tags.push([px, py - 25 * S(), `⭐ ${nm}`, { fs: 11, bg: '#ffe0ea', line: '#d14d72' }]);
  }
  function drawOther(a) {
    const p = a.p, who = typeof MI_PEOPLE !== 'undefined' && MI_PEOPLE.includes(p.a) ? p.a : 'adam', an = a.path.length ? 'run' : 'idle_anim', k = W ? 1 : S() * .75;
    const px = sx((a.x + .5) * T), py = sy((a.y + 1) * T - 1);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(px, sy((a.y + 1) * T - 2), 6 * S(), 2.2 * S(), 0, 0, 7); ctx.fill();
    if (p.au && p.g === 'village') skAura(px, sy((a.y + 1) * T - 2), W ? 1 : S());
    if (p.up) skRing(px, sy((a.y + 1) * T - 2), p.up, W ? 1 : S());
    // 🛵 their ride (outdoors only, same as yours): ride behind, rider lifted + clipped at the seat, front of the ride on top
    const rd = W && W.drawRide && p.rd && p.g === 'village' && !W.sceneOf([Math.round(a.x), Math.round(a.y)]) ? p.rd : '', mv = !!a.path.length;
    a.sp = 3.2 * (rd ? W.rideMul(rd) : 1);
    const RP = rd && { px, py: py - 3, dir: a.dir }, side = a.dir === 'left' || a.dir === 'right', lift = rd ? 5 + (mv ? Math.round(Math.sin((a.t + t) * 18) * .6) : 0) : 0, an2 = rd ? 'idle_anim' : an;
    if (rd) { W.drawRide(ctx, RP, rd, true, p.rc); if (side) W.drawRide(ctx, RP, rd, false, p.rc); ctx.save(); ctx.beginPath(); ctx.rect(px - 10, py - lift - 34, 20, 28); ctx.clip(); }
    drawChar(ctx, who, an2, a.dir, a.t + t, px, py - lift, k);
    if (typeof drawAcc === 'function') for (const sl of ['f', 'h']) if (p[sl]) drawAcc(ctx, p[sl], who, an2, a.dir, a.t + t, px, py - lift, k);
    if (rd) { ctx.restore(); if (a.dir === 'down') W.drawRide(ctx, RP, rd, false, p.rc); }
    if (p.g !== 'village' && !a.path.length) a.dir = 'up';          // playing a machine in the arcade: face the screen
    if (p.tt && p.g === 'village') tags.push([px, py - (W ? 47 : 39 * S()), String(p.tt).slice(0, 24), { fs: 9, bg: p.au ? '#ffe08a' : '#fff8e6', line: '#c99a1a' }]);
    tags.push([px, py - (W ? 33 : 25 * S()), p.g !== 'village' ? `🎮 ${p.n || '?'} กำลังเล่น` : `🟢 ${p.n || '?'}${p.lv ? ` Lv${p.lv}` : ''}`, p.g !== 'village' ? { fs: 10, bg: '#fff3c4', line: '#c99a1a', hit: { person: p } } : { fs: 10, bg: '#e8ffe0', line: '#3a9b3a', hit: { person: p } }]);
  }
  function drawTags() {                           // lowest on screen last; nudge a tag up if it would cover one already drawn
    // the engine's DOM name tags (people) count as already drawn, so canvas pills step around them too
    const done = W && W.tagRects && ctx === ovx ? W.tagRects().map(r => [r[0] * dpr, r[1] * dpr, r[2] * dpr]) : []; tags.sort((a, b) => a[1] - b[1]);
    for (const [x0, y0, txt, o] of tags) { ctx.font = `600 ${o.fs * dpr}px "IBM Plex Sans Thai", sans-serif`; const w = ctx.measureText(txt).width + 16 * dpr + icW(o, o.fs * dpr), h = (o.fs + 9) * dpr; let y = y0;
      const x = Math.max(w / 2 + 2 * dpr, Math.min(ctx.canvas.width - w / 2 - 2 * dpr, x0));   // never half off the edge of the map
      for (let k = 0; k < 4; k++) { const hit = done.find(r => Math.abs(r[0] - x) < (r[2] + w) / 2 && Math.abs(r[1] - y) < h); if (!hit) break; y = hit[1] - h - 2 * dpr; }
      done.push([x, y, w]); pill(x, y, txt, o); }
    tags = [];
  }
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
    if (!world || !visible()) return; t += dt;
    if (cv.width !== Math.round(wrapEl.clientWidth * dpr)) resize();
    if ((bsT -= dt) < 0) { bsT = 2; const bs = LOTS.map(L => building(L) ? 1 : 0).join(''); if (bs !== bsSig) { const first = !bsSig; bsSig = bs; if (!first) { rebuild(); paintWorld(); syncHome(); renderCard(); renderBar(); } } }
    keyStep(dt); step(me, dt); for (const a of Object.values(others)) step(a, dt);
    const tg = camTarget(); cam.x += (tg.x - cam.x) * Math.min(1, dt * 8); cam.y += (tg.y - cam.y) * Math.min(1, dt * 8);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#5a9b3a'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(world, cam.x, cam.y, cv.width / S(), cv.height / S(), 0, 0, cv.width, cv.height);
    hits = [];
    pill(sx((TOWER.x + 4) * T), sy(TOWER.y * T) - 4 * dpr, '🏢 ตึกออฟฟิศ', { bg: '#e8f0ff', hit: 'tower' });
    const open = jobs().filter(J => !jobsDone().includes(J.j)), jobK = new Set(open.map(J => J.to.L ? 'L' + J.to.L.id : 'N' + J.to.npc));
    pill(sx((BOARD[0] + .5) * T), sy(BOARD[1] * T) - 2 * dpr, open.length ? `📌 งานส่งของ ${open.length}` : '📌 บอร์ด', { fs: 11, bg: open.length ? '#fff3c4' : '#fff', hit: 'board' });
    const onK = onlineKeys(), mk = myKey();
    for (const L of LOTS) {
      const x = sx((L.x + 2.5) * T), y = sy(L.y * T) - 4 * dpr;
      if (!L.stage) pill(x, y, `🪧 แปลง ${L.id} · 🪙 ${LOT_PRICE.toLocaleString('en-US')}`, { bg: '#fff8d6', hit: L });
      else { const b = building(L), pc = b ? ` ${Math.round(pctOf(L) * 100)}%` : '';
        if (L.k && L.k === mk) pill(x, y, `⭐ บ้านคุณ · ${STAGE_TH[L.stage]}${pc}`, { bg: '#ffe0ea', line: '#d14d72', hit: L });
        else pill(x, y, `${onK.has(L.k) ? '🟢 ' : ''}${L.n || '?'} · ${movedIn(L) && !b ? 'บ้าน' : STAGE_TH[L.stage] + pc}${b && !helpers(L)[mk] && Object.keys(helpers(L)).length < HELP_CAP ? ' · 🔨' : ''}${jobK.has('L' + L.id) ? ' · 📦' : ''}`, { bg: movedIn(L) && !b ? '#fff' : b ? '#ffd84d' : '#f3f3f3', hit: L }); }
    }
    // real crops in every garden (the farm is on the lot from จองที่ดิน)
    loadFarms(); ctx.imageSmoothingEnabled = false;
    if (typeof Farm !== 'undefined' && Farm.plotImg) { const now = Date.now(), ts = T * S();
      for (const L of LOTS) { if (!L.stage || !L.k) continue; const pls = gardenPlots(L), n = gSize(L);
        for (let i = 0; i < n; i++) { const im = Farm.plotImg(pls[i], now); if (!im) continue; const [cx, cy] = gCell(L, i), x0 = sx(cx * T), y0 = sy(cy * T);
          if (x0 < -ts || y0 < -ts || x0 > cv.width || y0 > cv.height) continue;
          const k = ts * .9 / Math.max(im.width, im.height); ctx.drawImage(im, Math.round(x0 + ts / 2 - im.width * k / 2), Math.round(y0 + ts * .95 - im.height * k), Math.round(im.width * k), Math.round(im.height * k)); } } }
    // bricks lying on the roads today
    const got = floorGot(), bob = Math.sin(t * 3);
    for (const f of floorSpots()) { if (got.includes(f.i)) continue;
      if (Math.abs(f.x - me.x) < .6 && Math.abs(f.y - me.y) < .6) { pickFloor(f); continue; }
      ctx.font = `${11 * S()}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(floorIcon(f), sx((f.x + .5) * T), sy((f.y + .5) * T) - bob * S()); }
    if (cardL && (cardTick += dt) > 1) { cardTick = 0; if (building(cardL)) renderCard(); }
    // pets: mine follows me (or naps at home); a coworker's follows them while fed; cats of people not here nap at their house
    const pt = myPet(), list = [...Object.values(others).map(a => ({ y: a.y, d: () => drawOther(a) })), { y: me.y, d: drawMe }], away = new Set();
    if (pt) { const fed = petFed(pt); follow(pm, me, fed, homeOf(myLot()), dt);
      if (fed !== pm.wasFed) { pm.wasFed = fed; renderBar(); send(true); if (cardL === PETC) renderCard(); }   // got hungry while you were here
      list.push({ y: pm.y - .01, d: () => drawCat(pm, pt.coat, (fed && pt.prem ? 1 : 0) | (loyCrown() ? 2 : 0), !fed && !pm.moving, [fed ? `${catIcon(pt.coat, pt.type)} ${pt.n}` : `💤 ${pt.n} หิวแล้ว`, fed ? '#fff3c4' : '#eee', 'pet'], pt.type) }); }
    for (const a of Object.values(others)) { const pe = a.p.pe; if (!Array.isArray(pe)) continue; const fed = !!pe[2];
      if (!fed) continue; away.add(a.p.k || key(a.p.n)); const c = a.cat || (a.cat = { x: 0, y: 0, face: 1, moving: false, init: false });
      follow(c, a, true, null, dt); list.push({ y: c.y - .01, d: () => drawCat(c, pe[0], pe[3] | 0, false, null, pe[4]) }); }
    for (const L of LOTS) { if (L.stage !== 5 || !L.pet || L.k === mk || away.has(L.k)) continue; const h = homeOf(L), c = L.cat || (L.cat = { x: h[0], y: h[1], face: -1, moving: false, init: true });
      list.push({ y: c.y - .01, d: () => drawCat(c, L.pet.c, false, true, null, L.pet.y) }); }
    for (const L of LOTS) { const o = L.stage === 5 && L.pet && Array.isArray(L.pet.o) ? L.pet.o : null; if (!o) continue; const h = homeOf(L); L.cats = L.cats || [];
      o.slice(0, 4).forEach((q, i) => { if (!Array.isArray(q)) return; const c = L.cats[i] || (L.cats[i] = { x: 0, y: 0, face: 1, moving: false }); c.x = h[0] - 2 - i; c.y = h[1];
        list.push({ y: c.y - .01, d: () => drawCat(c, q[1], false, true, null, q[0]) }); }); }
    NPCS.forEach((N, i) => list.push({ y: N.at[1], d: () => { const px = sx((N.at[0] + .5) * T), py = sy((N.at[1] + 1) * T - 1), k = S() * .75;
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(px, py - 1, 6 * S(), 2.2 * S(), 0, 0, 7); ctx.fill();
      drawChar(ctx, N.who, 'idle_anim', 'down', t + i, px, py, k);
      tags.push([px, py - 25 * S(), `${jobK.has('N' + i) ? '📦 ' : ''}${N.n}`, { fs: 10, bg: jobK.has('N' + i) ? '#fff3c4' : '#f3f3f3', hit: NPCC[i] }]); } }));
    // people front to back; names are collected and drawn last so nobody walking in front hides a name
    list.sort((a, b) => a.y - b.y).forEach(o => o.d());
    drawTags();
  }
  const visible = () => el && el.isConnected && !el.hidden && !document.getElementById('hub').hidden;

  /* ---------- input ---------- */
  function tap(e) {
    const b = cv.getBoundingClientRect(), px = (e.clientX - b.left) * dpr, py = (e.clientY - b.top) * dpr;
    const h = hits.slice().reverse().find(r => px >= r.l && px <= r.l + r.w && py >= r.t && py <= r.t + r.h);
    if (h) return act(h.hit);
    const wx = Math.floor((px / S() + cam.x) / T), wy = Math.floor((py / S() + cam.y) / T);
    const L = LOTS.find(L => wx >= L.x && wx <= L.x + (L.stage ? 10 : 3) && wy >= L.y && wy <= L.y + 3); if (L) return act(L);   // tapping a house or its garden
    goTo(nearestWalk(wx, wy));
  }
  function act(g) {
    if (g === 'tower') { goTo([TOWER.door[0], TOWER.door[1] + 1]); typeof Tower !== 'undefined' && Tower.setView('tower'); return; }
    if (g === 'pet') { petFx('love', 3); myPet() && typeof Skills !== 'undefined' && Skills.addN('pet', 3, 'pat', 10, 'pat'); openCard(PETC); return; }
    if (g && g.arc != null && W) { W.arcade.walk(g.arc || ''); return; }
    if (g && g.arank) { if (typeof showRanking === 'function') showRanking(); return; }
    if (g && g.alist && W) { W.arcade.to('alist', () => openCard(ARCC)); return; }
    if (g && g.gacha && W) { W.arcade.to('gacha', () => typeof Gacha !== 'undefined' && Gacha.open()); return; }
    if (g && g.party && W) { W.arcade.to('party', partyIn); return; }
    if (g === 'board') { goTo(nearestWalk(BOARD[0], BOARD[1] + 1)); openCard(BOARDC); return; }
    if (g === LOYC) return loyOpen();
    if (g && g.fx) return typeof Forest !== 'undefined' && Forest.tap(g);
    if (g && g.festX) return festOpen(g);
    if (g && g.loyX) return loyXOpen(g);
    if (g && g.loyK) { if (loyK[g.loyK]) openCard({ loyK: g.loyK }); return; }
    if (g && g.npc != null && W) { W.talk(g.npc); return; }
    if (g && g.npc != null) { const [nx, ny] = NPCS[g.npc].at; goTo(nearestWalk(nx + 1, ny)); openCard(NPCC[g.npc]); return; }
    if (g && g.person) { const p = g.person, a = others[p.id]; if (a) goTo(nearestWalk(Math.round(a.x) + 1, Math.round(a.y))); toast(`👋 ${p.n || '?'}${p.lv ? ` · Lv ${p.lv}` : ''} อยู่ในหมู่บ้าน`); return; }
    if (g && g.id) { goTo([g.front[0], g.front[1] + 1]); openCard(g); }
  }

  /* ---------- DOM ---------- */
  function setFull(on) {
    // the map always fills the window; ⛶ also hides the browser's own bars (Fullscreen API; iPhone Safari has none, so no button there)
    const d = document, de = d.documentElement, fs = !!(d.fullscreenElement || d.webkitFullscreenElement);
    on = on === undefined ? !fs : !!on;
    try { const r = on && !fs ? (de.requestFullscreen || de.webkitRequestFullscreen).call(de) : !on && fs ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : null; if (r && r.catch) r.catch(() => {}); } catch (e) { /* not allowed here */ }
  }
  // phones: a card is a bottom sheet; drag it down from its top to close
  function sheetSwipe(c, close) {
    let y0 = null, dy = 0;
    c.addEventListener('touchstart', e => { y0 = c.scrollTop <= 0 && e.touches.length === 1 && innerWidth < 720 ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
    c.addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy > 0) c.style.transform = `translateY(${dy}px)`; else { y0 = null; c.style.transform = ''; } }, { passive: true });
    c.addEventListener('touchend', () => { if (y0 != null && dy > 90) close(); c.style.transform = ''; y0 = null; });
  }
  function build() {
    el = document.createElement('section'); el.className = 'village'; el.id = 'village'; el.hidden = true;
    el.innerHTML = `<div class="vil-wrap"><canvas aria-label="แผนที่หมู่บ้าน"></canvas><div class="vil-card" role="dialog" aria-label="ที่ดินและบ้าน" hidden></div></div><div class="vil-bar"></div>`;
    cv = el.querySelector('canvas'); ctx = cv.getContext('2d'); wrapEl = el.querySelector('.vil-wrap'); barEl = el.querySelector('.vil-bar'); cardEl = el.querySelector('.vil-card');
    mmoEl = document.createElement('div'); mmoEl.className = 'vil-mmo'; wrapEl.append(mmoEl);
    navEl = document.createElement('div'); navEl.className = 'vil-nav'; wrapEl.append(navEl); navEl.addEventListener('click', navAct);
    wrapEl.append(barEl);   // the phone's เล่นเกม button floats over the map
    { const nv = document.querySelector('#hub .me-nav'); if (nv) new MutationObserver(() => renderNav()).observe(nv, { subtree: true, childList: true, attributes: true, characterData: true }); }
    document.addEventListener('click', e => { if (navOpen && e.target.isConnected && !e.target.closest('.vil-nav')) { navOpen = false; renderNav(); } });
    mmoEl.addEventListener('click', e => { const b = e.target.closest('[data-mmo]'); if (b && typeof Profile !== 'undefined') { Profile.open(b.dataset.mmo); return; } hudAct(e); });
    cardEl.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) cardAct(b.dataset.a, b); });
    cardEl.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'vilPetName') renamePet(); if (e.key === 'Enter' && e.target.id === 'vilLoyWish') loyStart(); });
    cardEl.addEventListener('input', e => { if (e.target.id === 'vilLoyWish') { loyW = e.target.value.slice(0, 40); const c = cardEl.querySelector('[data-loy-len]'); if (c) c.textContent = `${loyW.length}/40`; }
      if (e.target.id === 'vilLoyFq') { loyFq = e.target.value; const q = loyFq.trim().toLowerCase(); cardEl.querySelectorAll('[data-a=loyPick]').forEach(b => { b.hidden = !!q && !b.dataset.n.toLowerCase().includes(q); }); } });
    barEl.addEventListener('click', hudAct);
    sheetSwipe(cardEl, closeCard);
    cardEl.addEventListener('pointerdown', e => { if (typeof Forest !== 'undefined') Forest.press(e); });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => { mmoSig = ''; renderMMO(); resize(); requestAnimationFrame(resize); }));
    { const hd = document.querySelector('header.top'); if (hd) new MutationObserver(() => renderNav()).observe(hd, { subtree: true, childList: true, attributes: true, characterData: true }); }
    el.addEventListener('keydown', e => { if (e.key === 'Escape') closeCard(); });
    cv.addEventListener('click', tap);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => { held.length = 0; send(true); });
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey); window.addEventListener('blur', () => { held.length = 0; });
  }

  /* ---------- the cozy engine (village-world.js) ---------- */
  function relotW() { for (const L of LOTS) L.front = [L.x + 2, L.y + 3]; W.relots(); block = W.block; }
  const inScene = (x, y, sc) => W.sceneOf([Math.round(x), Math.round(y)]) === sc;
  function liveTick(dt) {
    if (!W) return; t += dt; const rt = performance.now(), every = (k, ms) => rt - (tickAt[k] || 0) >= ms && (tickAt[k] = rt);   // real-time timers: slow frames don't delay them
    if (every('bs', 1000)) { const bs = LOTS.map(L => building(L) ? 1 : 0).join(''); if (bs !== bsSig) { const first = !bsSig; bsSig = bs; if (!first) { relotW(); syncHome(); renderCard(); renderBar(); } } }
    if (loyGo) { if (Date.now() - loyGo > 60e3) { loyGo = 0; renderCard(); } else if (loyGoTo === 'pick' ? onCell(CLEAN_AT) : loyGoTo === 'make' ? onCell(MAKE_AT) : loyGoTo === 'lant' ? onCell(LANT_AT) : onPier()) { if (loyGoTo === 'pick') loyPickUp(); else if (loyGoTo === 'make') { loyGo = 0; kgOpen(); } else if (loyGoTo === 'lant') loyLantGo(); else loyFloat(); } }   // got there: float it / pick one up
    if (every('loy', 3000)) loyTick();
    for (const a of Object.values(others)) step(a, dt);
    if (every('send', 500)) send();
    if (every('pos', 3000)) savePos();
    if (every('hud', 1000)) W.hud();                 // the engine's coin line follows the arcade coins       // presence: the cell you walk to (keys: where you are), deduped
    loadFarms();
    if (typeof Forest !== 'undefined') Forest.tick(dt);
    if (!W.scene()) { const got = floorGot(); for (const f of floorSpots()) if (!got.includes(f.i) && Math.abs(f.x - me.x) < .6 && Math.abs(f.y - me.y) < .6) pickFloor(f); }
    if (cardL && every('card', 1000)) { const b = building(cardL); if (b || cardL._b) renderCard(); cardL._b = b; }   // once more when a build finishes
    const pt = myPet(); if (pt) { const fed = petFed(pt); follow(pm, me, fed, homeOf(myLot()), dt);
      if (fed !== pm.wasFed) { pm.wasFed = fed; renderBar(); send(true); if (cardL === PETC) renderCard(); } }
    for (const a of Object.values(others)) { const pe = a.p.pe; if (!Array.isArray(pe) || !pe[2]) continue; const c = a.cat || (a.cat = { x: 0, y: 0, face: 1, moving: false, init: false }); follow(c, a, true, null, dt); }
  }
  // drawn by the engine in world px, sorted with its own people and objects (S() = 1, no camera: the engine moved the canvas)
  function liveDraw(sc) {
    if (!W) return []; ctx = W.ctx; Z = 1; dpr = 1; cam = { x: 0, y: 0 }; tags = []; hits = [];
    const out = [], pt = myPet(), mk = myKey(), away = new Set();
    for (const a of Object.values(others)) if (inScene(a.x, a.y, sc)) out.push({ y: a.y * T + 12, d: () => drawOther(a) });
    if (pt && inScene(pm.x, pm.y, sc)) { const fed = petFed(pt);
      out.push({ y: pm.y * T + 11, d: () => drawCat(pm, pt.coat, (fed && pt.prem ? 1 : 0) | (loyCrown() ? 2 : 0), !fed && !pm.moving, [fed ? `${catIcon(pt.coat, pt.type)} ${pt.n}` : `💤 ${pt.n} หิวแล้ว`, fed ? '#fff3c4' : '#eee', 'pet'], pt.type) }); }
    for (const a of Object.values(others)) { const pe = a.p.pe; if (!Array.isArray(pe) || !pe[2] || !a.cat) continue; away.add(a.p.k || key(a.p.n));
      if (inScene(a.cat.x, a.cat.y, sc)) out.push({ y: a.cat.y * T + 11, d: () => drawCat(a.cat, pe[0], pe[3] | 0, false, null, pe[4]) }); }
    if (!sc) for (const L of LOTS) { if (L.stage !== 5 || !L.pet || L.k === mk || away.has(L.k)) continue; const h = homeOf(L), c = L.cat || (L.cat = { x: h[0], y: h[1], face: -1, moving: false, init: true });
      out.push({ y: c.y * T + 11, d: () => drawCat(c, L.pet.c, false, true, null, L.pet.y) }); }
    if (!sc) for (const L of LOTS) { const o = L.stage === 5 && L.pet && Array.isArray(L.pet.o) ? L.pet.o : null; if (!o) continue; const h = homeOf(L); L.cats = L.cats || [];
      o.slice(0, 4).forEach((q, i) => { if (!Array.isArray(q)) return; const c = L.cats[i] || (L.cats[i] = { x: 0, y: 0, face: 1, moving: false }); c.x = h[0] - 2 - i; c.y = h[1];
        out.push({ y: c.y * T + 11, d: () => drawCat(c, q[1], false, true, null, q[0]) }); }); }
    if (!sc && loyPhase() !== 'off') loyDraw(out);
    if (!sc) for (const L of LOTS) { const kq = L.kk | 0; if (!kq || !movedIn(L)) continue; const x = (L.x + 1) * T + 6, y = (L.y + 3) * T + 12;   // Loy Krathong keepsake by the front door
      out.push({ y, d: () => { const g = W.ctx; g.fillStyle = '#3b2316'; g.fillRect(x - 7, y - 3, 14, 4); g.fillStyle = '#8a5a36'; g.fillRect(x - 6, y - 2, 12, 2); drawKr(g, { id: 'kk' + L.id, s: 1, q: kq }, x, y - 6, 1, loyNight()); } }); }
    if (typeof Forest !== 'undefined') Forest.draw(out, sc);
    return out;
  }
  // after the engine drew the world: name tags, lot / tower / board pills and the road pickups on the overlay canvas (screen px × dpr)
  function liveOverlay(ox, oy, sc, scn) {
    if (!W) return; const wt = tags, wh = hits; dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(wrapEl.clientWidth * dpr), h = Math.round(wrapEl.clientHeight * dpr); if (ov.width !== w || ov.height !== h) { ov.width = w; ov.height = h; }
    ctx = ovx; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); ctx.imageSmoothingEnabled = false;
    Z = sc; cam = { x: ox, y: oy };                 // now sx / sy / S() map world px to overlay px
    hits = wh.map(r => ({ l: sx(r.l), t: sy(r.t), w: r.w * S(), h: r.h * S(), hit: r.hit })); tags = wt.map(([x, y, s, o]) => [sx(x), sy(y), s, o]);
    if (!scn) {
      pill(sx((TOWER.x + 4) * T), sy(TOWER.y * T) - 4 * dpr, '🏢 ตึกออฟฟิศ', { bg: '#e8f0ff', hit: 'tower' });
      const open = jobs().filter(J => !jobsDone().includes(J.j)), jobK = new Set(open.map(J => J.to.L ? 'L' + J.to.L.id : 'N' + J.to.npc));
      if (loyOn()) { if (loyCount() >= LOY_GOAL && (loyMode !== 'date' && loyTest || srvNow() >= LOY_FIRE) && loyNight()) loyFire(ctx);
        if (loyCount() >= LOY_LADDER[2][0] && (loyMode !== 'date' && loyTest || loyEvDay() === 4) && loyNight()) loySky(ctx);
        const nx = loyNext(); pill(sx(62 * T), sy(12 * T) - 16 * dpr, `🪷 ลอยกระทง · ${fmtN(loyCount())}${nx ? `/${nx[0]}` : ''}`, { bg: '#ffe0ea', line: '#d14d72', hit: LOYC });
        pill(sx(33.5 * T), sy(15 * T), '🪷 ลอยกระทงที่บึงหมู่บ้าน →', { fs: 10, bg: '#fff8d6', hit: LOYC });
        pill(sx(28.5 * T), sy(19.4 * T), 'ปล่อยโคมลอย', { fs: 10, bg: '#ffe9c4', hit: LANTC }); }
      if (loyOn() || DEV) loyLantDraw(ctx);
      if (festOn()) festOverlay();
      if (loyOn()) pill(sx(TABLE[0] * T + 8), sy(TABLE[1] * T - 6), 'ทำกระทง', { fs: 10, bg: '#fff8d6', hit: MAKEC });
      if (loyPhase() === 'clean' && loyAllK) { const n = loyLeft().length; if (n) pill(sx(71.5 * T), sy(16.6 * T), `เก็บกระทงหลังงาน · เหลือ ${fmtN(n)}`, { fs: 10, bg: '#fff8d6', hit: CLEANC }); }
      if (loyPost()) pill(sx(PLAQUE[0] * T + 8), sy(PLAQUE[1] * T - 12), 'ป้ายลอยกระทง 2569', { fs: 10, bg: '#ffe0ea', line: '#d14d72', hit: PLAQUEC });
      pill(sx((BOARD[0] + .5) * T), sy(BOARD[1] * T) - 14 * dpr, open.length ? `📌 งานส่งของ ${open.length}` : '📌 บอร์ด', { fs: 11, bg: open.length ? '#fff3c4' : '#fff', hit: 'board' });
      const onK = onlineKeys(), mk = myKey();
      for (const L of LOTS) { const x = sx((L.x + 2.5) * T), y = sy(W.lotTop(L.id)) - 2 * dpr;
        if (x < -200 || x > w + 200 || y < -40 || y > h + 60) continue;
        if (!L.stage) pill(x, y, `🪧 แปลง ${L.id} · 🪙 ${LOT_PRICE.toLocaleString('en-US')}`, { bg: '#fff8d6', hit: L });
        else { const b = building(L), pc = b ? ` ${Math.round(pctOf(L) * 100)}%` : '';
          if (L.k && L.k === mk) pill(x, y, `⭐ บ้านคุณ · ${STAGE_TH[L.stage]}${pc}`, { bg: '#ffe0ea', line: '#d14d72', hit: L });
          else pill(x, y, `${onK.has(L.k) ? '🟢 ' : ''}${L.n || '?'} · ${movedIn(L) && !b ? 'บ้าน' : STAGE_TH[L.stage] + pc}${b && !helpers(L)[mk] && Object.keys(helpers(L)).length < HELP_CAP ? ' · 🔨' : ''}${jobK.has('L' + L.id) ? ' · 📦' : ''}`, { bg: movedIn(L) && !b ? '#fff' : b ? '#ffd84d' : '#f3f3f3', hit: L }); } }
      const got = floorGot(), bob = Math.sin(t * 3);
      ctx.font = `${11 * S()}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const f of floorSpots()) if (!got.includes(f.i)) ctx.fillText(floorIcon(f), sx((f.x + .5) * T), sy((f.y + .5) * T) - bob * S());    }
    if (scn && scn.mach) {                         // the hall is the leaderboard: today's #1 on every machine, ⭐ = today's ×2 game
      const G = arcGames(), ft = typeof featuredId === 'function' ? featuredId() : '';
      const sc3 = sc >= 3;
      for (const M of scn.mach) { const g = G.find(x => x.id === M.id); if (!g) continue; arcRank(M.id);
        pill(sx((M.x + .5) * T), sy(M.y * T - 12), `${g.emoji} ${arcShort(g)}`,
          { fs: sc3 ? 11 : 9, bg: M.id === ft ? '#fff3c4' : '#fff', line: M.id === ft ? '#c99a1a' : '#3a2a20', hit: { arc: M.id } }); }
      tags.push([sx((scn.board[0] + .5) * T), sy(scn.board[1] * T - 12), '🏆 อันดับ', { fs: 10, bg: '#ffe0ea', hit: { arank: 1 } }]);   // tags: stacked, never on top of each other
      if (scn.alist) tags.push([sx((scn.alist[0] + .5) * T), sy(scn.alist[1] * T - 10), '📋 เกมทั้งหมด', { fs: 10, bg: '#fff3c4', line: '#c99a1a', hit: { alist: 1 } }]);
      if (scn.gacha) { const fr = typeof Gacha !== 'undefined' && Gacha.freeToday();
        tags.push([sx((scn.gacha[0] + .5) * T), sy(scn.gacha[1] * T - 14), fr ? '🎁 กาชาฟรี!' : '🎰 กาชา', { fs: 10, bg: fr ? '#fff3c4' : '#fff', line: fr ? '#c99a1a' : '#3a2a20', hit: { gacha: 1 } }]); }
      if (scn.party) { const n = partyN(), sc = typeof HubRoom !== 'undefined' && HubRoom.G ? HubRoom.G.sc : 'lobby', on = sc && sc !== 'lobby' && sc !== 'res';
        tags.push([sx((scn.party[0] + .5) * T), sy(scn.party[1] * T - 16), on ? '🎉 กำลังเล่น! เข้าเลย' : `🎉 ห้องปาร์ตี้${n ? ` · ${n} คน` : ''}`,
          { fs: 10, bg: on ? '#ffd84d' : '#ffe0ea', line: on ? '#c99a1a' : '#d14d72', hit: { party: 1 } }]); }
    }
    if (W.me && typeof Skills !== 'undefined') { const sk = Prog.get().sk || {}, fx = sx(W.me.px), fy = sy(W.me.py + 3), tt = Skills.title();
      if (sk.au) skAura(fx, fy, S()); if (sk.upT) skRing(fx, fy, sk.upT, S()); meAt = [fx / dpr, sy(W.me.py + 3 - 44) / dpr];
      if (tt) tags.push([fx, sy(W.me.py + 3 - 33), tt, { fs: 9, bg: sk.au ? '#ffe08a' : '#fff8e6', line: '#c99a1a' }]); }
    if (typeof Forest !== 'undefined') Forest.overlay({ pill, tag: (x, y, s, o) => tags.push([x, y, s, o]), sx, sy, S, ctx }, scn);   // 🌲 gate, finds, trees, fishing spots
    drawTags(); arcNear(scn); renderMMO();
  }
  const HOOKS = {
    lots: () => LOTS.map(L => { const o = { id: L.id, x: L.x, y: L.y, stage: L.stage, owner: L.n || '', rc: roofOf(L), wc: wallOf(L), xs: String(L.xs || ''), building: L.stage ? building(L) : false,
      gN: L.stage && L.k ? gSize(L) : 0, mine: !!(L.stage && L.k && L.k === myKey()), live: L, crop: 'bok' };
      Object.defineProperty(o, 'pct', { get: () => L.stage ? pctOf(L) : 1 }); return o; }),
    gCell: (L, i) => gCell(L, i),
    drawCrop(g, L, i, x, y) { if (!L.k || typeof Farm === 'undefined' || !Farm.plotImg) return; const im = Farm.plotImg(gardenPlots(L)[i], Date.now()); if (!im) return;
      const k = Math.min(1, T * .9 / Math.max(im.width, im.height)); g.drawImage(im, Math.round(x + T / 2 - im.width * k / 2), Math.round(y + T * .95 - im.height * k), Math.round(im.width * k), Math.round(im.height * k)); },
    name: () => (typeof myName === 'function' && myName()) || 'คุณ',
    coins: () => Prog.get().coins | 0,
    setCoins(v) { const p = Prog.get(); p.coins = Math.max(0, Math.round(v)); Prog.put(p); renderBar(); },
    rides: () => ({ ...((Prog.get().vil || {}).rides || {}) }),
    ridePaint(k, n) { if (typeof Stats !== 'undefined') Stats.econ('out_dye', n); },
    rideBought(k) { const p = Prog.get(); p.vil = p.vil || {}; p.vil.rides = { ...(p.vil.rides || {}), [k]: 1 }; Prog.put(p); if (typeof Stats !== 'undefined') Stats.econ('out_ride', 1); },
    day: () => bkkDay(), week: () => Math.floor((Date.now() + 7 * 3600e3) / (7 * 864e5)),
    drawMe(g, P, rd, lift) { const who = typeof meWho === 'function' ? meWho() : 'adam', an = P.moving && !rd ? 'run' : 'idle_anim', cx = Math.round(P.px), by = Math.round(P.py) + 3 - lift;
      g.save(); if (rd) { g.beginPath(); g.rect(cx - 10, by - 34, 20, 28); g.clip(); }
      drawChar(g, who, an, P.dir, P.t, cx, by, 1);
      if (typeof drawAcc === 'function' && typeof Wardrobe !== 'undefined') for (const sl of ['f', 'h']) drawAcc(g, Wardrobe.eq(sl), who, an, P.dir, P.t, cx, by, 1);
      g.restore(); },
    tick: liveTick, draw: liveDraw, overlay: liveOverlay,
    games: () => arcGames().map(g => ({ id: g.id, emoji: g.emoji, title: g.title, color: g.color })),
    featured: () => typeof featuredId === 'function' ? featuredId() : '',
    play: id => arcPlay(id), arcadeRank: () => act({ arank: 1 }), arcList: () => act({ alist: 1 }), gacha: () => typeof Gacha !== 'undefined' && Gacha.open(), party: () => partyIn(),
    forestGate() { if (typeof Forest !== 'undefined') Forest.tap({ fx: 'gate' }); },
    bagExtra() { return typeof Forest !== 'undefined' && Forest.bagStrip ? Forest.bagStrip() : ''; },   // forest finds shown in the 🎒 bag
    fxBag() { if (typeof Forest !== 'undefined') Forest.bag(); },
    forestSpot(id) { if (typeof Forest === 'undefined' || !Forest.fishOpen()) return false; Forest.tap({ fx: 'spot', id }); return true; },   // fishing spot tapped (locked = just walk)
    forestMine() { if (typeof Forest !== 'undefined') Forest.tap({ fx: 'proj' }); },
    forestTree(i) { if (typeof Forest !== 'undefined') Forest.tap({ fx: 'tree', i }); },   // a forest tree sprite tapped: same as its pill   // the gate arch / the forest's way out, tapped in the world
    tap(x, y) { const px = x * dpr, py = y * dpr, h = hits.slice().reverse().find(r => px >= r.l && px <= r.l + r.w && py >= r.t && py <= r.t + r.h); if (!h) return false; act(h.hit); return true; },
    visible: () => visible(), typing: e => typing(e),
    topInset() { const t = performance.now(); if (t - topIn.t > 500 || !topIn.v) { topIn.t = t; topIn.v = 0; if (mmoEl && wrapEl && visible()) { const c = mmoEl.querySelector('.vm-col'), w = wrapEl.getBoundingClientRect(), m = c && c.getBoundingClientRect(); if (m && m.width > w.width * .4) topIn.v = Math.max(0, Math.min(w.height * .35, m.bottom - w.top)); } } return topIn.v; },   // phones: the status panel spans the top
    lot: L => act(L), tower: () => act('tower'), board: () => act('board'),
    jobsFor: i => jobsFor({ npc: i }).length, jobs: i => openCard(NPCC[i]),
    home() { const L = myLot(); if (L) act(L); else toast('ยังไม่มีบ้าน · แตะป้าย 🪧 ที่ดินว่างเพื่อจอง'); },
    cardOpened() { if (cardL) closeCard(); },
    // community farm online (online.js rooms/_vil/cfarm + corder); the engine's bag / chest / hearts live in prog.vil.cozy
    farmKey: () => myKey(), farmOff: () => offset,
    farmLive(plots, order) { farmCbs = [plots, order]; hookFarm(); },
    farmTx: (id, fn) => O && O.txCPlot ? O.txCPlot(id, fn) : Promise.resolve({ committed: false }),
    orderTx: fn => O && O.txCOrder ? O.txCOrder(fn) : Promise.resolve({ committed: false }),
    cozy: () => (Prog.get().vil || {}).cozy || '',
    setCozy(v) { const p = Prog.get(); p.vil = p.vil || {}; p.vil.cozy = v; Prog.put(p); },
  };
  let farmCbs = null, farmOn = false;
  function hookFarm() { if (!O || !farmCbs || farmOn || !O.watchCFarm) return; farmOn = true; O.watchCFarm(farmCbs[0]); O.watchCOrder(farmCbs[1]); }
  const MOVED = { 5: [49, 20], 8: [49, 27] }, OLDXY = {};
  async function startWorld() {
    if (typeof VillageWorld === 'undefined') throw new Error('village-world.js missing');
    for (const L of LOTS) if (MOVED[L.id]) { OLDXY[L.id] = [L.x, L.y]; [L.x, L.y] = MOVED[L.id]; }
    worldEl = document.createElement('div'); worldEl.className = 'vil-world'; wrapEl.insertBefore(worldEl, cardEl);
    const w = await VillageWorld.start(worldEl, HOOKS), P = w.me;
    Object.defineProperties(me, {                    // the live code keeps reading me.x / me.y in cells; the engine owns the walker
      x: { get: () => (P.px - 8) / T, set: v => { P.px = v * T + 8; P.path = []; }, configurable: true },
      y: { get: () => (P.py - 12) / T, set: v => { P.py = v * T + 12; P.path = []; }, configurable: true },
      path: { get: () => P.path, set: v => { P.path = v; }, configurable: true },
      dir: { get: () => P.dir, set: v => { P.dir = v; }, configurable: true },
      sp: { get: () => P.speed / T, set() {}, configurable: true },
      t: { get: () => P.t, set() {}, configurable: true } });
    W = w; C = W.C; R = W.R; ov = W.ov; ovx = ov.getContext('2d'); cv.style.display = 'none';
    if (typeof Forest !== 'undefined') Forest.init({ W: () => W, O: () => O, me: () => me, cardL: () => cardL, cardEl: () => cardEl, open: L => openCard(L), close: () => closeCard(),
      rerender: f => { if (f()) renderCard(); }, toast: m => toast(m), feed: m => feed(m), myName: () => (typeof myName === 'function' && myName()) || '', myKey: () => myKey(), esc: escH, renderBar: () => renderBar() });
    relotW(); pm.init = false; floorDay = '';
    spawnSpot();
    for (const id of Object.keys(others)) delete others[id]; syncOthers(); send(true);
  }
  // 📍 come back where you left off (saved every few seconds); a first visit starts at your own front door
  const POSK = 'vilPos';
  function savePos() { if (!W || !W.pos) return; try { localStorage.setItem(POSK, JSON.stringify(W.pos())); } catch (e) { /* private window */ } }
  function spawnSpot() {
    if (!W.warp || /[?&]farm=1(?!\d)/.test(location.search)) return;
    let c = null; try { c = JSON.parse(localStorage.getItem(POSK) || 'null'); } catch (e) { c = null; }
    const ok = c => Array.isArray(c) && c.length === 2 && W.walkable(c[0], c[1]);
    if (!ok(c)) { const L = myLot(); c = L && ok(L.front) ? L.front : null; }
    if (c) W.warp(c);
  }
  addEventListener('pagehide', savePos);
  document.addEventListener('visibilitychange', () => { if (document.hidden) savePos(); });
  function startOld() {
    W = null; if (worldEl) { worldEl.remove(); worldEl = null; } cv.style.display = ''; C = 48; R = 34;
    for (const L of LOTS) if (OLDXY[L.id]) [L.x, L.y] = OLDXY[L.id];
    rebuild(); const go = () => { if (++loaded < 2) return; paintWorld(); resize(); cam = camTarget(); };
    town.onload = farm.onload = go; town.src = 'assets/village/tinytown.png'; farm.src = 'assets/village/tinyfarm.png';
    requestAnimationFrame(frame);
  }
  function start() {
    if (started) return; started = true; for (const y of Object.keys(PET_TYPES)) petImg(y).src = PET_TYPES[y].src;
    startWorld().catch(e => { console.warn('village engine fallback', e); startOld(); });
    loadOnline().then(M => { O = M; send(true); M.watchOffset(v => offset = v || 0); M.watchOnline(l => { people = l; syncOthers(); }); if (M.watchLots) M.watchLots(applyLots); hookFarm(); loyWatch(M); festEnsure(M); }).catch(() => {});
  }
  // the Loy Krathong event popup no longer opens by itself (owner, 1 Dec 2026): opening the game shows only the
  // usual "มีอะไรใหม่" update popup. The clean-up still runs from the village bar; the PTR panel can still show it.
  return {
    on,
    mount(slot) { if (!slot) return; if (!on()) { slot.remove(); return; } if (!el) build(); slot.replaceWith(el); renderBar(); },
    show() { if (!el) return; start(); renderBar(); requestAnimationFrame(() => { resize(); if (world) cam = camTarget(); send(true); }); },
    setGarden, needs,
    nav: () => renderNav(), hud: () => renderMMO(), meAt() { if (!meAt || !wrapEl || !visible()) return null; const r = wrapEl.getBoundingClientRect(); return r.width ? [r.left + meAt[0], r.top + meAt[1]] : null; }, go: id => goSkill(id), presence: () => send(true),
    // walk into 🕹️ ตึกเกม (to a machine when id is given); waits for the engine to load the first time
    party(n = 0) { if (W && W.arcade) return void W.arcade.to('party', partyIn); if (n < 60) setTimeout(() => Village.party(n + 1), 150); },
    arcade(id, n = 0) { if (W && W.arcade) return void W.arcade.walk(id || ''); if (n < 60) setTimeout(() => Village.arcade(id, n + 1), 150); },
    _dev: DEV ? {
      loyMode: m => { loyMode = m; try { localStorage.setItem('hra_dev_loy', m); } catch (e) {} renderBar(); return loyOn(); },
      get loyModeNow() { return loyMode; }, loyOn: () => loyOn(), loyPhase: () => loyPhase(), loyN: n => { loyNDev = n; },
      resetLoyDay: () => { const p = Prog.get(); p.loy = null; Prog.put(p); if (cardL === LOYC) renderCard(); },
      loyStamps: m => { const p = Prog.get(); p.loyS = m | 0; Prog.put(p); send(true); renderCard(); return popc(p.loyS); }, get loyStampsNow() { return Prog.get().loyS | 0; },
      loyGame: () => { kgOpen(); },
      loyGive: q => { const p = Prog.get(), b = Array.isArray(p.loyBag) ? p.loyBag : []; if (b.length >= LOY_BAG) return b.length; p.loyBag = [...b, { s: loySty, q: q || 3, p: q === 3 ? 95 : q === 2 ? 80 : 50, u: 0, t: Date.now() }]; Prog.put(p); renderCard(); return p.loyBag.length; },
      loyKeepTest: () => { const p = Prog.get(); p.loyKeep = 3; Prog.put(p); loyKeepT = 0; loyTick(); },
      // a friend's krathong for you from a test name: floats on the pond and lands in your inbox, so the notice shows
      loyFriendTest: async () => { if (!O || !O.floatLoy || !loyNm()) return false; return !!(await O.floatLoy('เพื่อนทดสอบ', 1, 'ขอให้งานปีหน้าราบรื่นนะ', { m: 2, f: loyNm() })); },
      loyCleanReset: () => { const p = Prog.get(); p.loyC = null; p.loySeen = []; Prog.put(p); loyGot = null; renderCard(); },
      loyClear: () => { const ids = Object.keys(loyK); for (const id of ids) O && O.sinkLoy(id); loyK = {}; return ids.length; },
      loyFill: async n => { if (!O || !O.floatLoy) return 0; const W8 = ['ขอให้รวย', 'ขอให้สุขภาพแข็งแรง', 'ขอให้งานเสร็จทันเวลา']; for (let i = 0; i < n; i++) { await O.floatLoy('ทดสอบ' + (i + 1), i % 3, W8[i % 3]); await new Promise(r => setTimeout(r, 120)); } return n; },
    } : undefined,
    _dbg: { topInset: () => HOOKS.topInset(), loy: { open: loyOpen, float: loyFloat, start: loyStart, wish: v => { loyW = v; }, mode: m => { loyM = m; }, friend: n => { loyF = n ? { n, k: key(n) } : null; }, get n() { return loyN; }, get k() { return loyK; }, get kg() { return kg; }, get inbox() { return loyInbox; }, get all() { return loyAllK; }, get picked() { return loyPicked; }, phase: () => loyPhase(), day: () => loyEvDay(), get bag() { return loyBag(); }, popup: () => loyPopup(9), get lant() { return loyLant; }, get best() { return loyBest; }, get likes() { return loyLikes; }, bestCheck: () => { loyBestT = 0; loyBestCheck(); }, play: () => loyPlay(), tap: () => kgTap(), make: () => loyXOpen(MAKEC), lamps: () => loyLampList(), pos: loyPos, on: () => loyOn(), pickUp: () => loyPickUp(), xopen: g => loyXOpen(g === 'clean' ? CLEANC : PLAQUEC) }, me, LOTS, others, pm, adopt, feedPet, dyePet, renamePet, swapPet, petBook, myPet, moveHouse, moveInfo, get farms() { return farms; }, syncHome, gCell, get hits() { return hits; }, get ready() { return !!(world || W); }, get W() { return W; }, act, lock, goTo, fast: false, floorSpots, reserve, jobs, jobsDone, deliver, haveCrop, NPCS, BOARDC, next, help, myLot, get busy() { return busy; }, decorate, movedIn, get held() { return W ? W.held : held; }, gSize, tinted, roofOf, wallOf },
  };
})();
