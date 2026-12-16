# Part 10: duplicates that matter (Ink, Shred, Craft, Forge)

Read the [CT Ripz 2 spec](../superpowers/specs/2026-12-15-ct-ripz-2-design.md), sections 5.2
("Duplicates", "Ink") and 5.6 (Binder).
Follow the [rules for every part](README.md#rules-for-every-part-8-to-15).

**Branch:** `ripz2/duplicates` from `main`, after Part 9 is merged.

## Build
1. **Ink.**
   - Add `S.ink`. Every card opened gives 1 Ink.
   - Show Ink in the top bar next to coins, as its own price-board number with its own token
     colour.
2. **Pure functions** in `src/state/dupes.js`, each returning a new state or a result object:
   - `shred(S, key, n)`: shreds `n` duplicates of one card, at half its sell price each.
   - `shredAll(S, filter)`: filter by theme and/or rarity. It never touches the last copy.
   - `craft(S, key)`: only for unowned cards, at 5× the sell price in Ink.
   - `forge(S, themeId, ri, keys, rand)`: exactly 5 duplicate copies of rarity `ri` from that
     theme, which may include several copies of one card. It returns one card of rarity `ri + 1`,
     picked at random from the missing cards of that rarity in that theme, or from all of them if
     none are missing. It refuses `ri = 4`.
3. **Stats.** Record shreds, crafts and forges in `stats` (optional new fields; old stats still
   load).
4. **Binder.**
   - **Card view:** Sell one / Shred one for duplicates, Craft for unowned cards (shown as a
     silhouette with its price in Ink).
   - **Bulk bar:** sell all or shred all duplicates, filtered by this theme / all themes and by
     rarity. The total value shows before the in-page confirmation.
   - **Forge:** pick a theme and rarity, choose 5 duplicates (defaulting to the most-owned
     ones), then a forging animation (a stamp press, or sparks under reduced motion) that reveals
     the new card through the normal card reveal.
5. **Pull summary hook.** Export `sellPackDupes(pulls)` and `shredPackDupes(pulls)` for Part 11.

## Tests
- Shred, craft and forge never leave a card at 0 copies when it was owned, and never create
  coins or Ink out of thin air.
- Shred then craft: there is no loop where crafting then shredding returns more than it cost.
  Crafting is only for unowned cards, so the craft-then-shred loop cannot happen.
- Forge input checks: wrong theme, wrong rarity, fewer than 5, a non-duplicate, or Legendary are
  all refused, and the state is unchanged.
- Forge prefers missing cards: seeded, with one missing card, it always returns that card.
- Spec invariant: forge output sell value is ≤ the sum of the inputs.

## Done when
See the "Done when" list in the [rules for every part](README.md#rules-for-every-part-8-to-15),
plus all of these:
- Forge, craft and bulk shred are checked by keyboard only.
- The binder still scrolls smoothly with 100 cards on a phone-sized screen.
