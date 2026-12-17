# Part 14: simulated social (live feed and weekly league)

Read the [CT Ripz 2 spec](../superpowers/specs/2026-12-15-ct-ripz-2-design.md), section 5.7.
Follow the [rules for every part](README.md#rules-for-every-part-8-to-15).

**Branch:** `ripz2/social` from `main`, after Part 13 is merged.

## Build
Put everything simulated behind `src/state/social.js`, with functions shaped like the calls a
server would answer: `feed(since)`, `league(week)` and `claimLeague(week)`. They are synchronous
for now but return plain data, so they could become `fetch` calls later.

1. **CPU handles.**
   - A list of made-up handles in `src/data/economy.js` (or a `social` data file), at least 60.
   - No real people's names, no slurs, nothing sexual.
   - Each CPU always shows with a "CPU" tag.
2. **Live feed.**
   - The `Ticker` keeps its current phrases and mixes in CPU pulls of Epic and above, plus the
     player's own Epic+ pulls marked "You".
   - CPU pulls are rolled with the real odds from a seeded stream tied to the clock, so they look
     continuous across reloads.
   - The ticker stays `aria-hidden`. Add a small "Recent big pulls" list on Home that screen
     readers can reach.
3. **Weekly league.**
   - 20 CPU players plus the player, ranked by collection score gained since the local Monday
     00:00 reset (store the player's score at the week's start).
   - CPU weekly gains follow a seeded curve per CPU per week that rises through the week and is
     spread so the player can realistically finish anywhere from 1st to 21st.
   - The table goes in Stats. A "you are #N" sticker goes on Home.
   - At reset, 1st gets a free Mega, 2nd a free Triple and 3rd 500 coins, claimed on the next visit
     through a results screen.
4. Achievements for league finishes (extend Part 12's list).

## Tests
- `league()` is the same for the same week and seed. The ranking is sorted. The reset happens
  exactly at local Monday 00:00. The reward is claimed once.
- Over 1,000 simulated weeks with a typical player (a fixed seeded play pattern), the player
  finishes 1st in 5% to 30% of weeks.
- The feed only ever shows Epic and above. Its rarity shares, Epic vs Legendary, match the real
  odds of 6 : 2 within ±3%.

## Done when
See the "Done when" list in the [rules for every part](README.md#rules-for-every-part-8-to-15),
plus this:
- A league week checked across a simulated reset (dev-only clock offset).
