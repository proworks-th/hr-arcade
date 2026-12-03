// icons.js — pixel icons for the forest (3 Dec 2026): one 16x16 sprite sheet, assets/pixel/fx-icons.png, drawn by
// _test/gen_fx_icons.py (which also rewrites the IDS line below). Replaces emoji for items in the world, tags, fish book, bag.
// Icon.draw(ctx, id, cx, cy, size) on canvases (centre, crisp); Icon.html(id, px) for cards; Icon.has(id).
'use strict';
const Icon = (() => {
  const IDS = ['hed', 'toey', 'takrai', 'nor', 'dok', 'khon', 'nest', 'wood', 'nil', 'tub', 'tap', 'chon', 'duk', 'bu', 'kung', 'krai', 'suea', 'axe', 'rod', 'tree', 'zz', 'lock', 'pick', 'home', 'book', 'basket'], COLS = 16;
  const SRC = 'assets/pixel/fx-icons.png?v=2', img = new Image(); let ok = false;
  img.onload = () => { ok = true; }; img.src = SRC;
  const at = id => IDS.indexOf(id);
  return {
    has: id => at(id) >= 0,
    ready: () => ok,
    draw(ctx, id, cx, cy, size) { const i = at(id); if (i < 0 || !ok) return false; const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
      const s = Math.round(size); ctx.drawImage(img, (i % COLS) * 16, Math.floor(i / COLS) * 16, 16, 16, Math.round(cx - s / 2), Math.round(cy - s / 2), s, s); ctx.imageSmoothingEnabled = sm; return true; },
    html(id, px = 20, cls = '') { const i = at(id); if (i < 0) return ''; const k = px / 16;
      return `<i class="px-ic${cls ? ' ' + cls : ''}" aria-hidden="true" style="width:${px}px;height:${px}px;background:url(${SRC}) -${(i % COLS) * 16 * k}px -${Math.floor(i / COLS) * 16 * k}px/${COLS * 16 * k}px auto no-repeat"></i>`; },
  };
})();
