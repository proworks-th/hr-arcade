// จัดโต๊ะ board checker (Node, no packages): node verify/desk-boards.js [days=60]
// Builds the daily board for the next N Thai dates + some practice seeds, replays each solver path to an empty desk,
// and reports par and generation time. Exit 1 on any unsolvable / non-replaying board or one slower than 3 s.
const DC = require('../desk-core.js');
const days = +(process.argv[2] || 60), out = []; let bad = 0;
const day0 = Date.now() + 7 * 3600e3;
const check = (seed, N, P, o) => {
  const t = Date.now(), b = DC.generate(N, P, seed, o), ms = Date.now() - t;
  if (!b) { bad++; out.push(`${seed}  NO BOARD`); return; }
  let g = b.g; for (const [i, d, k] of b.sol) { const r = DC.move(g, N, i, d, k); if (!r) { g = null; break; } g = r.g; }
  const ok = g && DC.empty(g) && b.par === b.sol.length && ms < 3000;
  if (!ok) bad++;
  out.push(`${seed.padEnd(26)} ${N}x${N} par ${String(b.par).padStart(2)}  ${String(ms).padStart(5)} ms${ok ? '' : '  <-- FAIL'}`);
  return b.par;
};
const pars = [];
for (let k = 0; k < days; k++) pars.push(check('desk|' + new Date(day0 + k * 864e5).toISOString().slice(0, 10), 6, 12, DC.OPTS.day));
for (let k = 0; k < 10; k++) check('desk|p|test' + k, 5, 8, DC.OPTS.s);
console.log(out.join('\n'));
const ok = pars.filter(Boolean); ok.sort((a, b) => a - b);
console.log(`\ndaily par: min ${ok[0]} median ${ok[ok.length >> 1]} max ${ok[ok.length - 1]} · ${bad ? bad + ' FAILED' : 'all good'}`);
process.exit(bad ? 1 : 0);
