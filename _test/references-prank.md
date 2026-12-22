# Lessons for "ใครแอบเข้าห้องฉัน?" (Who touched my room?) — 22 Dec 2026

Status: design waiting for the owner's OK. Nothing built yet.
Studied (the owner said "you pick"): The Exit 8, I'm on Observation Duty, Among Us, Wordle, plus our own room code and live data.
Sources: Wikipedia (The Exit 8), Notovia's itch.io page + search summaries of player guides, critics' essays on Among Us
(interpretation, not the makers' own words), press interviews with Josh Wardle.
Not found: how many Exit 8 anomalies are easy or hard (the makers' interview could not be read). Our numbers are our own guesses.

## What the examples do
- **The Exit 8:** one familiar place, one question: is something wrong? Changes run from tiny (sign text) to loud (power cut).
  One mistake resets everything: critics loved the paranoia, but the same reset frustrated people who missed a tiny change.
- **Observation Duty:** three plain kinds of change: extra object, moved object, missing object. A wrong report just says "not found".
- **Among Us:** nobody has the full picture. Suspicion and talk come from partial evidence. Everyone agreed to be fooled.
- **Wordle:** one a day, about 3 minutes, the same puzzle for everyone, and a result you can share without spoiling it.

## Our own facts (22 Dec 2026)
- 32 saved rooms; 9 saved in the last 14 days, of which 6 have 10+ items. A new room has 4 items → a prank must be able to ADD things.
- About 3 to 6 people play on a weekday → an NPC must fill in, or most days have no prank.
- A room is a short list `[item, x, y, flip]`; `drawRoom()` draws any list, `roomFits()` checks a spot → a pretend copy is easy.
- `officeMount` logs every visit with the visitor's name. Entering prank mode must not log; a normal visit still does (a fair trace).
- Items can hide behind tall furniture → each change must be visible (check drawn pixels, not only the cell).

## The design
1. **Prank (about 1 minute).** Visit a coworker → 😈 แกล้งห้องนี้. Make exactly 3 changes on a copy: move (2+ cells), swap, hide, or add
   a silly item. One prank a day, one waiting prank per room.
2. **Choose your clue.** The game offers 3 TRUE clues about you (level range, pet, played today, hat…). You must leave one.
3. **Spot it.** The owner enters and sees "มีคนแอบเข้าห้อง!". Tap the 3 changes, 3 hearts. One 3-second look at the "before" photo.
   Running out of hearts shows the answers and still allows the guess (no harsh reset).
4. **Guess who.** 4 faces, 1 guess, the clue beside them. Right = caught. Wrong = the prankster gets away until tomorrow's paper.
5. **Village newspaper.** Next morning: who was pranked, who was caught, who got away, plus yesterday's best real events.
   Then everyone can try yesterday's pranked room: one prank feeds the whole office.
6. **Nobody left out.** No prank waiting → น้องฝึกงาน (NPC) does a small one, and is always a possible suspect.

## Rules
- The real room, items and coins never change. Pranks are a copy that disappears once solved, or after 3 days.
- Fixed words and items only, no free text. A setting turns pranks on your room off.
- Coins (starting point, against ~3,000 a day income): 50 per change found, 150 for the right guess, 200 for getting away.
- Known limit: the database is readable by anyone technical, so the culprit's name can be peeked at. Fine between friends; scramble it anyway.

## Build order
- Slice 1: prank, clue, spot, guess, NPC, plus a simple newspaper card with results. PTR only.
- Slice 2: full newspaper, everyone plays yesterday's room, prank awards (หัวขโมยแห่งสัปดาห์ / นักสืบแห่งสัปดาห์).
- Watch: pranks made per day, share solved, how many come back the day after being pranked.
