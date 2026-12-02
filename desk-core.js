/* =================================================================
   จัดโต๊ะ (Desk Shuffle) — pure rules, board generator and solver. No DOM.
   Browser: window.DeskCore · Node: require('./desk-core.js') (verify/desk-boards.js).
   Rule (owner, 30 Nov 2026): drag a tile along its row or column; it follows the finger/mouse over empty cells
   (it can't pass through other tiles) and stays where you let go. If it stops next to an identical tile, both
   clear. Clear the whole desk in as few moves as you can. (First version slid every tile until it hit something.)
   Match (owner, 30 Nov 2026): twins clear when they SEE each other — same row or column with nothing between them,
   touching or not. The dropped tile matches first; a cleared pair can open a line between other twins, and those
   clear too in the same move (a chain).
   Push (owner, 1 Dec 2026): a tile that runs into tiles ahead of it pushes the whole touching row ahead along with it
   (only the ones in front, never the ones behind); the row goes as far as its front tile has room. After any move
   every pair of twins that now sees each other clears: the dragged tile's pair first, then the rest as a chain.
   Match only (owner, 1 Dec 2026): a move is allowed only when it clears at least one pair; no free shuffling.
   Harder (owner, 1 Dec 2026): up to 14 tile types (fewer twins each) and trap boards — of a dozen solvable layouts
   the generator keeps the one where random play gets stuck most often (stuck rate), stopping early once a layout
   reaches the target for that mode/level. Presets per mode in OPTS.
   Stuck check (2 Dec 2026): status() tells "no way out" apart from "the solver gave up" — only a sure dead end
   shows the banner; 🔀 shuffle() re-deals the tiles left on the desk (seeded, solver-checked).
   Boards come from a seeded generator and are always solver-checked; par = best solution the solver found.
   Everything here is deterministic (same seed → same board + par in every browser), so the daily board is fair.
================================================================= */
(function (root) {
  'use strict';
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // up, right, down, left

  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hashStr(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  // tile i plus the tiles touching it in a row ahead of it in direction d (front last)
  function block(g, N, i, d) {
    const [dx, dy] = DIRS[d], out = [i]; let x = i % N, y = (i / N) | 0;
    for (;;) { x += dx; y += dy; if (x < 0 || y < 0 || x >= N || y >= N || !g[y * N + x]) return out; out.push(y * N + x); }
  }
  // how far tile i can move in direction d, pushing the touching row ahead: the empty cells past the front tile
  function reach(g, N, i, d) {
    const b = block(g, N, i, d), f = b[b.length - 1], [dx, dy] = DIRS[d]; let x = f % N, y = (f / N) | 0, n = 0;
    for (;;) { x += dx; y += dy; if (x < 0 || y < 0 || x >= N || y >= N || g[y * N + x]) return n; n++; }
  }
  // the first tile cell c sees in direction d (nothing between), or -1
  function look(g, N, c, d) {
    const [dx, dy] = DIRS[d]; let x = c % N, y = (c / N) | 0;
    for (;;) { x += dx; y += dy; if (x < 0 || y < 0 || x >= N || y >= N) return -1; if (g[y * N + x]) return y * N + x; }
  }
  // the nearest twin tile c can see (ties: up, right, down, left), or -1
  function twin(g, N, c) {
    let best = -1, bd = 1e9;
    for (let d = 0; d < 4; d++) { const j = look(g, N, c, d); if (j < 0 || g[j] !== g[c]) continue;
      const dd = Math.abs(j % N - c % N) + Math.abs(((j / N) | 0) - ((c / N) | 0)); if (dd < bd) { bd = dd; best = j; } }
    return best;
  }
  // first pair of twins that see each other, scanning cells in order (looking right and down), or null
  function seenPair(g, N) {
    for (let i = 0; i < g.length; i++) if (g[i]) for (const d of [1, 2]) { const j = look(g, N, i, d); if (j >= 0 && g[j] === g[i]) return [i, j]; }
    return null;
  }
  // g = flat array N*N, 0 = empty, 1..8 = tile type. Move tile i k cells in direction d (k = 1 … reach), pushing the
  // touching row ahead. Returns null when it can't go that far or clears no pair (match-only rule). moved = [[from, to], …] for every tile that moved
  // (dragged tile first); pairs = every pair that cleared, in order (the dragged tile's own pair first when it has one).
  function move(g, N, i, d, k) {
    if (!g[i] || !(k >= 1) || k > reach(g, N, i, d)) return null;
    const [dx, dy] = DIRS[d], b = block(g, N, i, d), out = g.slice(), moved = [];
    for (let n = b.length - 1; n >= 0; n--) { const c = b[n], to = (((c / N) | 0) + dy * k) * N + c % N + dx * k; out[to] = out[c]; out[c] = 0; moved.unshift([c, to]); }
    const to = moved[0][1], pairs = [], mate = twin(out, N, to);
    if (mate >= 0) { out[to] = 0; out[mate] = 0; pairs.push([to, mate]); }
    for (let p; (p = seenPair(out, N));) { out[p[0]] = 0; out[p[1]] = 0; pairs.push(p); }
    if (!pairs.length) return null;
    return { g: out, from: i, to, moved, pairs, d };
  }
  const empty = g => !g.some(v => v);
  const left = g => g.reduce((a, v) => a + (v ? 1 : 0), 0) / 2;

  // guide for the search: pairs left (each needs ≥ 1 move) + a little for how far apart twins are
  function guess(g, N) {
    const pos = {};
    for (let i = 0; i < g.length; i++) if (g[i]) (pos[g[i]] || (pos[g[i]] = [])).push(i);
    let pairs = 0, dist = 0;
    for (const k in pos) {
      const L = pos[k].slice();
      while (L.length >= 2) {
        const a = L.shift(); let bi = 0, bd = 1e9;
        for (let j = 0; j < L.length; j++) { const b = L[j], dd = Math.abs(a % N - b % N) + Math.abs(((a / N) | 0) - ((b / N) | 0)); if (dd < bd) { bd = dd; bi = j; } }
        L.splice(bi, 1); pairs++; dist += bd;
      }
    }
    return pairs + .25 * dist;
  }
  class Heap {
    constructor() { this.a = []; }
    push(n) { const a = this.a; a.push(n); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p].f <= n.f) break; a[i] = a[p]; i = p; } a[i] = n; }
    pop() {
      const a = this.a, top = a[0], last = a.pop();
      if (a.length) { let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i, mf = last.f;
        if (l < a.length && a[l].f < mf) { m = l; mf = a[l].f; } if (r < a.length && a[r].f < mf) m = r; if (m === i) break; a[i] = a[m]; i = m; } a[i] = last; }
      return top;
    }
    get size() { return this.a.length; }
  }
  // weighted best-first search: { path: [[i, d, k], …] } · { dead: true } = searched every reachable desk, no way out ·
  // { gaveUp: true } = stopped after `limit` expansions without knowing (big desks). Never treat gaveUp as dead.
  function search(g, N, limit = 40000, w = 2) {
    const heap = new Heap(), seen = new Map(); let n = 0;
    heap.push({ g, c: 0, f: 0, p: null, mv: null }); seen.set(g.join(','), 0);
    while (heap.size) {
      const cur = heap.pop();
      if (empty(cur.g)) { const path = []; for (let x = cur; x.p; x = x.p) path.push(x.mv); return { path: path.reverse() }; }
      if (++n > limit) return { gaveUp: true };
      for (let i = 0; i < cur.g.length; i++) {
        if (!cur.g[i]) continue;
        for (let d = 0; d < 4; d++) for (let s = reach(cur.g, N, i, d); s >= 1; s--) {
          const m = move(cur.g, N, i, d, s); if (!m) continue;
          const k = m.g.join(','), c = cur.c + 1, old = seen.get(k);
          if (old !== undefined && old <= c) continue;
          seen.set(k, c); heap.push({ g: m.g, c, f: c + w * guess(m.g, N), p: cur, mv: [i, d, s] });
        }
      }
    }
    return { dead: true };
  }
  // the path, or null (no way out, or gave up)
  function solve(g, N, limit = 40000, w = 2) { return search(g, N, limit, w).path || null; }
  // can this desk still be cleared? 'ok' (+ path) · 'dead' (sure) · 'unknown' (the search gave up). Tries a careful pass,
  // then a greedy one that reaches far deeper on big desks. No clearing move at all = dead straight away.
  function status(g, N, limit = 60000) {
    if (empty(g)) return { st: 'ok', path: [] };
    if (!nexts(g, N).length) return { st: 'dead' };
    let r = search(g, N, limit, 2); if (r.path) return { st: 'ok', path: r.path }; if (r.dead) return { st: 'dead' };
    r = search(g, N, limit * 2, 4); return r.path ? { st: 'ok', path: r.path } : r.dead ? { st: 'dead' } : { st: 'unknown' };
  }
  // three passes from greedy to careful; keep the shortest
  function best(g, N) {
    let b = null;
    for (const [lim, w] of [[30000, 2.5], [60000, 1.4], [200000, 1.05]]) { const s = solve(g, N, lim, w); if (s && (!b || s.length < b.length)) b = s; }
    return b;
  }
  // every board one legal move away (match-only: each of them cleared at least one pair)
  function nexts(g, N) {
    const out = [];
    for (let i = 0; i < g.length; i++) if (g[i]) for (let d = 0; d < 4; d++) for (let k = 1, n = reach(g, N, i, d); k <= n; k++) { const m = move(g, N, i, d, k); if (m) out.push(m.g); }
    return out;
  }
  // share of random playouts (a random legal move each turn) that get stuck with tiles left = how easy it is to trap yourself
  function stuckRate(g, N, runs, rng) {
    let stuck = 0;
    for (let r = 0; r < runs; r++) for (let cur = g; !empty(cur);) { const L = nexts(cur, N); if (!L.length) { stuck++; break; } cur = L[(rng() * L.length) | 0]; }
    return stuck / runs;
  }
  // seeded board: P pairs of up to T tile types on N×N, no twins in sight at the start, solvable.
  // o = { T: tile types (8–14), stuck: target stuck rate, tries: solvable layouts to compare, runs: playouts each }.
  // Keeps the layout that traps random play most often, stopping early at the target; par = best solution found for it.
  function generate(N, P, seed, o = {}) {
    const T = o.T || 8, want = o.stuck || 0, tries = o.tries || 12, runs = o.runs || 40;
    const rng = mulberry(hashStr(seed)), play = mulberry(hashStr(seed + '|play')); let pick = null, solves = 0;
    for (let t = 0; t < 200000 && solves < tries; t++) {
      const g = new Array(N * N).fill(0), cells = [...g.keys()], ty = [];
      for (let k = cells.length - 1; k > 0; k--) { const j = (rng() * (k + 1)) | 0; [cells[k], cells[j]] = [cells[j], cells[k]]; }
      for (let k = 1; k <= T; k++) ty.push(k);
      for (let k = T - 1; k > 0; k--) { const j = (rng() * (k + 1)) | 0; [ty[k], ty[j]] = [ty[j], ty[k]]; }
      for (let k = 0; k < P; k++) { g[cells[2 * k]] = ty[k % T]; g[cells[2 * k + 1]] = ty[k % T]; }
      if (seenPair(g, N)) continue;   // no twins in plain sight at the start
      solves++; const s = solve(g, N, 30000, 2); if (!s) continue;
      const st = stuckRate(g, N, runs, play);
      if (!pick || st > pick.st) pick = { g, st, s };
      if (st >= want) break;
    }
    if (!pick) return null;
    const b = best(pick.g, N), sol = b && b.length <= pick.s.length ? b : pick.s;
    return { g: pick.g, par: sol.length, sol, N, P, stuck: pick.st };
  }
  // difficulty per mode: 📅 daily, 🎲 practice 5×5 / 6×6, ♾️ climb level L (more types and traps the higher you go)
  const OPTS = {
    day: { T: 11, stuck: .3 }, s: { T: 8, stuck: .1 }, m: { T: 10, stuck: .25 },
    x: L => ({ T: L <= 4 ? 8 : Math.min(14, 8 + ((L - 3) >> 1)), stuck: Math.min(.45, .04 * L) }),
  };

  // 🔀 shuffle (owner, 2 Dec 2026): the tiles left on the desk go to new random cells — no twins in plain sight, at least
  // one clearing move, and solver-checked so a shuffle never deals another dead end. Seeded (same desk + seed → same
  // shuffle) so the daily stays fair. Returns the new desk, or null when no good layout turned up.
  function shuffle(g, N, seed, tries = 40, limit = 20000) {
    const rng = mulberry(hashStr(seed)), vals = g.filter(v => v), key = g.join(',');
    if (!vals.length) return null;
    for (let t = 0; t < tries; t++) {
      const out = new Array(N * N).fill(0), cells = [...out.keys()];
      for (let k = cells.length - 1; k > 0; k--) { const j = (rng() * (k + 1)) | 0; [cells[k], cells[j]] = [cells[j], cells[k]]; }
      vals.forEach((v, k) => { out[cells[k]] = v; });
      // a crowded desk almost always deals twins in sight: move one of each such pair to a random cell until none are
      for (let r = 0, p; r < 400 && (p = seenPair(out, N)); r++) { const a = p[rng() < .5 ? 0 : 1], b = (rng() * out.length) | 0; [out[a], out[b]] = [out[b], out[a]]; }
      if (seenPair(out, N) || out.join(',') === key || !nexts(out, N).length) continue;
      const r = search(out, N, limit, 2.5); if (r.path) return out;
    }
    return null;
  }

  const API = { DIRS, block, mulberry, hashStr, reach, look, twin, seenPair, move, empty, left, guess, search, solve, status, best, nexts, stuckRate, generate, shuffle, OPTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.DeskCore = API;
})(typeof window !== 'undefined' ? window : this);
