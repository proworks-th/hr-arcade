// หน้าโปรไฟล์ (profile page) + skill feedback (2 Dec 2026, _test/wireframe-skills-profile.html, _test/references-mmo.md).
// Tabs ⭐ ความชำนาญ (first) · 🏷️ ตำแหน่ง · 📊 สถิติ. Opens from the hub profile bar, the village status card / ⭐, or K on PC.
// Also the XP drops (icon + number, OSRS), the level-up popup and the office feed line (titles only).
// Classic script after skills.js; uses the hub's globals when they exist (Prog, store, myName, myAva, avaSrc, meWho, SFX, loadOnline, toast).
'use strict';
const Profile = (() => {
  const SK = () => typeof Skills !== 'undefined' ? Skills : null;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n0 = n => Number(n || 0).toLocaleString('en-US');
  const pct = f => (Math.max(0, Math.min(1, f)) * 100).toFixed(1) + '%';
  const nm = () => (typeof myName === 'function' && myName()) || 'คุณ';
  const P = () => Prog.get();
  const lvTitle = () => typeof Prog.title === 'function' ? Prog.title(P().lv || 1) : '';
  const worn = () => (SK() && SK().title()) || lvTitle();
  const sfx = k => { try { typeof SFX !== 'undefined' && !(typeof muted !== 'undefined' && muted) && SFX[k] && SFX[k](); } catch (e) {} };
  const say = m => typeof toast === 'function' ? toast(m) : console.log(m);
  const popOff = () => { try { return localStorage.getItem('hra_skPop') === '0'; } catch (e) { return false; } };

  /* ---------- style (kept here so the page is one file) ---------- */
  const CSS = `
.pf-ov{position:fixed;inset:0;background:rgba(43,33,64,.55);z-index:60;display:grid;place-items:center;padding:16px}
.pf{background:var(--card,#fffaf3);color:var(--ink,#2e2a36);border:3px solid var(--line,#3a2a20);border-radius:18px;box-shadow:0 8px 0 var(--line,#3a2a20);width:min(580px,100%);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;overflow:hidden;text-align:left}
.pf-h{display:flex;align-items:center;gap:10px;padding:12px 14px 8px}
.pf-h img{width:44px;height:44px;object-fit:contain;image-rendering:pixelated;background:#f6efe4;border:2px solid var(--line,#3a2a20);border-radius:12px;flex:none}
.pf-h .who{flex:1;min-width:0;display:grid;line-height:1.3}.pf-h .who b{font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pf-h .who small{color:var(--muted,#6b6373);font-size:12.5px}
.pf-x{flex:none;width:44px;height:44px;border-radius:12px;border:2px solid var(--line,#3a2a20);background:#fff;font-size:18px;cursor:pointer}
.pf-tabs{display:flex;gap:6px;padding:0 14px 8px;border-bottom:2px solid #eadfcd}
.pf-tabs button{flex:1;min-height:44px;border:2px solid var(--line,#3a2a20);border-radius:12px;background:#fff;font:inherit;font-weight:600;font-size:14px;cursor:pointer;white-space:nowrap}
.pf-tabs button.on{background:var(--pri,#4a7a52);color:#fff}
.pf-b{overflow:auto;padding:10px 14px 16px;flex:1}
.pf-path{margin:8px 0 4px;font-size:13px;color:var(--muted,#6b6373);font-weight:700}
.pf-row{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;padding:8px 10px;margin:0 0 6px;border:2px solid #e2d6c3;border-radius:12px;background:#fff;font:inherit;text-align:left;cursor:pointer;color:inherit}
.pf-row:hover{border-color:var(--line,#3a2a20)}
.pf-row .ic{font-size:24px;width:32px;text-align:center;flex:none}
.pf-row .mid{flex:1;min-width:0;display:grid;gap:3px}
.pf-row .t1{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap}.pf-row .t1 b{font-size:15px}
.pf-row small{color:var(--muted,#6b6373);font-size:12px}
.pf-row .nx{font-size:12px;color:#24557d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pf-row.lock{cursor:default;opacity:.75;background:#f7f2ea;min-height:44px}
.pf-row .new{background:#ffd23f;border-radius:999px;padding:0 6px;font-size:11px;font-weight:700;color:#5a3d00}
.pf-bar{height:8px;border:1.5px solid var(--line,#3a2a20);border-radius:99px;background:#f1eadf;overflow:hidden}.pf-bar i{display:block;height:100%;background:#21c07a}
.pf-go{flex:none;min-height:44px;padding:0 12px;border:2px solid var(--line,#3a2a20);border-radius:12px;background:#e8ffe0;font:inherit;font-weight:600;font-size:13px;cursor:pointer;white-space:nowrap}
.pf-back{min-height:44px;border:0;background:none;font:inherit;font-weight:600;color:#24557d;cursor:pointer;padding:0 4px}
.pf-card{border:2px solid #e2d6c3;border-radius:12px;background:#fff;padding:10px 12px;margin:8px 0}
.pf-card h4{margin:0 0 6px;font-size:14px}
.pf-lad{list-style:none;margin:0;padding:0}.pf-lad li{display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px dashed #eadfcd;font-size:13.5px}
.pf-lad li:first-child{border-top:0}.pf-lad .lv{flex:none;width:48px;font-weight:700;color:var(--muted,#6b6373)}
.pf-lad .u{flex:1;min-width:0}.pf-lad .st{flex:none;font-size:12px;color:var(--muted,#6b6373)}
.pf-lad li.got .st{color:#1d8a4f}.pf-lad li.nx{background:#eef6ff;border-radius:8px;padding-left:6px}.pf-lad li.nx .u{font-weight:700;color:#24557d}.pf-lad li.lk{opacity:.6}
.pf-soon{font-size:11px;background:#f1eadf;border-radius:999px;padding:0 6px;color:var(--muted,#6b6373);margin-left:4px}
.pf-more{min-height:44px;width:100%;border:0;background:none;color:#24557d;font:inherit;font-weight:600;cursor:pointer}
.pf-how{margin:0;padding-left:18px;font-size:13px;line-height:1.6}
.pf-stars{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:4px 10px;font-size:13px}.pf-stars span{white-space:nowrap}.pf-stars i{font-style:normal;color:#e0a100;letter-spacing:-1px}
.pf-tt{display:flex;align-items:center;gap:8px;min-height:48px;border-top:1px dashed #eadfcd;padding:4px 0}
.pf-tt:first-child{border-top:0}.pf-tt .nm{flex:1;min-width:0;display:grid}.pf-tt small{color:var(--muted,#6b6373);font-size:12px}
.pf-tt button{min-height:44px;min-width:64px;border:2px solid var(--line,#3a2a20);border-radius:12px;background:#fff;font:inherit;font-weight:600;cursor:pointer}
.pf-tt button[disabled]{background:#e8ffe0;cursor:default}
.pf-pill{display:inline-block;border:2px solid #d14d72;background:#ffe0ea;border-radius:999px;padding:1px 10px;font-weight:700;font-size:13px}
.pf-pill.gold{border-color:#c99a1a;background:linear-gradient(90deg,#fff3c4,#ffe08a,#fff3c4)}
.pf-stat{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}.pf-stat div{border:2px solid #e2d6c3;border-radius:12px;background:#fff;padding:8px 10px;display:grid}
.pf-stat b{font-size:20px}.pf-stat small{color:var(--muted,#6b6373);font-size:12px}
.pf-note{font-size:12px;color:var(--muted,#6b6373);margin:10px 0 0}
.pf-opt{display:flex;align-items:center;gap:8px;min-height:44px;font-size:13px;color:var(--muted,#6b6373)}
@media (max-width:719px){.pf-ov{place-items:end stretch;padding:0}.pf{width:100%;max-height:88dvh;border-radius:18px 18px 0 0;border-bottom:0;box-shadow:0 -6px 24px #0003}
  .pf::before{content:'';display:block;width:44px;height:5px;border-radius:9px;background:#d9cdbb;margin:8px auto 0}.pf-tabs .lb{display:none}}
.pf-drops{position:fixed;inset:0;pointer-events:none;z-index:55;overflow:hidden}
.pf-drop{position:absolute;transform:translate(-50%,0);font-weight:700;font-size:15px;color:#fff;text-shadow:0 0 3px #000,0 1px 0 #000;white-space:nowrap;animation:pfDrop 1.5s ease-out forwards}
.pf-drop.cap{font-size:12.5px;color:#ffe8a3}
@keyframes pfDrop{0%{opacity:0;transform:translate(-50%,8px)}15%{opacity:1;transform:translate(-50%,0)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-46px)}}
.pf-up{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);transform:translateX(-50%);z-index:56;width:min(360px,calc(100% - 24px));background:#fffaf3;border:3px solid #c99a1a;border-radius:16px;box-shadow:0 6px 0 #c99a1a,0 10px 30px #0004;padding:12px 14px;text-align:center;animation:pfUp .35s ease-out}
.pf-up h3{margin:0 0 4px;font-size:18px}.pf-up p{margin:2px 0;font-size:13.5px}.pf-up .row{display:flex;gap:8px;justify-content:center;margin-top:8px}
.pf-up button{min-height:44px;padding:0 16px;border:2px solid var(--line,#3a2a20);border-radius:12px;background:#fff;font:inherit;font-weight:600;cursor:pointer}.pf-up button.pri{background:var(--pri,#4a7a52);color:#fff}
@keyframes pfUp{from{opacity:0;transform:translate(-50%,-20px) scale(.9)}to{opacity:1;transform:translate(-50%,0) scale(1)}}
.me-sk{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--muted);white-space:nowrap;overflow:hidden}
.me-sk .pf-pill{font-size:11.5px;padding:0 8px;border-width:1.5px;max-width:150px;overflow:hidden;text-overflow:ellipsis}
.me-skb{border:0;background:none;padding:0 2px;font:inherit;font-size:12.5px;color:#24557d;font-weight:600;cursor:pointer;min-height:24px;white-space:nowrap}
.me-skb.glow{animation:pfGlow 1.6s ease-in-out infinite;border-radius:8px}
@keyframes pfGlow{50%{background:#ffe08a;box-shadow:0 0 0 3px #ffe08a}}
@media (pointer:coarse),(hover:none){.me-skb{min-height:44px;min-width:44px}}
@media (max-width:520px){.me-sk .pf-pill,.me-sk .tt,.me-skb .lb{display:none}}
.pf-go .gs{display:none}@media (max-width:520px){.pf-go .gl{display:none}.pf-go .gs{display:inline}}
`;
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); };

  /* ---------- pieces ---------- */
  const skLine = id => { const S = SK(), x = S.next(id); return { L: x.lv, frac: x.frac, at: x.at, hi: x.hi }; };
  // the next reward after the current level (text), or null at max
  const nextReward = id => SK().ladder(id).find(r => !r.got) || null;
  // for the "ตอนนี้ → ถัดไป" line
  const BKEYS = { farm: [['grow', v => `ผักโตเร็ว +${Math.round(v * 100)}% (ไร่ตัวเอง)`], ['extra', v => `ผลเพิ่ม ${Math.round(v * 100)}% (ไร่ตัวเอง)`]],
    pet: [['fedH', v => `อิ่มนานขึ้น +${v} ชม.`]],
    combat: [['hp', v => `หัวใจ +${v}`], ['dmg', v => `แรง +${Math.round(v * 100)}%`], ['reroll', v => `สุ่มใหม่ ${v}`], ['lv', v => `เริ่มเลเวล ${1 + v}`]] };

  function header() {
    const p = P(), S = SK(), who = typeof meWho === 'function' ? meWho() : 'adam', src = typeof avaSrc === 'function' ? avaSrc(who) : '';
    const tt = S && S.title(), max = Object.keys(S.DEF).length * S.MAX;
    return `<div class="pf-h">${src ? `<img src="${src}" alt="">` : ''}<div class="who"><b>${esc(nm())}</b>
      <small>Lv ${p.lv || 1} · ${tt ? `<span class="pf-pill${S.titles().some(t => t.name === tt && t.lv === S.MAX) ? ' gold' : ''}">${esc(tt)}</span>` : esc(lvTitle())} · ⭐ ความชำนาญรวม <b>${S.total()}</b> / ${max}${matchMedia('(pointer:fine)').matches ? ' · กด K' : ''}</small></div>
      <button class="pf-x" type="button" data-pf="close" aria-label="ปิด">✕</button></div>`;
  }
  function skillsTab() {
    const S = SK(), uns = new Set(S.unseen());
    let h = '';
    for (const [, name, ids] of S.PATHS) {
      h += `<div class="pf-path">${name}</div>`;
      const open = ids.filter(id => S.DEF[id][1] === 1), locked = ids.filter(id => S.DEF[id][1] > 1);
      for (const id of open) {
        const d = S.DEF[id], x = skLine(id), left = S.todayLeft(id), nr = nextReward(id), go = S.GO[id];
        h += `<div class="pf-row" role="button" tabindex="0" data-pf="sk" data-id="${id}"><span class="ic">${d[3]}</span><span class="mid">
          <span class="t1"><b>${d[0]}</b><span>Lv ${x.L}</span><small>${x.hi ? pct(x.frac) : 'สูงสุด'}</small>${uns.has(id) ? '<span class="new">ใหม่!</span>' : ''}</span>
          <span class="pf-bar"><i style="width:${x.hi ? x.frac * 100 : 100}%"></i></span>
          <small>${left ? `วันนี้ได้อีก ${left} XP` : 'ครบวันนี้แล้ว · พรุ่งนี้ได้ต่อ'}</small>
          ${nr ? `<span class="nx">ถัดไป Lv ${nr.lv}: ${esc(nr.u)}</span>` : ''}</span>
          ${go ? `<button class="pf-go" type="button" data-pf="go" data-id="${id}"><span class="gl">${go[0]}</span><span class="gs">ไป</span> →</button>` : ''}</div>`;
      }
      if (locked.length) h += `<div class="pf-row lock"><span class="ic">🔒</span><span class="mid"><b style="font-size:14px">${locked.map(id => S.DEF[id][3] + ' ' + S.DEF[id][0]).join(' · ')}</b>
        <small>เปิดเมื่อหมู่บ้านสร้าง ${locked.map(id => S.DEF[id][5]).join(' / ')} เสร็จ (เร็ว ๆ นี้)</small></span></div>`;
    }
    h += `<label class="pf-opt"><input type="checkbox" data-pf="pop"${popOff() ? ' checked' : ''}> ซ่อนป๊อปอัปตอนขึ้นเลเวล (ยังโชว์ในแจ้งเตือน)</label>`;
    return h;
  }
  let showAll = false;
  function detail(id) {
    const S = SK(), d = S.DEF[id], x = skLine(id), lad = S.ladder(id), go = S.GO[id], seen = ((P().sk || {}).seen || {})[id] || 0;
    const ni = lad.findIndex(r => !r.got), rows = showAll ? lad : lad.filter((r, i) => ni < 0 ? i >= lad.length - 3 : i >= ni - 2 && i < ni + 3);
    let h = `<button class="pf-back" type="button" data-pf="back">← กลับ</button>
      <div class="pf-row" style="cursor:default"><span class="ic">${d[3]}</span><span class="mid"><span class="t1"><b>${d[0]}</b><span>Lv ${x.L}</span><small>${n0(x.at)} XP</small></span>
      <span class="pf-bar"><i style="width:${x.hi ? x.frac * 100 : 100}%"></i></span>
      <small>${x.hi ? `ถึง Lv ${x.L + 1} อีก ${n0(x.hi - x.at)} XP · ` : 'เลเวลสูงสุดแล้ว · '}${S.todayLeft(id) ? `วันนี้ได้อีก ${S.todayLeft(id)} XP` : 'ครบวันนี้แล้ว'}</small></span>
      ${go ? `<button class="pf-go" type="button" data-pf="go" data-id="${id}"><span class="gl">${go[0]}</span><span class="gs">ไป</span> →</button>` : ''}</div>
      <div class="pf-card"><h4>ของรางวัลแต่ละเลเวล</h4><ul class="pf-lad">${rows.map(r => {
        const i = lad.indexOf(r), cls = r.got ? 'got' : i === ni ? 'nx' : 'lk';
        return `<li class="${cls}"><span class="lv">Lv ${r.lv}</span><span class="u">${esc(r.u)}${r.soon ? '<span class="pf-soon">ของแต่ง · เร็ว ๆ นี้</span>' : ''}</span>
          <span class="st">${r.got ? (r.lv > seen ? '✓ ใหม่!' : '✓') : i === ni ? 'ถัดไป' : '🔒'}</span></li>`; }).join('')}</ul>
      <button class="pf-more" type="button" data-pf="all">${showAll ? 'ย่อ ▴' : `ดูทั้งหมด ${S.MAX} เลเวล ▾`}</button></div>`;
    const bk = BKEYS[id] || [], nx = lad.find(r => !r.got && r.b);
    if (bk.length) { const now = bk.map(([k, f]) => S.bonus(id, k) ? f(S.bonus(id, k)) : null).filter(Boolean);
      h += `<div class="pf-card"><h4>ตอนนี้ → เลเวลถัดไปที่ได้โบนัส</h4><p style="margin:0;font-size:13.5px">${now.length ? now.join(' · ') : 'ยังไม่มีโบนัส'}${nx ? ` → <b>Lv ${nx.lv}: ${esc(nx.u)}</b>` : ' · ครบเพดานแล้ว'}</p></div>`; }
    h += `<div class="pf-card"><h4>ได้ XP จาก</h4><ul class="pf-how">${(S.HOW[id] || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <p class="pf-note">เพดาน ${S.DAY_CAP} XP ต่อสกิลต่อวัน (ตามเวลาไทย) · ครบแล้วยังเล่นได้ แค่ไม่ได้ XP สายนี้</p></div>`;
    if (id === 'farm' && typeof CROPS !== 'undefined') { const cr = S.crops();
      h += `<div class="pf-card"><h4>ดาวสะสมรายผัก</h4><div class="pf-stars">${Object.keys(CROPS).map(c => { const s = S.stars(c);
        return `<span>${esc(CROPS[c][0])} <i>${'★'.repeat(s)}${'☆'.repeat(3 - s)}</i> <small class="muted">${n0(cr[c] || 0)}</small></span>`; }).join('')}</div>
        <p class="pf-note">★ ${S.STARS[0]} · ★★ ${S.STARS[1]} · ★★★ ${S.STARS[2]} ครั้ง (นับตั้งแต่ 2 ธ.ค. 2569 · ไร่ตัวเอง + ไร่ชุมชน)</p></div>`; }
    S.look(id); paintMe();
    return h;
  }
  function titlesTab() {
    const S = SK(), w = (P().sk || {}).title || '', list = S.titles(), cur = S.title();
    const ico = t => t.id === 'ev' ? '🏮' : t.id === 'x' ? '✨' : S.DEF[t.id][3];
    const sub = t => t.id === 'ev' ? 'อีเวนต์' : t.id === 'x' ? 'ตำแหน่งข้ามสาย' : `${S.DEF[t.id][0]} Lv ${t.lv}`;
    let h = `<div class="pf-card"><small class="muted">ใส่อยู่</small><div style="margin:4px 0"><span class="pf-pill${cur && list.some(t => t.name === cur && t.lv === 25) ? ' gold' : ''}">${esc(worn())}</span></div>
      <small class="muted">โชว์บนป้ายชื่อในหมู่บ้าน · ใส่ได้ทีละ 1 ตำแหน่ง</small></div>
      <div class="pf-card"><h4>ที่ได้แล้ว (${list.length + 1})</h4>`;
    h += list.map(t => { const key = t.id + ':' + t.t, on = w === key && !!cur;
      return `<div class="pf-tt"><span>${ico(t)}</span><span class="nm"><b>${esc(t.name)}</b><small>${sub(t)}</small></span><button type="button" data-pf="wear" data-k="${esc(key)}"${on ? ' disabled' : ''}>${on ? 'ใส่อยู่' : 'ใส่'}</button></div>`; }).join('');
    h += `<div class="pf-tt"><span>🏢</span><span class="nm"><b>${esc(lvTitle())}</b><small>ตำแหน่งตามเลเวล (Lv ${P().lv || 1})</small></span><button type="button" data-pf="wear" data-k=""${!cur ? ' disabled' : ''}>${!cur ? 'ใส่อยู่' : 'ใส่'}</button></div></div>`;
    const soon = S.soon().slice(0, 3);
    h += `<div class="pf-card"><h4>ใกล้ได้</h4>${soon.map(t => `<div class="pf-tt"><span>${S.DEF[t.id][3]}</span><span class="nm"><b>${esc(t.name)}</b><small>${S.DEF[t.id][0]} Lv ${t.lv} · อีก ${n0(t.need)} XP</small></span></div>`).join('')}
      ${Object.values(S.XT).map(([n, need]) => `<div class="pf-tt"><span>✨</span><span class="nm"><b>${esc(n)}</b><small>ตำแหน่งข้ามสาย · ${Object.entries(need).map(([id, l]) => `${S.DEF[id][0]} ${l}`).join(' + ')}${Object.keys(need).some(id => S.DEF[id][1] > 1) ? ' (เร็ว ๆ นี้)' : ''}</small></span></div>`).join('')}</div>`;
    return h;
  }
  function statsTab() {
    const S = SK(), p = P(), cr = S.crops(), xpAll = Object.keys(S.DEF).reduce((s, id) => s + S.xp(id), 0);
    const nC = typeof CROPS !== 'undefined' ? Object.keys(CROPS).length : 0, stars = Object.keys(cr).reduce((s, c) => s + S.stars(c), 0);
    const pet = (p.vil || {}).pet, harv = Object.values(cr).reduce((a, b) => a + b, 0);
    const tile = (v, t) => `<div><b>${v}</b><small>${t}</small></div>`;
    return `<div class="pf-stat">${tile(`${S.total()} / ${Object.keys(S.DEF).length * S.MAX}`, 'เลเวลความชำนาญรวม')}${tile(n0(xpAll), 'XP ความชำนาญทั้งหมด')}
      ${tile(n0(harv), 'เก็บผัก (นับตั้งแต่ 2 ธ.ค.)')}${tile(`${stars} / ${nC * 3}`, 'ดาวสะสมผัก')}
      ${tile(pet ? n0(pet.ml || 0) : '—', 'ให้อาหารสัตว์เลี้ยง (มื้อ)')}${tile(S.titles().length + 1, 'ตำแหน่งที่ได้')}
      ${tile('Lv ' + (p.lv || 1), lvTitle())}${tile(n0(p.coins | 0) + ' 🪙', 'เหรียญที่มี')}</div>
      <p class="pf-note">ตัวเลขของเราเองเท่านั้น ไม่มีอันดับ</p>`;
  }

  /* ---------- the page ---------- */
  let ov = null, tab = 'sk', sub = null, lastFocus = null;
  function render() {
    if (!ov) return; const S = SK(), uns = S.unseen().length;
    const body = tab === 'sk' ? (sub ? detail(sub) : skillsTab()) : tab === 'tt' ? titlesTab() : statsTab();
    ov.querySelector('.pf').innerHTML = `${header()}<div class="pf-tabs" role="tablist">
      <button type="button" role="tab" data-pf="tab" data-t="sk" class="${tab === 'sk' ? 'on' : ''}" aria-selected="${tab === 'sk'}">⭐<span class="lb"> ความชำนาญ</span>${uns && tab !== 'sk' ? ' •' : ''}</button>
      <button type="button" role="tab" data-pf="tab" data-t="tt" class="${tab === 'tt' ? 'on' : ''}" aria-selected="${tab === 'tt'}">🏷️<span class="lb"> ตำแหน่ง</span></button>
      <button type="button" role="tab" data-pf="tab" data-t="st" class="${tab === 'st' ? 'on' : ''}" aria-selected="${tab === 'st'}">📊<span class="lb"> สถิติ</span></button></div>
      <div class="pf-b">${body}</div>`;
  }
  function open(t = 'sk', id = null) {
    if (!SK()) return; style(); tab = t; sub = id; showAll = false;
    if (!ov) {
      lastFocus = document.activeElement;
      ov = document.createElement('div'); ov.className = 'pf-ov'; ov.innerHTML = '<div class="pf" role="dialog" aria-modal="true" aria-label="โปรไฟล์"></div>';
      ov.addEventListener('click', onClick); ov.addEventListener('change', onChange);
      ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } if (e.key === 'Enter' && e.target.dataset && e.target.dataset.pf === 'sk') onClick(e); });
      swipe(ov.querySelector('.pf'));
      document.body.appendChild(ov);
    }
    render(); const x = ov.querySelector('.pf-x'); x && x.focus({ preventScroll: true });
  }
  function close() { if (!ov) return; ov.remove(); ov = null; paintMe(); if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  const isOpen = () => !!ov;
  function swipe(c) {   // phones: pull the sheet down to close (same feel as the village cards)
    let y0 = null, dy = 0;
    c.addEventListener('touchstart', e => { const b = c.querySelector('.pf-b'); y0 = (!b || b.scrollTop <= 0 || !b.contains(e.target)) && e.touches.length === 1 && innerWidth < 720 ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
    c.addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy > 0) c.style.transform = `translateY(${dy}px)`; else { y0 = null; c.style.transform = ''; } }, { passive: true });
    c.addEventListener('touchend', () => { if (y0 != null && dy > 90) close(); c.style.transform = ''; y0 = null; });
  }
  function onClick(e) {
    if (e.target === ov) return close();
    const b = e.target.closest('[data-pf]'); if (!b) return; const a = b.dataset.pf;
    if (a === 'close') return close();
    if (a === 'tab') { tab = b.dataset.t; sub = null; render(); return; }
    if (a === 'go') { e.stopPropagation(); return go(b.dataset.id); }
    if (a === 'sk') { sub = b.dataset.id; showAll = false; render(); ov.querySelector('.pf-b').scrollTop = 0; return; }
    if (a === 'back') { sub = null; render(); return; }
    if (a === 'all') { showAll = !showAll; render(); return; }
    if (a === 'wear') { const k = b.dataset.k; if (!k) SK().wear(null); else { const i = k.indexOf(':'); SK().wear(k.slice(0, i), k.slice(i + 1)); }
      sfx('tick'); render(); paintMe(); say(`🏷️ ใส่ตำแหน่ง "${worn()}" แล้ว`); if (typeof Village !== 'undefined' && Village.presence) Village.presence(); return; }
  }
  function onChange(e) { if (e.target.dataset.pf === 'pop') try { localStorage.setItem('hra_skPop', e.target.checked ? '0' : '1'); } catch (er) {} }

  // "ไปที่…": walk there in the village (Ragnarok Origin's Go button); from the hub open the place
  function go(id) {
    close(); const vil = document.getElementById('village'), inVil = vil && !vil.hidden && vil.offsetParent !== null;
    if (typeof Village !== 'undefined' && Village.go && inVil) return Village.go(id);
    if (id === 'farm') { const b = document.getElementById('farmBtn'); if (b) b.click(); return; }
    if (id === 'combat') { if (typeof startGame === 'function') startGame('dungeon'); return; }
    if (id === 'pet' || id === 'forage' || id === 'fish') { const v = document.querySelector('[data-view=village]'); if (v) { v.click(); setTimeout(() => Village.go && Village.go(id), 400); } else say(id === 'pet' ? 'สัตว์เลี้ยงอยู่ในหมู่บ้าน 🏘️' : 'ป่าริมหมู่บ้านอยู่ทางตะวันตกของหมู่บ้าน 🌲'); }
  }

  /* ---------- hub profile bar: worn title + ⭐ total, tap to open ---------- */
  function paintMe() {
    const S = SK(), box = document.querySelector('.me-main'); if (!S || !box) return; style();
    let el = box.querySelector('.me-sk'); if (!el) { el = document.createElement('div'); el.className = 'me-sk'; box.appendChild(el); }
    const tt = S.title(), g = S.unseen().length;
    el.innerHTML = `${tt ? `<span class="pf-pill">${esc(tt)}</span>` : ''}<button class="me-skb${g ? ' glow' : ''}" type="button" data-pfopen="sk" aria-label="เปิดหน้าโปรไฟล์ ความชำนาญ">⭐<span class="lb"> ความชำนาญ</span> ${S.total()}${g ? ' · ใหม่!' : ''}</button><button class="me-skb tt" type="button" data-pfopen="tt" aria-label="ตำแหน่ง">🏷️ ตำแหน่ง</button>`;
    const lv = box.querySelector('.me-lv'); if (lv && !lv.dataset.pf) { lv.dataset.pf = 1; lv.style.cursor = 'pointer'; lv.title = 'เปิดหน้าโปรไฟล์'; lv.addEventListener('click', () => open('sk')); }
    if (typeof Village !== 'undefined' && Village.hud) Village.hud();
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-pfopen]'); if (b) { e.preventDefault(); open(b.dataset.pfopen); } });
  // K = skills (RO/OSRS style hotkey); never while typing or inside a game overlay
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if ((e.key || '').toLowerCase() !== 'k') return;
    if (document.body.classList.contains('playing') || document.querySelector('.overlay')) return;   // a game or another popup is open
    e.preventDefault(); ov ? close() : open('sk');
  });

  /* ---------- XP drops + level-up ---------- */
  let drops = null; const capSaid = {};
  function anchor() {   // where drops float: over the village (your character is in the middle), else the top of the screen
    const m = typeof Village !== 'undefined' && Village.meAt && Village.meAt(); if (m) return m;
    const v = document.querySelector('#village .vil-wrap'); if (v && v.offsetParent !== null) { const r = v.getBoundingClientRect(); if (r.width && r.bottom > 0) return [r.left + r.width / 2, r.top + r.height * .42]; }
    const g = document.querySelector('.farm-cv, #farm canvas, .overlay canvas'); if (g && g.offsetParent !== null) { const r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + 60]; }
    return [innerWidth / 2, 110];
  }
  let stack = 0, stackT = 0;
  function drop(txt, cap) {
    style(); if (!drops) { drops = document.createElement('div'); drops.className = 'pf-drops'; document.body.appendChild(drops); }
    const [x, y] = anchor(), now = performance.now(); if (now - stackT > 900) stack = 0; stackT = now;
    const d = document.createElement('div'); d.className = 'pf-drop' + (cap ? ' cap' : ''); d.textContent = txt;
    d.style.left = (x + (stack % 2 ? 26 : -26) * Math.min(1, stack)) + 'px'; d.style.top = (y - 30 - stack * 18) + 'px'; stack++;
    drops.appendChild(d); setTimeout(() => d.remove(), 1600);
  }
  let upEl = null, upT = 0;
  function levelUp(id, L) {
    const S = SK(), d = S.DEF[id], r = S.PERKS[id][L], nx = S.ladder(id).find(x => !x.got);
    const p = P(); p.sk.upT = Date.now(); if (S.level(id) >= S.MAX) p.sk.au = 1; Prog.put(p);
    sfx('level'); if (popOff()) say(`✦ ${d[0]} ขึ้นเป็น Lv ${L}${r ? ' · ' + r.u : ''}`);   // the popup says it, else one toast line
    if (typeof Village !== 'undefined' && Village.presence) Village.presence();
    // the office feed only gets the title levels (Lv 1 / 6 / 12 / 18 / 25), so it never fills with level-ups
    const ti = S.TITLE_LV.indexOf(L), who = typeof myName === 'function' && myName();
    if (ti >= 0 && who && typeof loadOnline === 'function') loadOnline().then(O => O.pushFeed && O.pushFeed(`🎉 ${who} ได้ตำแหน่ง ${d[2][ti]} (${d[0]} Lv ${L})`, who, typeof myAva === 'function' ? myAva() : '')).catch(() => {});
    paintMe();
    if (popOff()) return;
    style(); if (upEl) upEl.remove(); clearTimeout(upT);
    upEl = document.createElement('div'); upEl.className = 'pf-up'; upEl.setAttribute('role', 'status');
    upEl.innerHTML = `<h3>${d[3]} ${d[0]} Lv ${L}!</h3>${r ? `<p>ได้: <b>${esc(r.u)}</b>${r.soon ? ' <span class="pf-soon">เร็ว ๆ นี้</span>' : ''}</p>` : ''}${nx ? `<p class="muted">ถัดไป Lv ${nx.lv}: ${esc(nx.u)}</p>` : '<p>เลเวลสูงสุดแล้ว 🏆</p>'}
      <div class="row"><button type="button" data-a="see">ดูทั้งหมด</button><button type="button" class="pri" data-a="ok">โอเค</button></div>`;
    upEl.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; upEl.remove(); upEl = null; if (b.dataset.a === 'see') open('sk', id); });
    document.body.appendChild(upEl); upT = setTimeout(() => { if (upEl) { upEl.remove(); upEl = null; } }, 9000);
  }
  function onXP(r) {
    const S = SK(), d = S.DEF[r.id]; if (!d) return;
    if (r.got > 0) drop(`${d[3]} +${r.got}`);
    else if (r.capped && capSaid[r.id] !== bkkDay()) { capSaid[r.id] = bkkDay(); drop(`${d[3]} ครบ ${S.DAY_CAP} XP วันนี้`, true); }
    if (r.up) levelUp(r.id, r.up);
    if (typeof Village !== 'undefined' && Village.hud) Village.hud();
  }
  const hook = () => { if (SK()) SK().on(onXP); };
  hook();

  return { open, close, isOpen, paintMe, render: () => ov && render(), drop };
})();
