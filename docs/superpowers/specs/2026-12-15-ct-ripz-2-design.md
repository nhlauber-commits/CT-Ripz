# CT Ripz 2: design spec

Approved by the owner on 2026-12-15. Built in numbered parts (Part 8 to Part 15,
[`docs/prompts/`](../../prompts/README.md)). Where this spec and an older doc disagree, this spec wins
until Part 8 updates `CLAUDE.md` and `docs/brief.md` to match it.

## 1. Intent

CT Ripz is a play-money card-pack opening game. It already has the core: 8 themes of 100 cards,
packs, a flip reveal, a binder, selling duplicates and a Stats tab. It has no reason to come back
tomorrow and little to do besides "buy, flip, sell". Coins are near-meaningless (1000 free every
minute).

CT Ripz 2 makes it a full pack-rip game. It takes the best-loved mechanics of today's pack-rip and
gacha apps and puts them on the same cards. Those apps and what each lends:

| App | What it lends |
|---|---|
| Pokémon TCG Pocket | free packs on a timer, missions, a pity currency, Wonder Pick |
| Hearthstone | rarity glow before the flip, duplicates turned into crafting dust |
| FC Ultimate Team | hidden tells and the walkout reveal |
| Courtyard and Phygitals | an instant sell-back after the rip |
| CS case sites | the reel, battles, the upgrader, free daily cases |
| Topps BUNT | set rewards, a collection score, fusion |

The look stays "Hyperprint" ([`docs/brief.md`](../../brief.md)): loud, textured and stimulating.

**Success:**
- A player opening the app always has something to do: a free pack, a mission, a pity meter
  close to full, or a set two cards from done.
- Every reveal has build-up.
- The economy has no money loop.

## 2. Goals, non-goals, anti-goals

**Goals**
- A tuned economy, with pity, a fourth pack tier and a daily Hot Drop.
- Duplicates that matter: sell, shred into Ink to craft, or forge upward.
- Opening 2.0: honest tells, rim upgrades, a Legendary walkout, sound, haptics, Open ×10, a pull
  summary and a reel.
- Progression: XP and levels, missions, a login streak, achievements, collection milestones and
  category sets.
- An Arcade tab: Wonder Pick, Upgrader and Rip Battle.
- Simulated social: a live pulls feed and a weekly league of CPU players.
- Code shaped so a real server could replace the simulated parts later.

**Non-goals (not now)**
- Real accounts, a backend, real trading or real multiplayer.
- New cards, themes or card art. Art keeps moving to photos on its own track (`docs/images.md`).

**Anti-goals (a failure even if it works)**
- **Real money of any kind.** That includes purchases, ads, cash-out, coin sales and "pay to
  skip". Play money only.
- **A changed card.** Any card's name, theme, category key, category label or rarity changing.
- **Dishonest odds.** Odds that differ from what is shown, or animations that suggest a result
  `roll` did not produce. That includes near-miss rigging, tells that point higher than the truth,
  and reel filler chosen to look close.
- **Bots passed off as people.** CPU players are always labelled as CPU.
- **A money loop.** Any repeatable loop that turns coins into more coins on average.
- **A quiet, flat or plain screen.** See the brief.
- **Lost progress.** An existing player losing cards or coins in the move to the new save.

## 3. Constraints (unchanged from today)

- **Cards:** 8 themes × 100 cards, split 40 / 28 / 18 / 10 / 4. Every name, theme, category key
  and label stays exactly as in `T`.
- **Rarity odds and sell prices in `R`:** unchanged. The weights are 55 / 25 / 12 / 6 / 2 and the
  sell prices are 10 / 30 / 90 / 300 / 1500.
- **Theme rules:** Animals uses real animal photos. Islam has no depictions of people.
- **Look:**
  - Hyperprint, with every colour from CSS tokens.
  - Fonts: Dela Gothic One, Anton and Bricolage Grotesque.
  - No `alert`, `confirm` or `prompt`.
  - Keyboard and touch on every control, a visible focus state, and 44px targets on phones.
  - 375px wide with no horizontal scroll.
  - Respects `prefers-reduced-motion`.
