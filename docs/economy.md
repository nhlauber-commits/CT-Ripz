# CT Ripz 2 economy

Every number lives in `src/data/economy.js`; this page says what each is, why, and which test holds it.
The design authority is [the spec](superpowers/specs/2026-12-15-ct-ripz-2-design.md), section 5.2.
`R` (odds 55 / 25 / 12 / 6 / 2, sell 10 / 30 / 90 / 300 / 1500) is fixed in `src/data/game.js` and never changes.

## The invariants (tests that must stay green)
| Invariant | Test |
|---|---|
| Every tier returns 75% to 95% of its cost in sell value (pity included), rising with pack size; none reaches 100% without pity | `economy.test.mjs` |
| 30 to 45 cards per Legendary; never 90 without one, never 30 without an Epic or better | `economy.test.mjs` |
| Rip Battle returns 75% to 97% per tier (cards plus bonus over the price) | `arcade.test.mjs` |
| Upgrader returns exactly 85% of the stake (no pairing reaches the 75% cap) | `arcade.test.mjs`, `balance.test.mjs` |
| Forge never raises sell value (Epic to Legendary is equal, 5 x 300 = 1500); shred then craft always loses Ink | `dupes.test.mjs` |
| Every reward outside packs pays a limited number of times (free Triple, stash, missions, streak, levels, badges, league, Wonder Pick, battle bonus) | `balance.test.mjs` |
| Selling everything back never pays for the packs (first-week player: sales below spend) | `balance.test.mjs` |

## Packs (`TIERS`)
| Tier | Cards | Cost | Guarantee | Unlock | Return (pity, 200,000 packs) |
|---|---|---|---|---|---|
| Single | 1 | 100 | none | start | 80.5% |
| Triple | 3 | 290 | none | start | 83.2% |
| Mega | 5 | 550 | Rare+ | start | 86.0% |
| Hyper | 10 | 1100 | Epic+ | level 5 | 89.6% |

Why: the old prices were a money loop (a Mega at 425 returned about 106%). These sit inside the band with room
on both sides, and bigger packs are better value so saving up is rewarded.

## Coins and timers
- `START` 1000: a Mega and change on day one, plus one free Triple ready.
- `PAY` 250 every `WAIT` 5 minutes, only below `CAP` 2500 (also while closed). The cap is what makes a visit
  start with "something to spend" without letting idle time pile up.
- `FREE`: one free Triple every 6 hours, stacking to 2.
- `WONDER`: one charge every 3 hours, stacking to 2; a free card from a CPU player's Mega, never coins.

## Pity, Hot Drop, Ink, Forge
- `PITY` 30 (Epic+) and 90 (Legendary), counted in cards across themes and tiers. With them the average is
  31 to 40 cards per Legendary, inside the 30 to 45 target.
- `HOT.share` 0.5: a Legendary from the Hot Drop theme is the featured card half the time. Rarity odds do not move.
- `INK`: 1 per card opened; shred pays half the sell price, crafting costs 5 times it, and only unowned cards
  can be crafted, so Ink cannot loop.
- `FORGE.n` 5: five spares become one card a rarity up, preferring cards you are missing.

## Rewards (each pays once, or once per day or week)
- Levels: `XP.perRarity` 1 / 2 / 5 / 15 / 50, level n needs `100 x n` more XP; every level pays 200 coins,
  every 5th a free Mega. Arcade opens at level 3, Hyper at 5.
- Streak (one claim per local day): 200 coins, 50 Ink, Single, 400 coins, 100 Ink, Triple, Mega.
- Missions: 3 daily (reset at local midnight) and 3 weekly (Monday 00:00), see `MISSIONS`.
- Milestones per theme at 25 / 50 / 75 / 100 cards; category sets pay the sum of their cards' sell prices;
  rarity badges 500 / 1,000 / 2,500 / 5,000 / 10,000 coins (owner-approved overshoot: they pay once).
