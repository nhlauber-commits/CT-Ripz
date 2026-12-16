# Part 11: Opening 2.0

Read the [CT Ripz 2 spec](../superpowers/specs/2026-12-15-ct-ripz-2-design.md), section 5.3, and
`docs/brief.md` ("Motion"). [Part 7](part-7-pack-animations.md) has more detail on the tear,
deal and Legendary moment; use it where the spec does not say otherwise.
Follow the [rules for every part](README.md#rules-for-every-part-8-to-15).

**Branch:** `ripz2/opening` from `main`, after Part 10 is merged.

This is the part players feel most. Use the `frontend-design` skill and spend the effort here.

## Build
Start from the current `OpeningOverlay` (shake, then flip). Split it into smaller components if it
grows, one per file. Every result is decided by `openPack` before any animation starts.

1. **Drop and tear.**
   - The pack drops in with a bounce.
   - The player drags or swipes across the top, or presses Enter, Space or "Tear open".
   - The wrapper rips along a jagged line and the top flies off.
2. **Honest tell.**
   - The tear line's colour is the best card's rarity colour 60% of the time (Rare or better
     only), and neutral otherwise.
   - Decide this with `rand` inside the pull result, so it is testable.
   - It never shows a higher rarity than the truth.
3. **Deal and rim upgrades.**
   - Cards deal face down. A Mega or Hyper pack's guaranteed card is dealt last.
   - Before a Rare or better flips, its rim steps up one rarity at a time with a shiver, ending at
     its true rarity.
   - Each card flips on tap or key press. "Reveal all" and "Skip" are always there.
4. **Epic moment:** rim and foil sweep, with `sting3`.
5. **Legendary walkout.**
   - The stage dims, the theme colours flash, then the category label, then the theme name.
   - Then the flip, with turning rays, a foil sweep and a short shake. A plaque shows
     "LEGENDARY" and the card name.
   - `sting4`, and a vibrate pattern if haptics are on.
   - About 2.5 seconds in Normal and half that in Fast, and skippable.
   - A first-time Legendary also gets a "NEW TO THE BINDER" stamp.
6. **Pull summary**, after every pack:
   - the cards, best first, with "New" stamps;
   - theme collection bars ticking up;
   - pity meters;
   - one-tap "Sell dupes +N" and "Shred dupes +N Ink" (from Part 10);
   - "Open another" and "Done".
   - Leave a slot for XP. Part 12 fills it.
7. **Open ×10.**
   - On the Store, for any tier, shown only when the player can afford 10.
   - It opens 10 packs one after another, then goes to a combined summary: best pulls first, the
     totals, and a Legendary walkout for each Legendary, one after another, skippable.
8. **Reel** (when the setting is on, Single packs only, never under reduced motion).
   - A horizontal strip of about 40 cards from the theme, with filler rolled at the real odds,
     decelerating onto the result.
   - Filler beside the landing spot is not chosen in any special way.
   - It ends on the normal reveal and summary.
9. **Sound and haptics.** `tear`, `flip`, `sting0` to `sting4`, and `vibrate` on Rare and above,
   following the settings.
10. **Reduced motion and speed.**
    - Reduced motion: no shake, rotation, particles or reel. Cards fade in face up, and plaques
      and stamps still appear.
    - Fast reveal speed halves every duration.

Performance: animate only `transform` and `opacity`. Use one particle canvas or a few sprites.
Pause the background scene while the overlay is open.

## Tests
- The tell never shows a rarity above the best card. Over a seeded run, it shows the true colour
  in 60% ± 2% of Rare-or-better packs, and is always neutral below Rare.
- Deal order: the guaranteed card is last in Mega and Hyper.
- Reel: the landing card is always the rolled card.

## Done when
See the "Done when" list in the [rules for every part](README.md#rules-for-every-part-8-to-15),
plus all of these:
- A short recording or a screenshot sequence of each tier, a forced Epic, a forced Legendary
  (dev-only switch), Open ×10 and the reel, at 375px and desktop.
- One more run of the same with reduced motion on.
- Frame rate checked with the browser's performance panel on a throttled CPU (4×). Say what you
  saw.