- **Libraries:** no new ones. `gsap` and `motion` are already installed and may be used. CSS and
  small JS come first.
- **`pack-rip.html`:** stays in the repo, frozen, as "Classic". It is not edited, and
  `npm run check` still passes.
- **Process:** small commits on a branch per part. CI (check, test, build) must be green.

## 4. Approaches considered (for how it gets built)

1. **Numbered parts, each a branch and PR, all pointing to this spec. (Chosen.)** This matches how
   Parts 1–7 were built. Each step is reviewable, and a mistake cannot spread across the whole
   game.
2. **One large prompt.** Quicker to hand over, but it ends in one huge PR. The session would also
   run very long, and an early mistake would carry through everything built after it.
3. **Spec only, the builder plans.** Flexible, but less control over the order and over the
   never-break rules.

The builder is a Claude Code session in this repo, with the `frontend-design` skill for every
screen. The Design plugin's critique and accessibility review run at the end of each part, where
installed.

## 5. The design

All tunable numbers live in **one file, `src/data/economy.js`**. Components never hold a number
from this section.

### 5.1 Save

- **Key:** a new localStorage key, `ctripz-v3`.
- **First load:** if there is no `ctripz-v3` save but a `packrip-v2` save exists, the game copies
  it across. That covers `coins`, `owned`, `opened`, `recent` and `stats`, and the new fields get
  their defaults. The `packrip-v2` save is left untouched, so Classic keeps working and cannot
  touch the new economy.
- **Backfill for copied saves (once, at migration).** A player who already owns many cards should
  not start at level 1 with everything locked. Nor should they get thousands of coins in
  back-dated rewards.
  - **XP:** set from every copy they own, using the normal XP per rarity. Levels reached this way
    unlock the Arcade and Hyper, but their level rewards are **not** paid.
  - **Already met:** every theme milestone, category set and achievement already met is marked
    as claimed in `claimed`, and not paid.
  - **Welcome-back bundle:** instead, the player gets one bundle of 1,000 coins and one free Mega,
    shown on first load.
- **Reward packs.** Free packs from levels, the streak, milestones, missions and the league go
  into one stash, `freePacks: [{ tier, from }]`, of mixed tiers. Each is opened when the player
  chooses, and the player picks the theme. The timed free Triple is kept separately in
  `free: { n, last }`.
- **Shape:** `{ v: 3, coins, owned, opened, recent, stats, last, ink, xp, pity, free, freePacks,
  streak, missions, achievements, claimed, wonder, league, settings, migratedFrom, backfilled }`. Each new field is
  optional, and loading fills in any that are missing. "Start over" clears `ctripz-v3` only.
- **Size:** the save stays small (logs capped, as in `stats.js`). Wrap every read and write in
  try/catch.

### 5.2 Economy (`src/data/economy.js`)

**Pack tiers** (`TIERS`):

| Tier | Cards | Cost | Guarantee | Unlocks | Simulated return |
|---|---|---|---|---|---|
| Single | 1 | 100 | none | start | 80.5% |
| Triple | 3 | 290 | none | start | 83.2% |
| Mega | 5 | 550 | one Rare or better | start | 86.0% |
| Hyper | 10 | 1100 | one Epic or better | level 5 | 89.6% |

"Return" is the average sell value of the cards divided by the cost, pity included. Bigger packs
are better value, and none returns 100% or more. The old prices are a money loop: a Mega at
425 already returns about 106%, and about 112% with pity.

**Pity: the "Hype meter".** Pity counts cards, not packs, and carries across themes and tiers.
- **Epic:** a card is forced to Epic or better when it would be the 30th card in a row without
  one. The forced card is rolled from Epic and Legendary at their normal 6 : 2 weights.
