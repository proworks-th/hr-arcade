# Plan: Life skills phase 2 — Fishing + Foraging on a new map (draft, 2 Dec 2026)

Status: BUILT (2 Dec 2026, branch skills-phase2, not pushed) — forest.js + forest scene in village-world.js; open
questions taken at the drafted defaults (150k/200k/300k, 0.6 s + 0.02/level cap 1.1 s, gate at the west end of the
main road). 3 Dec: axe chopping added (🪓 1,000 🪙, chop 2.4 s → 1.4 s with Foraging level, 🪵 ไม้ worth 10, tree rests
2 min for everyone via rooms/_vil/trees, 30 chops a day) + camera at eye level. Deferred: forage spawns per player (same
seed for everyone, not first-come), mine contents (phase 2c), Cooking (2b).
3 Dec (branch forest-layout): the forest map is DATA in `_test/forest_layout.py` (one source; gen_village_world.py compiles
it into FL, `_test/maps/plan_forest.py` draws forest-plan.png from it). Layout v2: loop trail, camp at the entrance, bamboo /
meadow / shady grove zones (zone finds + chop trees), diagonal river with a deep pool + pier, bridge roped off (far bank for
later), mine under a cliff. Map check: `forest.check()` (every stand tile open + reachable from the door), `closedReach()`,
`checkGrid()` for made-up mistakes — all run in verify/run.py forest.
Was: DRAFT for owner review. Builds on `prd-skills-dungeon.md` §6 phase 2, `plan-skills-phase1.md`, lessons in
`references-gathering.md`. Owner decisions (2 Dec): separate map behind a gate · opened by village projects · Foraging +
Fishing first (Mining with pickaxe tiers next, Cooking after).

## 1. The map: ป่าริมหมู่บ้าน (separate scene)
- Built in the same engine as the rooms strip (`_test/village-cozy-big.html` `makeRoom` / `enterScene`): a new outdoor
  scene placed in the world grid off to the side, about 48×36 tiles, entered through a gate with the usual fade. Coworkers
  inside it are visible to each other (presence already carries the scene).
- Gate: a path at the village's west/north edge (exact spot picked when drawing) with a sign "🌲 ป่าริมหมู่บ้าน".
- Zones inside: **forest** (trees, mushrooms, herbs, bamboo shoots), **river + pond** (fishing spots), a closed
  **mine entrance** (phase 2c) and a camp spot for the future Cooking fire.

## 2. Village projects (the coin sink that opens it)
Office-wide funding board at the gate; anyone puts coins in, progress bar shared, names of top givers shown.
| Project | Opens | Cost (proposed, total for everyone) |
|---|---|---|
| 🛤️ ทางเดินเข้าป่า | the gate + forest (Foraging) | 150,000 🪙 |
| 🎣 ท่าน้ำ | river + pond spots (Fishing) | 200,000 🪙 |
| ⛏️ ปากเหมือง | mine (phase 2c) | 300,000 🪙 |
About 25 players with a median ~23.5k coins → the first project in days, not hours. Numbers to check against live data.

## 3. Fishing (one-tap timing)
- Walk to a spot, tap it: cast → float bobs → 0–3 nibbles (fake) → bite flash + sound → tap within the window.
- Window 0.6 s at Lv 1, +0.02 s per level (cap 1.1 s). Miss = fish gets away, cast again.
- Fish by Bangkok time of day and spot (river / pond): ปลานิล, ปลาทับทิม, ปลาตะเพียน, ปลาช่อน, ปลาดุก, ปลาบู่,
  กุ้งแม่น้ำ, rare ปลากราย, very rare ปลาเสือตอ. 📖 สมุดปลา collection; completing it gives a title.
- Rod is the tool gate: ไม้ไผ่ (free) → คันเบ็ดดี (shop) for the deep pool's rare fish.

## 4. Foraging (daily spawns + shared trees)
- Each Bangkok day: ~12 forage spots appear (เห็ดฟาง, ใบเตย, ตะไคร้, หน่อไม้, ดอกไม้ป่า …), first come first served, shown to all.
- Trees: shake once a day per player for a small surprise (forage, a few coins, rare: a nest with seeds); chop with an
  axe (shop tool) for wood, then the tree rests ~2 min (shared, OSRS-style).
- Level perks: double-pick chance up to 10%, rare-find chance, faster chop.

## 5. XP (same curve and 200/day cap as phase 1)
| Action | XP |
|---|---|
| catch a common / uncommon / rare fish | 8 / 15 / 30 |
| new species for the book | +20 |
| pick a forage item | 6 (rare 15) |
| shake a tree / chop a tree | 4 / 8 |

## 6. What fish and forage are for (no coin printing)
- Village projects accept them too (worth a fixed small amount), Cooking (phase 2b) uses them in recipes, pets like fish.
- Selling at the stall is capped (e.g. 300 🪙 a day).

## 7. Build order
1. Map scene + gate + project board (funding works, gate opens at 100%).
2. Foraging (spawns, trees, tools, XP) — ship to PTR.
3. Fishing (spots, timing, fish list, สมุดปลา) — ship to PTR.
4. verify/run.py checks for each; release when owner says.

## 8. Open questions for the owner
1. Project costs (§2) — OK as a start?
2. Fishing window and fish list (§3) — OK?
3. Gate place: west edge or north edge of the village?
