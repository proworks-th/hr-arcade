// เทศกาลปลายปี (Christmas + New Year, 13 Dec 2026 – 1 Jan 2027): festival dates, snow, plaza tree, winter shop items.
// Classic script after wardrobe.js (uses SX/SX_PAL from season-art.js, SHOP/SHOP_KIND/MI_SZ from office.js, ACC/ACC_DYE from wardrobe.js).
// Art grids were drawn with _test/festival-art/build.py (preview.png there); one letter = one pixel, '.' = empty.
'use strict';
// room decorations, SX format [Thai name, kind f=floor w=wall, rows], SX_PAL
const FX = {
  fx_lights: ['💡 ไฟประดับบ้าน', 'w', ['kk....................kk', '..kk................kk..', '...Kkkk..........kkkK...', '..fr...kkkkkkkkkk..qp...', '..rr....K...K...K..pp...', '.......uY..ic..Ll.......', '.......YY..cc..ll.......']],
  fx_wreath: ['🎀 พวงหรีดคริสต์มาส', 'w', ['....kkkk....', '..kkhlLhkk..', '.khlLrhlgGk.', '.klhkkkkhgk.', 'khLk....kgGk', 'klhk....khgk', 'khlk....klGk', 'kgrk....kgGk', '.krrkkkkrrk.', '.kRrrfrrrRk.', '..kkRrRrkk..', '....kkkk....']],
  fx_ornament: ['🔴 ลูกบอลประดับ', 'w', ['...kk...', '...kK...', '..kyyk..', '.kffrrk.', 'kfwfrrRk', 'kffrrrRk', 'krrrrRRk', 'krRrrRRk', '.kRRRRk.', '..kkkk..']],
  fx_candycane: ['🍭 ไม้เท้าลูกกวาด', 'f', ['..kkkkk..', '.kwrrwwk.', 'kwrkkkrrk', 'krwk.kwrk', 'kkkk.krwk', '.....krwk', '.....kwrk', '.....krwk', '.....kwrk', '.....krwk', '.....kwrk', '.....krwk', '.....kwrk', '.....krwk', '.....kkkk', '....zzzzz']],
  fx_sparkler: ['✨ ไฟเย็น', 'f', ['.u.y.u.', '..uYu..', 'yuYwYuy', '..uYu..', '.u.y.u.', '...k...', '...e...', '...e...', '...e...', '...E...', '...E...', '...b...', '...b...', '...B...']],
};
// plaza tree stages 0 plain · 1 lights · 2 snow · 3 star (SX_PAL), drawn where the fountain stands
const FX_PLAZA = [['.............................', '.............................', '.............................', '.............................', '.............................', '.............................', '.............................', '.............kkk.............', '.............klk.............', '...........kkklkkk...........', '...........kLklkgk...........', '..........kLLlhhggk..........', '..........kLLlhhggk..........', '.........kLLllhhgggk.........', '........kLLlllhhhgggk........', '.......kLLLlllhhhggggk.......', '.......kLLLlllhhhggggk.......', '......kGGgkLLlhhggkGGgk......', '......kkkkLLllhhgggkkkk......', '........kLLlllhhhgggk........', '.......kLLLlllhhhggggk.......', '......kLLLllllhhhhggggk......', '.....kLLLLllllhhhhgggggk.....', '....kLLLLlllllhhhhhgggggk....', '...kGgGGgkLLllhhgggkgGGgGk...', '...kkkkkkLLlllhhhgggkkkkkk...', '.......kLLLlllhhhggggk.......', '......kLLLllllhhhhggggk......', '.....kLLLLllllhhhhgggggk.....', '....kLLLLlllllhhhhhgggggk....', '...kLLLLlllllhhhhhhggggggk...', '..kLLLLLlllllhhhhhhhggggggk..', '.kLLLLLllllllhhhhhhhgggggggk.', 'kgGGgGGgGGgGGgGGgGGgGGgGGgGGk', 'kkkkkkkkkkkkkkkkkkkkkkkkkkkkk', '............kbbBk............', '............kbbBk............', '............kbbBk............', '..........kkkkkkkkk..........', '.......zzzzzzzzzzzzzzz.......', '.............................', '.............................', '.............................', '.............................'], ['.............................', '.............................', '.............................', '.............................', '.............................', '.............................', '.............................', '.............kkk.............', '.............klk.............', '...........kkklkkk...........', '...........kLklkgk...........', '..........kLLlhhggk..........', '..........kLLlhhggk..........', '.........kcLlphhYggk.........', '........kLLYllhhhpggk........', '.......krLLlllchhgggYk.......', '.......kLLLlllhhhggggk.......', '......kGGgkLLlhhggkGGgk......', '......kkkkLLllhhgggkkkk......', '........kLLlllhhhgggk........', '.......kLpLlYlhrhgYggk.......', '......kLcLllllYhhhggYgk......', '.....kLLLLlpllhhhrgggggk.....', '....kLLLLlllllhhhhhgggggk....', '...kGgGGgkLLllhhgggkgGGgGk...', '...kkkkkkLLlllhhhgggkkkkkk...', '.......kLLLlllhhhggggk.......', '......kLYLlrllYhhcggpgk......', '.....kLLLLllllhhhhgggggk.....', '....kLLLLlllllhhhhhgggggk....', '...kLpLLlllrlhhhhchggggYgk...', '..kLLLLLYllllhYhhhhhpgggggk..', '.kLLLLLllllllhhhhhhhgggggggk.', 'kgGGgGGgGGgGGgGGgGGgGGgGGgGGk', 'kkkkkkkkkkkkkkkkkkkkkkkkkkkkk', '............kbbBk............', '............kbbBk............', '............kbbBk............', '..........kkkkkkkkk..........', '.......zzzzzzzzzzzzzzz.......', '.............................', '.............................', '.............................', '.............................'], ['.............................', '.............................', '.............................', '.............................', '.............................', '.............................', '.............................', '.............kkk.............', '.............klk.............', '...........kkklkkk...........', '...........kwkwkWk...........', '..........kwwwwwWWk..........', '..........kwwlhhggk..........', '.........kcwlphhYggk.........', '........kwwYllhhhpggk........', '.......krwLlllchhgggYk.......', '.......kwwLlllhhhggggk.......', '......kGGgkwwwwwWWkGGgk......', '......kkkkwwwwwwwWWkkkk......', '........kwwlllhhhgggk........', '.......kwpLlYlhrhgYggk.......', '......kwcLllllYhhhggYgk......', '.....kwwLLlpllhhhrgggggk.....', '....kwwLLlllllhhhhhgggggk....', '...kGgGGgkwwwwwwwWWkgGGgGk...', '...kkkkkkwwwwwwwwwWWkkkkkk...', '.......kwwLlllhhhggggk.......', '......kwYLlrllYhhcggpgk......', '.....kwwLLllllhhhhgggggk.....', '....kwwLLlllllhhhhhgggggk....', '...kwpLLlllrlhhhhchggggYgk...', '..kwwLLLYllllhYhhhhhpgggggk..', '.kwwLLLllllllhhhhhhhgggggggk.', 'kgGGgGGgGGgGGgGGgGGgGGgGGgGGk', 'kkkkkkkkkkkkkkkkkkkkkkkkkkkkk', '............kbbBk............', '............kbbBk............', '............kbbBk............', '..........kkkkkkkkk..........', '.......WWwwwwwwwwwwwWW.......', '.............................', '.............................', '.............................', '.............................'], ['..............k..............', '.............kYk.............', '...........kkYuYkk...........', '............kYuYk............', '............kYkYk............', '...........kk...kk...........', '.............................', '.............kkk.............', '.............klk.............', '...........kkklkkk...........', '...........kwkwkWk...........', '..........kwwwwwWWk..........', '..........kwwlhhggk..........', '.........kcwlphhYggk.........', '........kwwYllhhhpggk........', '.......krwLlllchhgggYk.......', '.......kwwLlllhhhggggk.......', '......kGGgkwwwwwWWkGGgk......', '......kkkkwwwwwwwWWkkkk......', '........kwwlllhhhgggk........', '.......kwpLlYlhrhgYggk.......', '......kwcLllllYhhhggYgk......', '.....kwwLLlpllhhhrgggggk.....', '....kwwLLlllllhhhhhgggggk....', '...kGgGGgkwwwwwwwWWkgGGgGk...', '...kkkkkkwwwwwwwwwWWkkkkkk...', '.......kwwLlllhhhggggk.......', '......kwYLlrllYhhcggpgk......', '.....kwwLLllllhhhhgggggk.....', '....kwwLLlllllhhhhhgggggk....', '...kwpLLlllrlhhhhchggggYgk...', '..kwwLLLYllllhYhhhhhpgggggk..', '.kwwLLLllllllhhhhhhhgggggggk.', 'kgGGgGGgGGgGGgGGgGGgGGgGGgGGk', 'kkkkkkkkkkkkkkkkkkkkkkkkkkkkk', '............kbbBk............', '............kbbBk............', '............kbbBk............', '..........kkkkkkkkk..........', '.......WWwwwwwwwwwwwWW.......', '.............................', '.............................', '.............................', '.............................']];
// New Year countdown stage (SX_PAL) and 4 firework frames (SX_PAL, recolour r/f/R) — for the countdown slice
const FX_STAGE = ['...kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk...', '...kCCKKKCCCKKKCCCKKKCCCKKKCCCKKKCCCk...', '...kCCKKkRRRRRRRRRRRRRRRRRRRRRRkKCCCk...', '...kCCKKkrrrYYYrYYYrYYYrYYYrrrrkKCCCk...', '...kCCKKkrrrrrYrYrYrrrYrrrYrrrrkKCCCk...', '...kCCKKkrrrYYYrYrYrYYYrrYrrrrrkKCCCk...', '...kCCKKkrrryrrryryryrrrryrrrrrkKCCCk...', '...kCCKKkrrryyyryyyryyyrryrrrrrkKCCCk...', '...kCCKKkRRRRRRRRRRRRRRRRRRRRRRkKCCCk...', '...kCCKKKCCCKKKCCCKKKCCCKKKCCCKKKCCCk...', '...kuCKKuCCCuKKCuCKKuCCCuKKCuCKKuCCCk...', 'knnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnk', 'kblbbYBbrbbcbblBbYbbrbbcBblbbYbbrBbcbbbk', 'kbbbbbBbbbbbbbbBbbbbbbbbBbbbbbbbbBbbbbbk', 'kBbbbbbbbbBbbbbbbbbBbbbbbbbbBbbbbbbbbBbk', 'kBbbbbbbbbBbbbbbbbbBbbbbbbbbBbbbbbbbbBbk', 'kbbbbBbbbbbbbbBbbbbbbbbBbbbbbbbbBbbbbbbk', 'kBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBk', 'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk', '..kB...............kB...............Bk..', '..kB...............kB...............Bk..', '..kB...............kB...............Bk..', '.zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz.'];
const FX_BURST = [['...............', '...............', '...............', '...............', '...............', '...............', '.......u.......', '......uwu......', '.......u.......', '...............', '...............', '...............', '...............', '...............', '...............'], ['...............', '...............', '...............', '...............', '......www......', '.....wfffw.....', '....wffrffw....', '....wfrurfw....', '....wffrffw....', '.....wfffw.....', '......www......', '...............', '...............', '...............', '...............'], ['...............', '...............', '.....f.f.f.....', '...f.r.r.r.f...', '....r.RRR.r....', '..fr.R...R.rf..', '....R.....R....', '..frR.....Rrf..', '....R.....R....', '..fr.R...R.rf..', '....r.RRR.r....', '...f.r.r.r.f...', '.....f.f.f.....', '...............', '...............'], ['.......f.......', '....R.....R....', '..f.........f..', '...............', '.R...........R.', '...............', '...............', 'f.............f', '...............', '...............', '.R...........R.', '...............', '..f.........f..', '....R.....R....', '.......f.......']];
// outfits, ACC format [slot h head · f face, Thai name, unlock level (0 = not a level item), rows, overlap rows into the head], PXA_PAL
const FX_ACC = {
  antlers: ['h', 'เขากวางเรนเดียร์', 0, ['.k.k....k.k.', 'kCkCk..kCkCk', '.kCCk..kCCk.', '..kCk..kCk..', '..kkk..kkk..'], 2],
  earmuff: ['h', 'ที่ปิดหูกันหนาว', 0, ['...kkkkkkkk...', '..kSssssssSk..', '.kS........Sk.', '.kS........Sk.', 'kprk......kprk', 'krrk......krRk', 'krRk......krRk', '.kk........kk.'], 11],
  scarf: ['f', 'ผ้าพันคอ', 0, ['............', '............', '............', '............', '............', '............', '............', '.kkkkkkkkkk.', 'krrwrrwrrwrk', 'kRRRRRRRRRRk', '.kkkkkkkkrwk', '........krRk', '........kwRk', '........kkkk'], 0],
};
// pet costumes (PXA_PAL), centred on the pet head point with the last row at hy — for the pet slice
const FX_PET = {
  pet_santa: ['🎅 หมวกซานต้าสัตว์เลี้ยง', ['....kk.', '...kRwk', '..krRk.', '.krrrk.', 'kwwwwwk', '.kkkkk.']],
  pet_antlers: ['🦌 เขากวางสัตว์เลี้ยง', ['k.k...k.k', 'kCk...kCk', '.kCk.kCk.', '..kk.kk..']],
};

