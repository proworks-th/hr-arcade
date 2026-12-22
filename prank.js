// "ใครแอบเข้าห้องฉัน?" (22 Dec 2026): sneak into a coworker's room, change 3 things on a pretend copy and leave one true clue.
// The owner spots the 3 changes, then points at the culprit. Results come out in the next morning's village paper.
// Real rooms, items and coins are never touched. Lessons + design: _test/references-prank.md.
// Classic script after office.js / wardrobe.js (uses their room helpers and the hub's globals at run time).
'use strict';

/* ---------- rules (pure, tested by verify/run.py) ---------- */
const PRANK = { n: 3, hearts: 3, photo: 3, pay: { spot: 50, guess: 150, away: 200, caught: 50 } };
// silly things a prankster can drop in, free (a room with 4 items needs something to add)
const PRANK_ITEMS = ['broom', 'pizza', 'cans', 'crate', 'dx_teddy', 'dx_cactus', 'cake_straw', 'cushion_yellow', 'chair_school', 'jar', 'pic_monster', 'pic_cat'];
// villagers: they fill in on days nobody pranked you, and are always possible suspects
const PRANK_NPC = [
  { n: 'น้องฝึกงาน', who: 'alex', npc: 1, f: { lv: 1, w: 12, wall: 'wall_mint', floor: 'floor_wood', pl: 0, hat: 0, cup: 0, th: 1 } },
  { n: 'ป้าแม่ครัว', who: 'amelia', npc: 1, f: { lv: 30, w: 15, wall: 'wall_yellow', floor: 'floor_brick', pl: 1, hat: 1, cup: 0, th: 1 } },
  { n: 'ลุงยาม', who: 'bob', npc: 1, f: { lv: 45, w: 12, wall: 'wall_grey', floor: 'floor_grey', pl: 0, hat: 1, cup: 1, th: 1 } }];