- **Legendary:** a card is forced to Legendary when it would be the 90th card in a row without
  one. This check comes first.
- **Pack guarantees** (Mega, Hyper) are applied after the cards are rolled, as today, and they
  reset the counters when they produce a high card.
- **Display:** both counters show as meters wherever packs are bought, and in the opening.
- **Odds panel:** the honest odds panel (`OddsTip`) also explains pity.

**Coins.**
- **Start:** 1000.
- **Free coins:** +250 every 5 minutes, only while the balance is under 2,500. Coins build up
  while the game is closed: on load, pay `floor(elapsed / 5 min)` payments, stopping at the cap.
- **Free pack:** one free Triple every 6 hours (any theme, the player's choice). Up to 2 can
  stack up.

**Hot Drop.**
- **Rotation:** each local calendar day one theme is the Hot Drop, rotating through `T` in order
  from a fixed start date.
- **Featured card:** its Legendary for the day rotates through that theme's 4 Legendaries.
- **Rate-up:** a Legendary pulled from the Hot Drop theme is the featured card 50% of the time.
  Otherwise it is one of the other three, chosen evenly.
- **Odds:** rarity odds do not change, and the rate-up is shown in the odds panel.

**Duplicates.** Every duplicate can be:
- **Sold** for coins at `R` sell prices, as today. That works in bulk, one at a time, and from the
  pull summary.
- **Shredded** into Ink, at half the sell price: 5 / 15 / 45 / 150 / 750.
- **Forged:** 5 duplicates of one rarity in one theme become 1 card of the next rarity up in that
  theme. It is chosen at random from the cards the player is missing at that rarity, or from all
  of them if none are missing. Legendary cannot be forged up.

**Ink.**
- **Earning:** shredding, plus 1 Ink for every card opened.
- **Crafting:** Ink crafts a chosen card the player does not own yet. Costs are 5× the sell
  price: 50 / 150 / 450 / 1500 / 7500.
- **Rules:** no crafting of owned cards, so no craft-then-shred loop.

**Invariants**, enforced by `tests/economy.test.mjs`, a seeded simulation of at least 200,000
packs per tier:
- Every tier returns between 75% and 95%, and the return rises with pack size.
- Average cards per Legendary is 30 to 45, and no Legendary ever takes more than 90 cards.
- No Epic-or-better ever takes more than 30 cards.
- Rip Battle returns 75% to 97% per tier on average; Upgrader returns 85% (its chance formula makes this exact).
- Forge never produces a higher sell value than its inputs (Epic → Legendary is equal, at 1500).

These returns count **card sell value only**. Ink, XP, level rewards and mission rewards come on
top. They can't create a loop, because each is limited:
- Ink only buys cards the player doesn't own.
- The coins needed per level keep rising.
- Missions and the streak pay once per day or week.

Part 15's "first week" simulation counts everything together.

If tuning is needed, the builder changes `economy.js` until these pass, and records the final
numbers here.

**Final numbers (Part 15).** No value in `economy.js` changed in Part 15; every invariant passes. Measured with
200,000 seeded packs per tier: returns with pity 80.5% / 83.2% / 86.0% / 89.6%, 31 to 40 cards per Legendary,
longest droughts 89 (Legendary) and 29 (Epic+). Rip Battle 77.4% / 86.3% / 93.6% / 94.9%. Upgrader exactly 85%.
The first-week simulation (`tests/sim/player.mjs`, details and reasoning in [`docs/economy.md`](../../economy.md)):
a player opening the game 4 times a day for 10 minutes reaches level 5 on day 1 to 3 and a first Legendary on
day 1 (both on target), but completes a theme in 1 to 9 days and the whole collection within about two weeks,
which is faster than the 2-to-4-week target first set for one theme. **Owner decision (2026-12-16): keep the fast
pacing and drop that target.** Inside the 75% floor and with one-tap sell-back, coins do not limit an engaged player;
the owner prefers fast collecting, so income, the floor and sell-back stay as they are (see
[`docs/economy.md`](../../economy.md)).

### 5.3 Opening 2.0

This builds on the current `OpeningOverlay` (shake, then flip), Part 7, and the brief's Motion
section.

- **Tear.** The player drags or swipes across the top, or presses Enter, Space or "Tear open". The
  wrapper rips along a jagged line.
- **Honest tell.** The colour of the tear line hints at the best card's rarity. On Rare or better
  it shows the true colour 60% of the time and stays neutral 40% of the time. It **never shows a
  higher rarity than the truth**. On a pack whose best card is Common or Uncommon, it is always
  neutral.
- **Rim upgrades.** Before a Rare or better is flipped, its face-down rim steps up in colour, one
  rarity at a time (Rare cyan, then Epic violet, then Legendary gold), with a small shiver at each
  step. Rims are thin outlines, not glow halos.
- **Legendary walkout**, about 2.5 seconds and skippable:
  1. The stage dims.
  2. The theme colours flash.
  3. The card's category label appears ("Jungle"), then the theme.
  4. The card flips, with rays, a foil sweep and a short screen shake.
  5. A plaque reads "LEGENDARY" and the card name.
  6. The phone vibrates where allowed.

  Epic gets a smaller version (rim and foil sweep).
- **Order.** In Mega and Hyper packs, the guaranteed card is dealt last.
- **Sound.** All sound is made with the Web Audio API, from no files. It includes the tear, the
  flip, a rarity sting for each rarity, coin, level-up and a button tick. Sound starts after the
  first user gesture and is muted from the top-bar button (saved in `settings`).
- **Haptics.** `navigator.vibrate` gives a short buzz on Rare and above and a pattern on
  Legendary. It can be turned off in settings.
- **Open ×10.** Opens 10 packs of the chosen tier back to back, paid in coins. Stashed free packs are
  never used. It skips to a summary and is only offered when the player can afford all 10.
  Free coins stop at 2,500, so ×10 on Mega (5,500) and Hyper (11,000) is a rare treat paid for
  from selling, missions and rewards. That is intended.
- **Pull summary**, after every pack (and after ×10):
  - the cards, best first, with "New" stamps;
  - collection bars ticking up;
  - the XP gained;
  - the pity meters;
  - one-tap Sell or Shred for that pack's duplicates (the "instant buyback");
  - "Open another".
- **Reel (Single packs, optional).** A setting turns it on. It is a horizontal strip of about 40
  cards from the theme that spins and lands on the rolled card.
  - The filler cards are drawn with the real odds, and the cards beside the landing spot get no
    special treatment.
  - Under reduced motion the reel is skipped.
- **Reduced motion.** No shake, rotation, particles or reel. Cards fade in face up, and plaques
  and stamps still show.
- **Reveal speed.** A setting: Normal or Fast. Fast halves every duration.
- **Animations show the result only.** `openPack` decides everything first. Animations never
  change the result.

### 5.4 Progression

- **XP and levels.**
  - XP per card opened, by rarity: 1 / 2 / 5 / 15 / 50.
  - Reaching level `n` takes `100 × n` XP more than level `n − 1`.
  - Every level gives 200 coins. Every fifth level also gives a free Mega pack.
  - Unlocks: the Arcade at level 3 and the Hyper pack at level 5.
  - Level-up gets its own celebration (smaller than Legendary).
- **Missions.**
  - 3 daily missions, reset at local midnight, and 3 weekly, reset at local Monday 00:00.
  - Each is drawn from a pool in `economy.js`. Examples: "Open 5 packs", "Pull a Rare or better",
    "Sell or shred 10 duplicates", "Open a Hot Drop pack", "Forge once", "Win a Rip Battle",
    "Use Wonder Pick".
  - Rewards are coins, Ink or a free pack, claimed with a button.
- **Login streak.**
  - A 7-day calendar. Day 1: 200 coins. Day 2: 50 Ink. Day 3: a free Single. Day 4: 400 coins.
    Day 5: 100 Ink. Day 6: a free Triple. Day 7: a free Mega.
  - Missing a day resets it to Day 1. Day 7 loops back to Day 1.
  - It is claimed with a button on Home, never automatically.
- **Collections.**
  - **Theme milestones** at 25 / 50 / 75 / 100 cards owned: 300 coins / a free Triple / a free
    Mega / 2000 coins and a gold binder tab.
  - **Category sets.** For every category key in each theme's `g` (for example `farm`, Farm),
    owning every card in it pays coins scaled to the set's size and rarities. Shown in the binder
    as "Farm 6/8".
  - **Rarity sets.** Every Legendary across all themes, every Epic, and so on, earn achievement
    badges.
- **Achievements.** Lifetime goals, listed in Stats. Examples: first Legendary, 100 packs, every
  theme at 50+, forge 10 times, win 10 battles, a 30-day streak. Each gives a one-time reward.
- **Collection score.** The sum over owned unique cards of 1 / 2 / 5 / 15 / 50 by rarity.
  Duplicates do not count. It is shown on Home and used by the league.

### 5.5 Arcade (new tab, unlocks at level 3)

- **Wonder Pick.**
  - One charge every 3 hours, up to 2.
  - A CPU player's 5-card pack (random theme, real odds, labelled with the CPU's handle and a
    "CPU" tag) shows face up for 2 seconds, then shuffles face down.
  - The player picks 1 and gets it free. All 5 are revealed after.
