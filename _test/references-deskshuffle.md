# Lessons from Shenzhen Mahjong (Adgard, Poki) → "จัดโต๊ะ / Desk Shuffle"

Source: owner's research fact sheet (30 Nov 2026), from the Poki page + a fan guide. Guesses are marked.

**Core loop:** read board → slide a tile → twin pair clears → board opens up → repeat until empty.

**Why it's fun**
- The puzzle is *move order*, not spotting pictures: clearing one pair opens lanes for the next.
- Friendly tiles make a thinking game feel easy to start.
- Short self-contained rounds with an instant replay.

**Numbers to start from:** 5×5 board, 8 pairs, ~1–3 min round.

**Owner choices (30 Nov 2026)**
- Movement: build BOTH rules and pick after playing — A "slide until blocked", B "one step into an empty cell". Pairs clear when the moved tile ends up next to its twin (both rules).
- Timer: relaxed — no countdown. Score = moves vs par (par = solver's best found).
- Look: office stationery in the Modern Interiors pixel style (own pixel art, drawn in code).
- Carry-over: coins + shared ranking like the other games, daily board same for everyone (later, in the real game).

**What we do differently (original):** own name, stationery tiles (no animals, no green-sided tiles), our own
clear rule (adjacent-after-move), our own boards from a seeded generator + solver, undo/hint instead of power-ups.

Prototype: `_test/deskshuffle-proto.html` (`window.__ds` for tests).
