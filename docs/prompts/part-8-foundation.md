# Part 8: foundation for CT Ripz 2 (economy file, new save, five tabs, settings, sound)

Read first, in order:
1. `CLAUDE.md`, `src/CLAUDE.md` and `tests/CLAUDE.md`.
2. [The CT Ripz 2 spec](../superpowers/specs/2026-12-15-ct-ripz-2-design.md), all of it. This part
   builds sections 5.1, 5.2 (tiers and coins only), 5.6 (tabs and settings shell) and 5.8.
3. `docs/brief.md`, for every screen you touch.

Follow the [rules for every part](README.md#rules-for-every-part-8-to-15).

**Branch:** `ripz2/foundation` from `main`.

**Goal:** the groundwork the later parts build on. The game plays as today, except for:
- the new pack prices and the Hyper tier;
- the new free-coin rate;
- the new save key;
- five tabs;
- a Settings sheet;
- a mute button.

## Build

1. **`src/data/economy.js`.** Create it with:
   - `TIERS`: Single, Triple, Mega and Hyper with the spec's cards, costs, guarantees (`min`) and
     unlock level (`lvl`, with Hyper at 5);
   - `START` 1000, `PAY` 250, `WAIT` 300000, `CAP` 2500.

   Leave `src/data/game.js` and `tests/game-data.test.mjs` exactly as they are. Point every
   import of `TIERS`, `START`, `PAY`, `WAIT` and `CAP` in `src/` at `economy.js`.
2. **Seeded random.** Add `src/state/rand.js` with a small seeded generator (for example
   mulberry32) for tests. Game code takes `rand = Math.random` as a parameter where it rolls.
3. **Save (spec 5.1).**
   - Use the new key `ctripz-v3`, with a one-time copy from `packrip-v2`. Never write to
     `packrip-v2`.
   - Fill in missing fields with their defaults, including `freePacks: []`.
   - A copied save gets `migratedFrom: 'packrip-v2'` and `backfilled: false`. Part 12 uses these
     to run the one-time backfill in spec 5.1.
   - Free coins build up while the game is closed (`floor(elapsed / WAIT)` payments, stopping at
     `CAP`). They can never go past `CAP` from the timer.
   - Put the pure load and migrate logic in `src/state/save.js` so Node can test it.
4. **Hyper tier.**
   - Add the tier to the Store.
   - Lock it until level 5. There is no XP yet (Part 12), so add `S.xp = 0` and a `level()`
     helper that Part 12 will fill in. For now the lock shows "Unlocks at level 5".
   - Add `'hyper'` to `TIER_IDS` in `stats.js` (old stats load with `hyper: 0`).
   - Add Hyper to `Pack.jsx`, which chooses which Legendary a pack shows.
5. **Five tabs.**
   - The tabs are Home, Store, Binder (Inventory renamed: keep the `inventory` id if that is
     easier, but show "Binder"), Arcade and Stats.
   - Arcade shows a locked Hyperprint poster ("Unlocks at level 3") for now.
   - At 767px wide and below, the tabs are a fixed bottom bar: safe-area padding, 56px tall
     targets, and the current tab clearly marked.
   - Arrow-key tab behaviour stays as today.
6. **Settings sheet**, opened from the top bar.
   - Settings: sound on/off, haptics on/off, reveal speed (Normal or Fast), reel on/off (used in
     Part 11), and "Start over" moved here with its in-page confirmation.
   - Saved in `S.settings`.
   - It uses the existing `<dialog>` pattern, so focus is trapped and Escape closes it.
7. **Sound module** (`src/audio/sound.js`).
   - Uses the Web Audio API with no audio files. Export `play(name)` for `tap`, `coin`, `tear`,
     `flip`, and `sting0` to `sting4` (one per rarity).
   - Nothing plays before the first user gesture, and nothing plays when muted.
   - Add a mute toggle in the top bar (an icon button with an `aria-pressed` state and a 44px
     target).
   - Wire `tap` to the main buttons, `flip` to card flips, `sting{ri}` to each revealed card, and
     `coin` to selling.
8. **Docs.** Update `CLAUDE.md`, `docs/brief.md` ("Do not change") and `src/CLAUDE.md` so they
   describe the CT Ripz 2 rules:
   - The economy now lives in `economy.js` and may be tuned within the spec's invariants.
   - `pack-rip.html` is frozen "Classic" and no longer the source of truth for the economy. It
     still is for cards and art.
   - The new save key.
   - Five tabs.
   - Play money only.

## Tests (`npm test`)
- Migration:
  - a `packrip-v2` fixture copies its coins, owned cards, opened count, recent pulls and stats;
  - the `packrip-v2` key is not written;
  - a second load does not copy again;
  - a broken save falls back to a fresh one.
- Offline coins stop at `CAP`, and a balance already above `CAP` is not reduced.
- `tests/economy.test.mjs`, a seeded simulation of 200,000 packs per tier without pity: each
  tier's return is under 100%.
- The import rule from spec 5.8.

## Done when
See the "Done when" list in the [rules for every part](README.md#rules-for-every-part-8-to-15),
plus all of these:
- A player with an old save opens the new app and keeps every card and coin.
- Classic (`/pack-rip.html`) still runs on its own save.
- The bottom bar works at 375px.
