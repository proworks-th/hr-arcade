// "ความชำนาญ" (life skills) phase 1 (2 Dec 2026, _test/plan-skills-phase1.md): 25 levels per skill, 1–3 months to max.
// Rules (owner): a skill rewards what you already do, never walls anything that exists; bonuses are small and capped
// (CAP); titles are the main reward; 200 XP per skill per Bangkok day so 10-minute players keep up.
// Classic script; needs Prog + bkkDay (office.js or a mock).
// State: Prog.get().sk = { xp: {farm: n}, day: 'YYYY-MM-DD', today: {farm: n, '#w': n}, title: 'farm:2' | 'ev:key' | null,
//   ev: [event keys], cr: {crop: harvests}, seen: {farm: lv}, last: 'farm' }
'use strict';
const Skills = (() => {
  // id → [Thai name, phase, titles at TITLE_LV, icon, path, what opens it (phase 2)]
  const DEF = {
    farm:   ['การเกษตร',   1, ['มือใหม่หัดปลูก', 'ชาวสวนขยัน', 'เกษตรกรประจำซอย', 'ปราชญ์ชาวบ้าน', 'นักปลูกผักมือทอง'], '🌱', 'nature'],
    pet:    ['ดูแลสัตว์เลี้ยง', 1, ['คนรักสัตว์', 'พี่เลี้ยงใจดี', 'ทาสแมวตัวจริง', 'หมอแมวประจำซอย', 'ราชาแห่งสัตว์เลี้ยง'], '🐾', 'life'],
    combat: ['การต่อสู้',    1, ['นักผจญภัยมือใหม่', 'นักดาบประจำซอย', 'ผู้พิทักษ์ดันเจี้ยน', 'นักล่ายักษ์', 'ตำนานดันเจี้ยน'], '⚔️', 'life'],
    cook:   ['ทำอาหาร',     2, ['ลูกมือในครัว', 'แม่ครัวฝึกหัด', 'เชฟประจำซอย', 'เชฟมือทอง', 'ตำนานโรงอาหาร'], '🍳', 'craft', 'ครัวหมู่บ้าน'],
    mine:   ['ขุดแร่',       2, ['คนขุดหิน', 'ช่างเหมือง', 'นักล่าแร่', 'เซียนอัญมณี', 'เจ้าแห่งเหมือง'], '⛏️', 'craft', 'ปากทางเหมือง'],
    forage: ['หาของป่า',     1, ['คนเดินป่า', 'นักเก็บสมุนไพร', 'พรานป่า', 'ผู้รู้แห่งป่า', 'เจ้าป่า'], '🌿', 'nature', 'ทางเดินป่า'],
    fish:   ['ตกปลา',       1, ['มือใหม่หัดตก', 'นักตกปลาวันหยุด', 'ชาวประมงประจำซอย', 'เซียนเบ็ด', 'ราชาแห่งสายน้ำ'], '🎣', 'nature', 'ท่าเรือตกปลา'],
  };
  // paths group the skills (lesson from Ragnarok Origin, _test/references-mmo.md)
  const PATHS = [['nature', '🌿 ธรรมชาติ', ['farm', 'forage', 'fish']], ['life', '💛 ชีวิตประจำวัน', ['pet', 'combat']], ['craft', '🔨 ช่างฝีมือ', ['mine', 'cook']]];
  const MAX = 25, DAY_CAP = 200, TITLE_LV = [1, 6, 12, 18, 25];
  // XP to reach level L = 37 × (L − 1)^1.6, rounded to 10: Lv 2 = 40, Lv 10 = 1,250, Lv 25 = 6,000 (day 30 at the cap)
  const LV_XP = Array.from({ length: MAX + 1 }, (_, L) => L < 2 ? 0 : Math.round(37 * Math.pow(L - 1, 1.6) / 10) * 10);
  // how to earn XP, shown in the skill card (real numbers; farm.js / village.js / village-world.js / dungeon/game.js add it)
  const HOW = {
    farm: ['เก็บผัก (ไร่ตัวเอง + ไร่ชุมชน): 2 + นาทีที่ปลูก ÷ 6 · ผักบุ้ง 3 · แครอท 5 · มะเขือเทศ 9 · แตงโม 32', 'ช่วยรดน้ำแปลงเพื่อน +2 (วันละ 10 ครั้ง)', 'ผักกลายพันธุ์ ✨ +5'],
    pet: ['ให้อาหาร +20 · อาหารพิเศษ +40', 'ลูบ / เล่นด้วย +3 (วันละ 10 ครั้ง)', 'สัตว์เลี้ยงเจอเหรียญ +5'],
    combat: ['จบรอบดันเจี้ยน: 10 + จำนวนที่ปราบ + ชั้น × 5'],
    forage: ['เก็บของป่าในป่าริมหมู่บ้าน +6 (หายาก +15) · วันละ 12 จุด', 'เขย่าต้นไม้ +4 (ต้นละครั้งต่อวัน)', 'ตัดไม้ด้วยขวาน +8 · ต้นพัก 2 นาที (ยิ่งเลเวลสูงยิ่งตัดเร็ว)', 'ต้องเปิดโครงการ 🛤️ ทางเดินเข้าป่า ก่อน'],
    fish: ['ตกปลา: ธรรมดา +8 · ไม่ค่อยเจอ +15 · หายาก +30', 'ปลาชนิดใหม่ในสมุดปลา +20', 'ต้องเปิดโครงการ 🎣 ท่าน้ำ ก่อน'],
  };
  // where "ไปที่…" sends you (the village walks you there; the hub opens it)
  const GO = { farm: ['ไปที่ไร่', 'farm'], pet: ['ไปหาสัตว์เลี้ยง', 'pet'], combat: ['ไปดันเจี้ยน', 'dungeon'], forage: ['ไปป่าริมหมู่บ้าน', 'forest'], fish: ['ไปป่าริมหมู่บ้าน', 'forest'] };
  // what each level gives: b = bonus steps (summed, capped by CAP), u = text, k = 'title' | 'bonus' | 'look', soon = look not drawn yet
  const T = (id, i) => ({ k: 'title', u: `ตำแหน่ง "${DEF[id][2][i]}"` });
  const L = (u) => ({ k: 'look', u, soon: 1 });
  const PERKS = {
    farm: { 1: T('farm', 0), 2: { k: 'bonus', u: 'เปิดดาวสะสมผัก ★ (เก็บผักชนิดเดิม 25 / 100 / 300 ครั้ง)' }, 4: L('หมวกฟาง'), 6: T('farm', 1), 8: L('หุ่นไล่กาแต่งไร่'),
      10: L('ป้ายชื่อแปลงไม้'), 12: T('farm', 2), 13: { k: 'bonus', b: { extra: .02 }, u: 'เก็บผลเพิ่ม 1 ลูก โอกาส 2%' }, 15: L('เมล็ดทานตะวัน (ของแต่งสวน)'),
      17: { k: 'bonus', b: { extra: .02 }, u: 'ผลเพิ่ม โอกาส 4%' }, 18: T('farm', 3), 20: { k: 'bonus', b: { extra: .02 }, u: 'ผลเพิ่ม โอกาส 6%' },
      22: { k: 'bonus', b: { extra: .02 }, u: 'ผลเพิ่ม โอกาส 8%' }, 23: { k: 'bonus', b: { extra: .02 }, u: 'ผลเพิ่ม โอกาส 10% · บัวรดน้ำสีทอง', soon: 1 }, 25: T('farm', 4) },
    pet: { 1: T('pet', 0), 4: { k: 'bonus', b: { fedH: 1 }, u: 'อิ่มนานขึ้น 1 ชม.' }, 6: T('pet', 1), 8: L('ท่าใหม่: กลิ้งตัว'), 10: { k: 'bonus', b: { fedH: 1 }, u: 'อิ่มนานขึ้น 2 ชม.' },
      11: L('ปลอกคอลายดาว ⭐'), 12: T('pet', 2), 14: L('ท่าใหม่: ไฮไฟว์'), 16: { k: 'bonus', b: { fedH: 1 }, u: 'อิ่มนานขึ้น 3 ชม.' }, 18: T('pet', 3),
      20: L('ท่าใหม่: หมุนตัว'), 22: { k: 'bonus', b: { fedH: 1 }, u: 'อิ่มนานขึ้น 4 ชม.' }, 25: { k: 'title', u: `ตำแหน่ง "${DEF.pet[2][4]}" · ที่นอนสัตว์เลี้ยง` } },
    // combat keeps the R13 perks (13 Nov: runs need lasting progression), now on Lv 1 / 6 / 12 / 18 / 25
    combat: { 1: { k: 'title', b: { pick: 1 }, u: 'เลือกอาวุธเริ่มต้นได้ · ตำแหน่ง "นักผจญภัยมือใหม่"' }, 6: { k: 'title', b: { hp: 1 }, u: 'หัวใจ +1 · ตำแหน่ง "นักดาบประจำซอย"' },
      8: L('ลายอาวุธ: ไม้ไผ่'), 12: { k: 'title', b: { dmg: .10, reroll: 1 }, u: 'แรง +10% · สุ่มตัวเลือกใหม่ 1 ครั้งต่อรอบ · ตำแหน่ง "ผู้พิทักษ์ดันเจี้ยน"' },
      15: L('ลายอาวุธ: เงิน'), 18: { k: 'title', b: { hp: 1, lv: 1 }, u: 'หัวใจ +2 · เริ่มรอบที่เลเวล 2 · ตำแหน่ง "นักล่ายักษ์"' },
      23: L('ลายอาวุธ: ทอง'), 25: { k: 'title', b: { dmg: .10, reroll: 1 }, u: 'แรง +20% · สุ่มใหม่ 2 ครั้ง · ตำแหน่ง "ตำนานดันเจี้ยน"' } },
  };
  // phase 2 (2 Dec 2026): foraging doubles + rare finds, fishing a wider bite window (forest.js reads the level) + rare fish
  PERKS.forage = { 1: T('forage', 0), 4: L('ตะกร้าสาน'), 6: T('forage', 1), 12: T('forage', 2), 18: T('forage', 3), 25: T('forage', 4) };
  [5, 9, 14, 19, 23].forEach((lv, i) => { PERKS.forage[lv] = { k: 'bonus', b: { dbl: .02 }, u: `เก็บได้ 2 ชิ้น โอกาส ${(i + 1) * 2}%` }; });
  [7, 11, 16, 21, 24].forEach((lv, i) => { PERKS.forage[lv] = { k: 'bonus', b: { rare: .01 }, u: `เจอของหายากเพิ่ม ${i + 1}%` }; });
  PERKS.fish = { 1: T('fish', 0), 2: { k: 'bonus', u: 'ช่วงดึงเบ็ดกว้างขึ้น 0.02 วินาทีทุกเลเวล (สูงสุด 1.1 วิ)' }, 6: T('fish', 1), 8: L('หมวกชาวประมง'), 12: T('fish', 2), 18: T('fish', 3), 25: T('fish', 4) };
  [10, 15, 20, 24].forEach((lv, i) => { PERKS.fish[lv] = { k: 'bonus', b: { rare: .01 }, u: `ปลาหายากโผล่บ่อยขึ้น ${(i + 1) * 10}%` }; });
  // farming grow +1% on ten levels (= 10%)
  [3, 5, 7, 9, 11, 14, 16, 19, 21, 24].forEach((lv, i) => { PERKS.farm[lv] = { k: 'bonus', b: { grow: .01 }, u: `ผักโตเร็วขึ้น ${i + 1}%` }; });
  const CAP = { grow: .10, extra: .10, fedH: 4, hp: 2, dmg: .20, reroll: 2, lv: 1, pick: 1, dbl: .10, rare: .05 };
  // per-crop collection stars (Albion's specializations, small): harvests of one crop
  const STARS = [25, 100, 300];
  // cross-skill titles (Ragnarok Origin's advanced path): need every listed skill at that level. Cooking is phase 2.
  const XT = { chef: ['เชฟสวนครัว', { farm: 20, cook: 20 }] };

  const st = () => { const p = Prog.get(); p.sk ||= { xp: {}, today: {}, day: '', title: null }; p.sk.xp ||= {}; p.sk.today ||= {}; return p; };
  const xp = id => (st().sk.xp[id] || 0);
  const lvOf = n => { if (!(n > 0)) return 0; let L = 1; while (L < MAX && n >= LV_XP[L + 1]) L++; return L; };
  const level = id => lvOf(xp(id));
  const total = () => Object.keys(DEF).reduce((s, id) => s + level(id), 0);
  // progress inside the level: { lv, lo, hi, at, frac } (hi null at max)
  const next = id => { const L = level(id), at = xp(id); if (L >= MAX) return { lv: L, lo: LV_XP[MAX], hi: null, at, frac: 1 };
    const lo = L ? LV_XP[L] : 0, hi = LV_XP[Math.max(2, L + 1)]; return { lv: L, lo, hi, at, frac: (at - lo) / (hi - lo) }; };
  const fresh = s => { if (s.day !== bkkDay()) { s.day = bkkDay(); s.today = {}; } };
  const todayGot = id => { const s = st().sk; return s.day === bkkDay() ? (s.today[id] || 0) : 0; };
  const todayLeft = id => Math.max(0, DAY_CAP - todayGot(id));

  const fns = [];
  const on = fn => fns.push(fn);
  // add skill XP; returns { got, capped, up } (up = the new level when one was reached). `why` names the action for the drop.
  function add(id, n, why) {
    if (!DEF[id] || DEF[id][1] > 1 || !(n > 0)) return { got: 0, capped: false, up: 0 };
    const p = st(), s = p.sk; fresh(s);
    const before = level(id), got = Math.min(Math.round(n), DAY_CAP - (s.today[id] || 0));
    if (got <= 0) { fns.forEach(f => { try { f({ id, got: 0, capped: true, up: 0, why }); } catch (e) {} }); return { got: 0, capped: true, up: 0 }; }
    s.xp[id] = (s.xp[id] || 0) + got; s.today[id] = (s.today[id] || 0) + got; s.last = id; Prog.put(p);
    const after = level(id), r = { id, got, capped: got < n, up: after > before ? after : 0, why };
    fns.forEach(f => { try { f(r); } catch (e) {} });
    return r;
  }
  // an action with its own daily count (e.g. watering a friend's plot: 10 a day); key is any short name
  function addN(id, n, key, max, why) {
    const p = st(), s = p.sk; fresh(s); const k = '#' + key;
    if ((s.today[k] || 0) >= max) return { got: 0, capped: true, up: 0 };
    s.today[k] = (s.today[k] || 0) + 1; Prog.put(p); return add(id, n, why);
  }
  // numeric bonus for a skill, summed over reached levels and capped: Skills.bonus('farm', 'grow') → 0 … .10
  function bonus(id, key) {
    const L = level(id), P = PERKS[id]; if (!L || !P) return 0; let v = 0;
    for (const lv in P) if (+lv <= L && P[lv].b && P[lv].b[key]) v += P[lv].b[key];
    v = Math.round(v * 1000) / 1000; return Math.min(v, CAP[key] ?? v);
  }
  // rewards list for the card: [{ lv, k, u, soon, got }]
  const ladder = id => Object.keys(PERKS[id] || {}).map(Number).sort((a, b) => a - b).map(lv => ({ lv, ...PERKS[id][lv], got: level(id) >= lv }));

  // crops: per-crop harvest counts → stars (Lv 2 farming shows them; counting starts at once)
  function crop(c, n = 1) { const p = st(); p.sk.cr ||= {}; p.sk.cr[c] = (p.sk.cr[c] || 0) + n; Prog.put(p); }
  const crops = () => st().sk.cr || {};
  const stars = c => STARS.filter(n => (crops()[c] || 0) >= n).length;

  // titles: one worn on the name tag. Every reached title level of every skill is a title you can wear.
  // event titles (18 Nov 2026): earned once at an event, worn the same way (id 'ev', t = the event key)
  const EV = { loy2569: 'ลอยกระทง 2569', fishbook: 'นักสะสมปลาครบเล่ม' };
  const evs = () => (st().sk.ev || []).filter(k => EV[k]);
  const xts = () => Object.keys(XT).filter(k => Object.entries(XT[k][1]).every(([id, n]) => level(id) >= n));
  const titles = () => Object.keys(DEF).flatMap(id => DEF[id][2].map((name, i) => ({ id, t: i + 1, name, lv: TITLE_LV[i] })).filter(x => level(id) >= x.lv))
    .concat(xts().map(k => ({ id: 'x', t: k, name: XT[k][0] })), evs().map(k => ({ id: 'ev', t: k, name: EV[k] })));
  // titles you are close to: the next title of every started phase-1 skill, nearest first
  const soon = () => Object.keys(DEF).filter(id => DEF[id][1] === 1).map(id => { const i = TITLE_LV.findIndex(lv => level(id) < lv); if (i < 0) return null;
    const need = LV_XP[Math.max(2, TITLE_LV[i])] - xp(id); return { id, t: i + 1, name: DEF[id][2][i], lv: TITLE_LV[i], need: Math.max(1, need) }; }).filter(Boolean).sort((a, b) => a.need - b.need);
  const title = () => { const w = st().sk.title; if (!w) return null; const [id, t] = w.split(':');
    if (id === 'ev') return evs().includes(t) ? EV[t] : null; if (id === 'x') return xts().includes(t) ? XT[t][0] : null;
    return DEF[id] && level(id) >= TITLE_LV[t - 1] ? DEF[id][2][t - 1] : null; };
  function evAdd(k) { const p = st(); p.sk.ev ||= []; if (!EV[k] || p.sk.ev.includes(k)) return false; p.sk.ev.push(k); Prog.put(p); return true; }
  function wear(id, t) { const p = st(); p.sk.title = id ? id + ':' + t : null; Prog.put(p); }
  // the ⭐ button glows until every new level has been looked at (OSRS skill guide)
  const unseen = () => { const s = st().sk.seen || {}; return Object.keys(DEF).filter(id => level(id) > (s[id] || 0)); };
  function look(id) { const p = st(); p.sk.seen ||= {}; (id ? [id] : Object.keys(DEF)).forEach(k => p.sk.seen[k] = level(k)); Prog.put(p); }
  const last = () => st().sk.last || null;

  return { DEF, PATHS, MAX, DAY_CAP, TITLE_LV, LV_XP, HOW, GO, PERKS, CAP, STARS, XT, xp, level, lvOf, total, next, todayGot, todayLeft,
    add, addN, on, bonus, ladder, crop, crops, stars, titles, soon, title, wear, evAdd, unseen, look, last,
    tier: level, TIER_XP: TITLE_LV.map(lv => LV_XP[Math.max(2, lv)]) };
})();