- **Upgrader.**
  - The player stakes one duplicate and picks a target card of a higher rarity in the same theme.
  - Success chance = 0.85 × stake sell ÷ target sell, capped at 75%, and shown before confirming.
  - A dial spins and lands on the result. A win gives the target; a loss loses the stake.
  - The chance is decided by `Math.random` against the shown number. The dial only shows it.
- **Rip Battle.**
  - The player picks a tier and a theme and pays the normal pack price.
  - The player and a CPU rival each open that pack side by side, card by card. Battle packs
    neither use nor advance the Hype meter.
  - If the player's total sell value is strictly higher, the player wins a coin bonus: a fraction
    of the rival's total, set per tier in `economy.js` (`BATTLE_BONUS`). A tie or a loss gives no
    bonus. The player keeps their own cards either way.
  - A simulation at a full bonus gave returns of about 78% (Single), 86% (Triple), 101% (Mega)
    and 116% (Hyper). So Single and Triple can pay the full rival total. Mega and Hyper need a
    smaller fraction, tuned to the 75–97% invariant (start near 0.6 for Mega and 0.3 for Hyper: battle packs skip pity, so Hyper at 0.4 comes to about 98.6%).
  - **Final `BATTLE_BONUS`** (Part 13, 200,000 seeded battles per tier, no pity, pack value plus bonus over the price):
    Single 1.0 returns 77.4%, Triple 1.0 returns 86.3%, Mega 0.6 returns 93.6%, Hyper 0.25 returns 94.9%.
    All sit inside the 75–97% invariant (`tests/arcade.test.mjs`).