const PrankCore = (() => {
  const kindOf = n => SHOP_KIND[n] || 'f';
  const known = n => typeof n === 'string' && (!!SHOP_KIND[n] || drawnItem(n));
  // rooms and changes come from a shared database: keep only what the game can draw
  function cleanRoom(r) {
    r = r || {}; const w = Math.max(12, Math.min(22, r.w | 0 || 12)), wall = STYLES.some(s => s[0] === r.wall) ? r.wall : 'wall_mint', floor = STYLES.some(s => s[0] === r.floor) ? r.floor : 'floor_wood';
    return { w, wall, floor, cs: (r.cs || []).filter(n => cupOf(n)), items: Object.values(r.items || []).filter(it => it && known(it[0])).slice(0, 90).map(([n, x, y, f, c]) => c ? [n, x | 0, y | 0, f ? 1 : 0, c | 0] : [n, x | 0, y | 0, f ? 1 : 0]) };
  }
  // the room after the changes; src[i] = index in the original list, or 'a<k>' for the k-th change's added item
  function build(items, ch) {
    const L = items.map((it, i) => ({ it: it.slice(), s: i }));
    ch.forEach((c, k) => {
      const at = i => L.find(o => o.s === i);
      if (c.k === 'mv') { const o = at(c.i); if (o) { o.it[1] = c.x; o.it[2] = c.y; } }
      else if (c.k === 'sw') { const a = at(c.i), b = at(c.j); if (a && b) { const [, x, y] = a.it; a.it[1] = b.it[1]; a.it[2] = b.it[2]; b.it[1] = x; b.it[2] = y; } }
      else if (c.k === 'rm') { const q = L.findIndex(o => o.s === c.i); if (q >= 0) L.splice(q, 1); }
      else if (c.k === 'ad') L.push({ it: [c.n, c.x, c.y, 0], s: 'a' + k });
    });
    return { items: L.map(o => o.it), src: L.map(o => o.s) };
  }
  const used = (ch, i) => ch.some(c => c.i === i || c.j === i);
  // can this original item still be picked for a change? (one change per item; a table with things on it stays put)
  function free(room, ch, i) { const b = build(room.items, ch), q = b.src.indexOf(i); return q >= 0 && !used(ch, i) && !ridersOf(b.items, q).length; }
  // may item n stand at x,y? never slides a table under something small (that would lift it: a second, unfair change)
  function fits(room, items, n, x, y, skip) {
    if (!roomFits({ w: room.w, items }, n, x, y, skip)) return false;
    return !(SURFACE[n] && items.some((o, j) => j !== skip && isSmall(o[0]) && o[2] === y && inside(o, [n, x, y])));
  }
  // → '' when the change is allowed, else the reason in players' words
  function why(room, ch, c) {
    const b = build(room.items, ch);
    if (c.k === 'ad') return !PRANK_ITEMS.includes(c.n) ? 'ของชิ้นนี้ใช้ไม่ได้' : fits(room, b.items, c.n, c.x, c.y) ? '' : 'ตรงนี้วางไม่ได้';
    if (!free(room, ch, c.i)) return used(ch, c.i) ? 'ชิ้นนี้แกล้งไปแล้ว' : 'มีของวางอยู่ข้างบน ขยับไม่ได้';
    const q = b.src.indexOf(c.i), it = b.items[q];
    if (c.k === 'rm') return '';
    if (c.k === 'mv') return Math.abs(c.x - it[1]) + Math.abs(c.y - it[2]) < 2 ? 'ย้ายให้ไกลอย่างน้อย 2 ช่อง' : fits(room, b.items, it[0], c.x, c.y, q) ? '' : 'ตรงนี้วางไม่ได้';
    if (c.k === 'sw') { if (c.i === c.j || !free(room, ch, c.j)) return 'ชิ้นนั้นสลับไม่ได้';
      const r = b.src.indexOf(c.j), jt = b.items[r]; if (kindOf(it[0]) !== kindOf(jt[0])) return 'ต้องเป็นของแบบเดียวกัน (ตั้งพื้นกับตั้งพื้น)'; if (it[0] === jt[0]) return 'ของเหมือนกัน สลับแล้วไม่มีใครรู้';
      const rest = b.items.filter((_, k) => k !== q && k !== r), a2 = [it[0], jt[1], jt[2]], b2 = [jt[0], it[1], it[2]];
      return fits(room, rest, ...a2) && fits(room, rest.concat([a2]), ...b2) ? '' : 'สลับแล้ววางไม่พอดี'; }
    return 'ทำไม่ได้';
  }
  // drawn size and place of an item, in room pixels
  function box(room, items, it) {
    const n = it[0], im = itemImg(n, room, it[4]), im2 = typeof im === 'string' ? pix(im) : im, w = (im2.naturalWidth || im2.width || (MI_SZ[n] || [16])[0]) * 2, h = (im2.naturalHeight || im2.height || (MI_SZ[n] || [16, 16])[1]) * 2;
    const k = kindOf(n), cx = (it[1] + cellsW(n) / 2) * RC, by = k === 'w' ? RTOP * RC - 6 : (it[2] + 1) * RC - (k === 'f' ? liftOf(items, it) * 2 : 0);
    return { x: cx - w / 2, y: Math.max(0, by - h), w, h: Math.min(h, by) };
  }
  // where a change can be tapped: the old place, the new place, or both
  function spots(room, ch, k) {
    const c = ch[k], b = build(room.items, ch), A = room.items, out = [], now = s => { const q = b.src.indexOf(s); if (q >= 0) out.push(box(room, b.items, b.items[q])); };
    if (c.k !== 'ad' && A[c.i]) out.push(box(room, A, A[c.i])); if (c.k === 'sw' && A[c.j]) out.push(box(room, A, A[c.j]));
    if (c.k === 'mv') now(c.i); if (c.k === 'ad') now('a' + k); return out;
  }
  // which change does a tap hit? pad = extra room pixels around small things (a fingertip) · -1 = nothing there
  function hit(room, ch, x, y, pad, only) {
    let best = -1, bd = 1e9;
    ch.forEach((c, k) => (only && !only.includes(k) ? [] : spots(room, ch, k)).forEach(b => { const ex = Math.max(4, pad - b.w / 2), ey = Math.max(4, pad - b.h / 2);
      if (x < b.x - ex || x > b.x + b.w + ex || y < b.y - ey || y > b.y + b.h + ey) return; const d = Math.hypot(x - b.x - b.w / 2, y - b.y - b.h / 2); if (d < bd) { bd = d; best = k; } }));
    return best;
  }
  // a change hidden behind a wardrobe would be unfair: count the pixels it really changes on screen
  let cvA, cvB; const MIN_PX = 160;
  function shows(room, ch, k) {
    const W = room.w * RC, H = RROWS * RC, draw = (cv, items) => { cv = cv || document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true }); drawRoom(g, { ...room, items }); return cv; };
    cvA = draw(cvA, build(room.items, ch).items); cvB = draw(cvB, build(room.items, ch.filter((_, i) => i !== k)).items);
    const a = cvA.getContext('2d').getImageData(0, 0, W, H).data, b = cvB.getContext('2d').getImageData(0, 0, W, H).data; let n = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 36 && ++n >= MIN_PX) return true;
    return false;
  }
  const allShow = (room, ch) => ch.every((_, k) => shows(room, ch, k));
  // images of a room must be loaded before it is measured
  const ready = room => Promise.all([...new Set([...room.items.map(it => it[0]), ...PRANK_ITEMS, room.wall, room.floor])].filter(n => !drawnItem(n)).map(n => { const im = pix(n); return im.complete ? 0 : new Promise(ok => { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); }); }));
  const rng = seed => { let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const one = (a, r) => a[Math.floor(r() * a.length)];
  // a villager's prank: 3 fair random changes (at most one thing goes missing)
  function auto(room, r) {
    const ch = [];
    for (let t = 0; t < 400 && ch.length < PRANK.n; t++) {
      const q = r(), i = Math.floor(r() * room.items.length), x = Math.floor(r() * room.w), y = RTOP + Math.floor(r() * (RROWS - RTOP)); let c;
      if (q < .35 || !room.items.length) { const n = one(PRANK_ITEMS, r); if (ch.some(o => o.n === n)) continue; c = { k: 'ad', n, x, y: kindOf(n) === 'w' ? 0 : y }; }
      else if (q < .7) c = { k: 'mv', i, x, y: kindOf(room.items[i][0]) === 'w' ? 0 : y };
      else if (q < .85) { if (ch.some(o => o.k === 'rm')) continue; c = { k: 'rm', i }; } else c = { k: 'sw', i, j: Math.floor(r() * room.items.length) };
      if (why(room, ch, c)) continue; const nx = ch.concat(c); if (allShow(room, nx)) ch.push(c);
    }
    return ch;
  }
  /* clues: true facts about the culprit, kept as [kind, value] so nobody can write free text into a coworker's screen */
  const facts = p => { const r = p.room || {}, it = Object.values(r.items || []); return { lv: p.lv | 0 || 1, w: r.w | 0 || 12, wall: r.wall || 'wall_mint', floor: r.floor || 'floor_wood', pl: it.some(o => o && catOf(o[0], kindOf(o[0])) === 'plant') ? 1 : 0, hat: p.h ? 1 : 0, cup: it.some(o => o && (cupOf(o[0]) || o[0] === 'cupcase')) ? 1 : 0, th: /[\u0E00-\u0E7F]/.test(p.n || '') ? 1 : 0 }; };
  const WALL_TH = { mint: 'สีมินต์', yellow: 'สีเหลือง', pink: 'สีชมพู', grey: 'สีเทา', beige: 'สีเบจ', wood: 'ลายไม้', dwood: 'ลายไม้เข้ม', red: 'สีแดง', herring: 'ลายก้างปลา', teal: 'สีเขียวน้ำทะเล', carpet: 'พรม', brick: 'อิฐ', rwood: 'ไม้แดง' };
  const sty = v => WALL_TH[String(v).replace(/^(wall|floor)_/, '')] || 'แบบพิเศษ', band = lv => Math.floor((lv - 1) / 25);
  const CLUE = {
    lv: [f => band(f.lv), v => `เลเวลอยู่ระหว่าง ${(v | 0) * 25 + 1}–${(v | 0) * 25 + 25}`], w: [f => f.w, v => `ห้องกว้าง ${v | 0} ช่อง`], wall: [f => f.wall, v => `ผนังห้อง${sty(v)}`], floor: [f => f.floor, v => `พื้นห้อง${sty(v)}`],
    pl: [f => f.pl, v => v ? 'มีต้นไม้ในห้อง' : 'ไม่มีต้นไม้ในห้องเลย'], hat: [f => f.hat, v => v ? 'ใส่หมวกหรือของบนหัว' : 'ไม่ใส่อะไรบนหัว'], cup: [f => f.cup, v => v ? 'มีถ้วยรางวัลโชว์ในห้อง' : 'ไม่มีถ้วยรางวัลในห้อง'], th: [f => f.th, v => v ? 'ชื่อเล่นเป็นภาษาไทย' : 'ชื่อเล่นไม่ใช่ภาษาไทย'] };
  const clueText = c => c && CLUE[c[0]] ? CLUE[c[0]][1](c[1]) : 'ไม่ทิ้งร่องรอยไว้เลย';
  const matches = (c, sus) => sus.filter(s => CLUE[c[0]][0](s.f) === c[1]).length;
  // 3 clues to choose from, as different in strength as possible; never one that fits everybody
  function clues(me, sus, r) {
    const all = Object.keys(CLUE).map(k => { const c = [k, CLUE[k][0](me)]; return { c, m: matches(c, sus) }; }).map(o => ({ ...o, z: r() })).sort((a, b) => a.z - b.z), ok = all.filter(o => o.m < sus.length), out = [];
    for (const m of [1, 2, 3]) { const o = ok.find(x => x.m === m && !out.includes(x)); if (o) out.push(o); }
    for (const o of ok.concat(all)) if (out.length < 3 && !out.includes(o)) out.push(o); return out.sort((a, b) => a.m - b.m);
  }
  const slim = p => ({ n: p.n, who: MI_PEOPLE.includes(p.who) ? p.who : 'adam', f: p.f || facts(p), ...(p.npc ? { npc: 1 } : {}) });
  // 4 suspects: the culprit, 1 villager (2 if the culprit is one) and coworkers seen lately; short lists fill up with villagers
  function suspects(culprit, others, r) {
    const mix = a => a.map(v => [r(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]), npc = mix(PRANK_NPC.filter(o => o.n !== culprit.n)), out = [culprit, npc.shift()];
    for (const p of [...mix(others.slice(0, 8)), ...npc]) if (out.length < 4 && !out.some(o => o.n === p.n)) out.push(p);
    return mix(out).map(slim);
  }
  const hide = s => btoa(unescape(encodeURIComponent(s))).split('').reverse().join(''), show = s => { try { return decodeURIComponent(escape(atob(String(s).split('').reverse().join('')))); } catch (e) { return ''; } };
  return { cleanRoom, build, free, used, fits, why, box, spots, hit, shows, allShow, ready, rng, auto, facts, clueText, clues, matches, suspects, slim, hide, show, kindOf };
})();