// ---- when: 13 Dec 2026 – 1 Jan 2027 (Bangkok). PTR shows it early; on PTR / localhost ?fest=1 forces it on, ?fest=0 off,
// ?fest=date follows the real dates (kept in localStorage hra_fest). Live always follows the dates.
const FEST_FROM = Date.UTC(2026, 11, 12, 17), FEST_TO = Date.UTC(2027, 0, 1, 17);   // Bangkok 13 Dec 00:00, 2 Jan 00:00
const Fest = (() => {
  const host = location.hostname, ptr = /^hr-arcade-ptr\.(web|firebaseapp)\.app$/.test(host), local = /^(localhost|127\.0\.0\.1)$/.test(host);
  let mode = '';
  if (ptr || local) {
    const q = /[?&]fest=(1|0|date)\b/.exec(location.search);
    try { if (q) localStorage.setItem('hra_fest', q[1]); mode = localStorage.getItem('hra_fest') || ''; } catch (e) { mode = q ? q[1] : ''; }
  }
  const byDate = () => { const n = Date.now(); return n >= FEST_FROM && n < FEST_TO; };
  const on = () => mode === '1' ? true : mode === '0' ? false : mode === 'date' ? byDate() : byDate() || (ptr && Date.now() < FEST_TO);
  const ON = on();   // decided once per page load: the shop list and the village ground are built at start
  // snow: the Maeve grass autotile with its 4 greens swapped for snow (shapes unchanged, so the autotile still works)
  const SNOW = { '121,191,86': [238, 243, 248], '61,153,61': [201, 211, 230], '52,115,73': [162, 168, 190], '45,89,79': [107, 111, 134],
    '132,204,98': [238, 243, 248], '96,160,70': [201, 211, 230] };   // + Tiny Battle's pond-edge greens after the village remap
  function snowGrass(src) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); g.drawImage(src, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const m = SNOW[p[i] + ',' + p[i + 1] + ',' + p[i + 2]]; if (m) [p[i], p[i + 1], p[i + 2]] = m; }
    g.putImageData(d, 0, 0); return c;
  }
  const snowRGB = rgb => SNOW[rgb.join(',')] || rgb;
  // plaza tree: stage 0 plain · 1 lights · 2 snow · 3 star (the office fund raises it; until then the PTR can pick with ?tree=N)
  let treeDev = null; if (ptr || local) { const q = /[?&]tree=([0-3])\b/.exec(location.search); if (q) treeDev = +q[1]; }
  let fundStage = 0;
  const treeStage = () => treeDev ?? fundStage;
  const setStage = n => { fundStage = Math.max(0, Math.min(3, n | 0)); };   // village.js sets it from the office tree fund
  const cv = {};
  function art(rows, pal = SX_PAL) {
    const key = rows.join('|') + (pal === SX_PAL ? '' : '#' + Object.entries(pal).join()); if (cv[key]) return cv[key];
    const c = document.createElement('canvas'); c.width = Math.max(...rows.map(r => r.length)); c.height = rows.length; const g = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.' && pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
    return (cv[key] = c);
  }
  const tree = (s = treeStage()) => art(FX_PLAZA[Math.max(0, Math.min(3, s))]);
  return { on: () => ON, snow: () => ON, snowGrass, snowRGB, tree, treeStage, setStage, art, FROM: FEST_FROM, TO: FEST_TO };
})();

