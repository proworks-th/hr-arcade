/* =================================================================
   จัดโต๊ะ (Desk Shuffle) — sliding-pair puzzle. Rules + generator + solver live in desk-core.js.
   Classic script loaded after solo-games.js; uses its canvas kit (g2canvas, g2pad, makeFX, txt, rrect, PAL, CONFETTI)
   and the hub's globals (store, thaiDay). Mount: deskGame(root, api).
   Study: _test/references-deskshuffle.md (lessons from the owner's Shenzhen Mahjong fact sheet, prototype in _test).
   Owner choices (30 Nov 2026): drag a tile, it follows the pointer along its row/column and stays where you let go
   (first build slid it all the way; owner: "make the square moveable same as the mouse") · twins clear when they see
   each other along a row/column, touching or not; a cleared pair can open more lines = chain · no timer
   ♾️ endless (owner, 30 Nov 2026): new pairs land after every move, faster the more you clear; the run ends when the
   desk is full. No undo/hint there; not ranked; pace bot-tuned (a perfect-sight bot clears ~75 pairs in ~50 moves). (moves vs par) · stationery pixel tiles ·
   📅 daily board = same for everyone and ranked; 🎲 practice boards pay a little and don't rank.
================================================================= */
'use strict';
function deskGame(root, api) {
  const DC = window.DeskCore, W = 560, H = 600, BX = 20, BY = 16, BW = 520;
  // original 12×12 pixel icons: folder, mug, rubber stamp, ID badge, pencil, sticky note, stapler, desk plant
  const IPAL = { k: '#3b2f3a', w: '#ffffff', g: '#a9a3b0', y: '#f6c453', o: '#e39a3b', r: '#e2574c', b: '#5b8def', B: '#3a5bb8', n: '#9a6a43', p: '#ff9ec4', G: '#5fb86a', c: '#f3e2c0' };
  const ICONS = [
    ['............', '.kkkk.......', '.kyyyk......', '.kyyyykkkkk.', '.kyyyyyyyyk.', '.kooooooook.', '.kyyyyyyyyk.', '.kyyyyyyyyk.', '.kyyyyyyyyk.', '.kyyyyyyyyk.', '.kkkkkkkkkk.', '............'],
    ['............', '...g..g.....', '....g..g....', '.kkkkkkkk...', '.kwwwwwwkkk.', '.krrrrrrk.k.', '.krrrrrrk.k.', '.krrwwrrkkk.', '.krrrrrrk...', '..krrrrk....', '...kkkk.....', '............'],
    ['............', '....kkkk....', '...knnnnk...', '...knnnnk...', '....knnk....', '....knnk....', '..kkkkkkkk..', '..kggggggk..', '.kkkkkkkkkk.', '.krrrrrrrrk.', '.kkkkkkkkkk.', '............'],
    ['....kkkk....', '....kbbk....', '..kkkkkkkk..', '..kwwwwwwk..', '..kwkkkkwk..', '..kwkppkwk..', '..kwkppkwk..', '..kwkkkkwk..', '..kwwwwwwk..', '..kwggggwk..', '..kwwwwwwk..', '..kkkkkkkk..'],
    ['.....kk.....', '....kppk....', '....kggk....', '....kyyk....', '....kyok....', '....kyok....', '....kyok....', '....kyok....', '....kcck....', '.....kck....', '.....kk.....', '......k.....'],
    ['............', '.kkkkkkkkkk.', '.kppppppppk.', '.kpkkkkkkpk.', '.kppppppppk.', '.kpkkkkkppk.', '.kppppppppk.', '.kpkkkkpppk.', '.kppppppkkk.', '.kppppppkpk.', '.kkkkkkkkk..', '............'],
    ['............', '............', '..kkkkkkk...', '.kBBBBBBBkk.', '.kbbbbbbbbbk', '..kkkkkkkkk.', '..kggggggk..', '.kkkkkkkkkk.', '.kBBBBBBBBk.', '.kkkkkkkkkk.', '............', '............'],
    ['............', '.....kk.....', '..kk.kGk....', '.kGGkkGk.kk.', '.kGGGkGkkGk.', '..kkGGGGGk..', '....kGGkk...', '...kkkkkk...', '...knnnnk...', '...knnnnk...', '....knnk....', '....kkkk....'],
  ];
  const ICON_IMG = ICONS.map(rows => { const c = document.createElement('canvas'); c.width = c.height = 12; const x = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, i) => { if (IPAL[ch]) { x.fillStyle = IPAL[ch]; x.fillRect(i, y, 1, 1); } })); return c; });
  const TINT = ['#fff3cf', '#ffe3df', '#f6e7d8', '#e3ecff', '#fff6d6', '#ffe6f0', '#e1e9fb', '#e2f4e2'];

  root.innerHTML = `<div class="hud"><span data-k="mode"></span><span><span data-k="mvl">ขยับ </span><b data-k="mv">0</b><span data-k="parl"> · เป้า </span><b data-k="par">-</b></span><span><span data-k="lfl">เหลือ </span><b data-k="left">0</b> คู่</span><span data-k="sc"></span><span class="muted g2tip">ลากของไปวางในแนวเดียวกัน · ของเหมือนกันอยู่แถว/คอลัมน์เดียวกันโดยไม่มีอะไรขวาง = หายทั้งคู่ · Z ย้อน · H ใบ้</span></div>`;
  const { cv, ctx, at } = g2canvas(root, W, H), q = k => root.querySelector(`[data-k="${k}"]`), fx = makeFX();
  const PAD = [['↩️ ย้อน', () => undo()], ['🔄 เริ่มใหม่', () => restart()], ['💡 ใบ้ <small data-k="hs"></small>', () => hint()]];
  // phone: the three in one row at the bottom of the screen (thumb zone), like prism
  const PH = g2phone(root, 'desk');
  if (PH) g2deck(root, { rows: [[['↩️<small>ย้อน</small>', 'ย้อน', PAD[0][1], { cls: 'ing' }], ['🔄<small>เริ่มใหม่</small>', 'เริ่มใหม่', PAD[1][1], { cls: 'ing' }],
    ['💡<small>ใบ้ <span data-k="hs"></span></small>', 'ใบ้', PAD[2][1], { cls: 'ing' }]]] }, 'desk-deck');
  else g2pad(root, PAD);

  const today = thaiDay(), daySeed = 'desk|' + today;
  const dayRec = () => { const r = store.get('desk_day', null); return r && r.d === today ? r : { d: today, best: 0 }; };
  let B = null, G = null, N = 6, CS = 80, mode = 'day', path = [], hist = [], hintUsed = false, hintMv = null, sel = -1;
  let X = null;   // ♾️ endless run: { cl pairs cleared, sc score, acc spawn carry, nx next type, rng, over }
  let sprites = [], zaps = [], won = false, playing = false, busyT = 0, t = 0, msg = null, dead = false;

  /* ---------- boards ---------- */
  // generating is quick (ms) but cache today's daily anyway so reopening the game is instant
  function board(seed, n, p) {
    const c = store.get('desk_gen3', null);
    if (c && c.seed === seed && c.N === n) return c;
    const b = DC.generate(n, p, seed), rec = { seed, N: n, P: p, g: b.g, par: b.par };
    if (seed === daySeed) store.set('desk_gen3', rec);
    return rec;
  }
  const rollType = () => 1 + ((X.rng() * 8) | 0);
  function startX(resume) {
    const cur = store.get('desk_cur3', null), keep = resume && cur && cur.m === 'x';
    N = 6; CS = BW / N; B = { seed: 'x', N, P: 0, g: [], par: 0 }; hist = []; hintUsed = false; hintMv = null; sel = -1; won = false; dead = false; msg = null; zaps = [];
    X = { cl: 0, sc: 0, acc: 0, rng: DC.mulberry((Math.random() * 2 ** 31) | 0), over: false };
    if (keep) { G = cur.g.slice(); X.cl = cur.cl; X.sc = cur.sc; X.acc = cur.acc; X.nx = cur.nx; path = Array.from({ length: cur.mv }, () => null); }
    else { G = new Array(N * N).fill(0); path = []; for (let k = 0; k < 8; k++) G = DC.spawn(G, N, rollType(), X.rng).g; X.nx = rollType(); }
    build(); playing = true; save(); hud();
  }
  function start(m, resume) {
    mode = m;
    if (m === 'x') return startX(resume);
    X = null;
    const seed = m === 'day' ? daySeed : 'desk|p|' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const n = m === 's' ? 5 : 6;
    const cur = store.get('desk_cur3', null), keep = resume && cur && cur.m === m && (m !== 'day' || cur.seed === daySeed);
    B = keep ? { seed: cur.seed, N: cur.N, P: cur.P, g: cur.g, par: cur.par } : board(seed, n, n === 5 ? 8 : 12);
    N = B.N; CS = BW / N; G = B.g.slice(); path = []; hist = []; hintUsed = false; hintMv = null; sel = -1; won = false; dead = false; msg = null;
    if (keep) { hintUsed = !!cur.h; for (const [i, d, k] of cur.p) { const r = DC.move(G, N, i, d, k); if (!r) break; hist.push(G); G = r.g; path.push([i, d, k]); } }
    build(); playing = true; save(); hud();
  }
  const save = () => store.set('desk_cur3', won ? null : X ? { m: 'x', g: G, cl: X.cl, sc: X.sc, acc: X.acc, nx: X.nx, mv: path.length }
    : { m: mode, seed: B.seed, N: B.N, P: B.P, g: B.g, par: B.par, p: path, h: hintUsed ? 1 : 0 });
  function build() { sprites = []; G.forEach((v, i) => { if (v) sprites.push({ t: v, cell: i, px: i % N, py: (i / N) | 0, pop: -((i % N) + ((i / N) | 0)) * .05 }); }); }
  const isDay = () => mode === 'day';
  const dayScore = mv => { const p = B.par, base = mv <= p ? 1000 + (p - mv) * 50 : Math.max(100, 1000 - (mv - p) * 40); return Math.max(100, base - (hintUsed ? 300 : 0)); };
  const starsFor = mv => { const s = mv <= B.par ? 3 : mv <= B.par + 3 ? 2 : 1; return hintUsed ? Math.min(2, s) : s; };
  // the next pair's type, as a word people know (the tile itself is drawn under the desk)
  const tip = root.querySelector('.g2tip'), TIP = tip.textContent;
  const TYPE_TH = ['แฟ้ม', 'แก้วกาแฟ', 'ตรายาง', 'บัตรพนักงาน', 'ดินสอ', 'โพสต์อิท', 'ที่เย็บ', 'ต้นไม้'];
  function hud() {
    if (X) {
      q('mode').innerHTML = PH ? '♾️' : '♾️ <b>ไม่รู้จบ</b>';
      q('mvl').textContent = PH ? '' : 'เก็บ '; q('mv').textContent = X.cl; q('parl').textContent = PH ? ' คู่' : ' คู่'; q('par').textContent = '';
      q('lfl').textContent = PH ? '' : 'ว่าง '; q('left').textContent = G.filter(v => !v).length; q('left').nextSibling.textContent = ' ช่อง';
      q('sc').textContent = `${X.sc}${PH ? '' : ' แต้ม'}`;
      const hs = root.querySelector('[data-k=hs]'); if (hs) hs.textContent = '';
      tip.textContent = 'ขยับ 1 ครั้ง = ของคู่ใหม่ตกลงมา · เก็บต่อเนื่องได้แต้มทวีคูณ · โต๊ะเต็ม = จบ';
      return;
    }
    tip.textContent = TIP;
    q('left').nextSibling.textContent = ' คู่';
    q('mode').innerHTML = PH ? (isDay() ? '📅' : `🎲 <b>${N}×${N}</b>`) : isDay() ? '📅 <b>ประจำวัน</b>' : `🎲 <b>ฝึก ${N}×${N}</b>`;
    q('mvl').textContent = PH ? '' : 'ขยับ '; q('parl').textContent = PH ? '/' : ' · เป้า '; q('lfl').textContent = PH ? '' : 'เหลือ ';
    q('mv').textContent = path.length; q('par').textContent = B ? B.par : '-'; q('left').textContent = G ? DC.left(G) : 0;
    q('sc').textContent = !B ? '' : isDay() ? `${dayScore(path.length)}${PH ? '' : ' แต้ม'}` : '⭐'.repeat(starsFor(path.length));
    const hs = root.querySelector('[data-k=hs]'); if (hs) hs.textContent = hintUsed ? '' : isDay() ? '(−300 แต้ม)' : '(ได้สูงสุด ⭐⭐)';
  }

  /* ---------- actions ---------- */
  const busy = () => !playing || won || t < busyT || api.paused;
  const spAt = c => sprites.find(s => s.cell === c && !s.die);
  // move tile i k cells in direction d; a dragged tile starts from where the pointer left it (sp.px/py)
  function act(i, d, k) {
    if (busy()) return false;
    const r = DC.move(G, N, i, d, k), sp = spAt(i);
    if (!r) { if (sp) sp.shake = .35; api.sfx('bad'); return false; }
    hist.push(G); G = r.g; path.push([i, d, k]); hintMv = null; msg = null; dead = false;
    sel = sel === i && r.mate < 0 ? r.to : -1;   // keyboard players keep their tile selected
    const tx = r.to % N, ty = (r.to / N) | 0, dist = Math.abs(tx - sp.px) + Math.abs(ty - sp.py), dur = Math.min(.22, .05 + dist * .04);
    sp.cell = r.to; sp.from = [sp.px, sp.py]; sp.to = [tx, ty]; sp.t0 = t; sp.dur = dur; busyT = t + dur;
    api.sfx('tick');
    if (r.mate >= 0) {
      // the dropped pair clears, then each chained pair a beat later (a line flashes between the two that matched)
      const pairs = [[r.to, r.mate], ...r.chain], STEP = .22, last = pairs.length - 1;
      const dying = pairs.map(([a, b]) => [a === r.to ? sp : spAt(a), spAt(b)]);
      busyT += .12 + last * STEP;
      pairs.forEach(([a, b], n) => api.after(dur + n * STEP, () => {
        for (const x of dying[n]) if (x) x.die = t;
        zaps.push({ a, b, t0: t });
        for (const c of [a, b]) fx.burst(BX + (c % N + .5) * CS, BY + (((c / N) | 0) + .5) * CS, { n: 14, colors: CONFETTI, speed: 260, grav: 420, size: 6, shape: 'paper', life: .8 });
        const done = n === last && DC.empty(G) && !X, clean = n === last && DC.empty(G) && X, mx = BX + ((a % N + b % N) / 2 + .5) * CS, my = BY + (((a / N) | 0) + ((b / N) | 0)) / 2 * CS;
        fx.text(mx, my, done ? '✨ โต๊ะเรียบร้อย!' : clean ? '✨ โต๊ะโล่ง! +50' : n ? `🔗 ต่อเนื่อง ×${n + 1}` : X ? `+${10 * (n + 1)}` : '✓ เก็บแล้ว', { color: n ? PAL.pink : PAL.green, size: done || clean ? 34 : 24 + Math.min(n, 3) * 3 });
        if (clean) X.sc += 50;
        fx.shake(2 + n, .12); api.sfx(done ? 'level' : 'good');
        if (n === last) { hud(); if (done) win(); }
      }));
    }
    if (X) {
      // endless: a move that clears p pairs at once scores 10 + 20 + … + 10p; then the next pairs land
      const p = r.mate >= 0 ? 1 + r.chain.length : 0, wait = Math.max(busyT - t, dur) + .08;
      X.cl += p; X.sc += 10 * p * (p + 1) / 2; hist = [];
      busyT = t + wait + .3; api.after(wait, landPairs);
    }
    save(); hud();
    if (r.mate < 0 && !X) setTimeout(checkDead, 30);
    return true;
  }
  // ♾️ the next pairs land: 1 per move, a quarter more for every 10 pairs cleared (carried, so 1.25 = an extra pair every 4th move)
  function landPairs() {
    if (!X || X.over) return;
    X.acc += 1 + .25 * Math.floor(X.cl / 10); const n = Math.floor(X.acc); X.acc -= n;
    for (let k = 0; k < n; k++) {
      const ty = X.nx, s = DC.spawn(G, N, ty, X.rng);
      if (!s) return endX();
      G = s.g; X.nx = rollType();
      for (const c of s.cells) sprites.push({ t: ty, cell: c, px: c % N, py: (c / N) | 0, pop: -k * .35, land: 1 });
      for (const [a, b] of s.chain) { for (const c of [a, b]) { const x = spAt(c); if (x) x.die = t; } X.cl++; X.sc += 10; zaps.push({ a, b, t0: t }); }
    }
    for (const sp of sprites) if (sp.land && !G[sp.cell] && sp.die === undefined) sp.die = t;
    api.sfx('tick');
    if (!DC.canMove(G, N) || G.every(v => v)) return endX();
    save(); hud();
  }
  function endX() {
    X.over = true; won = true; playing = false; store.set('desk_cur3', null); hud();
    const best = store.get('desk_xbest', 0), nb = X.sc > best; if (nb) store.set('desk_xbest', X.sc);
    msg = { s: '📦 โต๊ะเต็มแล้ว!', t: 9 }; fx.shake(6, .3); api.sfx('bad');
    api.after(1.6, () => api.end(X.sc, `♾️ เก็บ ${X.cl} คู่ · ${path.length} ครั้ง${nb ? ' · 🏅 สถิติไม่รู้จบใหม่' : best ? ` · สถิติไม่รู้จบ ${best}` : ''}`, false,
      { pairs: X.cl, moves: path.length, award: Math.round(Math.min(X.sc, 1200) / 2) }));
  }
  // a dead desk (no way to clear it any more) gets a banner instead of letting people shuffle forever
  function checkDead() { if (won || !G || DC.empty(G)) return; const s = DC.solve(G, N, 60000, 2); dead = !s; }
  function undo() {
    if (X) { if (playing) msg = { s: '♾️ โหมดไม่รู้จบย้อนไม่ได้ คิดก่อนวาง', t: 2.5 }; return; }
    if (!playing || won || t < busyT || !hist.length) return;
    G = hist.pop(); path.pop(); sel = -1; hintMv = null; msg = null; dead = false; zaps = []; build(); sprites.forEach(s => s.pop = 1);
    save(); hud(); api.sfx('tick');
  }
  function restart() {
    if (X) { if (playing && t >= busyT) { startX(false); api.sfx('tick'); } return; }
    if (!playing || won || t < busyT) return;
    const h = hintUsed; G = B.g.slice(); path = []; hist = []; sel = -1; hintMv = null; msg = null; dead = false; hintUsed = h; build(); save(); hud(); api.sfx('tick');
  }
  function hint() {
    if (X) { if (playing) msg = { s: '♾️ โหมดไม่รู้จบไม่มีคำใบ้ · ช่องเหลือง = วางแล้วเก็บคู่ได้', t: 2.5 }; return; }
    if (busy()) return;
    const s = DC.solve(G, N, 60000, 2);
    if (!s || !s.length) { dead = true; return; }
    if (!hintUsed) { hintUsed = true; save(); hud(); }
    hintMv = s[0]; sel = -1;
  }
  function win() {
    won = true; playing = false; store.set('desk_cur3', null);
    const mv = path.length;
    for (let k = 0; k < 4; k++) fx.burst(W / 2 + (k - 1.5) * 120, H / 2, { n: 20, colors: CONFETTI, speed: 360, grav: 500, size: 6, shape: 'paper', life: 1.2 });
    if (isDay()) {
      // daily: fewest moves wins the ranking; only the first clear of the day pays full coins
      const score = dayScore(mv), rec = dayRec(), first = !rec.best;
      if (score > rec.best) store.set('desk_day', { d: today, best: score });
      api.after(1.4, () => api.end(score, `${mv} ครั้ง · เป้า ${B.par}${hintUsed ? ' · ใช้คำใบ้' : ''}`, true, { daily: 1, moves: mv, par: B.par, award: first ? score : 20 }));
    } else {
      const st = starsFor(mv), score = 30 + st * 30 + (N === 6 ? 30 : 0);
      api.after(1.4, () => api.end(score, `ฝึก ${N}×${N} · ${'⭐'.repeat(st)} · ${mv} ครั้ง (เป้า ${B.par})`, false, { moves: mv, par: B.par, stars: st }));
    }
  }

  /* ---------- input: drag a tile (it follows the pointer along one line), or tap a tile then tap a free cell ---------- */
  let down = null;
  const cellAt = p => { const x = Math.floor((p.x - BX) / CS), y = Math.floor((p.y - BY) / CS); return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x; };
  const snapBack = sp => { if (!sp) return; sp.from = [sp.px, sp.py]; sp.to = [sp.cell % N, (sp.cell / N) | 0]; sp.t0 = t; sp.dur = .12; };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); if (!G) return; try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    const p = at(e), c = cellAt(p), sp = c >= 0 && G[c] && !busy() ? spAt(c) : null;
    down = { x: p.x, y: p.y, c, sp, axis: null, off: 0, moved: false };
  });
  cv.addEventListener('pointermove', e => {
    if (!down || !down.sp || busy()) return;
    const p = at(e), dx = p.x - down.x, dy = p.y - down.y, c = down.c, sp = down.sp;
    if (!down.moved && Math.hypot(dx, dy) < 8) return;
    // pick the line by the bigger pull; the pointer can change its mind while the tile is still near home
    if (!down.axis || Math.abs(down.off) < CS * .25) down.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    const v = down.axis === 'x' ? dx : dy, lo = -DC.reach(G, N, c, down.axis === 'x' ? 3 : 0) * CS, hi = DC.reach(G, N, c, down.axis === 'x' ? 1 : 2) * CS;
    down.off = Math.max(lo, Math.min(hi, v)); down.moved = true; sel = c; hintMv = null;
    sp.px = c % N + (down.axis === 'x' ? down.off / CS : 0); sp.py = ((c / N) | 0) + (down.axis === 'y' ? down.off / CS : 0); delete sp.t0;
  });
  cv.addEventListener('pointerup', () => {
    if (!down) return; const { c, sp, axis, off, moved } = down; down = null;
    if (!moved) { tap(c); return; }
    const k = Math.round(off / CS);
    if (!k) { snapBack(sp); sel = -1; return; }
    if (!act(c, axis === 'x' ? (k > 0 ? 1 : 3) : (k > 0 ? 2 : 0), Math.abs(k))) snapBack(sp);
    sel = -1;
  });
  cv.addEventListener('pointercancel', () => { if (down && down.sp) snapBack(down.sp); down = null; });
  // free cells tile i can reach: [cell, d, k]
  const targets = i => { const out = []; for (let d = 0; d < 4; d++) { const [dx, dy] = DC.DIRS[d]; for (let k = 1, n = DC.reach(G, N, i, d); k <= n; k++) out.push([(((i / N) | 0) + dy * k) * N + i % N + dx * k, d, k]); } return out; };
  function tap(c) {
    if (busy()) return;
    if (c < 0) { sel = -1; return; }
    if (G[c]) { sel = sel === c ? -1 : c; if (sel >= 0) api.sfx('tick'); return; }
    if (sel < 0) return;
    const tg = targets(sel).find(x => x[0] === c);
    if (!tg) { msg = { s: 'วางได้เฉพาะช่องเส้นประ (แนวเดียวกัน ไม่ข้ามของ)', t: 2.5 }; return; }
    const i = sel; sel = -1; act(i, tg[1], tg[2]);
  }
  api.onKey(e => {
    stillSince = t;   // repaint after any key (a refused move shakes its tile)
    const k = e.key, dir = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 }[k];
    if (k === 'z' || k === 'Z' || k === 'Backspace') { undo(); e.preventDefault(); }
    else if (k === 'r' || k === 'R') restart(); else if (k === 'h' || k === 'H') hint();
    else if (dir !== undefined && sel >= 0) { act(sel, dir, 1); e.preventDefault(); }   // keys move one cell at a time
  });

  /* ---------- drawing: a wooden desk, stationery blocks with a cream edge ---------- */
  const BGK = Math.min(2, devicePixelRatio || 1), bg = document.createElement('canvas'); bg.width = W * BGK; bg.height = H * BGK;
  (() => {
    const g = bg.getContext('2d'); g.scale(BGK, BGK);
    g.fillStyle = '#efe3cf'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#7d5638'; g.beginPath(); g.roundRect(BX - 8, BY - 8, BW + 16, BW + 22, 20); g.fill();
    const gr = g.createLinearGradient(0, BY, 0, BY + BW); gr.addColorStop(0, '#d4a273'); gr.addColorStop(1, '#c08a5c'); g.fillStyle = gr;
    g.beginPath(); g.roundRect(BX - 4, BY - 4, BW + 8, BW + 8, 16); g.fill();
    g.fillStyle = 'rgba(255,255,255,.07)'; for (let y = BY; y < BY + BW; y += 11) g.fillRect(BX, y, BW, 3);
  })();
  const ease = k => 1 - Math.pow(1 - k, 3);
  function drawTile(s) {
    if (s.t0 !== undefined) { const k = Math.min(1, (t - s.t0) / s.dur), e = ease(k); s.px = s.from[0] + (s.to[0] - s.from[0]) * e; s.py = s.from[1] + (s.to[1] - s.from[1]) * e; if (k >= 1) delete s.t0; }
    let sc = 1, al = 1;
    if (s.pop < 1) { const p = Math.max(0, s.pop); sc = ease(p) + Math.sin(p * Math.PI) * .08; al = p; }
    if (s.die !== undefined) { const k = (t - s.die) / .3; sc = 1 + k * .35; al = 1 - k; if (k >= 1) { s.gone = 1; return; } }
    const ox = s.shake > 0 ? Math.sin(t * 60) * 5 * s.shake / .35 : 0;
    const isSel = s.cell === sel && s.die === undefined, isHint = hintMv && hintMv[0] === s.cell && s.die === undefined;
    const lift = isSel ? 5 : 0, w = CS * .86, r = Math.min(14, CS * .14), cx = BX + (s.px + .5) * CS + ox, cy = BY + (s.py + .5) * CS - lift;
    ctx.save(); ctx.globalAlpha = al; ctx.translate(cx, cy); ctx.scale(sc, sc);
    rrect(ctx, -w / 2, -w / 2 + 6 + lift, w, w, r, 'rgba(70,40,20,.32)');
    rrect(ctx, -w / 2, -w / 2 + 4, w, w, r, '#d9c3a0');
    rrect(ctx, -w / 2, -w / 2, w, w - 4, r, TINT[s.t - 1]);
    ctx.lineWidth = isSel || isHint ? 4 : 2.5; ctx.strokeStyle = isSel ? PAL.pink : isHint ? (Math.sin(t * 8) > 0 ? PAL.pink : PAL.yel) : 'rgba(59,47,58,.6)';
    ctx.beginPath(); ctx.roundRect(-w / 2, -w / 2, w, w, r); ctx.stroke();
    const isz = Math.floor(w * .7 / 12) * 12 || 12; ctx.imageSmoothingEnabled = false; ctx.drawImage(ICON_IMG[s.t - 1], -isz / 2, -isz / 2 - 2, isz, isz);
    ctx.restore();
  }
  function draw() {
    fx.pre(ctx);
    ctx.drawImage(bg, 0, 0, W, H);
    if (G) {
      for (let i = 0; i < N * N; i++) rrect(ctx, BX + (i % N) * CS + 5, BY + ((i / N) | 0) * CS + 5, CS - 10, CS - 10, 10, 'rgba(90,55,30,.16)');
      // every free cell the selected tile can go to (dashed outlines); a cell next to its twin glows — show, don't tell
      if (sel >= 0 && G[sel] && !won) for (const [c, d, k] of targets(sel)) { const m = DC.move(G, N, sel, d, k), x = BX + (c % N) * CS, y = BY + ((c / N) | 0) * CS;
        ctx.save(); ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t * 30; ctx.lineWidth = 3; ctx.strokeStyle = m.mate >= 0 ? PAL.yel : 'rgba(255,255,255,.75)';
        if (m.mate >= 0) rrect(ctx, x + 7, y + 7, CS - 14, CS - 14, 10, 'rgba(255,214,74,.25)');
        ctx.beginPath(); ctx.roundRect(x + 7, y + 7, CS - 14, CS - 14, 10); ctx.stroke(); ctx.restore(); }
      zaps = zaps.filter(z => t - z.t0 < .4);
      for (const z of zaps) { const k = (t - z.t0) / .4, c = i => [BX + (i % N + .5) * CS, BY + (((i / N) | 0) + .5) * CS], [ax, ay] = c(z.a), [bx, by] = c(z.b);
        ctx.save(); ctx.globalAlpha = 1 - k; ctx.lineCap = 'round'; ctx.strokeStyle = PAL.yel; ctx.lineWidth = 14 * (1 - k) + 4;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.restore(); }
      for (const s of sprites) drawTile(s);
      sprites = sprites.filter(s => !s.gone);
      if (hintMv && !won) { const [i, d, k] = hintMv, [dx, dy] = DC.DIRS[d], x = BX + (i % N + .5) * CS, y = BY + (((i / N) | 0) + .5) * CS, L = CS * (k - .3), ex = x + dx * L, ey = y + dy * L;
        ctx.save(); ctx.globalAlpha = .7 + Math.sin(t * 7) * .3; ctx.strokeStyle = ctx.fillStyle = PAL.pink; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + dx * CS * .32, y + dy * CS * .32); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ex + dx * 11, ey + dy * 11); ctx.lineTo(ex - dy * 11, ey + dx * 11); ctx.lineTo(ex + dy * 11, ey - dx * 11); ctx.fill(); ctx.restore(); }
    }
    const free = X && G ? G.filter(v => !v).length : 99;
    const banner = msg ? [msg.s, '#ffffff', PAL.ink] : X && !won && free <= 6 && sel < 0 ? [`⚠️ โต๊ะใกล้เต็ม! ว่างอีก ${free} ช่อง`, '#ffe6ee', '#d23a6a'] : dead && !won ? ['ทางตันแล้ว 😅 กด ↩️ ย้อน หรือ 🔄 เริ่มใหม่', '#ffe6ee', '#d23a6a'] : sel >= 0 && !won && !(down && down.moved) ? ['ลากไปวาง หรือแตะช่องเส้นประ · ช่องเหลือง = เห็นคู่ เก็บได้', '#ffffff', PAL.muted] : null;
    if (banner) { rrect(ctx, W / 2 - 266, H - 50, 532, 42, 21, banner[1]); txt(ctx, banner[0], W / 2, H - 29, 20, banner[2], 'center', 700); }
    else if (X && !won) {   // ♾️ what lands next: a small pair of that tile under the desk
      rrect(ctx, W / 2 - 150, H - 50, 300, 42, 21, 'rgba(255,255,255,.85)'); txt(ctx, `ถัดไป: ${TYPE_TH[X.nx - 1]} 2 ชิ้น`, W / 2 + 34, H - 29, 19, PAL.ink, 'center', 700);
      ctx.imageSmoothingEnabled = false; for (const k of [0, 1]) ctx.drawImage(ICON_IMG[X.nx - 1], W / 2 - 132 + k * 30, H - 44, 24, 24);
    }
    fx.post(ctx, W, H);
  }
  // a still desk isn't repainted: only while something moves, a tile is picked up, a hint shows, or for 2 s after any input
  let stillSince = 0, lastKey = '';
  const wake = () => { stillSince = t; };
  ['pointerdown', 'pointermove', 'pointerup'].forEach(ev => cv.addEventListener(ev, wake));
  api.loop(dt => {
    const d = fx.step(dt); t += d || 0;
    for (const s of sprites) { if (s.pop < 1) s.pop += dt * 3.4; if (s.shake > 0) s.shake = Math.max(0, s.shake - dt); }
    if (msg) { msg.t -= dt; if (msg.t <= 0) msg = null; }
    const key = [path.length, X && X.nx, X && X.cl, sel, dead, won, !!msg, !!hintMv, sprites.length, cv.width, cv.height, api.paused].join();
    if (key !== lastKey) { lastKey = key; wake(); }
    if (t - stillSince < 2 || sel >= 0 || hintMv || down || zaps.length || t < busyT + .5) draw();
  });
  draw();

  /* ---------- intro ---------- */
  const dr = dayRec(), cur = store.get('desk_cur3', null), btns = [];
  const dayBtn = { label: dr.best ? `📅 ด่านประจำวัน <small>(วันนี้ ${dr.best})</small>` : '📅 ด่านประจำวัน', go() { start('day', !!(cur && cur.m === 'day')); } };
  if (cur && ((cur.p && cur.p.length) || (cur.m === 'x' && cur.mv)) && (cur.m !== 'day' || cur.seed === daySeed)) {
    btns.push({ label: cur.m === 'day' ? '▶ เล่นต่อ ด่านประจำวัน' : cur.m === 'x' ? `▶ เล่นต่อ ♾️ ไม่รู้จบ <small>(${cur.sc} แต้ม)</small>` : `▶ เล่นต่อ ฝึก ${cur.N}×${cur.N}`, primary: true, go() { start(cur.m, true); } });
    if (cur.m !== 'day') btns.push(dayBtn);
  } else { dayBtn.primary = true; btns.push(dayBtn); }
  const xb = store.get('desk_xbest', 0);
  btns.push({ label: `♾️ ไม่รู้จบ${xb ? ` <small>(สถิติ ${xb})</small>` : ''}`, go() { start('x', false); } });
  btns.push({ label: '🎲 ฝึก 5×5', go() { start('s', false); } }, { label: '🎲 ฝึก 6×6', go() { start('m', false); } });
  api.intro({ how: `<p>🗂️ <b>ลากของ</b>บนโต๊ะไปวางตรงไหนก็ได้ในแนวเดียวกัน (บน ล่าง ซ้าย ขวา) แต่ข้ามของชิ้นอื่นไม่ได้ · วางให้<b>มองเห็นของที่เหมือนกัน</b> (แถวหรือคอลัมน์เดียวกัน ไม่มีอะไรขวาง ไม่ต้องติดกัน) ทั้งคู่หายไป · เก็บโต๊ะให้เกลี้ยง</p>
      <p>🔗 เก็บคู่หนึ่งแล้วทางเปิด คู่อื่นที่มองเห็นกันจะหายต่อเองเป็น<b>ต่อเนื่อง</b> · แตะของ 1 ครั้งจะเห็นเส้นประทุกช่องที่วางได้ ช่องสีเหลือง = วางแล้วเก็บคู่ได้เลย</p>
      <p>⏳ ไม่จับเวลา · ↩️ ย้อนได้ไม่จำกัด · ทำได้ใน<b>เป้า</b> = ⭐⭐⭐ · ใบ้ได้สูงสุด ⭐⭐</p>
      <p>📅 <b>ด่านประจำวัน</b> 6×6 เหมือนกันทั้งออฟฟิศ ใช้ครั้งน้อยที่สุดได้อันดับ (ต่ำกว่าเป้า = โบนัส)</p>
      <p>♾️ <b>ไม่รู้จบ</b> ขยับทุกครั้งจะมีของคู่ใหม่ตกลงมา ยิ่งเก็บมากยิ่งมาเร็ว เก็บต่อเนื่องได้แต้มทวีคูณ · โต๊ะเต็ม = จบ (ย้อนและใบ้ไม่ได้)</p>`, buttons: btns });
  if (window.__TEST__) window.__desk = { act, tap, undo, restart, hint, start, get G() { return G; }, get B() { return B; }, get N() { return N; }, get path() { return path; }, get won() { return won; }, get busy() { return busy(); }, targets, get X() { return X; }, landPairs, get dead() { return dead; }, tick(n = 1) { for (let k = 0; k < n; k++) { const d = fx.step(1 / 60); t += d || 0; } } };
  return {};
}
