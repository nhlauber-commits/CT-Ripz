# Part 15: balance, polish and review pass

Read the [CT Ripz 2 spec](../superpowers/specs/2026-12-15-ct-ripz-2-design.md) and
`docs/brief.md`.
Follow the [rules for every part](README.md#rules-for-every-part-8-to-15).

**Branch:** `ripz2/polish` from `main`, after Part 14 is merged.

## Do
1. **Economy pass.**
   - Run every simulation test and a "first week" simulation: a seeded player who opens the game
     4 times a day, claims everything and spends coins on the best-value pack.
   - Report how many days until: level 5, the first Legendary, 50% of one theme, and 100% of one
     theme.
   - Target about 2 days to level 5, a first Legendary on day 1, and 100% of a theme in 2–4 weeks.
     Tune only `src/data/economy.js`.
   - Every spec invariant must still pass. Record the final numbers in the spec.
2. **Design review.**
   - Run the Design plugin's critique and accessibility review, if installed, on every tab, the
     opening overlay, the Arcade games and Settings. Otherwise review against `docs/brief.md`
     yourself.
   - Fix anything plain, flat, quiet or repeated: the brief's "A plain screen is a failed
     screen". Fix contrast below 4.5 : 1, targets under 44px, and missing focus states.
3. **Code review.**
   - Run `/code-review` on the full diff from Part 8 to now.
   - Fix real bugs, especially save migration, date boundaries and anything that could create
     coins.
4. **Performance.** Check the 375px phone profile with a throttled CPU. The background scene
   pauses behind dialogs, and the binder with 100 cards scrolls smoothly.
5. **Docs.**
   - Update the spec's numbers.
   - Update `CLAUDE.md` and `docs/brief.md` so they describe the finished game.
   - Write a short `docs/economy.md`: every number, why it is that number, and the invariants.

## Done when
See the "Done when" list in the [rules for every part](README.md#rules-for-every-part-8-to-15),
plus all of these:
- The first-week report is in the PR.
- The design and code review findings, with what was fixed or not and why.
- Screenshots of every screen at 375px and desktop.
