# Part 12: progression (levels, missions, streak, collections, achievements)

Read the [CT Ripz 2 spec](../superpowers/specs/2026-12-15-ct-ripz-2-design.md), sections 5.4 and
5.6 (Home, Stats).
Follow the [rules for every part](README.md#rules-for-every-part-8-to-15).

**Branch:** `ripz2/progression` from `main`, after Part 11 is merged.

## Build
Put all rules in pure functions in `src/state/progress.js`, and all numbers and content lists in
`src/data/economy.js`.

1. **XP and levels.**
   - XP per card: 1 / 2 / 5 / 15 / 50 by rarity. Level `n` needs `100 × n` more XP than level
     `n − 1`. Fill in Part 8's `level()`.
   - Rewards: 200 coins per level, plus a free Mega every fifth level.
   - Unlocks: Arcade at level 3, Hyper at level 5.
   - Show the level bar on Home and the level in the top bar.
   - Level-up celebration: a stamp, a coin burst and a sound, smaller than a Legendary.
   - Fill the XP slot in Part 11's pull summary.
2. **Free packs from rewards.**
   - Use the shared stash from spec 5.1: `S.freePacks = [{ tier, from }]`.
   - Claimed packs open through the normal overlay. The player picks the theme.
   - The timed free Triple from Part 9 stays separate.
3. **Missions.**
   - 3 daily missions, reset at local midnight, and 3 weekly, reset at local Monday 00:00.
   - They are drawn from the pool with a seeded pick per day or week, so reloading does not
     reroll them.
   - Progress is counted by events: `packOpened`, `cardPulled`, `dupeSold`, `dupeShredded`,
     `forged`, `hotDropOpened`, `battleWon`, `wonderPicked`.
   - Arcade missions only appear once the Arcade is unlocked.
   - Rewards are claimed with a button, never automatically.
4. **Login streak.**
   - The 7-day calendar on Home, with the spec's rewards.
   - Claimed with a button. Missing a local day resets it to Day 1, and Day 7 loops back to Day 1.
5. **Collections.**
   - **Theme milestones:** 25 / 50 / 75 / 100 cards owned.
   - **Category sets:** one for each `g` key per theme. Rewards scale with the cards in the set:
     the sum of their sell prices, rounded to the nearest 10.
   - **Rarity badges.**
   - Binder theme pages show category progress ("Farm 6/8") and milestone stickers.
   - Each reward is claimed once (`S.claimed`) and is never re-granted by selling and re-pulling.
6. **Achievements.**
   - Lifetime goals with one-time rewards, listed in Stats as a sticker sheet (locked ones are
     greyed with stripes, per the brief's disabled style).
   - At least 20, covering packs, rarities, themes, forge, craft, battles, Wonder Pick and streak.
7. **Collection score.** Write `score(S)` per the spec. Show it on Home.
8. **Backfill for copied saves** (spec 5.1).
   - Runs once, when `S.migratedFrom` is set and `S.backfilled` is false.
   - XP is set from owned copies, and levels unlock without paying level rewards.
   - Every milestone, category set and achievement already met is marked as claimed and not paid.
   - The player gets one welcome-back bundle: 1,000 coins and a free Mega in the stash.
   - Then set `backfilled: true`.
9. **Home layout.** Streak calendar, free packs and missions come first, then Hot Drop, score and
   level, recent pulls and legendaries. Keep it a composed Hyperprint poster page, not a stack of
   equal boxes.

## Tests
- The XP curve and level rewards: a player going from level 1 to 10 gets exactly the listed
  rewards once.
- Mission resets at the day and week boundaries; a reload does not change the day's missions.
- The streak: consecutive days, a missed day, the Day 7 loop, and two claims on one day (the
  second is refused).
- Category set rewards are paid once, and selling a card does not allow a second claim.
- Old saves load with all new fields filled in.
- Backfill: a copied save with 400 cards gets the right XP and level and exactly one
  welcome-back bundle. No milestone or achievement it already met pays out, and a reload does
  not run the backfill again.

## Done when
See the "Done when" list in the [rules for every part](README.md#rules-for-every-part-8-to-15),
plus all of these:
- A fresh save reaches level 3 and level 5, and the Arcade and Hyper visibly unlock.
- Missions and the streak checked across a simulated day change (dev-only clock offset, not in
  the production build).
