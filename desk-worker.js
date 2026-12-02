/* จัดโต๊ะ board builder off the main thread: trap boards take ~1 s on a 7×7 desk (more on phones), so desk.js asks
   here and the game never freezes. Loads the same desk-core.js version as the page (passed as this script's query). */
importScripts('desk-core.js' + location.search);
// op 'shuffle': re-deal the tiles left on desk g (🔀 สลับ) — the solver check can take a while on a 7×7 desk too
onmessage = e => { const { id, n, p, seed, o, op, g } = e.data;
  postMessage({ id, b: op === 'shuffle' ? self.DeskCore.shuffle(g, n, seed) : self.DeskCore.generate(n, p, seed, o) }); };