- **Forge and Craft** live in the Binder (see 5.6), not the Arcade.

### 5.6 Screens (5 tabs)

On phones the tabs move to a bottom bar. On desktop they stay in the top bar.

| Tab | Holds |
|---|---|
| **Home** | Login streak calendar; the free-pack timer and its claim button; Hot Drop poster; daily and weekly missions; collection score and level bar; recent pulls; legendaries showcase |
| **Store** | Theme picker (Hot Drop marked); 4 pack tiers with the Hype meter; Open ×10; odds panel with pity and rate-up explained |
| **Binder** (was Inventory) | Theme pages with category set progress; card view with Sell / Shred / Craft; Forge (pick a theme and rarity, then 5 duplicates); bulk sell and shred |
| **Arcade** | Wonder Pick, Upgrader, Rip Battle (locked poster before level 3) |
| **Stats** | Existing stats; achievements; weekly league table |

The top bar keeps the wallet and adds Ink, the level and the mute button. A Settings sheet, opened
from the top bar, holds: sound, haptics, reveal speed, reel, and "Start over" with the existing
in-page confirmation.

### 5.7 Simulated social

- **Live feed.** The ticker keeps its current phrases and mixes in pulls from CPU players, for
  example "CPU · RipLord42 pulled Blue Whale". They are rolled with the real odds, and only Epic
  and above are shown. The player's own Epic+ pulls show too, marked "You".
