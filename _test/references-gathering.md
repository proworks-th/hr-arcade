# Lessons for phase 2 skills (Fishing + Foraging) — 2 Dec 2026

Owner picked: Stardew Valley, Old School RuneScape, Animal Crossing: New Horizons.
Sources: oldschool.runescape.wiki Fishing + Woodcutting, nookipedia.com Fishing + Tree (read 2 Dec 2026).
stardewvalleywiki.com refused automated reading (403), so the Stardew lines are from memory and marked *(memory)*.

## Core loops
- **Animal Crossing fishing:** see a shadow in the water → cast near it → it nibbles 0–4 times → on the real bite
  ("plop") press once, fast → caught or it swims away. Running near the water scares it off. Fish change by time of day
  (4 AM–9 PM, 9 AM–4 PM, 4 PM–9 AM) and month; a museum/encyclopedia collects every species.
- **Stardew fishing** *(memory)*: cast with a power bar → wait for a bite → a vertical catch bar mini-game: keep your
  green bar over the moving fish to fill progress, it drains when you miss. Fish move in styles (smooth, darting, sinking,
  floating, mixed). Higher Fishing level = bigger green bar. Rare treasure chest during the catch; "perfect" catch bonus.
- **Stardew foraging** *(memory)*: a few forage items appear on each map every day, by season; walk over and pick them up.
  Level perks: chance of double pickup, more wood from trees.
- **OSRS gathering:** click a spot or tree once and the character keeps working; each roll (every ~2.4 s for trees)
  can give an item; success rises with level and tool tier. Trees deplete and come back (oak 27 s to deplete, 8.4 s back;
  yew ~2 min / 1 min). Fishing spots move now and then. XP grows per item (logs 25 → 37.5 → 67.5 → 100 …).
  Rare finds while gathering: bird nests 1/256 per roll, clue bottles, skilling pets.
- **Animal Crossing trees:** shake a tree for a daily surprise (town-wide maximums: 15 coin bags, 5 wasp nests,
  2 furniture leaves); chop with an axe for wood, softwood or hardwood (about 1/3 each).

## Why it feels good
1. **One clear moment of skill per catch** (AC's bite, Stardew's bar) — short, readable, phone-friendly.
2. **Something different every visit:** fish by time of day, a forage item somewhere new, a shaken tree's surprise.
3. **A book to fill** (AC museum / Critterpedia): collection beats grinding.
4. **Gathering spots deplete and come back** (OSRS): you move around, other players are a reason to share.
5. **Rare finds** (bird nest, treasure chest, wasp nest) keep the plain loop exciting.

## Numbers worth keeping (starting points, not copies)
- AC: up to 4 fake nibbles before the bite; bite window short (exact frames unknown).
- OSRS: one roll ~2.4 s; tree respawn 8–60 s; rare find ~1/256 per roll.
- AC: tree surprise caps per day across the whole town.

## What we do differently (original, fits HR Arcade)
- **Fishing = one tap timing, not a long bar:** float bobs → 0–3 nibbles → bite flashes → tap within ~0.6 s (window
  widens with Fishing level). Short enough for a 10-minute break; no holding or dragging on phones.
- **Our own fish list** (Thai river/pond fish: ปลานิล, ปลาทับทิม, ปลาช่อน, ปลาดุก, ปลาบู่, กุ้งแม่น้ำ, rare ปลาเสือตอ…),
  by Bangkok time of day; a 📖 สมุดปลา collection with a title for completing it.
- **Foraging = daily spawns + shared trees:** mushrooms, herbs, bamboo shoots, wild flowers appear each Bangkok day; trees
  give a shake surprise once a day per player and wood with an axe, then rest (OSRS-style respawn, shared so coworkers see it).
- **Skills only add:** level = wider bite window, double-pick chance, rare-find chance. Never a wall (tools are the gate,
  e.g. a better rod for the deep pool), all capped in `Skills.CAP`, 200 XP/day.
- **No coin printing:** fish and forage feed Cooking (phase 2b) and village projects; selling is capped low.
- **Separate map behind a gate** (owner, 2 Dec), opened by village projects everyone funds (owner, 2 Dec).
