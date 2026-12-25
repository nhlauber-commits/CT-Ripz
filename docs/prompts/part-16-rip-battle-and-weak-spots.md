# Part 16: rebuild Rip Battle, then fix the other weak spots

You are working in the CT Ripz repo. Your job is to turn Rip Battle from something the player watches into
something the player plays, then strengthen the other weak areas listed here, in order. The owner cares about two
things: **is it more fun, and does it look loud and alive.** Working code that plays flat is a failed result.

**Branch:** `ripz3/battle` from `main` once the CT Ripz 3 pull request (`ripz3/playable-collection`) is merged. If it
is not merged yet, branch from `ripz3/playable-collection`. Do not start from a `main` without Showdown in it.

Work through the phases without stopping for approval. Make the design calls yourself, write each one down in the
spec, and keep going. Stop only if a rule under "Never break these" would have to change.

## Read first
1. `CLAUDE.md`, `src/CLAUDE.md`, `tests/CLAUDE.md`
2. `docs/brief.md` (the look), then `docs/economy.md` (every number and why)
3. `docs/superpowers/specs/2026-12-25-playable-collection-design.md` (CT Ripz 3)
4. The [rules for every part](README.md#rules-for-every-part-8-to-15)
5. For Rip Battle: `src/components/RipBattle.jsx`, `src/state/arcade.js`, `src/state/arcadeApply.js`, and the battle
   parts of `src/state/game.js`, `tests/arcade.test.mjs` and `tests/balance.test.mjs`
6. As the model to copy: `src/state/showdown.js`, `src/components/Showdown.jsx` and the bot in `tests/sim/showdown.mjs`

## Never break these
- Play money only. No purchases, ads or cash-out.
- Rarity odds and sell prices in `R`, pack prices in `TIERS`, and every card name, theme and category stay as they are.
- `pack-rip.html` and `check.sh` are never edited. `.env` is never committed.
- Rip Battle returns **75% to 97%** of the price paid, for every tier, **even for the best player bot**. The Upgrader
  returns **exactly 85%**. Every reward outside packs pays a limited number of times.
- Fast collecting stays (owner decision). Do not slow down packs, coins or crafting.
- Honest by rule: shown odds are real, animations only show what is already decided, tells are never false, and CPU
  players always carry the `CpuTag`.
- A battle never costs the player a card. Cards ripped in a battle are always kept, win or lose.
- The save key stays `ctripz-v3`. New fields are optional, repaired on load, and old saves still load.
- Five tabs. No new currency, no forced reset, no expiring exclusives, no new libraries, no new image files.
- Keyboard and touch, visible focus, 44px targets on phones, 375px with no sideways scroll, reduced motion respected,
  no `alert`, `confirm` or `prompt`.

---

# Phase 1: Rip Battle (the main job, most of your effort)

## What is wrong today
The player picks a theme and a tier, pays, and watches. Nothing they do after paying changes the result, and since
every theme has the same rarity odds, the theme doesn't either. Measured over 100,000 seeded battles per tier:

| Tier | Win | Loss | Tie | Average win bonus | Price | Total return | Lead changes per battle |
|---|---|---|---|---|---|---|---|
| Single | 30.8% | 30.8% | **38.4%** | **17 coins** | 100 | 76.8% | 0.00 |
| Triple | 43.9% | 44.0% | 12.1% | 80 | 290 | 86.0% | 0.16 |
| Mega | 46.0% | 46.2% | 7.8% | 140 | 550 | 93.8% | 0.49 |
| Hyper | 48.4% | 48.5% | 3.1% | 160 | 1,100 | 95.2% | 0.88 |

So:
- **No decisions.** It is a pack opening with a second pack next to it.
- **No drama.** The lead almost never changes hands. One Legendary (1,500) settles it.
- **A dull most-common result.** A Single usually ties, and a tie pays nothing.
- **Winning feels small.** 17 coins on a 100-coin Single.
- **The rival is nobody.** A random name with no style, no record and no reason to want a rematch.
- **The collection doesn't matter.** Owned cards and stars play no part.
- **It leads nowhere.** Battles add no league points beyond the cards pulled and have no ladder of their own.

## What it should feel like
A fast, loud card duel against a rival with a personality. The player reads the rival, decides which card to commit,
and gets a reveal worth leaning in for. They should finish a loss thinking "I should have saved that Epic".

It must not feel like Showdown. Showdown is a solo puzzle about building the biggest score. Rip Battle is a **duel**:
short, tense, about timing and reading an opponent.

## The design to build: Clash
Treat the structure as settled. Treat the numbers as starting points for the bot to tune.

1. **Rip.** Choose theme and tier and pay the normal pack price. Both sides rip that pack at the real odds with no
   pity, as now. Keep this moment exciting: the player's own pull is still half the fun. Save the pulled cards to the
   player's binder at once.
2. **Build a hand of 7.** The ripped cards go in first and bench cards fill the rest.
   - Single, Triple and Mega give 1, 3 and 5 ripped cards, so 6, 4 and 2 come from the bench.
   - Hyper gives 10, so the player chooses 7 of the 10. Offer a one-tap "Pick for me".
   - The player's bench is drawn from cards they own. The rival's bench has **the same rarities**, so a big collection
     brings variety and stars, never an unfair wall of Legendaries. If a player owns too few cards, lend plain Commons
     labelled as loaned.
3. **Five clashes, first to three wins.** All five clash rules are drawn at the start and shown to both sides, so the
   player can plan. Each clash, both sides commit one card face down, then both flip.
4. **Clash rules.** Start with these and drop any that test badly. Each must be understood in one glance.
   - High card: the higher rarity wins
   - Low card: the lower rarity wins (makes Commons valuable)
   - Home turf: a card from the battle's theme beats any other, then higher rarity
   - Odd one out: the higher rarity wins, but a repeat of the category you last played loses
   - Star clash: more stars wins, then higher rarity
   - All in: high card, and it counts as two wins. Use it at most once per battle, never as the opener
5. **Ties are nearly gone.** Break a level clash by stars, then by which card was ripped in this battle, then by the
   clash rule's own stated tiebreak. A clash that is still level gives neither side a point. If the battle ends level,
   play one sudden-death clash with the last cards. Whole-battle ties should be under 2%.
6. **Read the rival.** The rival's hand is face up; only its choice is hidden. Before each clash show one **truthful**
   tell, for example two cards with "It's one of these". The rival commits **before** the player picks and the choice is
   saved, so it can never react to the player's card.
7. **Rivals with a style.** Build at least five, each with a name, a one-line style and a colour. Examples: Hothead
   (spends its best card early), Miser (saves everything for the end), Copycat (plays the rarity you just played),
   Gambler (unpredictable), Professor (plays the rule well). Show the style in plain words. Keep a win and loss record
   against each, and offer a rematch.
8. **A way out of the thinking.** Add "Play it for me" for the rest of a battle, using a sensible bot, for people who
   just want to rip. It must never be the better way to play.

## Prizes
- Replace "a share of the rival's total" with a **flat, shown coin prize per tier**, visible before paying. The player
  should never need arithmetic to know what a win is worth.
- Skill now raises the win rate, so set the prizes from the **best** bot. The rough ceiling is
  `(0.95 × price − average card value) ÷ best bot win rate`. Card value is about 71%, 74%, 82% and 88% of the price
  from Single to Hyper. At a 65% win rate that allows around 35, 90, 105 and 110 coins. Measure your own.
- Because the coin ceiling is low, make winning matter in other ways, each paid a limited number of times:
  - a **battle ladder** paid once per week, using coins, Ink and packs, in the style of `SHOW.ladder`
  - **league points** for the week's battle wins, capped so battles can't outrun collecting or Showdown
  - win streak badges and achievements, added to `ACHIEVEMENTS`
- Losing should still feel fair: say which clash decided it, and what the player pulled.

## Screen and feel
Use the `frontend-design` skill and follow the Hyperprint brief.
- Two sides that look like opponents: the player's colours against the rival's, with a torn or lightning seam between.
- The current clash rule is the loudest thing on screen. The other four sit in a strip, marked won, lost or to come.
- Cards slam in, the loser is knocked back, and the winner gets a stamp. All In gets its own bigger moment. Match point
  is announced. Reuse the existing sounds and haptics before adding any.
- The whole decision fits on one 375 × 812 screen: rule, score, rival's hand and tell, own hand, and commit button. Use
  the sticky dock pattern from Showdown.
- Pace: a battle takes 45 to 90 seconds at Normal and is clearly quicker at Fast. No wait over 1.5 seconds without a
  way to skip it.
- Reduced motion: same information and order, no slams.
- Screen readers get each clash result as one plain sentence. Focus never gets lost when buttons are replaced.

## Code
- Put the rules in a new pure file, `src/state/battle.js`. Everything random takes `rand`. Put every number in
  `src/data/economy.js`.
- Keep an unfinished battle in the save, repaired on load. A refresh must resume at the same clash with the same hands
  and the same committed rival card, and must never reroll, charge again or pay twice. Keep paying any `battleDue`
  still owed in an older save.
- Wire it through `src/state/game.js`, the only file that saves. Keep the dev helper `__ripz.battle('win' | 'loss')`
  working.
- Remove the old battle code once nothing uses it. Keep old stats and the `battle1` and `battle10` achievements.

## Prove it with a bot
Write `tests/sim/battle.mjs`, in the style of `tests/sim/showdown.mjs`, with four players: random, simple (always plays
the highest rarity), casual, and keen (uses the rules, the tell and the rival's style). Tune until all of these hold:

| Measure | Target |
|---|---|
| Random player's win rate | 30% to 42% |
| Simple player's win rate | 42% to 50% |
| Keen player's win rate | 58% to 68% |
| Whole-battle ties | under 2% |
| Battles that reach 2 to 2, or are won from behind | at least 45% |
| Coin return for the keen player, every tier | 75% to 97% |
| Win rate gap between 30 owned cards and all 800 cards with 3 stars | under 8 points |
| No single rival or clash rule moves the keen win rate by more than | 12 points |

If simple and keen come out nearly level, the decisions are fake. **Change the rules, not just the numbers.**

---

# Phase 2: Upgrader
Today it is one decision and a spin, and the stake list starts with the player's most valuable spares.
- Allow **1 to 3 spares** from one theme in one stake. The chance is `0.85 × total stake value ÷ target value`. Block
  any mix that would pass the 75% cap and say why, so the return stays exactly 85%.
- Mark spares a card still needs for its next star, and never pre-select them.
- Let the player start from the target ("I want this card"), list missing cards first, and suggest the stake.
- Make a near miss and a win feel different, but never show the needle anywhere except where it really landed.
- Test the return for one, two and three-card stakes.

# Phase 3: missions
Too many of the 13 missions are chores that overlap: open packs, open cards, sell, sell or shred, shred.
- Grow the pool to at least 24 and sort it into three groups: **Opening**, **Collection** and **Arcade**. Draw one daily
  mission from each group. Before the Arcade opens, fill its place from the others.
- Add **one free daily reroll**. It can't return the same mission, or swap one already finished.
- Prefer missions that ask for a choice: "Open packs from 3 themes", "Win a clash with a Common", "Clear a Showdown
  round with 3 cards or fewer", "Star up a card from your weakest theme".
- Never give a mission the player can't do: nothing about missing cards once a collection is complete.
- Change "Win a Rip Battle" missions to playing battles or winning clashes, so luck doesn't block a reward.
- Keep the total daily and weekly reward value within 10% of today's. Keep existing mission ids so saves still work.

# Phase 4: Binder and long pages
At 375px wide the Binder card list is about 11,400px tall, Achievements 7,100px and Home over 5,000px.
- Bring a full theme's card list **under 6,000px** and Achievements **under 3,500px**. Try three cards per row on phones
  and grouping by category with sections that fold. Keep names readable and targets at least 44px.
- Bring Home under 4,000px without hiding anything that is ready to claim.
- Add search by card name across all themes.
- Add favourites. A favourite is never included in bulk sell, shred, forge or Upgrader suggestions.
- Let the player choose the cards in the Home showcase, up to nine. Check what Home shows today and build on it.

# Phase 5: loose ends
1. **Clock trick (A11).** Setting the clock back and forward again pays the same free Triple twice. Look at
   `accrueFree` in `src/state/economy.js`, and check whether free coins and Wonder Pick charges do the same. The same
   stretch of time must pay once. A player whose clock was wrong for a while must never be locked out for long. Say how
   you balanced the two, and test both cases.
2. **Stars against crafting.** Both use Ink, and spending it all on stars early pushes the first full theme from day 2
   or 3 to around day 20. A note in the Binder says so, but it was never checked on screen. Check it, and make "Star up
   all" leave enough Ink for the cheapest missing card unless the player chooses otherwise.
3. **Showdown.** Difficulty was only tuned with bots. Play at least five full runs yourself. Look for boosts nobody
   would pick, boosts that always win, and rounds that feel hopeless. Fix what you find and rerun the bot.
4. **QA fixes.** 25 of 26 were changed in code, but not all were tested again on screen. Read them with
   `git show origin/qa/astra-2026-12-18:qa/astra-2026-12-18.md`, repeat each one's steps, and list pass or fail.
5. **Stale docs.** `CLAUDE.md` still introduces the game as "CT Ripz 2". Correct it.

Real photos for the other six themes are a separate job. Don't start it here.

---

# How to work
- Before Phase 1, write a short spec, `docs/superpowers/specs/<today's date>-rip-battle-design.md`: the rules as built, what you
  rejected and why, and any change from this prompt.
- **Rules and bot first, screen second.** Don't build the screen until the bot meets the table above.
- Finish and check one phase before starting the next. Commit each phase separately in small, plain commits. If time
  runs short, a finished Phase 1 is worth more than five half-done phases.
- Write a test with every rule and every bug fix. Run test files in parallel and keep each simulation to about a minute.
- After Phase 1, play ten battles yourself and answer honestly: did your choices change the result? Did you want
  another? If not, change the design before moving on.
- Leave files you did not create alone (`.claude/launch.json`, `.codex/`, `AGENTS.md`).
- Do not push or open a pull request unless the owner asks.

# Done when
- Every target in the bot table is met, with the real numbers in `docs/economy.md`.
- `npm run build` and `npm test` pass, and `npm run check` ends with `CHECK OK`.
- You have looked at every changed screen at 375px and at desktop width, with: a new save, a save at level 6, and a
  save with all 800 cards. No console errors, sideways scroll or small targets.
- You have refreshed at each stage of a battle and seen it resume correctly, with coins charged and paid once.
- You have used the changed screens with only the keyboard, and with reduced motion on.
- `CLAUDE.md`, `src/CLAUDE.md`, `tests/CLAUDE.md`, `docs/economy.md` and the spec match what was built.

Finish with a short report in plain words: what changed, a before and after table for Rip Battle, what you decided and
why, what you could not check, and what is still weak.
