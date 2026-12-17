# Part 9: pity (the Hype meter), Hot Drop and free packs

Read the [CT Ripz 2 spec](../superpowers/specs/2026-12-15-ct-ripz-2-design.md), section 5.2.
Follow the [rules for every part](README.md#rules-for-every-part-8-to-15).

**Branch:** `ripz2/packs-pity` from `main`, after Part 8 is merged.

## Build
1. **Pity in `openPack`.** Put the pure rolling logic in `src/state/economy.js`:
   - `rollPack(theme, tier, pity, rand, hot)` returns the pulls and the new pity.
   - Pity counts cards. Before each card, check the Legendary limit, then the Epic-or-better
     limit (90 and 30, set in `src/data/economy.js`). Then apply the tier guarantee, as today.
   - Counters reset whenever a card of that rarity or higher appears, including from a guarantee.
   - Store the counters in `S.pity = { epic, leg }`.
   - Rip Battle (Part 13) will call `rollPack` without pity, so allow `pity = null`.
2. **Hype meter.**
   - Show two meters (Epic+ and Legendary) on the Store shelf and in the opening overlay, for
     example "Legendary guaranteed in 23 cards".
   - Make them loud Hyperprint bars, not thin grey progress bars.
   - Each needs screen-reader text.
3. **Hot Drop** (spec 5.2).
   - Write `hotDrop(date)` in `src/state/economy.js`. It returns the day's theme and featured
     Legendary from the local date and a fixed start date in `economy.js`.
   - In `rollPack`, a Legendary from the Hot Drop theme is the featured card with probability 0.5.
   - In the Store, the Hot Drop theme gets a "HOT DROP" sticker and the featured card is shown
     big.
   - Home gets a Hot Drop poster linking to the Store with that theme chosen.
4. **Free Triple.**
   - One every 6 hours, stacking up to 2 (`S.free = { n, last }`), and it builds up while the
     game is closed.
   - Claim it from Home or the Store. The player picks the theme, and it opens through the
     normal overlay.
   - It counts toward pity and stats like a paid pack, at cost 0.
5. **Odds panel (`OddsTip`).** Add the pity rules and the Hot Drop rate-up in plain words. Odds
   stay exact, and so do the numbers.

## Tests
- Extend `tests/economy.test.mjs` with pity, seeded, 200,000 packs per tier.
- Every spec 5.2 invariant on tier returns and pity must pass:
  - each tier returns 75% to 95%;
  - the return rises with pack size;
  - 30 to 45 cards per Legendary on average;
  - never more than 90 cards without a Legendary;
  - never more than 30 cards without an Epic or better.
- If a return invariant fails, tune the costs in `src/data/economy.js` (not `R`) and update the
  spec's tier table.
- `hotDrop`: is the same for the whole of one local day, moves to the next theme the next day,
  and covers all 8 themes in 8 days.
- The featured share among Hot Drop Legendaries is 50% ± 2% over a seeded run.
- Free packs stop at 2 and build up correctly across a simulated 20-hour gap.

## Done when
See the "Done when" list in the [rules for every part](README.md#rules-for-every-part-8-to-15),
plus all of these:
- A forced test: with `S.pity.leg = 89` (set through a dev-only switch that is not in the
  production build), the next card is a Legendary.
- The Hype meter fills and resets as you play.
