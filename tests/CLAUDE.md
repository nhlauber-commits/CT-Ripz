# tests/: npm test and the structural check

- `npm test` runs every `*.test.mjs` here with Node's built-in runner (`node --test`).
  No test libraries; use `node:test` and `node:assert/strict`.
- `art-files.test.mjs` checks that the `ART` and `IMG` lists in `pack-rip.html` match the files
  in `public/art/` and that each image is under 300 KB.
- `game-data.test.mjs` checks the 8 × 100 card split, odds, tiers and coin rules, that `art()`
  draws every card, and that `src/data`, `src/art` and `src/state/artFiles.js` match `pack-rip.html`.
- `stats.test.mjs` covers the pure stats functions in `src/state/stats.js`.
- `save.test.mjs`: the `ctripz-v3` save, the one-time copy from `packrip-v2`, and offline coins.
- `economy.test.mjs`: seeded simulation of 200,000 packs per tier, without pity (under 100%) and with it (75% to 95%, rising, 30 to 45 cards per Legendary, drought limits), plus Hot Drop and the free Triple.
- `dupes.test.mjs`: shred, craft and forge (seeded): refusals leave the save unchanged, forge prefers missing cards and never raises sell value, no coin or Ink loops.
- `opening.test.mjs`: Opening 2.0 (seeded): the tear-line tell is never above the best card and true 60% ± 2% on Rare+, the guaranteed card is dealt last, the reel lands on the rolled card.
- `arcade.test.mjs`: the Arcade (seeded): Upgrader chance formula and refusals, win rate within 1% of the shown chance; 200,000 Rip Battles per tier return 75% to 97%; Wonder Pick slots 20% ± 1%, charges stop at 2; the `wonder` save field and arcade stats.
- `balance.test.mjs` (Part 15): the first-week player simulation (`sim/player.mjs`, also runnable on its own), coins per hour, the Upgrader's 85%, buying packs and Open x10 (exact charge, refusal changes nothing), stash double clicks, and every non-pack coin source paying a limited number of times.
- `imports.test.mjs`: nothing in `src/` takes `TIERS`/`START`/`PAY`/`WAIT`/`CAP` from `src/data/game.js`.
- Rules that roll take `rand`; tests pass `seeded(n)` from `src/state/rand.js`.
- `npm run check` runs `check.sh` (structural check of `pack-rip.html`) through
  `tools/run-check.mjs`, which stands in Node for Apple's `jsc` on Windows and Linux.
  **Never edit `check.sh`.**
- CI (`.github/workflows/ci.yml`) runs check, test and build on every push and pull request.
- `stars.test.mjs`, `showdown.test.mjs`, `ripz3.test.mjs` (CT Ripz 3): card stars; Showdown combos, boosts, ladder and difficulty (the bot
  is `sim/showdown.mjs`, runnable on its own with `[runs] [base] [growth]`); chase card, divisions, league points, Wonder Pick offers, claim all.