/* ---------- today's case, the daily prank, results and the paper ---------- */
const Prank = (() => {
  const C = PrankCore, day = () => bkkDay().replace(/-/g, ''), key = O => O.nameKey(myName());
  let human = null, off = null, seenPop = '';
  const P = {
    day, madeToday: () => store.get('prankDay', '') === day(), isOff: () => !!store.get('prankOff', false),
    last: () => { const l = store.get('prankLast', null); return l && l.d === day() ? l : null; },
    // is there something to solve right now? (a coworker's prank first, else today's villager)
    waiting: () => !!myName() && !P.isOff() && (!!human || !P.last()),
    human: () => human, dot: () => !!myName() && !P.isOff() && !!human,
    // the open case with everything the screen needs; null = nothing today
    async open(O) {
      if (P.isOff()) return null; const mine = Prog.get().room, me = myName().trim().toLowerCase();
      if (human) { const room = C.cleanRoom(human.room), ch = Object.values(human.ch || []).filter(c => c && ['mv', 'sw', 'rm', 'ad'].includes(c.k)), sus = Object.values(human.sus || []).filter(s => s && s.n && s.f), by = C.show(human.by);
        // the shared copy of a room has no dye colours: put my own back, or every dyed sofa would look like a change
        room.items.forEach(it => { const o = mine.items.find(m => m[0] === it[0] && m[1] === it[1] && m[2] === it[2]); if (o && o[4]) it[4] = o[4]; });
        await C.ready(room);
        if (ch.length && sus.some(s => s.n === by)) return { id: human.id, kind: 'p', room, ch, sus: sus.map(C.slim), by, clue: human.clue };
        await O.prankClose(key(O), human.id).catch(() => {}); human = null; P.paint(); }   // a damaged record: clear it, today's villager case takes its place
      if (P.last()) return null;
      let c = store.get('prankNpc', null);
      if (!c || c.d !== day()) {
        const r = C.rng(day() + me), room = C.cleanRoom({ ...mine, cs: caseCups(Prog.get()) }); await C.ready(room);
        const ch = C.auto(room, r); if (ch.length < PRANK.n) return null;
        const list = await O.listProfiles(20).catch(() => []), by = PRANK_NPC[Math.floor(r() * PRANK_NPC.length)], sus = C.suspects(by, list.filter(p => p.n && p.n.trim().toLowerCase() !== me), r);
        const cl = C.clues(by.f, sus, r), pick = cl.find(o => o.m === 2) || cl[0];
        c = { d: day(), id: 'n' + day(), room, ch, sus, by: C.hide(by.n), clue: pick.c }; store.set('prankNpc', c);
      }
      const room = C.cleanRoom(c.room); await C.ready(room); return { ...c, kind: 'n', room, by: C.show(c.by) };
    },
    // progress on a case survives closing the page (hearts don't refill)
    prog: id => { const s = store.get('prankCase', null); return s && s.id === id ? s : { id, got: [], hp: PRANK.hearts, photo: 1, st: 'spot' }; },
    keep: s => store.set('prankCase', s),
    // point at someone: pays once, tells the prankster, writes tomorrow's paper
    async solve(O, cs, s, pick) {
      if (cs.kind === 'p') { if (!await O.prankClose(key(O), cs.id)) return null; human = null; }
      const ok = pick === cs.by, g = s.got.length, coins = g * PRANK.pay.spot + (ok ? PRANK.pay.guess : 0), me = myName().trim().slice(0, 20);
      store.set('prankLast', { d: day(), ok, g, coins, by: ok ? cs.by : '', kind: cs.kind }); store.set('prankCase', null);
      if (coins) Prog.give(coins, 10, 'prank');
      if (typeof Stats !== 'undefined') { Stats.econ('prank_solve'); if (ok) Stats.econ('prank_caught'); if (cs.kind === 'p') Stats.econ('prank_real'); }
      const x = { o: me, b: cs.by, c: ok ? 1 : 0, g, p: pick };
      Promise.all([O.prankLog(day(), cs.id + '-' + O.nameKey(me).slice(0, 12), x), cs.kind === 'p' ? O.prankTell(O.nameKey(cs.by), cs.id, { o: me, c: x.c, g }) : 0]).catch(() => {});
      if (cs.kind === 'p') O.pushFeed(ok ? `🕵️ ${me} จับคนแอบเข้าห้องได้แล้ว! เฉลยในหนังสือพิมพ์พรุ่งนี้เช้า` : `🕵️ ${me} ชี้ตัวผิดคน คนร้ายลอยนวล เฉลยพรุ่งนี้เช้า`);
      P.paint(); return { ok, g, coins };
    },
    async send(O, target, room, ch, clue, sus) {
      const me = myName().trim().slice(0, 20), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const ok = await O.prankPut(target.k, { id, d: day(), by: C.hide(me), room: { ...room, items: room.items.map(it => it.slice(0, 4)) }, ch, clue, sus });
      if (!ok) return false; store.set('prankDay', day()); if (typeof Stats !== 'undefined') Stats.econ('prank_put');
      O.pushFeed(`👣 มีคนแอบเข้าห้องของ ${target.n}! ใครกันนะ…`); P.paint(); return true;
    },
    setOff(v) { store.set('prankOff', !!v); loadOnline().then(O => O.prankOff(key(O), !!v)).catch(() => {}); P.paint(); },
    paint() { const b = document.getElementById('prankBtn'); if (b) b.classList.toggle('dot', P.dot()); if (typeof Village !== 'undefined' && Village.on()) { Village.nav(); Village.hud(); } },
    go(make) { window.prankMake = make || null; startGame('prank'); },
    popup(quiet) {
      if (!human || seenPop === human.id || store.get('prankPop', '') === human.id) return;
      if (document.querySelector('.overlay') || inGame() || !document.getElementById('stage').hidden) return void setTimeout(P.popup, 6000);
      seenPop = human.id; store.set('prankPop', human.id); if (quiet) return;
      const ov = document.createElement('div'); ov.className = 'overlay';
      ov.innerHTML = `<div class="panel popin pk-pop"><div class="big">👣</div><h2>มีคนแอบเข้าห้องคุณ!</h2><p>ของในห้องเปลี่ยนไป 3 อย่าง หาให้เจอ แล้วชี้ตัวคนร้าย</p><p class="muted">ของจริงไม่หายนะ เป็นแค่การแกล้งเล่น</p><div class="row"><button class="btn primary" data-go>🔍 ไปดูห้อง</button><button class="btn" data-x>ไว้ก่อน</button></div></div>`;
      ov.querySelector('[data-go]').onclick = () => { ov.remove(); P.go(); }; ov.querySelector('[data-x]').onclick = () => ov.remove(); document.body.appendChild(ov);
    },
    // once per page load: follow my own room, and collect how my last prank went
    boot() {
      const nm = myName(); if (!nm || off) return;
      loadOnline().then(O => { off = O.watchPrank(O.nameKey(nm), c => { human = c; P.paint(); if (c && !P.isOff() && !(window.__TEST__ && !/[?&]prank/.test(location.search))) setTimeout(P.popup, 1500); });
        return O.prankResults(O.nameKey(nm)); }).then(rs => (rs || []).forEach((x, i) => setTimeout(() => { const pay = x.c ? PRANK.pay.caught : PRANK.pay.away; Prog.give(pay, 5, 'prank');
        toast(x.c ? `🚨 ${x.o} จับคุณได้! ได้ค่าความกล้า +${pay} 🪙` : `😎 รอดแล้ว! ${x.o} จับคุณไม่ได้ +${pay} 🪙`); }, i * 2200))).catch(() => {});
    },
  };
  return P;
})();

