// forest.js — 🌲 ป่าริมหมู่บ้าน, life skills phase 2 (2 Dec 2026). Plan: _test/plan-skills-phase2.md, lessons: _test/references-gathering.md
// · Village projects: an office-wide coin fund (online.js rooms/_vil/proj). 🛤️ opens the gate (foraging), 🎣 the fishing spots,
//   ⛏️ the mine (later). Projects open one after another; ของป่า and fish can go in too (fixed worth, no coins back).
// · Foraging: 12 finds every Bangkok day, same spots for everyone, each player picks their own; one shake a day per tree.
// · Chopping (3 Dec 2026): 🪓 ขวาน from the tree card; chop a shaken tree for 🪵 ไม้, then it rests 2 min for everyone (rooms/_vil/trees).
// · Fishing: cast → 0–3 nibbles → bite → tap within 0.6 s (+0.02 s a level, ≤ 1.1 s). Fish by Bangkok hour and spot; 📖 สมุดปลา.
// Classic script, loaded before village.js; village.js calls Forest.init(bridge) and forwards ticks, drawing, taps and card buttons.
// Saved in prog.fx = { d, fp: [picked find], sh: [shaken tree], ch: chops today, bag: {id: n}, book: {fish: n}, rod, axe, sd, sn (sold today) }.
'use strict';
const Forest = (() => {
  let V = null, proj = {}, trees = {}, taken = {}, watching = false, t = 0;   // taken = today's finds someone picked { i: { k, n } } (shared)
  const PROJ = [
    { id: 'path', n: '🛤️ ทางเดินเข้าป่า', cost: 150000, opens: 'เปิดประตูป่า · เก็บของป่า · เขย่าต้นไม้' },
    { id: 'pier', n: '🎣 ท่าน้ำ', cost: 200000, opens: 'เปิดจุดตกปลา 5 จุด: แม่น้ำ · บึง · ปลายท่าน้ำ (น้ำลึก)' },
    { id: 'mine', n: '⛏️ ปากเหมือง', cost: 300000, opens: 'เปิดเหมือง · ขุดแร่ (เร็ว ๆ นี้)' }];
  const GIVE = [500, 2000, 10000], FINDS = 12, SELL_CAP = 300, ROD_PRICE = 1500, AXE_PRICE = 1000, REST = 120e3, CHOP_CAP = 30;
  // ของป่า: [emoji, name, weight, rare, worth]
  const FOR = { hed: ['🍄', 'เห็ดฟาง', 30, 0, 6], toey: ['🌿', 'ใบเตย', 25, 0, 4], takrai: ['🌾', 'ตะไคร้', 22, 0, 4], nor: ['🎋', 'หน่อไม้', 18, 0, 8],
    dok: ['🌼', 'ดอกไม้ป่า', 20, 0, 5], khon: ['🍄', 'เห็ดโคน', 0, 1, 25], nest: ['🪺', 'รังนก', 0, 1, 30], wood: ['🪵', 'ไม้', 0, 0, 10] };
  // fish: [emoji, name, tier 0 common / 1 uncommon / 2 rare / 3 very rare, where r river · p pond · d deep, Bangkok hours [from, to), worth]
  const FISH = { nil: ['🐟', 'ปลานิล', 0, 'rpd', [0, 24], 8], tub: ['🐟', 'ปลาทับทิม', 0, 'pd', [6, 18], 10], tap: ['🐟', 'ปลาตะเพียน', 0, 'r', [0, 24], 8],
    chon: ['🐟', 'ปลาช่อน', 1, 'pd', [16, 9], 18], duk: ['🐟', 'ปลาดุก', 1, 'p', [18, 6], 16], bu: ['🐟', 'ปลาบู่', 1, 'rd', [0, 24], 18],
    kung: ['🦐', 'กุ้งแม่น้ำ', 1, 'r', [17, 7], 20], krai: ['🐠', 'ปลากราย', 2, 'd', [0, 24], 40], suea: ['🐯', 'ปลาเสือตอ', 3, 'd', [5, 8], 80] };
  const TIER = ['ธรรมดา', 'ไม่ค่อยเจอ', 'หายาก', 'หายากมาก'], TW = [60, 28, 9, 3], TXP = [8, 15, 30, 30];
  const icOn = () => typeof Icon !== 'undefined' && Icon.ready();
  const lab = (ic, em, txt) => icOn() ? [txt, ic] : [`${em} ${txt}`, null];   // pixel icon on the sign, emoji until the sheet loads
  const icH = (id, px, em) => icOn() && Icon.has(id) ? Icon.html(id, px) : em;
  const fmtN = n => Math.round(n).toLocaleString('en-US');
  const bkk = () => new Date(Date.now() + 7 * 3600e3), bkkDay = () => bkk().toISOString().slice(0, 10), bkkH = () => { const d = bkk(); return d.getUTCHours() + d.getUTCMinutes() / 60; };
  const inHours = ([a, b], h) => a <= b ? h >= a && h < b : h >= a || h < b;
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const sk = () => typeof Skills !== 'undefined' ? Skills : null;
  const lv = id => sk() ? sk().level(id) : 0, bon = (id, k) => sk() ? sk().bonus(id, k) : 0;
  const xpAdd = (id, n, why) => sk() && sk().add(id, n, why);
  const econ = (k, n) => typeof Stats !== 'undefined' && Stats.econ(k, n);

  /* ---------- save ---------- */
  function st() { const p = Prog.get(), x = p.fx || (p.fx = {}); x.bag ||= {}; x.book ||= {}; if (x.d !== bkkDay()) { x.d = bkkDay(); x.fp = []; x.sh = []; x.ch = 0; } return p; }
  const fx = () => st().fx;
  function bagAdd(id, n = 1) { const p = st(); p.fx.bag[id] = (p.fx.bag[id] | 0) + n; Prog.put(p); }
  const itemOf = id => FOR[id] ? { e: FOR[id][0], n: FOR[id][1], w: FOR[id][4], fish: 0 } : FISH[id] ? { e: FISH[id][0], n: FISH[id][1], w: FISH[id][5], fish: 1 } : null;
  const bagItems = () => Object.entries(fx().bag).filter(([id, n]) => n > 0 && itemOf(id));
  const bagWorth = () => bagItems().reduce((s, [id, n]) => s + itemOf(id).w * n, 0);

  /* ---------- village projects (shared fund) ---------- */
  const have = id => (proj[id] && proj[id].n) | 0;
  const P = id => PROJ.find(p => p.id === id);
  const done = id => !!P(id) && have(id) >= P(id).cost;
  const cur = () => PROJ.find(p => !done(p.id)) || null;
  const gateOpen = () => done('path'), fishOpen = () => done('pier');
  function watch() { if (watching || !V || !V.O() || !V.O().watchProj) return; watching = true; V.O().watchProj(v => { proj = v || {}; V.rerender(isFx); });
    if (V.O().watchTrees) V.O().watchTrees(v => { trees = v || {}; });
    if (V.O().watchFinds) V.O().watchFinds(v => { const was = taken; taken = v && v.d === bkkDay() ? v.p || {} : {}; stolen(was); }); }
  async function give(id, n, items) {
    const p0 = Prog.get(), coins = p0.coins | 0, name = V.myName(), k = V.myKey(), Pj = P(id);
    if (!Pj || done(id) || cur() !== Pj) return; if (!name) return V.toast('ตั้งชื่อก่อน แล้วค่อยร่วมทำโครงการนะ');
    if (!V.O() || !V.O().txProj) return V.toast('ต่อเน็ตไม่ได้ ลองใหม่อีกครั้ง');
    n = Math.min(n, Pj.cost - have(id)); if (n <= 0) return;
    if (!items && coins < n) return V.toast(`เหรียญไม่พอ (มี 🪙 ${fmtN(coins)})`);
    const kept = items ? { ...fx().bag } : null;
    if (items) { const p = st(); p.fx.bag = {}; Prog.put(p); } else { const p = Prog.get(); p.coins = coins - n; Prog.put(p); }
    let r = null; try { r = await V.O().txProj(id, c => { c = c || { n: 0, by: {}, nm: {} }; if ((c.n | 0) >= Pj.cost) return; c.n = Math.min(Pj.cost, (c.n | 0) + n);
      c.by = c.by || {}; c.nm = c.nm || {}; c.by[k] = (c.by[k] | 0) + n; c.nm[k] = name; c.t = Date.now(); return c; }); } catch (e) { r = null; }
    if (!r || !r.committed) { if (!items) { const p = Prog.get(); p.coins = (p.coins | 0) + n; Prog.put(p); } else { const p = st(); p.fx.bag = kept; Prog.put(p); } V.toast('ร่วมทำไม่สำเร็จ ลองใหม่อีกครั้ง'); V.rerender(isFx); return; }
    econ(items ? 'proj_items' : 'out_proj', n); V.renderBar();
    V.toast(`${Pj.n.split(' ')[0]} ร่วมทำ ${items ? 'ด้วยของป่า/ปลา ' : ''}+${fmtN(n)} 🪙 · ขอบคุณครับ`);
    if (have(id) + n >= Pj.cost) V.feed(`${Pj.n} ของหมู่บ้านเสร็จแล้ว! ${Pj.opens}`);
    V.rerender(isFx);
  }
  function projCard() {
    const c = cur(), mine = k => PROJ.map(p => (proj[p.id] && proj[p.id].by && proj[p.id].by[k]) | 0).reduce((a, b) => a + b, 0), k = V.myKey();
    let h = `<h4>🏗️ โครงการหมู่บ้าน</h4><p class="muted">ทุกคนในออฟฟิศช่วยกันลงเหรียญ เต็มเมื่อไรก็เปิดให้ทุกคนใช้ · ทำทีละโครงการ</p>`;
    for (const p of PROJ) { const n = have(p.id), ok = n >= p.cost, on = p === c, pct = Math.min(100, n / p.cost * 100);
      const top = Object.entries((proj[p.id] || {}).by || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([kk, v]) => `${V.esc(((proj[p.id] || {}).nm || {})[kk] || '?')} ${fmtN(v)}`).join(' · ');
      h += `<div class="vil-stg${ok ? ' done' : on ? ' cur' : ''}" style="grid-template-columns:1fr auto"><span><b>${p.n}</b> · ${ok ? 'เสร็จแล้ว ✔' : `🪙 ${fmtN(n)} / ${fmtN(p.cost)}`}<br><small>${p.opens}</small>`
        + (on || ok ? `<div class="vil-pb"><i style="width:${pct.toFixed(1)}%"></i></div>` : '') + (top ? `<small>ลงมากสุด: ${top}</small>` : '') + `</span><span>${ok ? '✔' : on ? '⏳' : '🔒'}</span></div>`; }
    if (c) { const coins = Prog.get().coins | 0, w = bagWorth();
      h += `<div class="row" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${GIVE.map(g => `<button class="btn${g === GIVE[0] ? ' primary' : ''}" type="button" data-a="fxGive" data-n="${g}"${coins < Math.min(g, c.cost - have(c.id)) ? ' disabled' : ''}>+🪙 ${fmtN(g)}</button>`).join('')}`
        + (w ? `<button class="btn" type="button" data-a="fxGiveBag">🧺 ใส่ของป่า/ปลาทั้งหมด (= 🪙 ${fmtN(w)})</button>` : '') + `</div><p class="muted" style="font-size:12px">คุณลงไปแล้ว 🪙 ${fmtN(mine(k))} · มี 🪙 ${fmtN(coins)}</p>`; }
    if (gateOpen()) h += `<button class="btn primary" type="button" data-a="fxEnter" style="margin-top:6px">🌲 เข้าป่า</button>`;
    return h;
  }

  /* ---------- foraging: today's finds + trees ---------- */
  let findDay = '', finds = [];
  function todayFinds() {
    const W = V.W(); if (!W || !W.forest) return []; const d = bkkDay(); if (d === findDay) return finds; findDay = d;
    const r = rng(+d.replace(/-/g, '') % 2147483646 + 7), cells = W.forest.cells.slice(); finds = [];
    for (let i = 0; i < 3; i++) r();
    const pool = Object.keys(FOR).filter(id => FOR[id][2]), tw = pool.reduce((s, id) => s + FOR[id][2], 0);
    if (W.forest.zoneAt) {   // one find in each zone first (its own item), then the rest anywhere
      const zs = [...new Set(cells.map(([x, y]) => W.forest.findsAt(x, y) ? W.forest.zoneAt(x, y) : '').filter(Boolean))];
      for (const z of zs) { const zc = cells.filter(([x, y]) => W.forest.zoneAt(x, y) === z); if (!zc.length) continue; const [x, y] = zc[Math.floor(r() * zc.length)], zf = W.forest.findsAt(x, y);
        cells.splice(cells.findIndex(c => c[0] === x && c[1] === y), 1); finds.push({ i: finds.length, x, y, id: zf[Math.floor(r() * zf.length)] }); } }
    while (finds.length < FINDS && cells.length) { const [x, y] = cells.splice(Math.floor(r() * cells.length), 1)[0];
      if (!finds.every(f => Math.hypot(f.x - x, f.y - y) > 5)) continue;
      let q = r() * tw, id = pool[0]; for (const k of pool) { q -= FOR[k][2]; if (q < 0) { id = k; break; } }
      const zf = W.forest.findsAt && W.forest.findsAt(x, y); if (zf && r() < .7) id = zf[Math.floor(r() * zf.length)];   // the zone's own find most of the time
      finds.push({ i: finds.length, x, y, id }); }
    return finds;
  }
  // finds are SHARED (3 Dec 2026): the same 12 spots for the whole office, first to walk onto one takes it (rooms/_vil/finds)
  const gone = f => !!taken[f.i] || fx().fp.includes(f.i);
  const busy = new Set();
  function stolen(was) {   // a find you were walking to (or standing near) got picked by someone else
    const me = V && V.me(); if (!me) return; const k = V.myKey();
    for (const f of todayFinds()) { const tk = taken[f.i]; if (!tk || was[f.i] || tk.k === k) continue;
      if (Math.hypot(f.x - me.x, f.y - me.y) < 6) V.toast(`🫣 ${tk.n || 'เพื่อน'} เก็บ${itemOf(f.id).n}ไปก่อน!`); } }
  async function pickFind(f) {
    if (gone(f) || busy.has(f.i)) return; busy.add(f.i);
    const k = V.myKey() || '', n = V.myName() || '';
    let r = null; try { r = await V.O().txFinds(v => { const d = bkkDay(); if (!v || v.d !== d) v = { d, p: {} }; v.p = v.p || {}; if (v.p[f.i]) return; v.p[f.i] = { k, n }; return v; }); } catch (e) { r = null; }
    busy.delete(f.i);
    if (!r || !r.committed) { const tk = taken[f.i]; return V.toast(tk ? `🫣 ${tk.n || 'เพื่อน'} เก็บไปก่อนแล้ว` : 'เก็บไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    taken[f.i] = { k, n };
    const p = st(); if (p.fx.fp.includes(f.i)) return; p.fx.fp.push(f.i); Prog.put(p);
    const rare = Math.random() < .03 + bon('forage', 'rare'), id = rare ? 'khon' : f.id, two = Math.random() < bon('forage', 'dbl');
    bagAdd(id, two ? 2 : 1); const it = itemOf(id); econ('fx_forage', 1);
    const W = V.W(); if (W) W.fx.burst((f.x + .5) * 16, f.y * 16 + 10, rare ? 14 : 7, { c: rare ? ['#ffd23f', '#fff'] : ['#7be07b', '#fff'], sp: 34, up: 20, g: 60 });
    xpAdd('forage', rare ? 15 : 6, 'forage');
    V.toast(`${it.e} เก็บ${it.n}${two ? ' ×2' : ''}${rare ? ' ✨ หายาก!' : ''} · เหลือในป่า ${todayFinds().filter(x => !gone(x)).length}/${FINDS}`);
    V.rerender(isFx);
  }
  function shake(i) {
    const W = V.W(), tr = W && W.forest.trees[i]; if (!tr) return; const p = st(); if (p.fx.sh.includes(i)) return V.toast('ต้นนี้เขย่าไปแล้ววันนี้ · พรุ่งนี้มาใหม่');
    p.fx.sh.push(i); Prog.put(p); W.forest.face('up');
    W.fx.burst((tr.x + .5) * 16, tr.y * 16 - 14, 12, { c: ['#4f8f3a', '#5fae4a', '#7be07b'], sp: 30, g: 90, up: 10, life: .8 });
    const r = Math.random(), rare = .04 + bon('forage', 'rare');
    if (r < rare) { bagAdd('nest'); V.toast('🪺 รังนกหล่นลงมา! ✨ หายาก'); xpAdd('forage', 15, 'shake'); }
    else if (r < rare + .3) { const n = 5 + Math.floor(Math.random() * 16); Prog.give(n, 0, 'shake'); V.toast(`🪙 เหรียญหล่นลงมา +${n}`); xpAdd('forage', 4, 'shake'); V.renderBar(); }
    else { const pool = ['hed', 'toey', 'takrai', 'nor', 'dok'], id = pool[Math.floor(Math.random() * pool.length)], it = itemOf(id); bagAdd(id); V.toast(`🌳 เขย่าได้${it.e} ${it.n}`); xpAdd('forage', 4, 'shake'); }
    econ('fx_shake', 1); V.rerender(isFx);
  }

  /* ---------- chopping: an axe, a short chop, then the tree rests for everyone ---------- */
  let C = null, axeFor = -1;   // C = { i, t0, dur, chip }; axeFor = the tree you tapped before buying the axe
  const restLeft = i => Math.max(0, (+(trees[i] && trees[i].u) || 0) - Date.now());
  const chopS = () => Math.max(1.4, 2.4 - .04 * Math.max(0, lv('forage') - 1));   // faster with Foraging level
  const mmss = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function chopStart(i) {
    const W = V.W(), tr = W && W.forest.trees[i]; if (!tr) return;
    if (restLeft(i)) return V.toast(`💤 ต้นนี้กำลังพัก อีก ${mmss(restLeft(i))}`);
    if ((fx().ch | 0) >= CHOP_CAP) return V.toast(`วันนี้ตัดไม้ครบ ${CHOP_CAP} ครั้งแล้ว · พรุ่งนี้มาใหม่`);
    W.forest.face('up'); C = { i, t0: performance.now(), dur: chopS() * 1000, chip: 0 };
  }
  async function chopDone() {
    const c = C; C = null; const W = V.W(), tr = W && W.forest.trees[c.i]; if (!tr) return;
    let r = null; try { r = await V.O().txTree(c.i, v => { if (v && +v.u > Date.now()) return; return { u: Date.now() + REST, k: V.myKey() || '' }; }); } catch (e) { r = null; }
    if (!r || !r.committed) return V.toast(restLeft(c.i) ? '🪓 มีคนตัดต้นนี้ไปก่อนแล้ว · ลองต้นอื่นนะ' : 'ตัดไม่สำเร็จ ลองใหม่อีกครั้ง');
    trees[c.i] = { u: Date.now() + REST };
    const p = st(); p.fx.ch = (p.fx.ch | 0) + 1; Prog.put(p);
    const two = Math.random() < bon('forage', 'dbl'), nest = Math.random() < .02 + bon('forage', 'rare');
    bagAdd('wood', two ? 2 : 1); if (nest) bagAdd('nest'); econ('fx_chop', 1);
    W.fx.burst((tr.x + .5) * 16, tr.y * 16 - 6, 14, { c: ['#8a5a32', '#c48a52', '#4f8f3a'], sp: 36, g: 90, up: 16, life: .8 });
    xpAdd('forage', nest ? 15 : 8, 'chop');
    V.toast(`🪵 ได้ไม้${two ? ' ×2' : ''}${nest ? ' · 🪺 รังนก! ✨' : ''} · ต้นนี้พัก 2 นาที · วันนี้ ${p.fx.ch}/${CHOP_CAP}`); V.rerender(isFx);
  }
  function chopTick() {
    if (!C) return; const W = V.W(), tr = W && W.forest.trees[C.i], me = V.me();
    if (!tr || Math.abs(me.x - tr.x) > .6 || Math.abs(me.y - (tr.y + 1)) > .6) { C = null; return; }
    const now = performance.now();
    if (now - C.chip > 450) { C.chip = now; W.fx.burst((tr.x + .5) * 16, tr.y * 16 + 6, 4, { c: ['#c48a52', '#8a5a32'], sp: 26, g: 120, up: 14, life: .5 }); if (navigator.vibrate) navigator.vibrate(8); }
    if (now - C.t0 >= C.dur) chopDone();
  }
  function axeCard() {
    const has = fx().axe;
    return `<h4>🪓 ตัดไม้</h4><p class="muted">ต้นไม้ที่เขย่าแล้ววันนี้ ตัดต่อได้ด้วยขวาน · ได้ 🪵 ไม้ (มูลค่า 🪙 ${FOR.wood[4]}) แล้วต้นจะพัก 2 นาที <b>สำหรับทุกคน</b> · วันละไม่เกิน ${CHOP_CAP} ครั้ง</p>`
      + `<p class="muted" style="font-size:12px">ใช้เวลาตัด ${chopS().toFixed(1)} วิ (เร็วขึ้นตามเลเวลเก็บของป่า) · วันนี้ตัดไป ${fx().ch | 0}/${CHOP_CAP}</p>`
      + (has ? '<p>✔ มีขวานแล้ว · แตะป้าย 🪓 ตัด ที่ต้นไม้ได้เลย</p>' : `<button class="btn primary" type="button" data-a="fxAxe">🪓 ซื้อขวาน · 🪙 ${fmtN(AXE_PRICE)}</button>`);
  }

  /* ---------- fishing ---------- */
  let F = null;   // { s: spot, ph: 'ready' | 'wait' | 'bite' | 'got' | 'miss' | 'early', nib: [t…], bite, win, fish, dip }
  const winS = () => Math.min(1.1, .6 + .02 * Math.max(0, lv('fish') - 1));
  function rollFish(s) {
    const h = bkkH(), w = s.kind === 'deep' ? 'd' : s.kind === 'pond' ? 'p' : 'r', rod = !!fx().rod;
    const ok = Object.keys(FISH).filter(id => FISH[id][3].includes(w) && inHours(FISH[id][4], h) && (FISH[id][2] < 2 || rod));
    const wt = id => TW[FISH[id][2]] * (FISH[id][2] >= 2 ? 1 + bon('fish', 'rare') * 10 : 1), tot = ok.reduce((a, id) => a + wt(id), 0);
    let q = Math.random() * tot; for (const id of ok) { q -= wt(id); if (q < 0) return id; } return ok[0] || 'nil';
  }
  function fishStart(s) { const W = V.W(); if (!W) return; F = { s, ph: 'ready' }; W.forest.face(s.face); V.open({ fx: 'fish' }); }
  function cast() {
    if (!F) return; const now = performance.now(), n = Math.floor(Math.random() * 4), wait = 1600 + Math.random() * 3800;
    F.ph = 'wait'; F.nib = Array.from({ length: n }, (_, i) => now + wait * (i + 1) / (n + 1.4)); F.bite = now + wait; F.fish = rollFish(F.s); F.dip = 0;
    fishUi();
  }
  function pull() {
    if (!F) return; const now = performance.now();
    if (F.ph === 'ready' || F.ph === 'got' || F.ph === 'miss' || F.ph === 'early') return cast();
    if (F.ph === 'wait') { F.ph = 'early'; fishUi('ดึงเร็วไป ปลาตกใจหนีไปแล้ว · เหวี่ยงใหม่ได้เลย'); return; }
    if (F.ph === 'bite') { if (now <= F.win) catchIt(); else { F.ph = 'miss'; fishUi('ช้าไปนิด ปลาหลุดแล้ว'); } }
  }
  function catchIt() {
    const id = F.fish, f = FISH[id], p = st(), isNew = !(p.fx.book[id] > 0); p.fx.book[id] = (p.fx.book[id] | 0) + 1; p.fx.bag[id] = (p.fx.bag[id] | 0) + 1; Prog.put(p);
    F.ph = 'got'; F.last = id; econ('fx_fish', 1);
    const W = V.W(), [tx, ty] = target(F.s); if (W) W.fx.burst((tx + .5) * 16, ty * 16 + 8, f[2] >= 2 ? 16 : 9, { c: f[2] >= 2 ? ['#ffd23f', '#fff', '#9fd8ff'] : ['#9fd8ff', '#fff'], sp: 36, up: 30, g: 80 });
    xpAdd('fish', TXP[f[2]] + (isNew ? 20 : 0), 'fish');
    if (isNew && Object.keys(FISH).every(k => p.fx.book[k] > 0) && sk() && sk().evAdd && sk().evAdd('fishbook')) V.feed(`📖 ${V.myName()} ตกปลาครบทุกชนิดในสมุดปลาแล้ว!`);
    fishUi(`${f[0]} ได้${f[1]}!${isNew ? ' 📖 ใหม่ในสมุด' : ''} · ${TIER[f[2]]}`);
    if (f[2] >= 2) V.feed(`${f[0]} ${V.myName()} ตกได้${f[1]}ที่ป่าริมหมู่บ้าน!`);
  }
  const target = s => [s.x + (s.face === 'left' ? -1 : s.face === 'right' ? 1 : 0), s.y + (s.face === 'up' ? -1 : s.face === 'down' ? 1 : 0)];
  function fishTick() {
    if (!F) return; const W = V.W(), me = V.me(); if (!W || Math.abs(me.x - F.s.x) > .6 || Math.abs(me.y - F.s.y) > .6) { F = null; if (isFx('fish')) V.close(); return; }
    const now = performance.now();
    if (F.ph === 'wait') { if (F.nib.some(n => now >= n && now < n + 260)) F.dip = 1; else F.dip = 0;
      if (now >= F.bite) { F.ph = 'bite'; F.win = now + winS() * 1000; F.dip = 2; if (navigator.vibrate) navigator.vibrate(30); fishUi(); } }
    else if (F.ph === 'bite' && now > F.win + 120) { F.ph = 'miss'; F.dip = 0; fishUi('ช้าไปนิด ปลาหลุดแล้ว'); }
  }
  function fishCard() {
    if (!F) return '';
    const s = F.s, where = s.kind === 'deep' ? 'ปลายท่าน้ำ (น้ำลึก)' : s.kind === 'pond' ? 'บึงในป่า' : 'ริมแม่น้ำ', rod = fx().rod;
    return `<h4>🎣 ตกปลา · ${where}</h4><p class="muted" data-fx="msg">${fishMsg()}</p>`
      + `<button class="btn primary fx-pull" type="button" data-a="fxPull" data-fx="btn" style="width:100%;min-height:64px;font-size:20px">${fishBtn()}</button>`
      + `<p class="muted" style="font-size:12px;margin-top:6px">ช่วงดึงเบ็ด ${winS().toFixed(2)} วิ (กว้างขึ้นตามเลเวลตกปลา) · ${rod ? '🎣 คันเบ็ดดี' : `คันไม้ไผ่${s.kind === 'deep' ? ' · ปลาหายากที่น้ำลึกต้องใช้คันเบ็ดดี' : ''}`}</p>`
      + (rod ? '' : `<button class="btn" type="button" data-a="fxRod">🎣 ซื้อคันเบ็ดดี · 🪙 ${fmtN(ROD_PRICE)}</button> `) + `<button class="btn" type="button" data-a="fxBook">📖 สมุดปลา</button>`;
  }
  const fishMsg = (m) => m || (!F ? '' : F.ph === 'ready' ? 'แตะ "เหวี่ยงเบ็ด" แล้วรอทุ่นจม · ทุ่นสั่นเบา ๆ = ปลาตอด อย่าเพิ่งดึง' : F.ph === 'wait' ? 'รอ… ทุ่นสั่นเบา ๆ ยังไม่ใช่ · รอให้จมลงจริง ๆ' : F.ph === 'bite' ? '❗ ปลากินเบ็ดแล้ว ดึงเลย!' : '');
  const fishBtn = () => !F ? '' : F.ph === 'bite' ? '❗ ดึง!' : F.ph === 'wait' ? '⏳ รอปลา…' : '🎣 เหวี่ยงเบ็ด';
  function fishUi(m) { if (!isFx('fish')) return; const el = V.cardEl(); const msg = el.querySelector('[data-fx=msg]'), b = el.querySelector('[data-fx=btn]');
    if (!msg || !b) return V.rerender(isFx); msg.textContent = fishMsg(m); b.textContent = fishBtn(); b.classList.toggle('fx-bite', F && F.ph === 'bite'); }
  function bookCard() {
    const b = fx().book, n = Object.keys(FISH).filter(k => b[k] > 0).length;
    return `<h4>📖 สมุดปลา · ${n}/${Object.keys(FISH).length}</h4><p class="muted">ตกครบทุกชนิดได้ตำแหน่ง "นักสะสมปลาครบเล่ม"</p><div class="fx-book">`
      + Object.keys(FISH).map(k => { const f = FISH[k], got = b[k] > 0, hrs = f[4][0] === 0 && f[4][1] === 24 ? 'ทั้งวัน' : `${f[4][0]}:00–${f[4][1]}:00`;
        const wh = [...f[3]].map(c => ({ r: 'แม่น้ำ', p: 'บึง', d: 'น้ำลึก' })[c]).join(' · ');
        return `<div class="fx-fish${got ? '' : ' no'}"><b>${got ? icH(k, 28, f[0]) : icOn() ? Icon.html(k, 28, 'sil') : '❔'}</b><span>${got ? f[1] : '???'}<small>${TIER[f[2]]} · ${wh} · ${hrs}${got ? ` · ได้ ${b[k]} ตัว` : ''}</small></span></div>`; }).join('')
      + `</div><button class="btn" type="button" data-a="fxBag">🧺 ตะกร้าของป่า</button>`;
  }
  function bagCard() {
    const it = bagItems(), x = fx(), sold = x.sd === bkkDay() ? x.sn | 0 : 0, left = Math.max(0, SELL_CAP - sold), w = bagWorth();
    return `<h4>🧺 ตะกร้าของป่า</h4>` + (it.length ? `<div class="fx-bag">${it.map(([id, n]) => { const o = itemOf(id); return `<span>${icH(id, 20, o.e)} ${o.n} ×${n}</span>`; }).join('')}</div>`
      : '<p class="muted">ยังว่าง · เก็บของป่า เขย่าต้นไม้ ตกปลา ได้ในป่าริมหมู่บ้าน</p>')
      + (it.length ? `<p class="muted" style="font-size:12px">มูลค่ารวม 🪙 ${fmtN(w)} · ใส่โครงการหมู่บ้านได้เต็มมูลค่า · ขายได้วันละไม่เกิน 🪙 ${SELL_CAP} (เหลือ ${left})</p>`
        + `<div class="row" style="display:flex;gap:6px;flex-wrap:wrap">${cur() ? `<button class="btn primary" type="button" data-a="fxProj">🏗️ ใส่โครงการหมู่บ้าน</button>` : ''}<button class="btn" type="button" data-a="fxSell"${left ? '' : ' disabled'}>💰 ขาย (ได้ 🪙 ${fmtN(Math.min(w, left))})</button></div>` : '')
      + `<p class="muted" style="font-size:12px">ต่อไปใช้ทำอาหาร (ทักษะทำอาหาร) และให้สัตว์เลี้ยงได้</p>`;
  }
  function sell() {
    const p = st(), x = p.fx, sold = x.sd === bkkDay() ? x.sn | 0 : 0; let left = SELL_CAP - sold, got = 0; if (left <= 0) return;
    for (const [id, n] of bagItems().sort((a, b) => itemOf(b[0]).w - itemOf(a[0]).w)) { const w = itemOf(id).w; let k = 0; while (k < n && w <= left) { k++; left -= w; got += w; } x.bag[id] = n - k; }
    x.sd = bkkDay(); x.sn = sold + got; Prog.put(p); if (got) { Prog.give(got, 0, 'fx_sell'); V.renderBar(); } V.toast(got ? `💰 ขายได้ +${got} 🪙` : 'ขายเพิ่มไม่ได้แล้ววันนี้'); V.rerender(isFx);
  }

  /* ---------- bridge from village.js ---------- */
  const isFx = k => { const L = V && V.cardL(); return !!(L && L.fx && (!k || typeof k !== 'string' || L.fx === k)); };
  function gateTap() {
    const W = V.W(); if (!W) return; watch();
    if (W.forest.here()) return W.forest.leave();
    W.forest.walk([0, 9], () => { if (gateOpen()) W.forest.enter(); else V.open({ fx: 'proj' }); });
    if (!gateOpen()) V.open({ fx: 'proj' });
  }
  return {
    PROJ, FOR, FISH, gateOpen, fishOpen, done, have,
    init(b) { V = b; watch(); },
    watch,
    // per frame (village liveTick): forage pickups by walking over them, fishing timer
    tick(dt) { if (!V) return; t += dt; watch(); const W = V.W(); if (!W || !W.forest || !W.forest.here()) { C = null; if (F) { F = null; if (isFx('fish')) V.close(); } return; }
      const me = V.me(); for (const f of todayFinds()) if (!gone(f) && Math.abs(f.x - me.x) < .6 && Math.abs(f.y - me.y) < .6) pickFind(f);
      fishTick(); chopTick(); },
    // world drawing (village liveDraw): the float on the water
    draw(out, sc) { const W = V.W(); if (!F || !W || sc !== W.forest.room || F.ph === 'ready') return; const [tx, ty] = target(F.s), now = performance.now();
      out.push({ y: ty * 16 + 2, d: () => { const g = W.ctx, x = tx * 16 + 8, y = ty * 16 + 9 + Math.sin(now / 300) * .8 + (F.dip === 1 ? 2 : F.dip === 2 ? 4 : 0);
        g.strokeStyle = '#fff8'; g.lineWidth = .7; g.beginPath(); g.moveTo(V.me().x * 16 + 8 + (F.s.face === 'left' ? -6 : 4), V.me().y * 16 - 6); g.lineTo(x, y - 3); g.stroke();
        if (F.dip === 2) { g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y + 1, 6 + Math.sin(now / 60) * 1.5, 2.4, 0, 0, 7); g.stroke(); }
        g.fillStyle = '#3b2316'; g.fillRect(x - 2, y - 4, 4, 6); g.fillStyle = '#e8384f'; g.fillRect(x - 1, y - 3, 2, 2); g.fillStyle = '#fff'; g.fillRect(x - 1, y - 1, 2, 2); } }); },
    // pills (village liveOverlay): the gate in the village; finds, trees and fishing spots in the forest
    overlay(B, scn) { const W = V.W(); if (!W || !W.forest) return;
      if (!scn) { const c = cur(), pc = c && c.id === 'path' ? ` · ${Math.floor(have('path') / P('path').cost * 100)}%` : '';
        const [gt, gi] = gateOpen() ? lab('tree', '🌲', 'ป่าริมหมู่บ้าน') : lab('lock', '🔒', `ป่าริมหมู่บ้าน${pc}`);
        B.pill(B.sx(W.forest.gate[0] * 16 + 8), B.sy(8 * 16 - 26), gt, { fs: 11, bg: gateOpen() ? '#dff5d0' : '#fff8d6', line: gateOpen() ? '#3f7a34' : '#3a2a20', hit: { fx: 'gate' }, keep: 1, ic: gi }); return; }
      if (scn !== W.forest.room) return;
      const me = V.me(), bob = Math.sin(t * 3), ctx = B.ctx, S = B.S();
      ctx.font = `${11 * S}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (fishOpen()) for (const s of W.forest.spots) { if (F && F.s === s) continue;   // fish rings on the water in front of each open spot
        const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[s.face] || [0, -1], wx = B.sx((s.x + dx + .5) * 16), wy = B.sy((s.y + dy + .55) * 16);
        for (let k = 0; k < 2; k++) { const ph = (t * .55 + k * .5 + (s.x % 5) * .13) % 1; ctx.strokeStyle = `rgba(255,255,255,${(.75 * (1 - ph)).toFixed(2)})`; ctx.lineWidth = 1.3 * S;
          ctx.beginPath(); ctx.ellipse(wx, wy, (2 + ph * 6) * S, (1 + ph * 3) * S, 0, 0, 7); ctx.stroke(); } }
      for (const f of todayFinds()) if (!gone(f)) { const fx0 = B.sx((f.x + .5) * 16), fy0 = B.sy((f.y + .5) * 16) - bob * S;
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(fx0, fy0 + 7 * S + bob * S, 5 * S, 1.8 * S, 0, 0, 7); ctx.fill();   // shadow + soft light spot so green finds show on grass
        ctx.fillStyle = 'rgba(255,250,220,.45)'; ctx.beginPath(); ctx.arc(fx0, fy0, 8.5 * S, 0, 7); ctx.fill();
        if (!(icOn() && Icon.draw(ctx, f.id, fx0, fy0, 14 * S))) ctx.fillText(FOR[f.id][0], fx0, fy0); }
      const sh = fx().sh;
      W.forest.trees.forEach((tr, i) => { if (Math.hypot(tr.x - me.x, tr.y - me.y) > 7 || (C && C.i === i)) return; const rl = restLeft(i);
        const [txt, ic] = rl ? lab('zz', '💤', mmss(rl)) : !sh.includes(i) ? lab('tree', '🌳', 'เขย่า') : lab('axe', '🪓', 'ตัด');
        B.tag(B.sx((tr.x + .5) * 16), B.sy(tr.y * 16 - 30), txt, { fs: 9, bg: rl ? '#f3f3f3' : '#eaf7dc', line: rl ? '#8a8a8a' : '#3f7a34', hit: { fx: 'tree', i }, ic }); });
      if (C) { const k = Math.min(1, (performance.now() - C.t0) / C.dur), bx = B.sx((me.x + .5) * 16), by = B.sy(me.y * 16 - 44), bw = 26 * S, bh = 4 * S;   // chop progress over your head
        ctx.fillStyle = '#3a2a20'; ctx.fillRect(bx - bw / 2 - S, by - S, bw + 2 * S, bh + 2 * S); ctx.fillStyle = '#fff'; ctx.fillRect(bx - bw / 2, by, bw, bh); ctx.fillStyle = '#c48a52'; ctx.fillRect(bx - bw / 2, by, bw * k, bh);
        if (!(icOn() && Icon.draw(ctx, 'axe', bx - bw / 2 - 9 * S, by + bh / 2, 12 * S))) ctx.fillText('🪓', bx - bw / 2 - 9 * S, by + bh / 2); }
      for (const s of W.forest.spots) { if (Math.hypot(s.x - me.x, s.y - me.y) > 12) continue;
        const [st0, si] = fishOpen() ? lab('rod', '🎣', s.kind === 'deep' ? 'น้ำลึก' : 'ตกปลา') : lab('lock', '🔒', 'ท่าน้ำ');
        B.tag(B.sx((s.x + .5) * 16), B.sy(s.y * 16 - 14), st0, { fs: 9, bg: fishOpen() ? '#e3f4ff' : '#f3f3f3', line: fishOpen() ? '#2f6f9f' : '#3a2a20', hit: { fx: 'spot', id: s.id }, ic: si }); }
      const mn = W.forest.mine, mx = B.sx(mn.x * 16), my = B.sy(mn.y * 16 - 14);   // the mine's place comes from the layout data
      const [mt, mi] = done('mine') ? lab('pick', '⛏️', 'เหมือง (เร็ว ๆ นี้)') : lab('lock', '🔒', 'ปากเหมือง'), [ht, hi] = lab('home', '🏘️', 'กลับหมู่บ้าน');
      B.tag(mx, my, mt, { fs: 9, bg: '#f3f3f3', hit: { fx: 'proj' }, ic: mi });
      B.tag(B.sx(W.forest.room.door[0] * 16 + 8), B.sy(W.forest.room.door[1] * 16 - 2), ht, { fs: 9, bg: '#fff', hit: { fx: 'gate' }, ic: hi }); },
    // a pill was tapped
    tap(g) { const W = V.W(); if (!W) return;
      if (g.fx === 'gate') return gateTap();
      if (g.fx === 'proj') return V.open({ fx: 'proj' });
      if (g.fx === 'tree') { const tr = W.forest.trees[g.i]; if (!tr) return; if (restLeft(g.i)) return V.toast(`💤 ต้นนี้กำลังพัก อีก ${mmss(restLeft(g.i))}`);
        if (!fx().sh.includes(g.i)) { W.forest.walk([tr.x, tr.y + 1], () => shake(g.i)); return; }
        if (!fx().axe) { axeFor = g.i; return V.open({ fx: 'axe' }); } W.forest.walk([tr.x, tr.y + 1], () => chopStart(g.i)); return; }
      if (g.fx === 'spot') { const s = W.forest.spots.find(x => x.id === g.id); if (!s) return; if (!fishOpen()) return V.open({ fx: 'proj' });
        const me = V.me(); if (Math.abs(me.x - s.x) < .6 && Math.abs(me.y - s.y) < .6) return fishStart(s); W.forest.walk([s.x, s.y], () => fishStart(s)); } },
    card(L) { if (L.fx === 'proj') return projCard(); if (L.fx === 'fish') return fishCard(); if (L.fx === 'book') return bookCard(); if (L.fx === 'bag') return bagCard(); if (L.fx === 'axe') return axeCard(); return ''; },
    act(a, b) {
      if (a === 'fxGive') return give(cur() && cur().id, +b.dataset.n);
      if (a === 'fxGiveBag') { const c = cur(); if (c) return give(c.id, bagWorth(), true); return; }
      if (a === 'fxEnter') { V.close(); const W = V.W(); if (W) W.forest.walk([0, 9], () => W.forest.enter()); return; }
      if (a === 'fxPull') return pull();
      if (a === 'fxRod') { const p = Prog.get(); if ((p.coins | 0) < ROD_PRICE) return V.toast(`เหรียญไม่พอ (ต้องใช้ 🪙 ${fmtN(ROD_PRICE)})`);
        p.coins -= ROD_PRICE; Prog.put(p); const q = st(); q.fx.rod = 1; Prog.put(q); econ('out_rod', ROD_PRICE); V.renderBar(); V.toast('🎣 ได้คันเบ็ดดีแล้ว · ปลาหายากที่ปลายท่าน้ำรออยู่'); return V.rerender(isFx); }
      if (a === 'fxAxe') { const p = Prog.get(); if ((p.coins | 0) < AXE_PRICE) return V.toast(`เหรียญไม่พอ (ต้องใช้ 🪙 ${fmtN(AXE_PRICE)})`);
        p.coins -= AXE_PRICE; Prog.put(p); const q = st(); q.fx.axe = 1; Prog.put(q); econ('out_axe', AXE_PRICE); V.renderBar(); V.toast('🪓 ได้ขวานแล้ว · ต้นไม้ที่เขย่าแล้วตัดต่อได้เลย');
        const i = axeFor, W = V.W(), tr = W && W.forest.here() && W.forest.trees[i]; axeFor = -1; if (tr) { V.close(); W.forest.walk([tr.x, tr.y + 1], () => chopStart(i)); return; } return V.rerender(isFx); }
      if (a === 'fxBook') return V.open({ fx: 'book' });
      if (a === 'fxBag') return V.open({ fx: 'bag' });
      if (a === 'fxProj') return V.open({ fx: 'proj' });
      if (a === 'fxSell') return sell();
    },
    // the pull button reacts on press, not on release (timing matters)
    press(e) { const b = e.target.closest && e.target.closest('[data-a=fxPull]'); if (!b) return false; e.preventDefault(); pull(); return true; },
    bag: () => V && V.open({ fx: 'bag' }),
    // a strip for the 🎒 bag card: what you gathered in the forest (empty = nothing shown)
    bagStrip() { const it = bagItems(); if (!it.length) return '';
      return `<div style="margin:8px 0;padding:6px 8px;border-radius:8px;background:#eaf7dc;display:flex;flex-wrap:wrap;gap:6px;align-items:center"><b>🧺 ของป่า</b>${it.map(([id, n]) => { const o = itemOf(id); return `<span title="${o.n}">${icH(id, 20, o.e).replace('style="', 'style="display:inline-block;vertical-align:-5px;image-rendering:pixelated;')}×${n}</span>`; }).join('')}<button data-a="fxbag" style="margin-left:auto">ขาย / ใส่โครงการ</button></div>`; },
    _test: { proj: () => proj, setProj(v) { proj = v || {}; }, finds: () => todayFinds(), taken: () => taken, fishing: () => F, chop: () => C, chopNow() { if (C) C.t0 = -1e9; }, trees: () => trees, restLeft, pull, cast, bite() { if (F && F.ph === 'wait') F.bite = performance.now(); } },
  };
})();
