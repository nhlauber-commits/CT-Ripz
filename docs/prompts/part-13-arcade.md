# Part 13: Arcade (Wonder Pick, Upgrader, Rip Battle)

Read the [CT Ripz 2 spec](../superpowers/specs/2026-12-15-ct-ripz-2-design.md), sections 5.5 and
5.7 (CPU labels).
Follow the [rules for every part](README.md#rules-for-every-part-8-to-15).

**Branch:** `ripz2/arcade` from `main`, after Part 12 is merged.

## Build
Put pure rules in `src/state/arcade.js` and numbers in `src/data/economy.js`. The Arcade tab
replaces Part 8's locked poster once the player reaches level 3. Each game is its own panel on
the tab, with its own Hyperprint look: a different sticker colour and texture for each.

1. **Wonder Pick.**
   - One charge every 3 hours, up to 2 (`S.wonder`), building up while the game is closed.
   - A CPU player's 5-card pack (a random theme, `rollPack` with no pity, a made-up handle, a
     clear "CPU" tag) shows face up for 2 seconds (skippable), then the cards flip and shuffle.
   - The player picks one. It is added like a pulled card, counts in stats and XP, and the other 4
     are then revealed.
   - The pick is uniform. Decide it at pick time with `rand`, never by watching the shuffle.
2. **Upgrader.**
   - Choose a duplicate to stake, then a target card of a higher rarity in the same theme.
   - Show the chance big (0.85 × stake sell ÷ target sell, capped at 75%) before an in-page
     confirmation.
   - A dial spins and lands in the win or loss zone, which is sized to the shown chance.
   - Win: gain the target, lose the stake. Loss: lose the stake.
   - Under reduced motion the result shows directly.
3. **Rip Battle.**
   - Pick a theme and tier (Hyper only if unlocked). Pay the pack price.
   - A CPU rival with a handle and a "CPU" tag. The two packs are revealed side by side, card by
     card, with running totals.
   - Neither pack uses or advances pity.
   - A strictly higher total wins `BATTLE_BONUS[tier] × rival total` coins. The player keeps
     their own cards. Ties and losses get no bonus.
   - Big win and loss banners.
4. Fire the mission events `wonderPicked` and `battleWon`, and record arcade stats (optional
   fields).

## Tests
- Upgrader: the chance formula is right; a seeded win rate matches the shown chance within ±1%;
  the stake must be a duplicate; the target must be of higher rarity in the same theme.
- Rip Battle: tune `BATTLE_BONUS` until every tier returns 75% to 97% over 200,000 seeded battles
  (spec 5.2). Record the final values in the spec. Neither pack touches `S.pity`.
- Wonder Pick: each of the 5 slots is picked 20% ± 1% over a seeded run, and charges stop at 2.

## Done when
See the "Done when" list in the [rules for every part](README.md#rules-for-every-part-8-to-15),
plus all of these:
- All three games played to a win and to a loss (a forced, dev-only seed) at 375px and desktop.
- Every CPU player is visibly labelled "CPU".
