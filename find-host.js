// "เพื่อนอยู่ไหน?" inside HR Arcade (25 Dec 2026): the village button, the frame the game runs in, coins and the boss key.
// The game itself is find.html (find-scene.js + find.js) in an iframe, so its page and names stay separate from the hub's.
// It talks to the hub only through window.FindHost. Progress is localStorage hra_find, so the cloud save carries it.
// No shared data: coworkers and the morning paper's searchers are characters, and the screens say so.
'use strict';
const FIND_V = 1;   // bump with any change to find.html / find.js / find-scene.js
const Find = (() => {
  const today = () => { const s = store.get('find', null), d = s && s.days && s.days[thaiDay()]; return d ? Object.keys(d.got || {}).length : 0; };
  // a paper is waiting when you hid for today or an earlier day and have not read it
  const paper = () => { const s = store.get('find', null), d = thaiDay(); return !!(s && s.hides && Object.values(s.hides).some(h => h.day <= d && !h.read)); };
  return { today, paper, go() { startGame('find'); },
    // the labelled button under the name card in the village (players did not find icon-only buttons, 22 Dec 2026)
    button() { const n = today(), p = paper(); return `<button class="vm-pk vm-fd${p || !n ? ' on' : ''}" type="button" data-a="find"><span aria-hidden="true">🔍</span><span><b>เพื่อนอยู่ไหน?</b><small>${p ? 'หนังสือพิมพ์มาแล้ว' : n ? `วันนี้เจอแล้ว ${n}/36` : 'ตลาดใหม่ทุกวัน'}</small></span></button>`; } };
})();
function findMount(root, api) {
  const fr = document.createElement('iframe'); fr.title = 'เพื่อนอยู่ไหน?'; let dead = false;
  window.FindHost = {
    day: () => thaiDay(), touch: Phone.touch, test: !!window.__TEST__,
    paused: () => api.paused, muted: () => muted, mute() { $('#muteBtn').click(); },
    pay(n) { Prog.give(n, Math.round(n / 10), 'find'); },
    keep() { Cloud.touch(); }, stat(k, n) { Stats.econ(k, n); }, done() { Stats.hit('g', 'find'); },
    boss() { toggleBoss(); window.focus(); }, home() { if (!dead) goHome(); }, err(m, at) { ErrLog.add(m, at); },
  };
  // fill everything under the page header (hidden on phones) and the PTR strip
  const fit = () => { const h = document.querySelector('header.top').getBoundingClientRect(), t = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ptr-top')) || 0; root.style.top = Math.max(t, h.height ? h.bottom : 0) + 'px'; };
  addEventListener('resize', fit); fit();
  fr.onload = () => { try { fr.contentWindow.focus(); } catch (e) {} };
  fr.src = 'find.html?v=' + FIND_V; root.appendChild(fr);
  return { destroy() { try { fr.contentWindow.findLeave && fr.contentWindow.findLeave(); } catch (e) {} dead = true; removeEventListener('resize', fit); } };
}
