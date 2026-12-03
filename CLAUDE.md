# HR Arcade

Static site (no build) served by GitHub Pages from `main`. Bump the `?v=N` on module imports when changing them
(Pages caches for ~10 minutes).

## UI changes: verify before handing over

Run `python verify/run.py` after any UI change, fix every failure, then look at the screenshots in `verify/out/`
against the taste rubric. Details, checks and the rubric: [VERIFY.md](VERIFY.md).
Never point tests at the real Firebase; test mode (`?test=1`) uses the mocks in `verify/mocks/`.

## PTR (test server) before live

Every change goes to the `ptr` branch first, however small: code, text, balance numbers, art, fixes. Nothing
goes straight to `main`. Feature pull requests target `ptr`; only release pull requests (`ptr` into `main`) target `main`. Every push to `ptr` publishes to https://hr-arcade-ptr.web.app with its own
database (Firebase project `hr-arcade-ptr`, see `.github/workflows/ptr.yml`), so testing never touches live saves,
leaderboards or the office fund. Test there on a phone, then open one release PR from `ptr` into `main` (live).
The PTR shows a top strip and a test-coins button; both exist only on the PTR host.


## Every release has a "มีอะไรใหม่" popup

Each release pull request (`ptr` into `main`) adds one entry at the top of `NEWS` in `news.js` (next id, Thai date,
3–7 short lines in players' words, no code words) and bumps `news.js?v=N` in `index.html`. Players who have not seen
the newest id get the popup once on entry. A release with no new entry does not ship.