- League: 1st a Mega, 2nd a Triple, 3rd 500 coins, once per finished week.
- Rip Battle bonus (`BATTLE_BONUS`): Single 1.0, Triple 1.0, Mega 0.6, Hyper 0.25 of the rival's total.

## Part 15 first-week simulation (`tests/sim/player.mjs`)
A seeded player opens the game 4 times a day (08:00, 12:30, 17:30, 21:00) for 10 minutes, claims everything,
does the cheap mission chores, crafts toward its best theme, sells every other spare and buys the biggest pack
it can afford. One opening takes 10 s plus 2 s a card (a player who skips ahead). Three ways to pick a theme:
`hot` (buys in the day's Hot Drop theme), `spread` (themes in turn), `focus` (one theme). Seeds 1 to 3, 28 days:

| Player | Level 5 | First Legendary | 50% of a theme | 100% of a theme | All 800 cards |
|---|---|---|---|---|---|
| hot | day 1 to 2 | day 1 | day 1 | day 2 to 3 | by the end of week 2 |
| spread | day 2 to 3 | day 1 | day 2 | day 7 to 9 | by the end of week 2 |
| focus | day 1 | day 1 | day 1 | day 1 to 2 | (one theme only) |

Targets from the Part 15 brief: about 2 days to level 5 (met), a first Legendary on day 1 (met), and 100% of a
theme in 2 to 4 weeks (not met: 1 to 9 days). **Owner decision (2026-12-16): keep it fast.** Fast collecting suits
the game; the Arcade and the league carry play after a theme is complete. The 2 to 4 week target is dropped.

Why it is fast, and why `economy.js` alone cannot fix it inside the invariants: with returns of 80% to 90% and
one-tap sell-back, every coin buys about 7 to 10 coins' worth of packs before it is gone, so this player is
limited by how fast it can open packs, not by coins (it ends most visits with coins left). Raising every price to
the low end of the band (about 77% to 82% returns) moved 100% of a theme by only a day or two in the simulation.
Reaching 2 to 4 weeks would need income cut to a fraction of today's (free coins and rewards together), or
returns below the 75% floor, or less sell-back. The owner chose to keep today's numbers.

Income for this player: about 13,000 coins per hour of play from free coins and rewards over 28 days (offline
build-up included), about 26,000 in the first week while one-off rewards land; about 105 packs per hour.

## CT Ripz 3: stars, chase card, Showdown, divisions
Design: [the CT Ripz 3 spec](superpowers/specs/2026-12-25-playable-collection-design.md). None of this moves `R`, the pack odds or the returns.
- `STARS`: up to 3 per card, for 1, 2 then 3 spare copies plus Ink (1, 2 then 4 times the card's shred value). Each star adds the
  card's score again and 20% to its Showdown points. The last copy is never used. Stars use the same Ink as crafting.
- `CHASE.share` 0.5: the chosen Legendary is half of its theme's Legendaries, and certain after a miss. Rarity odds stay the same.
- `SHOW`: Showdown targets are `base` 160 times `growth` 1.72 per round (160, 280, 470 ...). The ladder pays once a day.
  Bot results (`node tests/sim/showdown.mjs`): a first-time player with 30 cards clears round 1 about 7 times in 10;
  a casual one reaches about round 6; 800 cards with 3 stars about round 9.
- `DIVISIONS`: Bronze to Legend with fixed, published CPU ranges. The top 5 of 21 move up, the bottom 5 move down. Weekly pay 0 / 200 / 400 / 700 / 1000.
- `POINTS`: league points are score gained plus 10 per claimed mission and 20 per round of the week's best Showdown.
- `WONDER.offers` 3: the player picks which CPU pack to play for; the card is still an even 1 in 5.

Why: with every card owned, the simulated player's weekly league gain fell to 0 by week 4 and it finished last. With stars it
still gains about 300 to 600 a week in week 8 (Showdown not counted) and moves between Silver and Gold
(`play({ stars: true })`, held by `balance.test.mjs`).