- **League.**
  - A weekly table of the player and 20 CPU players, reset at local Monday 00:00.
  - It ranks the collection score gained this week.
  - CPU scores grow on a seeded curve that keeps them spread out, so the player can finish
    anywhere in the table.
  - Rewards at reset: 1st gets a free Mega, 2nd a free Triple and 3rd 500 coins, claimed on the
    player's next visit.
- **Labels and names.** CPU players always carry a "CPU" label. Their handles are made up, never
  real people's names.
- **Server-ready.** All simulated social code sits behind one module (`src/state/social.js`) with
  the same functions a server would later provide.

### 5.8 Code shape

- **Data.** `src/data/game.js` stays a word-for-word copy of the `pack-rip.html` data section,
  Classic's old `TIERS` and coin constants included. That way the existing match test, which
  guards every card name, keeps passing untouched. The new game's values live in
  `src/data/economy.js`: `TIERS` (4 tiers), `START`, `PAY`, `WAIT`, `CAP`, pity, Ink, XP,
  rewards and so on. **Nothing in `src/` except `src/data/game.js` itself may take `TIERS`,
  `START`, `PAY`, `WAIT` or `CAP` from `src/data/game.js`.** A test enforces this by reading the
  import lines of every file in `src/`. `R` and `T` still come from `src/data/game.js`.
- **Tier ids.** `TIER_IDS` in `stats.js` gains `'hyper'`. Old stats without it load with
  `hyper: 0`.
- **Rules.** Pure functions in `src/state/`, for example `economy.js`, `progress.js`, `arcade.js`
  and `social.js`. Each takes an injectable random source (`rand = Math.random`) so tests can use
  a seeded one. `src/state/game.js` stays the one state module that saves.
- **Components.** One per file. Sound is in `src/audio/sound.js`.
- **Tests.** `game-data.test.mjs` is left as it is: it checks Classic and the cards. New tests:
  - the economy invariants;
  - save migration from a `packrip-v2` fixture;
  - pity limits;
  - missions and the streak;
  - forge and craft;
  - the upgrader chance;
  - the import rule above.

## 6. Decided by the owner

| Decision | Choice |
|---|---|
| Builder | Claude Code with the `frontend-design` skill. Numbered parts, each a branch and PR. |
| Parameters | The economy may change. Card names, themes and categories may not. `pack-rip.html` is retired as the source of truth but kept frozen. |
| Players | Single-player now, with simulated social, built to take a server later |
| Money | Play money only |

## 7. Builder's calls (decided in this spec, open to correction)

- **Numbers:** every number in 5.2 and 5.4. They were set by simulation and tuned by the
  invariants.
- **New save key** with a one-way copy, instead of reusing `packrip-v2`. This stops Classic's old
  1000-a-minute coins leaking into the new economy.
- **Tells and the reel are honest by rule**, even though play money would allow rigging.
- **Bottom tab bar** on phones, because 5 tabs do not fit the top bar at 375px.

## 8. Left to the builder

- **Exact layouts and art**, within the brief.
- **Sound timbres and animation timings.**
- **The rest of the content lists:** the full mission pool, achievement list and CPU handles.
- **How the league curve is shaped**, as long as the result fits 5.7.
- **Whether to use `gsap` or `motion`** for a sequence, or plain CSS.