/* ---------- the screen: case desk → spot → guess, and the prank maker ---------- */
function prankMount(root, api) {
  const C = PrankCore, P = PRANK; let O = null, dead = false, stopDraw = null; root.classList.add('prank');
  const face = (who, h = 44) => `<img class="pxi" src="assets/mi/${MI_PEOPLE.includes(who) ? who : 'adam'}_down.png" height="${h}" alt="">`;
  const q = s => root.querySelector(s), on = (s, f) => root.querySelectorAll(s).forEach(b => b.onclick = () => f(b));
  const clear = () => { if (stopDraw) stopDraw(); stopDraw = null; root.innerHTML = ''; };
    const icon = n => drawnItem(n) ? `<img class="pxi" src="${itemCanvas(n, 2).toDataURL()}" alt="">` : `<img class="pxi" src="assets/mi/${n}.png" alt="">`;
  const dayTh = d => `${+d.slice(6)} ${TH_MON[+d.slice(4, 6) - 1]}`;
  // a room on a canvas; wide rooms scroll sideways on a phone so furniture stays big enough to tap
  function stage(holder, room, draw, tap) {
    const { cv, ctx, at, box } = g2canvas(holder, room.w * RC, RROWS * RC), fx = makeFX(); cv.style.setProperty('--cols', room.w); cv.style.touchAction = 'pan-x pan-y'; let t = 0;
    const off = api.loop(dt => { const d = fx.step(dt); t += d; ctx.clearRect(0, 0, room.w * RC, RROWS * RC); fx.pre(ctx); draw(ctx, t); fx.post(ctx, room.w * RC, RROWS * RC); });
    cv.addEventListener('click', e => { const m = at(e); tap(m.x, m.y, room.w * RC / cv.getBoundingClientRect().width); });   // click, not pointerdown: a swipe to scroll is not a tap
    if (stopDraw) stopDraw(); stopDraw = off; return { fx, cv, box };
  }
  const ring = (ctx, b, col, label) => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.roundRect(b.x - 4, b.y - 2, b.w + 8, b.h + 6, 10); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
    if (label) { const w = label.length * 8 + 14, y = Math.max(2, b.y - 20), W = ctx.canvas.width / ctx.getTransform().a, x = Math.max(2, Math.min(W - w - 2, b.x + b.w / 2 - w / 2)); rrect(ctx, x, y, w, 19, 6, '#fff', PAL.ink); txt(ctx, label, x + w / 2, y + 10, 12, PAL.ink, 'center', 700); } };
  const KIND = { mv: 'ย้ายที่', sw: 'สลับที่', rm: 'หายไป', ad: 'ของแปลก' };
  const fail = m => { clear(); root.innerHTML = `<div class="panel pk-msg"><h2>เปิดไม่ได้</h2><p>${m}</p><div class="row"><button class="btn primary" data-home>กลับ</button></div></div>`; on('[data-home]', home); };

  /* ----- the desk ----- */
  async function home() {
    clear(); if (!myName()) { root.innerHTML = `<div class="panel pk-msg"><div class="big">🕵️</div><h2>นักสืบประจำห้อง</h2><p>ตั้งชื่อเล่นที่หน้าแรกก่อน เพื่อนจะได้รู้ว่าแอบเข้าห้องใคร</p></div>`; return; }
    const l = Prank.last(), w = Prank.waiting(), made = Prank.madeToday(), isOff = Prank.isOff();
    root.innerHTML = `<h2 class="pk-title">🕵️ ใครแอบเข้าห้องฉัน?</h2><div class="pk-desk">
      <section class="pk-card pk-case${w ? ' hot' : ''}"><h3>คดีวันนี้</h3>${isOff ? '<p>ปิดรับการแกล้งอยู่ เปิดได้ด้านล่าง</p>'
        : w ? `<p>${Prank.human() ? '<b>มีคนแอบเข้าห้องคุณ!</b><br>' : 'ห้องคุณดูแปลกๆ ไปนะ… '}ของเปลี่ยนไป ${P.n} อย่าง หาให้เจอแล้วชี้ตัวคนร้าย</p><button class="btn primary big" data-open>🔍 เข้าไปดูห้อง</button>`
        : `<p>${l && l.ok ? `จับ <b>${esc(l.by)}</b> ได้แล้ว!` : 'คนร้ายลอยนวลไปได้ รอเฉลยในหนังสือพิมพ์พรุ่งนี้เช้า'}</p><p class="muted">วันนี้ได้ ${l ? l.coins : 0} 🪙 · พรุ่งนี้มาดูห้องใหม่</p>`}</section>
      <section class="pk-card"><h3>แอบเข้าห้องเพื่อน <small>วันละ 1 ครั้ง</small></h3>${made ? '<p>วันนี้แกล้งไปแล้ว รอดูว่าเขาจะจับได้ไหม 😏</p>' : '<p>เปลี่ยนของในห้องเพื่อน 3 อย่าง ถ้าเขาทายไม่ถูก คุณชนะ</p>'}<div class="pk-list" data-list>${made ? '' : '<p class="muted">กำลังดูว่าห้องไหนว่าง…</p>'}</div></section>
      <section class="pk-card pk-paper" data-paper><h3>📰 หมู่บ้านเดลี่</h3><p class="muted">กำลังพิมพ์…</p></section></div>
      <label class="pk-off"><input type="checkbox" ${isOff ? '' : 'checked'} data-off><span>ให้เพื่อนแกล้งห้องฉันได้ <small class="muted">ของจริงในห้องไม่เปลี่ยน</small></span></label>`;
    on('[data-open]', openCase); q('[data-off]').onchange = e => { Prank.setOff(!e.target.checked); home(); };
    try { O = await loadOnline(); } catch (e) { return; } if (dead) return;
    paper(q('[data-paper]')); if (!made) targets(q('[data-list]'));
  }
  async function targets(el) {
    try {
      const [ps, st] = await Promise.all([O.listProfiles(40), O.prankTargets(Prank.day())]), me = O.nameKey(myName()); if (dead || !el.isConnected) return;
      const L = ps.filter(p => p.k !== me && p.n && !st.off.has(p.k));
      el.innerHTML = L.length ? L.map((p, i) => { const busy = st.busy.has(p.k), d = Math.floor((Date.now() - (p.t || 0)) / 864e5); return `<button class="btn pk-who" type="button" data-t="${i}"${busy ? ' disabled' : ''}>${face(p.who, 34)}<span><b>${esc(p.n)}</b><small>${busy ? 'มีคนแอบเข้าไปแล้ววันนี้' : d < 1 ? 'เข้ามาวันนี้' : d > 60 ? `Lv ${p.lv | 0}` : `ไม่ได้เข้ามา ${d} วัน`}</small></span></button>`; }).join('') : '<p class="muted">ยังไม่มีห้องเพื่อนให้แกล้ง ชวนเพื่อนมาตั้งชื่อเล่นก่อน</p>';
      on('[data-t]', b => make(L[+b.dataset.t], ps));
    } catch (e) { el.innerHTML = '<p class="muted">โหลดห้องเพื่อนไม่ได้ (เน็ตหลุด?)</p>'; }
  }
  // yesterday's results name everybody; the rest of the page is what really happened that day
  async function paper(el) {
    try {
      const p = await O.prankPaper(Prank.day()), rows = p ? p.rows.filter(x => x && x.o && x.b) : [], d = p ? p.d : O.buckets(Date.now() - 864e5).d, feed = (await O.feedDay(d)).filter(m => !/^(🕵️|👣)/.test(m)); if (dead || !el.isConnected) return;
      const caught = rows.filter(x => x.c), away = rows.filter(x => !x.c), h = away[0] || caught[0];
      const line = x => x.c ? `<b>${esc(x.o)}</b> จับ <b>${esc(x.b)}</b> ได้คาห้อง เจอของผิดที่ ${x.g | 0}/${P.n}` : `<b>${esc(x.b)}</b> แอบเข้าห้อง <b>${esc(x.o)}</b> แล้วลอยนวล${x.p ? ` (${esc(x.p)} โดนใส่ร้าย)` : ''}`;
      el.innerHTML = `<div class="pk-mast"><h3>📰 หมู่บ้านเดลี่</h3><small>ข่าววันที่ ${dayTh(d)}</small></div>${h ? `<h4>${h.c ? `${esc(h.b)} โดนจับคาห้อง!` : `${esc(h.b)} ลอยนวล!`}</h4><ul>${[h, ...rows.filter(x => x !== h)].slice(0, 6).map(x => `<li>${line(x)}</li>`).join('')}</ul>` : '<h4>คืนที่เงียบสงบ</h4><p>ไม่มีคดีเลยสักห้อง ลุงยามหลับสบาย</p>'}
        ${feed.length ? `<h5>ข่าวอื่นในหมู่บ้าน</h5><ul class="pk-other">${feed.slice(0, 3).map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}`;
    } catch (e) { el.innerHTML = '<h3>📰 หมู่บ้านเดลี่</h3><p class="muted">วันนี้หนังสือพิมพ์มาส่งไม่ถึง (เน็ตหลุด?)</p>'; }
  }

  /* ----- solve: spot the 3 changes ----- */
  async function openCase() {
    clear(); root.innerHTML = '<p class="muted pk-load">🔦 กำลังเปิดประตูห้อง…</p>'; let cs;
    try { O = O || await loadOnline(); cs = await Prank.open(O); } catch (e) { return dead || fail('เน็ตหลุดหรือเปล่า ลองใหม่อีกครั้ง'); }
    if (dead) return; if (!cs) return home(); const s = Prank.prog(cs.id); s.st === 'guess' ? guess(cs, s) : spot(cs, s);
  }
  function spot(cs, s) {
    clear(); const after = C.build(cs.room.items, cs.ch).items; let photo = 0, miss = [], over = s.got.length >= cs.ch.length || s.hp <= 0;
    root.innerHTML = `<div class="hud pk-hud"><span data-hp></span><span>เจอแล้ว <b data-n></b>/${cs.ch.length}</span><button class="btn sm" type="button" data-photo>📸 ดูรูปก่อนโดนแกล้ง</button></div><div data-cv></div><div class="pk-say" data-say></div>`;
    const say = h => { q('[data-say]').innerHTML = h; }, hud = () => { q('[data-hp]').textContent = '❤️'.repeat(Math.max(0, s.hp)) + '🤍'.repeat(Math.max(0, P.hearts - s.hp)); q('[data-n]').textContent = s.got.length; const b = q('[data-photo]'); b.disabled = !s.photo || over; if (!s.photo) b.textContent = '📸 ใช้รูปไปแล้ว'; };
    const S = stage(q('[data-cv]'), cs.room, (ctx, t) => {
      drawRoom(ctx, { ...cs.room, items: photo > 0 ? cs.room.items : after }, [], t);
      if (photo > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 14; ctx.strokeRect(0, 0, cs.room.w * RC, RROWS * RC); return; }
      cs.ch.forEach((c, k) => { const got = s.got.includes(k); if (got || over) C.spots(cs.room, cs.ch, k).forEach((b, i) => ring(ctx, b, got ? PAL.green : PAL.red, i ? '' : KIND[c.k])); });
      miss = miss.filter(m => t - m.t < .8); miss.forEach(m => txt(ctx, '✕', m.x, m.y, 30, PAL.red, 'center', 700));
    }, (x, y, k) => {
      if (over || photo > 0) return; const open = cs.ch.map((_, i) => i).filter(i => !s.got.includes(i)), o = C.hit(cs.room, cs.ch, x, y, 24 * k, open), h = o >= 0 ? o : C.hit(cs.room, cs.ch, x, y, 24 * k);
      if (h >= 0) { if (!s.got.includes(h)) found(h, x, y); return; }   // a tap on something already found costs nothing
      s.hp--; miss.push({ x, y, t: now }); S.fx.shake(4, .2); api.sfx('bad'); Prank.keep(s); if (s.hp <= 0) return finish(); hud(); say(`ตรงนี้ปกติดี · เหลือ ${s.hp} หัวใจ`);
    });
    let now = 0; const clock = api.loop(dt => { now += dt; if (photo > 0) { photo -= dt; if (photo <= 0) { hud(); say('รูปหมดเวลาแล้ว · แตะของที่ผิดปกติ'); } } }), stop = stopDraw; stopDraw = () => { stop(); clock(); };
    function found(k, x, y) { s.got.push(k); Prank.keep(s); api.sfx('good'); S.fx.burst(x, y, { n: 18, colors: CONFETTI, speed: 220, grav: 380, size: 5, shape: 'paper', life: .8 }); hud(); if (s.got.length >= cs.ch.length) finish(); else say(`ใช่เลย! ${KIND[cs.ch[k].k]} · เหลืออีก ${cs.ch.length - s.got.length}`); }
    function finish() { over = true; s.st = 'guess'; Prank.keep(s); hud(); const all = s.got.length >= cs.ch.length; if (all) api.sfx('level');
      say(`<b>${all ? 'เจอครบทุกจุด!' : 'หัวใจหมดแล้ว วงสีแดงคือจุดที่พลาด'}</b><button class="btn primary" type="button" data-next>👉 ไปชี้ตัวคนร้าย</button>`); on('[data-next]', () => guess(cs, s)); }
    q('[data-photo]').onclick = () => { if (!s.photo || over) return; s.photo = 0; photo = S.box.scrollWidth > S.box.clientWidth + 8 ? P.photo * 2 : P.photo;   /* a room you have to swipe through gets twice as long */ Prank.keep(s); hud(); say('<b>📸 นี่คือห้องก่อนโดนแกล้ง จำให้ดี!</b>'); api.sfx('stamp'); };
    hud(); if (over) finish(); else say(q('.g2box').scrollWidth > q('.g2box').clientWidth + 8 ? 'แตะของที่ผิดปกติ · ปัดซ้ายขวาเพื่อดูทั้งห้อง' : 'แตะของที่ผิดปกติ หรือที่ว่างที่เคยมีของอยู่');
  }

  /* ----- solve: point at the culprit ----- */
  const fileHTML = f => `<li>Lv ${f.lv | 0}</li><li>ห้องกว้าง ${f.w | 0} ช่อง</li><li>${C.clueText(['wall', f.wall])}</li><li>${C.clueText(['floor', f.floor])}</li><li>${C.clueText(['pl', f.pl])}</li><li>${C.clueText(['hat', f.hat])}</li><li>${C.clueText(['cup', f.cup])}</li>`;
  function guess(cs, s) {
    clear(); let pick = -1, busy = false;
    root.innerHTML = `<h2 class="pk-title">ใครคือคนร้าย?</h2><div class="pk-clue"><small>เบาะแสที่คนร้ายทิ้งไว้</small><b>“${esc(C.clueText(cs.clue))}”</b></div>
      <div class="pk-sus">${cs.sus.map((p, i) => `<div class="pk-s"><button class="pk-pick" type="button" data-p="${i}" aria-pressed="false">${face(p.who, 66)}<b>${esc(p.n)}</b></button><details><summary>📁 แฟ้มประวัติ</summary><ul>${fileHTML(p.f)}</ul></details></div>`).join('')}</div>
      <div class="pk-say"><button class="btn primary big" type="button" data-go disabled>เลือกผู้ต้องสงสัยก่อน</button><span class="muted">ชี้ได้ครั้งเดียว ถามเพื่อนก่อนก็ได้ คดีไม่หายไปไหน</span></div>`;
    on('[data-p]', b => { pick = +b.dataset.p; root.querySelectorAll('[data-p]').forEach(x => x.setAttribute('aria-pressed', x === b)); const g = q('[data-go]'); g.disabled = false; g.textContent = `👉 ชี้ตัว ${cs.sus[pick].n}`; api.sfx('tick'); });
    on('[data-go]', async b => { if (pick < 0 || busy) return; busy = true; b.disabled = true; let r;
      try { r = await Prank.solve(O, cs, s, cs.sus[pick].n); } catch (e) { busy = false; b.disabled = false; toast('ส่งคำตอบไม่ได้ (เน็ตหลุด?) ลองใหม่อีกครั้ง'); return; }
      if (dead) return; if (!r) { toast('คดีนี้ปิดไปแล้ว'); return home(); } end(cs, r, cs.sus[pick]); });
  }
  function end(cs, r, picked) {
    clear(); const by = cs.sus.find(x => x.n === cs.by), made = Prank.madeToday(); api.sfx(r.ok ? 'level' : 'over');
    root.innerHTML = `<div class="panel pk-end">${face(picked.who, 92)}<h2>${r.ok ? `จับได้แล้ว! ${esc(by.n)}` : `ไม่ใช่ ${esc(picked.n)}!`}</h2><p>${r.ok ? 'คนร้ายสารภาพหมดเปลือก' : 'คนร้ายตัวจริงลอยนวลไปแล้ว เฉลยในหนังสือพิมพ์พรุ่งนี้เช้า'}</p>
      <p class="pk-sum">เจอของผิดที่ ${r.g}/${cs.ch.length}${r.ok ? ' · ชี้ตัวถูก' : ''}${r.coins ? ` · <b>+${r.coins} 🪙</b>` : ''}</p><p class="muted">ของในห้องกลับเข้าที่เดิมหมดแล้ว</p>
      <div class="row">${made ? '' : `<button class="btn primary" type="button" data-rev>${r.ok && !by.npc ? `😈 เอาคืน ${esc(by.n)}` : '😈 ไปแกล้งเพื่อนบ้าง'}</button>`}<button class="btn" type="button" data-home>กลับโต๊ะนักสืบ</button></div></div>`;
    on('[data-home]', home); on('[data-rev]', async () => { if (!r.ok || by.npc) return home(); const ps = await O.listProfiles(40).catch(() => []), t = ps.find(p => p.n === by.n), st = await O.prankTargets(Prank.day()).catch(() => null);
      if (t && st && !st.busy.has(t.k) && !st.off.has(t.k)) make(t, ps); else { toast(`ห้อง ${by.n} แกล้งไม่ได้ตอนนี้ เลือกห้องอื่นได้`); home(); } });
  }

  /* ----- make a prank: 3 changes, then a clue ----- */
  async function make(target, profs) {
    clear(); root.innerHTML = '<p class="muted pk-load">🤫 ย่องเข้าห้อง…</p>'; const room = C.cleanRoom(target.room); await C.ready(room); if (dead) return;
    const ch = []; let mode = '', sel = -1, add = '', ok = [];   // mode: '' look · 'mv' choose a new place · 'sw' choose the other item · 'ad' choose a place
    clear(); root.innerHTML = `<div class="hud pk-hud"><span>🤫 ห้องของ <b>${esc(target.n)}</b></span><span>แกล้งแล้ว <b data-n>0</b>/${P.n}</span><button class="btn sm" type="button" data-undo disabled>↩ ย้อน</button></div><div data-cv></div><div class="pk-say" data-say></div>
      <div class="pk-tray" data-tray><span class="muted">หรือแอบวางของแปลก:</span>${PRANK_ITEMS.map(n => `<button class="btn pk-it" type="button" data-ad="${n}" title="${esc(shortName(n))}" aria-label="${esc(shortName(n))}">${icon(n)}</button>`).join('')}</div>`;
    const now = () => C.build(room.items, ch), done = () => ch.length >= P.n;
    const places = () => { const n = mode === 'ad' ? add : room.items[sel][0], w = C.kindOf(n) === 'w', out = []; for (let y = w ? 0 : RTOP; y < (w ? 1 : RROWS); y++) for (let x = 0; x + cellsW(n) <= room.w; x++) if (!C.why(room, ch, mode === 'ad' ? { k: 'ad', n, x, y } : { k: 'mv', i: sel, x, y })) out.push([x, y]); return out; };
    function say() {
      q('[data-n]').textContent = ch.length; q('[data-undo]').disabled = !ch.length; q('[data-tray]').hidden = done() || !!mode; const el = q('[data-say]');
      if (done()) { el.innerHTML = '<b>ครบ 3 อย่างแล้ว 😏</b><button class="btn primary" type="button" data-next>ต่อไป: ทิ้งเบาะแส</button>'; on('[data-next]', () => clue(target, room, ch, profs)); return; }
      if (mode === 'mv' || mode === 'ad') el.innerHTML = `<span>แตะช่องสีเขียวเพื่อวาง</span><button class="btn sm" type="button" data-x>ยกเลิก</button>`;
      else if (mode === 'sw') el.innerHTML = `<span>แตะของอีกชิ้นที่จะสลับด้วย</span><button class="btn sm" type="button" data-x>ยกเลิก</button>`;
      else if (sel >= 0) el.innerHTML = `<b>${esc(shortName(room.items[sel][0]))}</b><button class="btn sm" type="button" data-m="mv">✥ ย้าย</button><button class="btn sm" type="button" data-m="sw">🔄 สลับ</button><button class="btn sm" type="button" data-m="rm">🙈 ซ่อน</button>`;
      else el.innerHTML = '<span>แตะของในห้องที่อยากแกล้ง</span>';
      on('[data-x]', () => { mode = ''; add = ''; say(); });
      on('[data-m]', b => { if (b.dataset.m === 'rm') return put({ k: 'rm', i: sel }); mode = b.dataset.m; if (mode === 'mv') { ok = places(); if (!ok.length) { mode = ''; toast('ไม่มีที่ว่างให้ย้ายเลย'); } } say(); });
    }
    function put(c) {
      const no = C.why(room, ch, c); if (no) { toast(no); api.sfx('bad'); return; } const nx = ch.concat(c);
      if (!C.allShow(room, nx)) { toast('มองไม่เห็นเลย มีของบังอยู่ ลองที่อื่น'); api.sfx('bad'); return; }
      ch.push(c); mode = ''; add = ''; sel = -1; const b = C.spots(room, ch, ch.length - 1).pop(); S.fx.burst(b.x + b.w / 2, b.y + b.h, { n: 10, colors: ['#fff', '#e8dcc8'], speed: 120, grav: -40, size: 7, shape: 'puff', life: .45 }); api.sfx('stamp'); say();
    }
    const S = stage(q('[data-cv]'), room, (ctx, t) => {
      const b = now(); drawRoom(ctx, { ...room, items: b.items }, [], t);
      if (mode === 'mv' || mode === 'ad') { const w = C.kindOf(mode === 'ad' ? add : room.items[sel][0]) === 'w'; ctx.fillStyle = 'rgba(33,192,122,.16)'; ctx.strokeStyle = 'rgba(20,128,79,.75)'; ctx.lineWidth = 1.5; const set = new Set(); ok.forEach(([x, y]) => set.add(x + ',' + y)); for (const s of set) { const [x, y] = s.split(',').map(Number); const R = [x * RC + 3, (w ? 0 : y) * RC + 3, RC - 6, (w ? RTOP : 1) * RC - 6]; ctx.fillRect(...R); ctx.strokeRect(...R); } }
      ch.forEach((c, k) => { const L = C.spots(room, ch, k); ring(ctx, L[L.length - 1], PAL.pink, KIND[c.k]); });
      if (sel >= 0) { const i = b.src.indexOf(sel); if (i >= 0) ring(ctx, C.box(room, b.items, b.items[i]), PAL.yel); }
    }, (x, y, k) => {
      if (done()) return; const cx = Math.floor(x / RC), cy = Math.floor(y / RC);
      if (mode === 'mv' || mode === 'ad') { const n = mode === 'ad' ? add : room.items[sel][0], w = C.kindOf(n) === 'w', yy = w ? 0 : cy;
        // the tapped cell itself, or the nearest free one a fingertip away
        const near = ok.map(o => [Math.hypot((o[0] + .5) * RC - x, w ? 0 : (o[1] + .5) * RC - y), o]).sort((a, b) => a[0] - b[0])[0], hitCell = ok.find(o => o[0] === cx && o[1] === yy) || (near && near[0] < Math.max(RC, 24 * k) ? near[1] : null);
        if (!hitCell) { toast('ตรงนี้วางไม่ได้ เลือกช่องสีเขียว'); return; } return put(mode === 'ad' ? { k: 'ad', n, x: hitCell[0], y: hitCell[1] } : { k: 'mv', i: sel, x: hitCell[0], y: hitCell[1] }); }
      const b = now(); let best = -1, bd = 1e9; b.items.forEach((it, i) => { const o = C.box(room, b.items, it), pad = Math.max(2, 22 * k - Math.min(o.w, o.h) / 2); if (typeof b.src[i] !== 'number' || x < o.x - pad || x > o.x + o.w + pad || y < o.y - pad || y > o.y + o.h + pad) return;
        const inn = x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h, d = Math.hypot(x - o.x - o.w / 2, y - o.y - o.h / 2) + (inn ? 0 : 500) + (C.kindOf(it[0]) === 'r' ? 200 : 0); if (d < bd) { bd = d; best = b.src[i]; } });
      if (mode === 'sw') { if (best >= 0) put({ k: 'sw', i: sel, j: best }); return; }
      if (best >= 0 && !C.free(room, ch, best)) { toast(C.used(ch, best) ? 'ชิ้นนี้แกล้งไปแล้ว' : 'มีของวางอยู่ข้างบน ขยับไม่ได้'); return; }
      sel = best; if (sel >= 0) api.sfx('tick'); say();
    });
    on('[data-ad]', b => { add = b.dataset.ad; sel = -1; mode = 'ad'; ok = places(); if (!ok.length) { mode = ''; add = ''; toast('ไม่มีที่ว่างพอ'); } say(); });
    q('[data-undo]').onclick = () => { ch.pop(); mode = ''; sel = -1; add = ''; say(); }; say();
  }
  function clue(target, room, ch, profs) {
    clear(); const me = O.nameKey(myName()), p = Prog.get(), r = C.rng(Prank.day() + me + target.k), mine = { n: myName().trim().slice(0, 20), who: p.who, lv: p.lv, h: typeof Wardrobe !== 'undefined' ? Wardrobe.eq('h') : '', room: p.room };
    const sus = C.suspects(mine, profs.filter(x => x.k !== me && x.k !== target.k && x.n), r), L = C.clues(C.facts(mine), sus, r); let busy = false;
    root.innerHTML = `<h2 class="pk-title">ทิ้งเบาะแสไว้ 1 อย่าง</h2><p class="pk-lead">เป็นเรื่องจริงเกี่ยวกับคุณทั้งหมด เลือกอันที่ทำให้ ${esc(target.n)} งงที่สุด</p><div class="pk-sus small">${sus.map(s => `<div class="pk-s">${face(s.who, 48)}<b>${esc(s.n)}</b></div>`).join('')}</div>
      <div class="pk-clues">${L.map((o, i) => `<button class="btn" type="button" data-c="${i}"><b>“${esc(C.clueText(o.c))}”</b><small>ตรงกับ ${o.m} จาก ${sus.length} คน</small></button>`).join('')}</div>`;
    on('[data-c]', async b => { if (busy) return; busy = true; let ok; try { ok = await Prank.send(O, target, room, ch, L[+b.dataset.c].c, sus); } catch (e) { busy = false; toast('ส่งไม่ได้ (เน็ตหลุด?) ลองใหม่อีกครั้ง'); return; }
      if (dead) return; if (!ok) { toast('มีคนชิงเข้าห้องนี้ไปก่อนแล้ว ลองห้องอื่น'); return home(); } api.sfx('level');
      clear(); root.innerHTML = `<div class="panel pk-end"><div class="big">🤫</div><h2>ย่องออกมาแล้ว</h2><p>รอดูว่า ${esc(target.n)} จะรู้ไหมว่าเป็นคุณ</p><p class="muted">ถ้ารอด ได้ ${P.pay.away} 🪙 ถ้าโดนจับ ได้ค่าความกล้า ${P.pay.caught} 🪙</p><div class="row"><button class="btn primary" type="button" data-home>กลับโต๊ะนักสืบ</button></div></div>`; on('[data-home]', home); });
  }
  const m = window.prankMake; window.prankMake = null;
  if (m && myName() && !Prank.madeToday()) loadOnline().then(async M => { O = M; const [ps, st] = await Promise.all([O.listProfiles(40), O.prankTargets(Prank.day())]); if (dead) return; const t = ps.find(x => x.k === m.k); if (!t || st.busy.has(m.k) || st.off.has(m.k)) { toast('ห้องนี้แกล้งไม่ได้ตอนนี้'); return home(); } make(t, ps); }).catch(() => home());
  else home();
  return { destroy() { dead = true; if (stopDraw) stopDraw(); } };
}
