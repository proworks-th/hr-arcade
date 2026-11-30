/* =================================================================
   จัดโต๊ะ (Desk Shuffle) — pure rules, board generator and solver. No DOM.
   Browser: window.DeskCore · Node: require('./desk-core.js') (verify/desk-boards.js).
   Rule (owner, 30 Nov 2026): drag a tile along its row or column; it follows the finger/mouse over empty cells
   (it can't pass through other tiles) and stays where you let go. If it stops next to an identical tile, both
   clear. Clear the whole desk in as few moves as you can. (First version slid every tile until it hit something.)
   Match (owner, 30 Nov 2026): twins clear when they SEE each other — same row or column with nothing between them,
   touching or not. The dropped tile matches first; a cleared pair can open a line between other twins, and those
   clear too in the same move (a chain).
   Boards come from a seeded generator and are always solver-checked; par = best solution the solver found.
   Everything here is deterministic (same seed → same board + par in every browser), so the daily board is fair.
================================================================= */
(function (root) {
  'use strict';
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // up, right, down, left

  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hashStr(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  // how many empty cells tile i can move in direction d before it hits a tile or the edge
  function reach(g, N, i, d) {
    const [dx, dy] = DIRS[d]; let x = i % N, y = (i / N) | 0, n = 0;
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
  // g = flat array N*N, 0 = empty, 1..8 = tile type. Move tile i k cells in direction d (k = 1 … reach).
  // Returns null when the tile can't go that far. mate = the twin the dropped tile cleared with (-1 = none);
  // chain = further pairs that cleared because the line between them opened, in order.
  function move(g, N, i, d, k) {
    if (!g[i] || !(k >= 1) || k > reach(g, N, i, d)) return null;
    const [dx, dy] = DIRS[d], nx = i % N + dx * k, ny = ((i / N) | 0) + dy * k;
    const out = g.slice(), to = ny * N + nx; out[to] = out[i]; out[i] = 0;
    const mate = twin(out, N, to), chain = [];
    if (mate >= 0) { out[to] = 0; out[mate] = 0; for (let p; (p = seenPair(out, N));) { out[p[0]] = 0; out[p[1]] = 0; chain.push(p); } }
    return { g: out, from: i, to, mate, chain, d };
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
  // weighted best-first search; returns [[i, d, k], …] or null (no way out, or gave up after `limit` expansions)
  function solve(g, N, limit = 40000, w = 2) {
    const heap = new Heap(), seen = new Map(); let n = 0;
    heap.push({ g, c: 0, f: 0, p: null, mv: null }); seen.set(g.join(','), 0);
    while (heap.size) {
      const cur = heap.pop();
      if (empty(cur.g)) { const path = []; for (let x = cur; x.p; x = x.p) path.push(x.mv); return path.reverse(); }
      if (++n > limit) return null;
      for (let i = 0; i < cur.g.length; i++) {
        if (!cur.g[i]) continue;
        for (let d = 0; d < 4; d++) for (let s = reach(cur.g, N, i, d); s >= 1; s--) {
          const m = move(cur.g, N, i, d, s), k = m.g.join(','), c = cur.c + 1, old = seen.get(k);
          if (old !== undefined && old <= c) continue;
          seen.set(k, c); heap.push({ g: m.g, c, f: c + w * guess(m.g, N), p: cur, mv: [i, d, s] });
        }
      }
    }
    return null;
  }
  // three passes from greedy to careful; keep the shortest
  function best(g, N) {
    let b = null;
    for (const [lim, w] of [[30000, 2.5], [60000, 1.4], [200000, 1.05]]) { const s = solve(g, N, lim, w); if (s && (!b || s.length < b.length)) b = s; }
    return b;
  }
  // seeded board: P pairs on N×N, no twins in sight at the start, solvable, needs ≥ P moves
  function generate(N, P, seed) {
    // only ~2% of random 6×6 layouts have no twins in sight, so layouts are cheap tries; solver runs are capped at 40.
    // Chains can clear several pairs in one move, so a board must still need at least one move per pair (par ≥ P).
    const rng = mulberry(hashStr(seed)); let fallback = null, solves = 0;
    for (let t = 0; t < 200000 && solves < 40; t++) {
      const g = new Array(N * N).fill(0), cells = [...g.keys()];
      for (let k = cells.length - 1; k > 0; k--) { const j = (rng() * (k + 1)) | 0; [cells[k], cells[j]] = [cells[j], cells[k]]; }
      for (let k = 0; k < P; k++) { const ty = (k % 8) + 1; g[cells[2 * k]] = ty; g[cells[2 * k + 1]] = ty; }
      if (seenPair(g, N)) continue;   // no twins in plain sight at the start
      solves++; const s = best(g, N); if (!s) continue;
      if (!fallback || s.length > fallback.par) fallback = { g, par: s.length, sol: s };
      if (s.length < P) continue;
      return { g, par: s.length, sol: s, N, P };
    }
    return fallback && { ...fallback, N, P };
  }

  // ♾️ endless: a new pair of type ty lands on two random empty cells, placed so no twins are left in plain sight
  // when that's possible. Returns { g, cells: [a, b], chain } (chain = pairs that cleared because they still ended up
  // in sight, rare) or null when the desk has fewer than 2 empty cells (game over).
  function spawn(g, N, ty, rng) {
    const free = []; for (let i = 0; i < g.length; i++) if (!g[i]) free.push(i);
    if (free.length < 2) return null;
    let out = null, cells = null;
    for (let tr = 0; tr < 60; tr++) {
      const a = free[(rng() * free.length) | 0]; let b = a; while (b === a) b = free[(rng() * free.length) | 0];
      out = g.slice(); out[a] = ty; out[b] = ty; cells = [a, b];
      if (!seenPair(out, N)) return { g: out, cells, chain: [] };
    }
    const chain = []; for (let p; (p = seenPair(out, N));) { out[p[0]] = 0; out[p[1]] = 0; chain.push(p); }
    return { g: out, cells, chain };
  }
  // can any tile move at all?
  const canMove = (g, N) => g.some((v, i) => v && [0, 1, 2, 3].some(d => reach(g, N, i, d) > 0));

  const API = { DIRS, mulberry, hashStr, reach, look, twin, seenPair, move, empty, left, guess, solve, best, generate, spawn, canMove };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.DeskCore = API;
})(typeof window !== 'undefined' ? window : this);
