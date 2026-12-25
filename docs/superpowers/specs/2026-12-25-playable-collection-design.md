# CT Ripz 3: the playable collection

Extends [the CT Ripz 2 spec](2026-12-15-ct-ripz-2-design.md). Where the two disagree, this one wins.
Requested by the owner on 2026-12-25: research similar games, find the design flaws (Claude and Codex
separately), then implement. The owner asked for implementation directly; the choices below are the builder's
calls and open to correction.

## Why
Opening packs is the best part of the game. What surrounds it is thin: almost every system ends in "open another
pack", and once the binder is full nothing is left. Measured with `tests/sim/player.mjs` (10 minutes, 4 times a day):

| Week | Collection score gained | League place (of 21) |
|---|---|---|
| 1 | 3,694 | 1 |
| 2 | 592 | 1 |
| 3 | 2 | 21 |
| 4 | 0 | 21 |

## Flaws, and who found them
| # | Flaw | Lens | Solved well by | Found by |
|---|---|---|---|---|
| 1 | A finished collection is worth nothing: score, league and Ink all stop | competence; sources and sinks | Clash Royale (duplicates level a card), Marvel Snap (upgrades feed one track) | both |
| 2 | Cards have no use. No mode asks the player to think about what they own | MDA; autonomy | Balatro, Marvel Snap | both |
| 3 | Duplicates are only currency, so "sell all" is always right | meaningful choice | Clash Royale, merge games | both |
| 4 | The league table is one fixed range: trivial in week 1, impossible in week 3 | flow | divisions in Clash Royale and Duolingo | both |
| 5 | No target to chase: the theme is the only choice in a pack | goal gradient | Genshin's Epitomized Path, Pocket's pack points | Claude |
| 6 | Ready rewards are scattered, and the Home button leads to the wrong tab | feedback | Marvel Snap's single track | both |
| 7 | A new player meets a calendar and 6,600px of Home before a pack; Binder rewards sit under 11,000px of cards | cognitive load | Pokemon TCG Pocket | both |
| 8 | Wonder Pick offers no choice | autonomy | Pokemon TCG Pocket (choose whose pack) | Codex |

Bugs confirmed in code: a stale Upgrader list; a refresh loses a Wonder Pick; Wonder Pick moves "packs since last
Legendary"; Rip Battle misstates Hyper's guarantee; finished missions vanish at reset; x10 Skip does not skip;
failed saves are silent; two tabs overwrite each other.

## Goals and limits
- A player with all 800 cards still has a goal, a decision and a fair league.
- Fast collecting stays (owner decision). Pack prices, odds, sell prices, cards and the five tabs do not change.
- Never: real money, dishonest odds, a money loop, forced resets, expiring exclusives.

## Approaches
1. **Give owned cards a use (chosen).** Card stars plus a card game played with the binder. Uses what exists.
2. Prestige resets. Proven in idle games, but it takes a collector's collection away.
3. Slower collecting or more cards. Ruled out by the owner and the card rules.

## Design
### Stars (Binder)
Spare copies plus Ink raise an owned card to 1, 2 then 3 stars. Copies used: 1, 2, 3. Ink: 1, 2, 4 times the shred
value. Each star is worth the card's collection score again, so score, and the league, keep moving after 800 of 800.
Stars are permanent and the last copy is never used. A setting keeps back the copies a card still needs when selling
or shredding in bulk; it is off by default and shown beside the bulk buttons.

### Showdown (Arcade)
A solo score-chasing run played with owned cards, which are never lost or spent.
- Pick a captain theme. The deck is 40 owned cards, 14 from the captain's theme where possible. Needs 20 cards.
- Each round: a hand of 8, 2 plays of up to 5 cards, 2 swaps. Beat the target to clear the round.
- Score = card points x multiplier. Points come from rarity and stars; the multiplier from combos (themes work as
  suits, rarity as ranks) and shared categories. The exact score is shown before a play.
- After each round pick 1 of 3 boosts, which stack. Targets keep growing; there is no last round.
- Free and unlimited. A daily ladder pays once each for reaching set rounds. The week's best round adds league points.
- A run is saved after every action, so a refresh never loses or rerolls it.

### League divisions
Bronze, Silver, Gold, Platinum, Legend: fixed, published CPU ranges. Top 5 go up, bottom 5 go down. Points are
score gained (stars included), plus claimed missions, plus the week's best Showdown round.

### Chase card
Pick one Legendary. A Legendary pulled from its theme is that card half the time, and always if the last one from
that theme was not. Rarity odds do not move. Shown in the Store and in the odds panel.

### Finding things
- Home opens with **Next up**: the one best thing to do now, then short links, and Claim all.
- Tabs carry a count of what is ready. The Binder splits into Cards, Rewards and Forge.
- Theme buttons show the chance that a card there is new. Wonder Pick offers three packs to choose from.
- Finished but unclaimed missions pay out at reset.

## Testing
Pure rules with seeded tests; a bot plays Showdown to tune targets; the player simulation gains stars and reports
the all-800 day. All existing economy invariants stay green.
