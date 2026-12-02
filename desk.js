/* =================================================================
   จัดโต๊ะ (Desk Shuffle) — sliding-pair puzzle. Rules + generator + solver live in desk-core.js.
   Classic script loaded after solo-games.js; uses its canvas kit (g2canvas, g2pad, makeFX, txt, rrect, PAL, CONFETTI)
   and the hub's globals (store, thaiDay). Mount: deskGame(root, api).
   Study: _test/references-deskshuffle.md (lessons from the owner's Shenzhen Mahjong fact sheet, prototype in _test).
   Owner choices (30 Nov 2026): drag a tile, it follows the pointer along its row/column and stays where you let go
   (first build slid it all the way; owner: "make the square moveable same as the mouse") · twins clear when they see
   each other along a row/column, touching or not; a cleared pair can open more lines = chain · no timer
   push (owner, 1 Dec 2026): a dragged tile pushes the touching row of tiles ahead of it along with it
   ♾️ endless climb (owner, 30 Nov 2026): no new tiles drop in; level after level of fresh boards, each a bit bigger
   (5×5 → 6×6 → 7×7, 6 → 22 pairs). Level L has the same seed for everyone; the next level to play is saved.
   Board-to-board run (owner, 1 Dec 2026): a cleared level shows a card on the desk and the next desk drops straight in;
   points add up over the run (banked with api.checkpoint after every level, so leaving mid-run still pays) and the
   result screen comes once, from ⏹ จบรอบ. (moves vs par) · stationery pixel tiles ·
   📅 daily board = same for everyone and ranked; 🎲 practice boards pay a little and don't rank.
   🔀 สลับ (owner, 2 Dec 2026): re-deals the tiles left (seeded, solver-checked, never another dead end); costs +3 moves
   and counts as help like 💡 (daily −300, ≤⭐⭐). One tap when the desk is stuck, otherwise tap twice to confirm.
   Stuck banner only on a sure dead end — the solver giving up on a big desk no longer counts as stuck.
================================================================= */
'use strict';
// trap boards take ~1 s on a 7×7 desk (longer on phones): build them in desk-worker.js, never on the main thread.
// One worker and one cache for every visit (boards are deterministic, so a prefetched next level stays valid).
// The same worker also re-deals a desk for 🔀 สลับ and runs the stuck check / hint search (op 'shuffle' / 'status').
const DeskBoards = (() => {
  const made = new Map(), jobs = new Map(); let wk, jid = 0;
  const DC = () => window.DeskCore;
  const local = m => new Promise(r => setTimeout(() => r(m.op === 'shuffle' ? DC().shuffle(m.g, m.n, m.seed) : m.op === 'status' ? DC().status(m.g, m.n) : DC().generate(m.n, m.p, m.seed, m.o)), 30));
  function worker() {
    if (wk !== undefined) return wk;
    try {
      const el = document.querySelector('script[src*="desk-core.js"]'), q = el && el.src.includes('?') ? '?' + el.src.split('?')[1] : '';
      wk = new Worker('desk-worker.js' + q);
      wk.onmessage = e => { const f = jobs.get(e.data.id); if (f) { jobs.delete(e.data.id); f.r(e.data.b); } };
      wk.onerror = () => { wk = null; for (const f of jobs.values()) local(f.m).then(f.r); jobs.clear(); };
    } catch (e) { wk = null; }
    return wk;
  }
  const ask = m => new Promise(r => { const w = worker(); if (!w) return local(m).then(r);
    const id = ++jid; jobs.set(id, { r, m }); w.postMessage({ id, ...m }); });
  function get(seed, n, p, o) {
    if (!made.has(seed)) made.set(seed, ask({ n, p, seed, o }));
    return made.get(seed);
  }
  return { get, shuffle: (g, n, seed) => ask({ op: 'shuffle', g, n, seed }), status: (g, n) => ask({ op: 'status', g, n }) };
})();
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
    // 1 Dec 2026 (harder): envelope, calculator, alarm clock, scissors, light bulb, key
    ['............', '............', '.kkkkkkkkkk.', '.kkwwwwwwkk.', '.kwkwwwwkwk.', '.kwwkwwkwwk.', '.kwwwkkwwwk.', '.kwwwwwwwwk.', '.kwwwwwwrrk.', '.kwwwwwwrrk.', '.kkkkkkkkkk.', '............'],
    ['............', '..kkkkkkkk..', '..kooooook..', '..koGGGGok..', '..kooooook..', '..kowowowk..', '..kooooook..', '..kowowowk..', '..kooooook..', '..kowowork..', '..kkkkkkkk..', '............'],
    ['............', '.kk......kk.', '.kykkkkkkyk.', '..kwwwwwwk..', '.kwwwkwwwwk.', '.kwwwkwwwwk.', '.kwwwkkkwwk.', '.kwwwwwwwwk.', '..kwwwwwwk..', '...kkkkkk...', '..k......k..', '............'],
    ['............', '.k........k.', '.kk......kk.', '..kk....kk..', '...kk..kk...', '....kkkk....', '.....kk.....', '....r..r....', '..rrr..rrr..', '.r..r..r..r.', '.r..r..r..r.', '..rr....rr..'],
    ['....kkkk....', '...kyyyyk...', '..kyyyyyyk..', '..kyywyyyk..', '..kyywyyyk..', '..kyyyyyyk..', '...kyyyyk...', '....kyyk....', '....kggk....', '....kggk....', '.....kk.....', '............'],
    ['............', '............', '..kkkk......', '.kookkkkkkk.', '.kokkooooook', '.kooookkokok', '..kkkk..k.k.', '............', '............', '............', '............', '............'],
  ];
  const ICON_IMG = ICONS.map(rows => { const c = document.createElement('canvas'); c.width = c.height = 12; const x = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, i) => { if (IPAL[ch]) { x.fillStyle = IPAL[ch]; x.fillRect(i, y, 1, 1); } })); return c; });
  const TINT = ['#fff3cf', '#ffe3df', '#f6e7d8', '#e3ecff', '#fff6d6', '#ffe6f0', '#e1e9fb', '#e2f4e2', '#efe4ff', '#ffe8d1', '#dcf5f2', '#ececec', '#f3f8d2', '#dff3ff'];

  root.innerHTML = `<div class="hud"><span data-k="mode"></span><span><span data-k="mvl">ขยับ </span><b data-k="mv">0</b><span data-k="parl"> · เป้า </span><b data-k="par">-</b></span><span><span data-k="lfl">เหลือ </span><b data-k="left">0</b> คู่</span><span data-k="sc"></span><span class="muted g2tip">ลากของไปวางในแนวเดียวกัน ชนแล้วดันไปด้วย · วางได้เฉพาะที่เก็บคู่ได้ · ของเหมือนกันอยู่แถว/คอลัมน์เดียวกันโดยไม่มีอะไรขวาง = หายทั้งคู่ · Z ย้อน · H ใบ้</span></div>`;
  const { cv, ctx, at } = g2canvas(root, W, H), q = k => root.querySelector(`[data-k="${k}"]`), fx = makeFX();
  const PAD = [['↩️ ย้อน', () => undo()], ['🔄 เริ่มใหม่', () => restart()], ['💡 ใบ้ <small data-k="hs"></small>', () => hint()], ['🔀 สลับ <small data-k="ss"></small>', () => reshuffle()], ['<span data-k="xend">⏹ จบรอบ</span>', () => endRun()]];
  // phone: the three in one row at the bottom of the screen (thumb zone), like prism
  const PH = g2phone(root, 'desk');
  if (PH) g2deck(root, { rows: [[['↩️<small>ย้อน</small>', 'ย้อน', PAD[0][1], { cls: 'ing' }], ['🔄<small>เริ่มใหม่</small>', 'เริ่มใหม่', PAD[1][1], { cls: 'ing' }],
    ['💡<small>ใบ้ <span data-k="hs"></span></small>', 'ใบ้', PAD[2][1], { cls: 'ing' }], ['🔀<small>สลับ <span data-k="ss"></span></small>', 'สลับ', PAD[3][1], { cls: 'ing' }],
    ['⏹<small data-k="xend">จบรอบ</small>', 'จบรอบ', PAD[4][1], { cls: 'ing' }]]] }, 'desk-deck');
  else g2pad(root, PAD);

  const today = thaiDay(), daySeed = 'desk|' + today;
  const dayRec = () => { const r = store.get('desk_day', null); return r && r.d === today ? r : { d: today, best: 0 }; };
  let B = null, G = null, N = 6, CS = 80, mode = 'day', path = [], hist = [], hintUsed = false, hintMv = null, sel = -1;
  // 🔀: shufUsed = a shuffle was used on this desk (help, like the hint) · path holds ['s', desk] for a shuffle · thinking = waiting on the worker
  let shufUsed = false, shufAsk = -9, thinking = false, deadJob = false;
  const SHUF_COST = 3, mvs = () => path.reduce((a, p) => a + (p[0] === 's' ? SHUF_COST : 1), 0), helped = () => hintUsed || shufUsed;
  let sprites = [], zaps = [], won = false, playing = false, busyT = 0, t = 0, msg = null, dead = false;
  let run = { score: 0, n: 0, from: 1 }, card = null;   // ♾️ this run's banked points / levels cleared; card = the "level cleared" card

  /* ---------- boards ---------- */
  // boards come from DeskBoards (worker); today's daily is also kept in the store so reopening the game is instant
  function board(seed, n, p, o) {
    const c = store.get('desk_gen6', null);
    if (c && c.seed === seed && c.N === n) return Promise.resolve(c);
    return DeskBoards.get(seed, n, p, o).then(b => { const rec = { seed, N: n, P: p, g: b.g, par: b.par }; if (seed === daySeed) store.set('desk_gen6', rec); return rec; });
  }
  // ♾️ climb: levels 1–5 on 5×5 (6–10 pairs), 6–11 on 6×6 (11–16), then 7×7 (16 pairs, up to 22 from level 18 on)
  const xLv = () => store.get('desk_xlv', 1);
  const xSize = L => L <= 5 ? [5, 5 + L] : L <= 11 ? [6, 5 + L] : [7, Math.min(22, 4 + L)];
  let L = 0, tok = 0, loading = false;
  const xOpts = L => DC.OPTS.x(L), xBoard = L => { const [n, p] = xSize(L); return board('desk|x|' + L, n, p, xOpts(L)); };
  function start(m, resume, cont) {
    mode = m; store.set('desk_last', m);
    const cur = store.get('desk_cur6', null), keep = resume && cur && cur.m === m && (m !== 'day' || cur.seed === daySeed);
    L = m === 'x' ? (keep && cur.L ? cur.L : xLv()) : 0;
    if (!cont) run = { score: 0, n: 0, from: L };
    const seed = m === 'day' ? daySeed : m === 'x' ? 'desk|x|' + L : 'desk|p|' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const [n, p] = m === 'x' ? xSize(L) : m === 's' ? [5, 8] : [6, 12], o = m === 'x' ? xOpts(L) : DC.OPTS[m];
    const my = ++tok;
    const go = rec => {
      if (my !== tok) return;   // a newer start won
      loading = false; card = null; B = rec;
      N = B.N; CS = BW / N; G = B.g.slice(); path = []; hist = []; hintUsed = false; shufUsed = false; shufAsk = -9; thinking = false; hintMv = null; sel = -1; won = false; dead = false; msg = null;
      if (keep) { hintUsed = !!cur.h; shufUsed = !!cur.s;
        for (const mv of cur.p) { if (mv[0] === 's') { hist.push(G); G = mv[1].slice(); path.push(mv); continue; }
          const r = DC.move(G, N, mv[0], mv[1], mv[2]); if (!r) break; hist.push(G); G = r.g; path.push(mv); } }
      build(); playing = true; save(); hud(); if (keep && path.length) checkDead();
      if (m === 'x') xBoard(L + 1);   // the next level builds in the background while this one is played
    };
    if (keep) return go({ seed: cur.seed, N: cur.N, P: cur.P, g: cur.g, par: cur.par });
    loading = true; playing = false; sel = -1; hud();
    board(seed, n, p, o).then(go);
  }
  const save = () => store.set('desk_cur6', won ? null : { m: mode, seed: B.seed, N: B.N, P: B.P, g: B.g, par: B.par, p: path, h: hintUsed ? 1 : 0, s: shufUsed ? 1 : 0, L });
  function build() { sprites = []; G.forEach((v, i) => { if (v) sprites.push({ t: v, cell: i, px: i % N, py: (i / N) | 0, pop: -((i % N) + ((i / N) | 0)) * .05 }); }); }
  const isDay = () => mode === 'day';
  const dayScore = mv => { const p = B.par, base = mv <= p ? 1000 + (p - mv) * 50 : Math.max(100, 1000 - (mv - p) * 40); return Math.max(100, base - (helped() ? 300 : 0)); };
  const starsFor = mv => { const s = mv <= B.par ? 3 : mv <= B.par + 3 ? 2 : 1; return helped() ? Math.min(2, s) : s; };
  function hud() {
    q('mode').innerHTML = mode === 'x' ? (PH ? `♾️ <b>${L}</b>` : `♾️ <b>ด่าน ${L}</b>`) : PH ? (isDay() ? '📅' : `🎲 <b>${N}×${N}</b>`) : isDay() ? '📅 <b>ประจำวัน</b>' : `🎲 <b>ฝึก ${N}×${N}</b>`;
    q('mvl').textContent = PH ? '' : 'ขยับ '; q('parl').textContent = PH ? '/' : ' · เป้า '; q('lfl').textContent = PH ? '' : 'เหลือ ';
    q('mv').textContent = mvs(); q('par').textContent = B ? B.par : '-'; q('left').textContent = G ? DC.left(G) : 0;
    q('sc').textContent = !B ? '' : isDay() ? `${dayScore(mvs())}${PH ? '' : ' แต้ม'}` : '⭐'.repeat(starsFor(mvs())) + (mode === 'x' && run.score ? ` · รอบนี้ ${run.score}` : '');
    root.querySelectorAll('[data-k=xend]').forEach(e => { const b = e.closest('button'); if (b) b.style.display = mode === 'x' ? '' : 'none'; });
    const cost = isDay() ? '(−300 แต้ม)' : PH ? '≤⭐⭐' : '(ได้สูงสุด ⭐⭐)';
    root.querySelectorAll('[data-k=hs]').forEach(e => { e.textContent = helped() ? '' : cost; });
    root.querySelectorAll('[data-k=ss]').forEach(e => { e.textContent = `+${SHUF_COST}` + (helped() || PH ? '' : ' ' + cost); });
  }

  /* ---------- actions ---------- */
  const busy = () => !playing || won || t < busyT || api.paused || thinking;
  const spAt = c => sprites.find(s => s.cell === c && !s.die);
  // move tile i k cells in direction d; a dragged tile starts from where the pointer left it (sp.px/py)
  function act(i, d, k) {
    if (busy()) return false;
    const r = DC.move(G, N, i, d, k), sp = spAt(i);
    if (!r) { if (sp) sp.shake = .35; api.sfx('bad'); msg = { s: 'วางได้เฉพาะช่องที่เก็บคู่ได้ (ช่องเหลือง)', t: 2.5 }; return false; }
    hist.push(G); G = r.g; path.push([i, d, k]); hintMv = null; msg = null; dead = false;
    sel = sel === i && !r.pairs.length ? r.to : -1;   // keyboard players keep their tile selected
    // the dragged tile and the row it pushed slide from wherever the drag left them (all sprites found before any moves)
    const tx = r.to % N, ty = (r.to / N) | 0, dist = Math.abs(tx - sp.px) + Math.abs(ty - sp.py), dur = Math.min(.22, .05 + dist * .04);
    const sps = r.moved.map(([a]) => spAt(a));
    r.moved.forEach(([, b], n) => { const x = sps[n]; if (!x) return; x.cell = b; x.from = [x.px, x.py]; x.to = [b % N, (b / N) | 0]; x.t0 = t; x.dur = dur; });
    busyT = t + dur;
    api.sfx(r.moved.length > 1 ? 'stamp' : 'tick');
    if (r.pairs.length) {
      // the dragged tile's pair clears first, then each further pair a beat later (a line flashes between the two)
      const pairs = r.pairs, STEP = .22, last = pairs.length - 1;
      const dying = pairs.map(([a, b]) => [spAt(a), spAt(b)]);
      busyT += .12 + last * STEP;
      pairs.forEach(([a, b], n) => api.after(dur + n * STEP, () => {
        for (const x of dying[n]) if (x) x.die = t;
        zaps.push({ a, b, t0: t });
        for (const c of [a, b]) fx.burst(BX + (c % N + .5) * CS, BY + (((c / N) | 0) + .5) * CS, { n: 14, colors: CONFETTI, speed: 260, grav: 420, size: 6, shape: 'paper', life: .8 });
        const done = n === last && DC.empty(G), mx = BX + ((a % N + b % N) / 2 + .5) * CS, my = BY + (((a / N) | 0) + ((b / N) | 0)) / 2 * CS;
        fx.text(mx, my, done ? '✨ โต๊ะเรียบร้อย!' : n ? `🔗 ต่อเนื่อง ×${n + 1}` : '✓ เก็บแล้ว', { color: n ? PAL.pink : PAL.green, size: done ? 34 : 24 + Math.min(n, 3) * 3 });
        fx.shake(2 + n, .12); api.sfx(done ? 'level' : 'good');
        if (n === last) { hud(); if (done) win(); }
      }));
    }
    save(); hud();
    checkDead();   // every move clears, so any move can leave a dead end
    return true;
  }
  // a dead desk (no clearing move left, or sure there's no way to clear it all) gets a banner and a lit 🔀 สลับ.
  // Runs in the worker; "the solver gave up" (big desks) is not dead. A reply for an older desk is ignored.
  function checkDead() {
    if (won || !G || DC.empty(G)) return;
    if (!DC.nexts(G, N).length) { dead = true; return; }
    if (deadJob) return;   // one check at a time; when it comes back for an older desk it runs again for this one
    const g = G; deadJob = true;
    DeskBoards.status(g, N).then(r => { deadJob = false; if (won) return; if (G === g) dead = r.st === 'dead'; else checkDead(); });
  }
  function undo() {
    if (!playing || won || t < busyT || !hist.length) return;
    G = hist.pop(); path.pop(); sel = -1; hintMv = null; msg = null; dead = false; shufAsk = -9; zaps = []; build(); sprites.forEach(s => s.pop = 1);
    save(); hud(); api.sfx('tick'); checkDead();
  }
  function restart() {
    if (!playing || won || t < busyT) return;
    G = B.g.slice(); path = []; hist = []; sel = -1; hintMv = null; msg = null; dead = false; shufAsk = -9; build(); save(); hud(); api.sfx('tick');   // help used stays used
  }
  // 💡 the next move of a solution, found in the worker (careful pass, then a greedy one for big desks)
  function hint() {
    if (busy()) return;
    if (dead) { msg = { s: 'ทางตันแล้ว ใบ้ไม่ได้ · กด 🔀 สลับ หรือ ↩️ ย้อน', t: 2.5 }; return; }
    const g = G; thinking = true; msg = { s: '💡 กำลังคิด…', t: 30 }; sel = -1;
    DeskBoards.status(g, N).then(r => {
      thinking = false; msg = null; if (G !== g || won) return;
      if (r.st === 'dead') { dead = true; return; }
      if (r.st !== 'ok' || !r.path.length) { msg = { s: 'คิดไม่ออก 😅 ลองขยับเองก่อน หรือกด 🔀 สลับ', t: 3 }; return; }
      if (!hintUsed) { hintUsed = true; save(); hud(); }
      hintMv = r.path[0];
    });
  }
  // 🔀 สลับ: re-deal the tiles left. Stuck desk = one tap; otherwise the first tap asks (second tap within 3 s deals).
  // Seeded by the desk + moves so far, so the daily shuffle is the same for everyone at the same spot.
  function reshuffle() {
    if (busy() || DC.empty(G)) return;
    if (!dead && t - shufAsk > 3) { shufAsk = t; msg = { s: `กด 🔀 อีกครั้งเพื่อสลับ · +${SHUF_COST} ครั้ง${helped() ? '' : isDay() ? ' · −300 แต้ม' : ' · ได้สูงสุด ⭐⭐'}`, t: 3 }; api.sfx('tick'); return; }
    shufAsk = -9; const g = G, seed = B.seed + '|sh|' + path.length + '|' + g.join('');
    thinking = true; msg = { s: '🔀 กำลังสลับ…', t: 30 }; sel = -1; hintMv = null;
    DeskBoards.shuffle(g, N, seed).then(ng => {
      thinking = false; msg = null; if (G !== g || won) return;
      if (!ng) { msg = { s: 'สลับไม่ได้ในตอนนี้ ลอง ↩️ ย้อน แล้วกดใหม่', t: 3 }; api.sfx('bad'); return; }
      hist.push(G); G = ng; path.push(['s', ng.slice()]); shufUsed = true; dead = false; zaps = [];
      build(); fx.shake(3, .15); api.sfx('stamp');
      fx.text(W / 2, BY + BW / 2, `🔀 สลับแล้ว +${SHUF_COST}`, { color: PAL.pink, size: 30 });
      save(); hud();
    });
  }
  function win() {
    won = true; playing = false; store.set('desk_cur6', null);
    const mv = mvs();
    for (let k = 0; k < 4; k++) fx.burst(W / 2 + (k - 1.5) * 120, H / 2, { n: 20, colors: CONFETTI, speed: 360, grav: 500, size: 6, shape: 'paper', life: 1.2 });
    if (isDay()) {
      // daily: fewest moves wins the ranking; only the first clear of the day pays full coins
      const score = dayScore(mv), rec = dayRec(), first = !rec.best;
      if (score > rec.best) store.set('desk_day', { d: today, best: score });
      api.after(1.4, () => api.end(score, `${mv} ครั้ง · เป้า ${B.par}${hintUsed ? ' · ใช้คำใบ้' : ''}${shufUsed ? ' · ใช้สลับ' : ''}`, true, { daily: 1, moves: mv, par: B.par, award: first ? score : 20 }));
    } else if (mode === 'x') {
      // climb: bank the level, show the card on the desk, then the next desk drops straight in (no screens between)
      const st = starsFor(mv), gain = 40 + L * 10 + st * 20, best = store.get('desk_xtop', 0), top = L > best;
      store.set('desk_xlv', L + 1); if (top) store.set('desk_xtop', L);
      run.score += gain; run.n++; run.top = run.top || top;
      api.checkpoint(run.score, runText(L), false, { level: L, levels: run.n, stars: st });
      const [n2] = xSize(L + 1);
      card = { L, st, gain, mv, par: B.par, top, next: `ด่าน ${L + 1} · ${n2}×${n2}${n2 > N ? ' โต๊ะใหญ่ขึ้น!' : ''}`, t0: t };
      api.sfx('level');
      api.after(1.9, () => start('x', false, true));   // the card stays up until the next desk is ready
    } else {
      const st = starsFor(mv), score = 30 + st * 30 + (N === 6 ? 30 : 0);
      api.after(1.4, () => api.end(score, `ฝึก ${N}×${N} · ${'⭐'.repeat(st)} · ${mv} ครั้ง (เป้า ${B.par})`, false, { moves: mv, par: B.par, stars: st }));
    }
  }

  const runText = last => run.n ? `♾️ ด่าน ${run.from}${last > run.from ? `–${last}` : ''} · ผ่าน ${run.n} ด่าน${run.top ? ' · 🏅 ไกลสุดใหม่' : ''}` : '♾️ ยังไม่ผ่านด่านในรอบนี้';
  // ⏹ จบรอบ: the one result screen of a climb run (the desk in progress stays saved to carry on later)
  function endRun() {
    if (mode !== 'x' || !playing || won || card || api.paused) return;
    playing = false;
    api.end(run.score, `${runText(L - 1)} · ต่อไป ด่าน ${L}`, false, { level: L - 1, levels: run.n });
  }

  /* ---------- input: drag a tile (it follows the pointer along one line), or tap a tile then tap a free cell ---------- */
  let down = null;
  const cellAt = p => { const x = Math.floor((p.x - BX) / CS), y = Math.floor((p.y - BY) / CS); return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x; };
  const snapBack = sp => { if (!sp) return; sp.from = [sp.px, sp.py]; sp.to = [sp.cell % N, (sp.cell / N) | 0]; sp.t0 = t; sp.dur = .12; };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); if (!G) return; try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    const p = at(e), c = cellAt(p), sp = c >= 0 && G[c] && !busy() ? spAt(c) : null;
    down = { x: p.x, y: p.y, c, sp, axis: null, off: 0, moved: false, push: [] };
  });
  cv.addEventListener('pointermove', e => {
    if (!down || !down.sp || busy()) return;
    const p = at(e), dx = p.x - down.x, dy = p.y - down.y, c = down.c, sp = down.sp;
    if (!down.moved && Math.hypot(dx, dy) < 8) return;
    // pick the line by the bigger pull; the pointer can change its mind while the tile is still near home
    if (!down.axis || Math.abs(down.off) < CS * .25) down.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    const v = down.axis === 'x' ? dx : dy, lo = -DC.reach(G, N, c, down.axis === 'x' ? 3 : 0) * CS, hi = DC.reach(G, N, c, down.axis === 'x' ? 1 : 2) * CS;
    down.off = Math.max(lo, Math.min(hi, v)); down.moved = true; sel = c; hintMv = null;
    // the row of tiles touching it ahead (in the way it is pulled now) moves with it; any left behind go home
    const dir = down.axis === 'x' ? (down.off >= 0 ? 1 : 3) : (down.off >= 0 ? 2 : 0);
    const row = down.off ? DC.block(G, N, c, dir).map(spAt).filter(Boolean) : [sp];
    for (const x of down.push) if (!row.includes(x)) { x.px = x.cell % N; x.py = (x.cell / N) | 0; }
    for (const x of row) { x.px = x.cell % N + (down.axis === 'x' ? down.off / CS : 0); x.py = ((x.cell / N) | 0) + (down.axis === 'y' ? down.off / CS : 0); delete x.t0; }
    down.push = row;
  });
  cv.addEventListener('pointerup', () => {
    if (!down) return; const { c, sp, axis, off, moved, push } = down; down = null;
    if (!moved) { tap(c); return; }
    const k = Math.round(off / CS);
    if (!k) { push.forEach(snapBack); snapBack(sp); sel = -1; return; }
    if (!act(c, axis === 'x' ? (k > 0 ? 1 : 3) : (k > 0 ? 2 : 0), Math.abs(k))) { push.forEach(snapBack); snapBack(sp); }
    sel = -1;
  });
  cv.addEventListener('pointercancel', () => { if (down && down.sp) { down.push.forEach(snapBack); snapBack(down.sp); } down = null; });
  // free cells tile i can go to that clear a pair (match-only rule): [cell, d, k]
  const targets = i => { const out = []; for (let d = 0; d < 4; d++) { const [dx, dy] = DC.DIRS[d]; for (let k = 1, n = DC.reach(G, N, i, d); k <= n; k++) if (DC.move(G, N, i, d, k)) out.push([(((i / N) | 0) + dy * k) * N + i % N + dx * k, d, k]); } return out; };
  function tap(c) {
    if (busy()) return;
    if (c < 0) { sel = -1; return; }
    const tg = sel >= 0 && c !== sel ? targets(sel).find(x => x[0] === c) : null;
    if (G[c] && !tg) { sel = sel === c ? -1 : c; if (sel >= 0) { api.sfx('tick'); if (!targets(sel).length) msg = { s: 'ชิ้นนี้ยังเก็บคู่ไม่ได้ ลองชิ้นอื่น', t: 2 }; } return; }
    if (sel < 0) return;
    if (!tg) { msg = { s: 'วางได้เฉพาะช่องเหลือง (วางแล้วต้องเก็บคู่ได้)', t: 2.5 }; return; }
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
        ctx.save(); ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t * 30; ctx.lineWidth = 3; ctx.strokeStyle = m.pairs.length ? PAL.yel : 'rgba(255,255,255,.75)';
        if (m.pairs.length) rrect(ctx, x + 7, y + 7, CS - 14, CS - 14, 10, 'rgba(255,214,74,.25)');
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
    if (loading && !card) { rrect(ctx, W / 2 - 150, BY + BW / 2 - 30, 300, 60, 30, 'rgba(255,255,255,.92)'); txt(ctx, '🗂️ กำลังจัดโต๊ะ…', W / 2, BY + BW / 2, 22, PAL.ink, 'center', 700); }
    if (card) {
      // "level cleared" card: pops in, holds, then the next desk takes over
      const k = Math.min(1, (t - card.t0) / .25), sc = .85 + .15 * (1 - Math.pow(1 - k, 3)), cx = W / 2, cy = H / 2 - 10;
      ctx.save(); ctx.fillStyle = 'rgba(43,33,64,.35)'; ctx.fillRect(BX, BY, BW, BW); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.globalAlpha = k;
      rrect(ctx, -200, -105, 400, 210, 24, '#fffaf0'); ctx.lineWidth = 4; ctx.strokeStyle = PAL.yel; ctx.beginPath(); ctx.roundRect(-200, -105, 400, 210, 24); ctx.stroke();
      txt(ctx, `✨ ผ่านด่าน ${card.L}!`, 0, -62, 32, PAL.ink, 'center', 800);
      txt(ctx, '⭐'.repeat(card.st) + '☆'.repeat(3 - card.st), 0, -20, 30, PAL.ink);
      txt(ctx, `${card.mv} ครั้ง (เป้า ${card.par}) · +${card.gain} · รอบนี้ ${run.score}`, 0, 18, 18, PAL.muted, 'center', 700);
      txt(ctx, card.top ? `🏅 ไกลสุดใหม่ · ▶ ${card.next}` : `▶ ${card.next}`, 0, 62, 20, '#d2691e', 'center', 800);
      ctx.restore();
    }
    const banner = msg ? [msg.s, '#ffffff', PAL.ink] : dead && !won ? ['ทางตันแล้ว 😅 กด 🔀 สลับ หรือ ↩️ ย้อน', '#ffe6ee', '#d23a6a'] : sel >= 0 && !won && !(down && down.moved) ? ['ลากไปวาง หรือแตะช่องเหลือง · วางได้เฉพาะที่เก็บคู่ได้', '#ffffff', PAL.muted] : null;
    if (banner) { rrect(ctx, W / 2 - 266, H - 50, 532, 42, 21, banner[1]); txt(ctx, banner[0], W / 2, H - 29, 20, banner[2], 'center', 700); }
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
    const key = [path.length, sel, dead, won, thinking, !!msg, !!hintMv, sprites.length, cv.width, cv.height, api.paused, !!card, L, loading].join();
    if (key !== lastKey) { lastKey = key; wake(); }
    if (t - stillSince < 2 || sel >= 0 || hintMv || down || zaps.length || card || loading || t < busyT + .5) draw();
  });
  draw();

  /* ---------- intro ---------- */
  const dr = dayRec(), cur = store.get('desk_cur6', null), btns = [];
  const dayBtn = { label: dr.best ? `📅 ด่านประจำวัน <small>(วันนี้ ${dr.best})</small>` : '📅 ด่านประจำวัน', go() { start('day', !!(cur && cur.m === 'day')); } };
  if (cur && cur.p && cur.p.length && (cur.m !== 'day' || cur.seed === daySeed)) {
    btns.push({ label: cur.m === 'day' ? '▶ เล่นต่อ ด่านประจำวัน' : cur.m === 'x' ? `▶ เล่นต่อ ♾️ ด่าน ${cur.L}` : `▶ เล่นต่อ ฝึก ${cur.N}×${cur.N}`, primary: true, go() { start(cur.m, true); } });
    if (cur.m !== 'day') btns.push(dayBtn);
  } else if (store.get('desk_last', '') === 'x') {
    btns.push({ label: `▶ ♾️ ด่าน ${xLv()}`, primary: true, go() { start('x', false); } }, dayBtn);
  } else { dayBtn.primary = true; btns.push(dayBtn); }
  const xb = store.get('desk_xtop', 0), xBtn = { label: `♾️ ไต่ด่าน · ด่าน ${xLv()}${xb ? ` <small>(ไกลสุด ${xb})</small>` : ''}`, go() { start('x', false); } };
  if (!btns.some(b => b.label.includes('♾️'))) btns.push(xBtn);
  btns.push({ label: '🎲 ฝึก 5×5', go() { start('s', false); } }, { label: '🎲 ฝึก 6×6', go() { start('m', false); } });
  api.intro({ how: `<p>🗂️ <b>ลากของ</b>บนโต๊ะไปวางตรงไหนก็ได้ในแนวเดียวกัน (บน ล่าง ซ้าย ขวา) ถ้าชนของข้างหน้า จะ<b>ดันทั้งแถวที่ติดกันไปด้วย</b> (ข้ามไม่ได้) · <b>ต้องวางให้มองเห็นของที่เหมือนกัน</b> (แถวหรือคอลัมน์เดียวกัน ไม่มีอะไรขวาง ไม่ต้องติดกัน) ทั้งคู่หายไป (วางที่อื่นไม่ได้) · เก็บโต๊ะให้เกลี้ยง</p>
      <p>🪤 บางโต๊ะมี<b>กับดัก</b>: เก็บคู่ผิดลำดับแล้วอาจตัน คิดก่อนวาง · ด่านสูงมีของหลายแบบขึ้น (สูงสุด 14 แบบ) คู่ยิ่งหายาก</p>
      <p>🔗 เก็บคู่หนึ่งแล้วทางเปิด คู่อื่นที่มองเห็นกันจะหายต่อเองเป็น<b>ต่อเนื่อง</b> · แตะของ 1 ครั้งจะเห็นช่องสีเหลือง = ช่องที่วางแล้วเก็บคู่ได้</p>
      <p>⏳ ไม่จับเวลา · ↩️ ย้อนได้ไม่จำกัด · ทำได้ใน<b>เป้า</b> = ⭐⭐⭐ · ใบ้ได้สูงสุด ⭐⭐</p>
      <p>🔀 <b>สลับ</b> เมื่อตัน: ของที่เหลือย้ายไปที่ใหม่ (รับรองว่าเก็บต่อได้) · นับ +3 ครั้ง และนับเป็นตัวช่วยเหมือนใบ้</p>
      <p>📅 <b>ด่านประจำวัน</b> 6×6 เหมือนกันทั้งออฟฟิศ ใช้ครั้งน้อยที่สุดได้อันดับ (ต่ำกว่าเป้า = โบนัส)</p>
      <p>♾️ <b>ไต่ด่าน</b> ด่านต่อกันไม่มีที่สิ้นสุด ผ่านแล้วโต๊ะถัดไปมาต่อเลย แต้มสะสมทั้งรอบ กด ⏹ จบรอบ เมื่ออยากพัก (ออกกลางคันก็ได้เหรียญ) ยิ่งสูงโต๊ะยิ่งใหญ่ ของยิ่งเยอะ · ด่านเลขเดียวกันได้โต๊ะเหมือนกันทุกคน</p>`, buttons: btns });
  if (window.__TEST__) window.__desk = { act, tap, undo, restart, hint, reshuffle, start, get thinking() { return thinking; }, get shufUsed() { return shufUsed; }, mvs, get G() { return G; }, get B() { return B; }, get N() { return N; }, get path() { return path; }, get won() { return won; }, get busy() { return busy(); }, get L() { return L; }, get sprites() { return sprites; }, get sel() { return sel; }, targets, get dead() { return dead; }, get run() { return run; }, get card() { return card; }, get loading() { return loading; }, endRun, tick(n = 1) { for (let k = 0; k < n; k++) { const d = fx.step(1 / 60); t += d || 0; } } };
  return {};
}
