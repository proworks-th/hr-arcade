// "เพื่อนอยู่ไหน?" — play screen, hiding step, morning paper. Runs in a frame inside HR Arcade (find-host.js gives it coins, the
// boss key and the date through window.parent.FindHost); progress is localStorage hra_find. Opened alone on localhost it is a test page:
// ?day=YYYY-MM-DD another scene · ?fresh=1 forget progress · tomorrow can be skipped to. Rules: _test/references-find.md
'use strict';
(async () => {
  const $ = s => document.querySelector(s), F = FindScene, Q = new URLSearchParams(location.search), HINTS = 5, PAY = { friend: 60, item: 25, duck: 100 };
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), H = (() => { try { return window.parent !== window && window.parent.FindHost || null; } catch { return null; } })();
  if (!H && !local) { location.replace('./'); return; }   // the game lives inside HR Arcade
  const KEY = H ? 'hra_find' : 'find_proto';
  if (H) { addEventListener('error', e => { if (e.message) H.err(e.message, `find.js:${e.lineno}:${e.colno}`); }); addEventListener('unhandledrejection', e => H.err(e.reason && e.reason.message || e.reason, 'find.js')); if (H.touch) document.body.classList.add('gx'); }
  const cv = $('#cv'), ctx = cv.getContext('2d'), [world, wg] = mk(F.W, F.H), [mid, mg] = mk(8, 8);
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  const dayStr = n => new Date(Date.now() + 7 * 36e5 + n * 864e5).toISOString().slice(0, 10), nextDay = d => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10), prevDay = d => new Date(Date.parse(d) - 864e5).toISOString().slice(0, 10);
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  if (!H && Q.has('fresh')) localStorage.removeItem(KEY);
  let save = {}; try { save = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  const put = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ---------- sound ----------
  let ac = null;
  function beep(f, d, type = 'square', v = .035, at = 0) { if (H ? H.muted() : save.mute) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); } catch { } }
  const ding = () => { beep(660, .08); beep(990, .12, 'square', .035, .07); }, fan = () => [523, 659, 784, 1047].forEach((f, i) => beep(f, .16, 'square', .04, i * .09)), blip = () => beep(300, .05, 'triangle', .06);

  // ---------- state ----------
  let sc, st, day, mode = 'intro', sel = null, cam = { x: F.W / 2, y: F.H / 2, s: 2 }, goal = null, fx = [], ring = null, dirty = true, t0 = performance.now(), mine = null, veil = false, sayT = 0, toastT = 0;
  const T = () => (performance.now() - t0) / 1000;
  const url = (im, k = 3) => { const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, [c, g] = mk(w * k, h * k); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, w * k, h * k); return c.toDataURL(); };
  // portrait: the person cut to the drawn pixels, so the outfit is as big as possible
  const face = (l, k = 3) => { const im = F.person({ ...l, dir: 'down' })[0], m = F.mask(im); let y = 0; while (y < m.h && !m.m.subarray(y * m.w, (y + 1) * m.w).some(v => v)) y++; const [c, g] = mk(20, m.h - y); g.drawImage(im, -4, -y); return url(c, k); };
  const left = k => sc.targets.filter((t, i) => (t.kind === 'friend' ? 'f:' + t.name : t.kind) === k && !st.got[i]).length;
  const gotN = () => Object.keys(st.got).length, friendsLeft = () => sc.targets.filter((t, i) => t.kind === 'friend' && !st.got[i]).length;
  // how long each coworker took: the time since the one found before (the first counts from the start), so the five add up to the total
  const took = (at = st.at) => { let p = 0; return Object.fromEntries(Object.entries(at || {}).sort((a, b) => a[1] - b[1]).map(([n, s]) => { const d = s - p; p = s; return [n, d]; })); };
  const friendSec = () => Math.max(0, ...Object.values(st.at));
  function openDay(d) { day = d; veil = false;   // veil = tomorrow's scene is on screen: never draw what is hidden in it
    const h = (save.hides || {})[d] || null; sc = F.build(d, h); save.days = save.days || {}; const old = save.days[d];
    st = save.days[d] = old && old.v === 2 && old.me === !!h ? old : { v: 2, me: !!h, got: {}, sec: 0, hints: HINTS, at: {} }; sel = null; ring = null; fx = []; dirty = true; settle();
    for (const o of [save.days, save.hides || {}]) for (const k of Object.keys(o).sort().slice(0, -4)) if (k < d) delete o[k]; put(); }   // the save travels to the cloud: keep it small
  // coins: every find adds to save.due, paid in small batches so a closed page never loses them and nothing is paid twice
  const settle = () => { if (!H || !(save.due > 0)) return; const n = save.due; save.due = 0; put(); H.pay(n); };
  const hidden = () => !!(save.hides || {})[nextDay(day)];   // already hid for tomorrow
  window.findLeave = () => { settle(); put(); };

  // ---------- camera ----------
  const inset = () => { const top = 64, el = mode === 'hide' ? $('#hide') : $('#tray'); return { t: top, b: (el.hidden ? 0 : el.offsetHeight) + 18 }; };
  const minS = () => { const i = inset(); return Math.max(innerWidth / F.W, (innerHeight - i.t - i.b) / F.H); }, maxS = () => Math.max(5, minS() * 2);
  function clamp() { const i = inset(); cam.s = Math.min(maxS(), Math.max(minS(), cam.s)); const hw = innerWidth / 2 / cam.s, y0 = (innerHeight / 2 - i.t) / cam.s, y1 = (innerHeight / 2 - i.b) / cam.s;
    cam.x = F.W <= hw * 2 ? F.W / 2 : Math.min(F.W - hw, Math.max(hw, cam.x)); cam.y = y0 + y1 >= F.H ? (y0 + F.H - y1) / 2 : Math.min(F.H - y1, Math.max(y0, cam.y)); dirty = true; }
  const toW = (x, y) => [(x - innerWidth / 2) / cam.s + cam.x, (y - innerHeight / 2) / cam.s + cam.y], toS = (x, y) => [(x - cam.x) * cam.s + innerWidth / 2, (y - cam.y) * cam.s + innerHeight / 2];
  function zoomAt(x, y, k) { const [a, b] = toW(x, y); cam.s *= k; cam.s = Math.min(maxS(), Math.max(minS(), cam.s)); cam.x = a - (x - innerWidth / 2) / cam.s; cam.y = b - (y - innerHeight / 2) / cam.s; goal = null; clamp(); }
  function resize() { const d = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d); clamp(); }
  function home() { cam = { x: F.W / 4, y: F.H * .42, s: Math.max(minS() * 1.25, innerWidth < 700 ? 2.1 : 2) }; clamp(); }

  // ---------- drawing: the whole scene at 1:1, then enlarged by a whole number and fitted, so pixels stay even ----------
  let lastF = -1, worldKey = '';
  function paint(t) {
    const f = reduced ? 0 : Math.floor(t * 7); if (f === lastF && !dirty && !fx.length && !ring && !goal) return;
    // the scene itself is only redrawn when something in it changed; dragging and zooming just move the finished picture
    const wk = [f, day, gotN(), veil, veil && mine ? [mine.x, mine.y, mine.who, mine.h, mine.f, mine.dir] : ''].join('|');
    if (wk !== worldKey) { worldKey = wk; drawWorld(f); }
    blit(t); lastF = f; dirty = false;
  }
  function drawWorld(f) {
    wg.clearRect(0, 0, F.W, F.H); wg.drawImage(sc.ground, 0, 0);
    const people = s => s.frames[(f + s.ph) % 6];
    const list = veil && mine && mine.x != null ? [...sc.draw, { frames: F.person(mine), x: Math.round(mine.x) - F.PW / 2, y: Math.round(mine.y) + 2, w: F.PW, h: F.PH, z: Math.round(mine.y) + .1, ph: 0, my: 1 }].sort((a, b) => a.z - b.z || (a.i || 0) - (b.i || 0)) : sc.draw;
    for (const s of list) { if (s.want && (veil || (s.kind !== 'friend' && st.got[sc.targets.indexOf(s)]))) continue;
      const im = s.frames ? people(s) : s.im; if (s.flip) { wg.save(); wg.translate(s.x + s.w, s.y - s.h); wg.scale(-1, 1); wg.drawImage(im, 0, 0); wg.restore(); } else wg.drawImage(im, s.x, s.y - s.h); }
  }
  function blit(t) {
    const d = cv.width / innerWidth, S = cam.s * d, k = Math.max(1, Math.ceil(S)), [x0, y0] = toW(0, 0), vw = innerWidth / cam.s, vh = innerHeight / cam.s, ax = Math.floor(x0), ay = Math.floor(y0), aw = Math.ceil(vw) + 2, ah = Math.ceil(vh) + 2;
    if (mid.width !== aw * k || mid.height !== ah * k) { mid.width = aw * k; mid.height = ah * k; }
    mg.imageSmoothingEnabled = false; mg.fillStyle = '#84c669'; mg.fillRect(0, 0, mid.width, mid.height); mg.drawImage(world, -ax * k, -ay * k, F.W * k, F.H * k);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(mid, (ax - x0) * S, (ay - y0) * S, aw * S, ah * S);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    if (!veil) sc.targets.forEach((q, i) => { if (q.kind === 'friend' && st.got[i]) tag(q.cx, q.cy - 20, '✓ ' + q.name, '#4a7a52'); });
    if (mode === 'find' && sc.meS && st.seenMe) tag(sc.meS.x + F.PW / 2, sc.meS.y - 40, '⭐ คุณ', '#7a4fb5');
    if (mode === 'hide' && mine && mine.x != null) tag(mine.x, mine.y - 32 + (reduced ? 0 : Math.sin(t * 5)), mine.q && mine.q.ok ? '▼ คุณ' : '✕ ตรงนี้ไม่ได้', mine.q && mine.q.ok ? '#7a4fb5' : '#b8402f');
    if (ring) { const a = T() - ring.t; if (a > 4) ring = null; else { const [x, y] = toS(ring.x, ring.y); ctx.lineWidth = 5; ctx.strokeStyle = '#fffaf3'; ctx.beginPath(); ctx.arc(x, y, (46 + Math.sin(a * 6) * 3) * cam.s, 0, 7); ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#d9608f'; ctx.stroke(); } }
    fx = fx.filter(p => T() - p.t < p.d); for (const p of fx) { const a = (T() - p.t) / p.d;
      if (p.im) { const [x, y] = toS(p.x, p.y), e = a * a * (3 - 2 * a), X = x + (p.tx - x) * e, Y = y + (p.ty - y) * e - Math.sin(a * Math.PI) * 60, z = cam.s * (1.6 - a * .5); ctx.imageSmoothingEnabled = false; ctx.drawImage(p.im, X - p.im.width * z / 2, Y - p.im.height * z / 2, p.im.width * z, p.im.height * z); }
      else { const [x, y] = toS(p.x + p.vx * a, p.y + p.vy * a + 30 * a * a); ctx.globalAlpha = 1 - a; ctx.fillStyle = p.c; ctx.fillRect(x - 4, y - 4, 8, 8); ctx.globalAlpha = 1; } }
  }
  function tag(wx, wy, s, bg) { const [x, y] = toS(wx, wy); ctx.font = '700 14px "IBM Plex Sans Thai",sans-serif'; const w = ctx.measureText(s).width + 14; ctx.fillStyle = bg; ctx.fillRect(x - w / 2, y - 23, w, 23); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y - 11); }
  const burst = (x, y) => { if (reduced) return; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, v = 18 + i % 4 * 6; fx.push({ t: T(), d: .7, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 14, c: ['#ffd34d', '#ff5d6c', '#58b7ff', '#fffaf3'][i % 4] }); } };

  // ---------- messages ----------
  const say = (wx, wy, s) => { const e = $('#say'), [x, y] = toS(wx, wy); e.textContent = s; e.hidden = false; const w = e.offsetWidth / 2 + 8; e.style.left = Math.min(innerWidth - w, Math.max(w, x)) + 'px'; e.style.top = Math.max(110, y) + 'px'; clearTimeout(sayT); sayT = setTimeout(() => { e.hidden = true; }, 1700); };
  const hush = () => { $('#say').hidden = true; };
  const toast = (s, ms = 2600) => { const e = $('#toast'); e.textContent = s; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, ms); };
  const modal = html => { if (html) $('#toast').hidden = true; $('#modal').innerHTML = html ? `<div class="ov"><div class="card box ${html.startsWith('<!--paper-->') ? 'paper' : ''}" role="dialog" aria-modal="true">${html}</div></div>` : ''; const b = $('#modal .go'); b && b.focus({ preventScroll: true }); };
  const on = (s, f) => { const e = $(s); if (e) e.onclick = f; };

  // ---------- tray ----------
  function entries() { return [...sc.targets.filter(t => t.kind === 'friend').map(t => ({ k: 'f:' + t.name, n: 1, name: t.name, area: t.area, im: face(t.look), h: 60 })), 0,
    ...F.KINDS.map(([k, name]) => { const im = F.itemIm(k); return { k, n: 5, name, im: url(im, 3), h: (im.naturalHeight || im.height) * 3 }; }), { k: 'duck', n: 1, name: 'เป็ดยางของหัวหน้า', im: url(F.itemIm('duck'), 3), h: 27 }]; }
  let ents = [];
  function tray(rebuild) { if (rebuild) { ents = entries(); $('#items').innerHTML = ents.map(e => e ? `<button class="it" data-k="${e.k}" title="${e.name}" aria-label="${e.name}"><img src="${e.im}" alt="" style="height:${Math.min(60, e.h)}px"><b></b>${e.area ? '<small></small>' : ''}</button>` : '<span class="gap"></span>').join('');
      document.querySelectorAll('.it').forEach(b => b.onclick = () => { const e = ents.find(x => x && x.k === b.dataset.k); sel = sel === e.k ? null : e.k; blip(); tray(); if (sel) toast(e.area ? (left(sel) ? `${e.name}อยู่แถว${e.area}` : `เจอ${e.name}แล้ว ใช้เวลา ${mmss(took()[e.name] || 0)}`) : left(sel) ? `กำลังหา: ${e.name}${e.n > 1 ? ` อีก ${left(sel)}` : ''}` : `เจอ${e.name}ครบแล้ว`, e.area ? 2600 : 1500); }); }
    const tk = took(); document.querySelectorAll('.it').forEach(b => { const e = ents.find(x => x && x.k === b.dataset.k), l = left(e.k); b.classList.toggle('done', !l); b.classList.toggle('on', sel === e.k); b.setAttribute('aria-pressed', sel === e.k); b.querySelector('b').textContent = e.area ? e.name : `${e.n - l}/${e.n}`;
      if (e.area) { const s = l ? e.area : mmss(tk[e.name] || 0); b.querySelector('small').textContent = s; b.setAttribute('aria-label', l ? `${e.name} อยู่แถว${e.area}` : `${e.name} เจอแล้ว ใช้เวลา ${s}`); } });
    $('#prog').textContent = `เจอแล้ว ${gotN()}/${sc.targets.length}`; $('#hint').textContent = `💡 ใบ้ ${st.hints}`; $('#hint').disabled = !st.hints; }

  // ---------- finding ----------
  function hit(x, y) { const direct = sc.at(x, y), ok = s => s && s.want && !st.got[sc.targets.indexOf(s)]; if (ok(direct)) return direct;
    const R = Math.min(9, Math.max(2, 13 / cam.s)); let best = null, bd = 1e9; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = i * i + j * j; if (d > R * R || d >= bd) continue; const s = sc.at(x + i, y + j); if (ok(s) && (s.kind !== 'friend' || !direct || !direct.look)) { best = s; bd = d; } } return best || direct; }
  function tap(sx, sy) { const [x, y] = toW(sx, sy); hush(); if (mode === 'hide') return place(x, y); if (mode !== 'find') return; const s = hit(x, y); if (!s) return; const i = sc.targets.indexOf(s);
    if (i >= 0 && !st.got[i]) return found(s, i);
    if (s.kind === 'me') { st.seenMe = 1; dirty = true; ding(); return say(x, s.y - 44, 'นี่คุณเอง! ซ่อนไว้ตั้งแต่เมื่อวาน'); }
    if (s.kind === 'friend') return say(s.cx, s.cy - 34, 'เจอเราแล้วนะ!');
    if (s.look) { blip(); say(s.x + F.PW / 2, s.y - 44, F.TALK[s.say]); } }
  const LINES = ['โห เจอได้ไง!', 'ซ่อนดีแล้วนะเนี่ย', 'อย่าบอกหัวหน้านะ', 'ตาไวมาก!', 'ยอมแล้วจ้า'];
  function found(s, i) { st.got[i] = 1; save.due = (save.due || 0) + (PAY[s.kind] || PAY.item); if (s.kind === 'friend') st.at[s.name] = Math.round(st.sec); put(); ding(); burst(s.cx, s.cy); if (ring && Math.hypot(ring.x - s.cx, ring.y - s.cy) < 60) ring = null;
    const k = s.kind === 'friend' ? 'f:' + s.name : s.kind, el = document.querySelector(`.it[data-k="${k}"]`);
    if (s.kind === 'friend') say(s.cx, s.cy - 46, LINES[i % LINES.length]); else if (el && !reduced) { const im = F.itemIm(s.kind), w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, [c, g] = mk(w, h); g.drawImage(im, 0, 0); const r = el.getBoundingClientRect(); fx.push({ t: T(), d: .6, im: c, x: s.cx, y: s.cy, tx: Math.min(innerWidth - 30, Math.max(30, r.left + r.width / 2)), ty: r.top + 30 }); }
    if (!left(k) && sel === k) sel = null; tray(); el && el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); dirty = true;
    if (s.kind === 'duck') toast('🦆 เจอเป็ดยางของหัวหน้า! ชิ้นที่หายากที่สุดของวันนี้');
    if (gotN() === sc.targets.length) return setTimeout(endAll, 1300);
    if (s.kind === 'friend' && !friendsLeft()) setTimeout(friendsDone, 1300); }
  function hint() { if (!st.hints || mode !== 'find') return; let c = sc.targets.filter((t, i) => !st.got[i] && (!sel || (t.kind === 'friend' ? 'f:' + t.name : t.kind) === sel)); if (!c.length) c = sc.targets.filter((t, i) => !st.got[i]); const q = c[0]; if (!q) return;
    st.hints--; put(); tray(); hush(); const a = (q.i * 2.4) % 6.28; ring = { x: q.cx + Math.cos(a) * 22, y: q.cy + Math.sin(a) * 22, t: T() + .5 }; goal = { x: ring.x, y: ring.y, s: Math.max(cam.s, Math.min(2.6, maxS())) }; toast(q.kind === 'friend' ? `${q.name}อยู่ในวงนี้` : `${ents.find(e => e && e.k === q.kind).name}อยู่ในวงนี้`); }

  // ---------- cards ----------
  const faces = () => `<div class="faces">${sc.targets.filter(t => t.kind === 'friend').map(t => `<img src="${face(t.look)}" alt="${t.name}">`).join('')}</div>`;
  // the same faces with the time each one took; the slowest is marked
  const facesT = () => { const k = took(), slow = Math.max(...Object.values(k)); return `<div class="faces tm">${sc.targets.filter(t => t.kind === 'friend').map(t => `<div class="${k[t.name] === slow ? 'slow' : ''}"><img src="${face(t.look)}" alt=""><b>${t.name}</b><span>${mmss(k[t.name] || 0)}</span></div>`).join('')}</div><p class="mut" style="text-align:center">เวลาที่ใช้หาแต่ละคน · สีเหลืองคือนานที่สุด</p>`; };
  const hideBtn = (cls = 'lt') => hidden() ? '' : `<button class="${cls}" data-hide>ไปเลือกที่ซ่อนพรุ่งนี้</button>`;
  function intro() { mode = 'intro'; const again = gotN() > 0; if (again && gotN() === sc.targets.length) return endAll(1); modal(`<h1>เพื่อนอยู่ไหน?</h1><p>เพื่อนร่วมงาน 5 คนแอบไปเดินตลาดนัด หาให้เจอ</p>${faces()}
    <ul class="how"><li><span>👆</span><div>แตะคนที่แต่งตัวเหมือนในภาพข้างล่างจอ ใต้ชื่อบอกว่าอยู่แถวไหน ระวังคนหน้าคล้าย</div></li><li><span>🔍</span><div>ลากไปดูได้สองฝั่งถนน ใช้ล้อเมาส์หรือสองนิ้วเพื่อซูม</div></li><li><span>🐈‍⬛</span><div>มีของซ่อนอีก ${sc.targets.length - 5} ชิ้น หาต่อได้ถ้าชอบ</div></li><li><span>🪙</span><div>เจอเพื่อนได้คนละ ${PAY.friend} · ของชิ้นละ ${PAY.item}</div></li></ul>
    <button class="go">${again ? 'เล่นต่อ' : 'เริ่มหา'}</button>${friendsLeft() ? '' : hideBtn()}<p class="mut" style="margin:12px 0 0;text-align:center">เพื่อนในภาพเป็นตัวละครสมมติ ไม่ใช่คนในออฟฟิศ</p>`); on('#modal .go', play); on('#modal [data-hide]', hideStep); }
  function play() { mode = 'find'; modal(''); $('#top').hidden = $('#tray').hidden = false; $('#hide').hidden = true; $('#hint').hidden = false; tray(true); clamp(); }
  function friendsDone() { if (mode !== 'find') return; mode = 'card'; hush(); fan(); settle(); if (H) { H.done(); H.stat('find_done', 1); H.stat('find_secs', friendSec()); } modal(`<h2>เจอเพื่อนครบ 5 คนแล้ว!</h2><p>ใช้เวลา <b>${mmss(friendSec())}</b> ได้ <b>${PAY.friend * 5} 🪙</b> ทีนี้ถึงตาคุณซ่อนบ้าง เลือกที่ซ่อนในตลาดของพรุ่งนี้</p>${facesT()}<button class="go">ไปเลือกที่ซ่อน</button><button class="lt" data-x>หาของที่เหลืออีก ${sc.targets.length - gotN()} ชิ้นก่อน</button>`);
    on('#modal .go', hideStep); on('#modal [data-x]', play); }
  function endAll(seen) { if (mode !== 'find' && !seen) return; mode = 'card'; hush(); settle(); if (!seen) { fan(); if (H) H.stat('find_all', 1); } const used = HINTS - st.hints; modal(`<h2>${used ? 'หาครบทุกอย่างแล้ว!' : 'ตาเหยี่ยว! ครบโดยไม่ใช้ใบ้เลย'}</h2>${facesT()}<div class="nums"><div><b>${mmss(st.sec)}</b>เวลารวม</div><div><b>${gotN()}/${sc.targets.length}</b>เจอ</div><div><b>${used}</b>ใบ้ที่ใช้</div></div>${hidden() ? '<p style="text-align:center">ซ่อนตัวไว้แล้ว พรุ่งนี้มีตลาดใหม่และหนังสือพิมพ์รออยู่</p><button class="go" data-home>กลับหมู่บ้าน</button>' : hideBtn('go')}`); on('#modal [data-hide]', hideStep); on('#modal [data-home]', leave); }
  const leave = () => { settle(); if (H) H.home(); else { openDay(day); intro(); } };

  // ---------- hiding ----------
  const LOOKS = [{ who: 'adam', h: 'cap~1', f: '' }, { who: 'amelia', h: 'flower', f: '' }, { who: 'bob', h: 'party', f: '' }, { who: 'alex', h: 'chef', f: '' }, { who: 'amelia', h: 'nurse', f: 'mask' }, { who: 'bob', h: '', f: '' }];
  let hideDay = null;
  function hideStep() { veil = true; hideDay = nextDay(day); modal(''); hush(); ring = null; mine = { ...LOOKS[save.look || 0], dir: 'down', x: null };
    sc = F.build(hideDay, null, true); mode = 'hide'; $('#tray').hidden = true; $('#hint').hidden = true; $('#hide').hidden = false; $('#prog').textContent = 'เลือกที่ซ่อนพรุ่งนี้'; $('#clock').textContent = ''; panel(); home(); }
  const LV = [[.25, 'หาง่าย'], [.45, 'พอใช้ได้'], [.65, 'ซ่อนเก่ง'], [2, 'เซียนหลบ']], lv = s => LV.find(l => s < l[0])[1];
  function panel() { const q = mine.q, ok = q && q.ok, msg = !q ? 'แตะที่ในภาพ ซ่อนหลังของหรือปนกับคนอื่นก็ได้' : q.why || `เห็นตัว ${Math.round(q.vis * 100)}% · มีคนรอบตัว ${q.crowd} คน${q.twins ? ` · หน้าคล้ายคุณ ${q.twins}` : ''}`;
    $('#hide').innerHTML = `<div class="r"><canvas width="84" height="138" style="width:56px;height:92px"></canvas><div><b>${ok ? 'ระดับ: ' + lv(q.score) : q ? 'ตรงนี้ไม่ได้' : 'คุณจะซ่อนตรงไหน?'}</b><div class="bar"><i style="width:${ok ? Math.round(12 + q.score * 88) : 0}%"></i></div><div class="mut">${msg}</div></div></div>
      <div class="btns"><button class="ib box" data-look>👕 ชุด</button><button class="ib box" data-dir aria-label="หันตัว">↻ หัน</button><button class="go" data-ok ${ok ? '' : 'disabled'}>ซ่อนตรงนี้</button></div>`;
    const g = $('#hide canvas').getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(F.person(mine)[0], 0, 0, 84, 138);
    on('#hide [data-look]', () => { save.look = ((save.look || 0) + 1) % LOOKS.length; Object.assign(mine, LOOKS[save.look]); put(); recheck(); }); on('#hide [data-dir]', () => { const D = ['down', 'right', 'left']; mine.dir = D[(D.indexOf(mine.dir) + 1) % 3]; recheck(); }); on('#hide [data-ok]', confirmHide); dirty = true; }
  function place(x, y) { mine.x = Math.round(x); mine.y = Math.round(y + 10); recheck(); blip(); }   // the tap is where the body goes, feet a little lower
  function recheck() { if (mine.x != null) { const q = sc.tryMe(mine, mine.x, mine.y); q.why = !q.free ? 'ตรงนี้มีของหรือคนยืนอยู่ ลองขยับนิดเดียว' : q.head < .5 ? 'ต้องเห็นหน้าอย่างน้อยครึ่งหนึ่ง เพื่อนจะได้มีลุ้น' : q.vis < .35 ? 'มิดเกินไป ต้องเห็นตัวบ้าง' : ''; q.ok = !q.why; mine.q = q; } panel(); }
  function confirmHide() { save.hides = save.hides || {}; save.hides[hideDay] = { day: hideDay, name: 'คุณ', who: mine.who, h: mine.h, f: mine.f, dir: mine.dir, x: mine.x, y: mine.y, score: mine.q.score }; put(); if (H) { H.keep(); H.stat('find_hide', 1); } fan(); mode = 'card'; const more = sc0Left();
    modal(`<h2>ซ่อนเรียบร้อย!</h2><p>พรุ่งนี้เช้าชาวตลาดจะตามหาคุณ กลับมาอ่านผลในหมู่บ้านเดลี่ แล้วลองหาตัวเองในตลาดใหม่</p>${more ? `<button class="go" data-more>หาของที่เหลืออีก ${more} ชิ้น</button><button class="lt" data-home>กลับหมู่บ้าน</button>` : '<button class="go" data-home>กลับหมู่บ้าน</button>'}${H ? '' : '<button class="lt" data-skip>ทดสอบ: ข้ามไปพรุ่งนี้</button>'}`);
    on('#modal [data-more]', () => { openDay(day); play(); home(); }); on('#modal [data-home]', leave); on('#modal [data-skip]', () => paper(save.hides[hideDay])); }
  const sc0Left = () => 36 - gotN();   // the hiding scene has no targets, so count from today's progress

  // ---------- morning paper (the searchers are market characters; the result comes from how well you hid, and the page says so) ----------
  function paper(h) { const who = F.FRIENDS.map(f => f.name).slice(0, 6), rows = who.map((n, i) => { const luck = ((Date.parse(h.day) / 864e5 * 7 + i * 37 + h.x) % 100) / 100, sec = Math.round(20 + h.score * 210 + luck * 90); return [n, h.score * .75 + luck * .55 > .78 ? null : sec]; }), ok = rows.filter(r => r[1]).sort((a, b) => a[1] - b[1]), miss = rows.length - ok.length;
    const head = !ok.length ? 'ไม่มีใครหาคุณเจอ!' : miss >= 3 ? 'คุณหลอกได้เกินครึ่งตลาด' : miss ? `คุณรอดสายตาไป ${miss} คน` : 'โดนเจอครบทุกคน!', slow = Object.entries(took((save.days[prevDay(h.day)] || {}).at)).sort((a, b) => b[1] - a[1])[0];
    mode = 'card'; h.read = 1; put(); modal(`<!--paper--><div class="mast"><b>หมู่บ้านเดลี่</b><span class="mut">ฉบับเช้า ${new Date(h.day).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</span></div>
      <div class="lead"><img src="${face(h)}" alt="ตัวละครของคุณ"><div><h2>${head}</h2><p style="margin:0">${ok.length ? `${ok[0][0]}เจอเป็นคนแรกใน ${mmss(ok[0][1])} นาที` : 'ทั้งตลาดเดินผ่านไปผ่านมาโดยไม่รู้ตัว'}</p></div></div>
      <table>${ok.slice(0, 3).map(r => `<tr><td>${r[0]}</td><td>${mmss(r[1])}</td></tr>`).join('')}<tr><td>หาไม่เจอ</td><td>${miss} คน</td></tr>${slow ? `<tr><td>คนที่คุณใช้เวลาหานานที่สุดเมื่อวาน</td><td>${slow[0]} ${mmss(slow[1])}</td></tr>` : ''}</table>
      <div class="sim">คนที่ตามหาเป็นตัวละครในเกม ไม่ใช่คนจริง ผลคิดจากที่ซ่อนของคุณ</div><button class="go">ไปตลาดวันนี้</button>`);
    on('#modal .go', () => { if (!H) openDay(h.day); $('#hide').hidden = true; intro(); home(); if (h.day === day) toast('คุณก็อยู่ในภาพนี้ด้วย ลองหาตัวเองดู', 4000); }); }

  // ---------- pointer: drag, pinch, wheel, tap, arrow keys ----------
  const P = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) moved = 0; else { moved = 99; const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } goal = null; });
  cv.addEventListener('pointermove', e => { const o = P.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1];
    if (P.size === 1) { moved += Math.hypot(dx, dy); if (moved > 7) { cam.x -= dx / cam.s; cam.y -= dy / cam.s; cv.classList.add('drag'); hush(); clamp(); } P.set(e.pointerId, [e.clientX, e.clientY]); return; }
    P.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...P.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0 && n > 0) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, n / pinch); cam.x -= dx / 2 / cam.s; cam.y -= dy / 2 / cam.s; clamp(); pinch = n; hush(); });
  const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); cv.classList.remove('drag'); if (e.type === 'pointerup' && !P.size && moved <= 7) tap(e.clientX, e.clientY); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); hush(); zoomAt(e.clientX, e.clientY, Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * .0016)); }, { passive: false });
  addEventListener('keydown', e => { if (H && (e.key === 'Escape' || e.key === '`')) { e.preventDefault(); return H.boss(); } const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d && (mode === 'find' || mode === 'hide')) { e.preventDefault(); cam.x += d[0] * 40; cam.y += d[1] * 40; hush(); clamp(); } });
  addEventListener('resize', resize); addEventListener('pagehide', put);
  on('#hint', hint); const muteUI = () => { $('#mute').textContent = (H ? H.muted() : save.mute) ? '🔇' : '🔊'; }; on('#mute', () => { if (H) H.mute(); else { save.mute = !save.mute; put(); } muteUI(); blip(); }); muteUI();

  // ---------- loop: the clock only runs while you are searching and the page is visible ----------
  let last = performance.now(), sv = 0;
  function step(now) { const dt = Math.min(.1, (now - last) / 1000); last = now; if (mode === 'find' && !document.hidden && !(H && H.paused())) { st.sec += dt; $('#clock').textContent = mmss(st.sec); if ((sv += dt) > 5) { sv = 0; put(); settle(); } }
    if (goal) { const k = reduced ? 1 : 1 - Math.exp(-dt * 7); cam.x += (goal.x - cam.x) * k; cam.y += (goal.y - cam.y) * k; cam.s += (goal.s - cam.s) * k; if (Math.hypot(goal.x - cam.x, goal.y - cam.y) < .5) goal = null; const g = goal; clamp(); goal = g; }
    paint(T()); }
  try { await Promise.all([F.load(), document.fonts.load('700 14px "IBM Plex Sans Thai"', 'กA')]); openDay(H ? H.day() : Q.get('day') || dayStr(0)); }
  catch (e) { console.error(e); if (H) H.err(e.message, 'find.js'); modal('<h2>เปิดฉากไม่สำเร็จ</h2><p>ลองโหลดหน้าใหม่อีกครั้ง</p>'); return; }
  resize(); home();
  const waiting = Object.values(save.hides || {}).filter(h => h.day <= day && !h.read).sort((a, b) => a.day < b.day ? 1 : -1);
  if (waiting.length) { waiting.forEach(h => { h.read = 1; }); paper(waiting[0]); } else intro();
  const loop = n => { step(n); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  if (!H || H.test) window.__find = { get sc() { return sc; }, get st() { return st; }, get mode() { return mode; }, get mine() { return mine; }, cam, toS, tap, home, step, get camera() { return cam; }, look(x, y, s) { goal = null; Object.assign(cam, { x, y, s }); clamp(); dirty = true; step(performance.now()); } };
})();