// ---- shop: room decorations (room shop, office.js SHOP) and outfits (wardrobe), sold only while the festival is on.
// Prices from _test/references-festival.md (1 play-day ≈ 3,000 coins). What you bought stays yours after the festival.
const FEST_SHOP = [['fx_ornament', 1500], ['fx_sparkler', 1500], ['fx_wreath', 3000], ['fx_candycane', 3000], ['fx_lights', 9000]];
const FEST_ACC_PRICE = { scarf: 1500, earmuff: 1500, antlers: 3000 };
const FEST_ACC_DYE = { scarf: { r: 1, R: 2 }, earmuff: { r: 1, R: 2, p: 0 } };
Object.assign(SX, FX);
for (const [n, [, k, rows]] of Object.entries(FX)) { SHOP_KIND[n] = k; if (typeof MI_SZ !== 'undefined') MI_SZ[n] = [Math.max(...rows.map(r => r.length)), rows.length]; }
Object.assign(ACC, FX_ACC); Object.assign(ACC_DYE, FEST_ACC_DYE);
if (Fest.on()) SHOP.unshift(...FEST_SHOP.map(([n, price]) => [n, FX[n][1], price, 1]));   // first in the shop while the festival is on
const festSell = id => !!FEST_ACC_PRICE[id] && Fest.on();
