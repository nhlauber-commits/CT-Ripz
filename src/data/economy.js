// CT Ripz 2 economy: every tunable number lives here (spec 5.2). Components never hold one.
// May be tuned within the spec's invariants (tests/economy.test.mjs).
// Classic's old TIERS and coin constants stay in src/data/game.js for pack-rip.html only.

// Pack tiers. n cards, cost in coins, min = guaranteed rarity index or better (2 Rare, 3 Epic),
// lvl = player level that unlocks the tier.
export const TIERS = [
  { id: 'single', name: 'Single', n: 1, cost: 100, note: '1 card', lvl: 1 },
  { id: 'triple', name: 'Triple', n: 3, cost: 290, note: '3 cards', lvl: 1 },
  { id: 'mega', name: 'Mega', n: 5, cost: 550, note: '5 cards, at least one Rare or better', min: 2, lvl: 1 },
  { id: 'hyper', name: 'Hyper', n: 10, cost: 1100, note: '10 cards, at least one Epic or better', min: 3, lvl: 5 },
]

// Coins: start with START; +PAY every WAIT ms (also while closed), only while the balance is under CAP.
export const START = 1000
export const PAY = 250
export const WAIT = 300000
export const CAP = 2500

// Levels that unlock whole screens (tiers carry their own lvl).
export const UNLOCK = { arcade: 3 }

// Pity ("Hype meter", spec 5.2). Counts cards, not packs. A card is forced when it would be the
// PITY.leg-th card in a row without a Legendary, or the PITY.epic-th without an Epic or better.
export const PITY = { epic: 30, leg: 90 }

// Hot Drop (spec 5.2). Day 0 is HOT.start (local date: year, month 1-12, day); that day's theme is T[0].
// A Legendary pulled from the Hot Drop theme is the featured card with probability HOT.share.
export const HOT = { start: [2026, 12, 15], share: 0.5 }

// The timed free Triple: one every FREE.every ms, stacking up to FREE.max. FREE.tier is its TIERS index.
export const FREE = { every: 6 * 60 * 60 * 1000, max: 2, tier: 1 }

// Duplicates (spec 5.2). Ink: INK.perCard for every card opened. Shredding a duplicate gives
// INK.shredShare of its sell price in Ink (5 / 15 / 45 / 150 / 750); crafting an unowned card costs
// INK.craftMult times its sell price (50 / 150 / 450 / 1500 / 7500). Ink only buys cards the player does not own.
export const INK = { perCard: 1, shredShare: 0.5, craftMult: 5 }

// Stars (CT Ripz 3): spare copies plus Ink raise an owned card to 1, 2, then STARS.max stars. Star n uses
// STARS.copies[n - 1] spare copies and STARS.ink[n - 1] times the card's shred value in Ink. Each star is worth the
// card's collection score (SCORE) once more, so the score keeps moving after all 800 cards are found.
export const STARS = { max: 3, copies: [1, 2, 3], ink: [1, 2, 4] }

// Chase card (CT Ripz 3): the player picks one Legendary. A Legendary pulled from its theme is that card CHASE.share of
// the time, and always when the last Legendary from that theme was a different one. Rarity odds do not move.
export const CHASE = { share: 0.5 }

// Forge: FORGE.n duplicates of one rarity in one theme become one card of the next rarity up (never past Legendary).
export const FORGE = { n: 5 }

// Opening 2.0 (spec 5.3). Every opening number lives here; components read them, never hold them.
// tell: how often the tear line shows the best card's true rarity colour, on packs whose best card is
//   tellMin (Rare) or better. Otherwise it is neutral. It never shows a rarity above the truth.
// ten: packs in one Open x10. reel: cards in the Single-pack reel strip and the index the result sits at.
// ms: durations at Normal speed (Fast halves every one). drop: pack bounces in; tear: the top flies off;
//   deal: delay between dealt cards; flip: one card turning; sting: from flip start to the rarity sting;
//   rim: one rim step (with its shiver); epic: the Epic rim and foil sweep; walk: the whole Legendary walkout;
//   reel: the reel spin; land: the pause on the landed reel card; ten: delay between the x10 packs; tick: bars ticking up;
//   press: the Forge stamp press before its card is dealt.
// buzz: navigator.vibrate patterns (ms) for Rare, Epic and Legendary, when haptics are on.
export const OPEN = {
  tell: 0.6, tellMin: 2, ten: 10,
  reel: { len: 40, land: 33 },
  ms: { drop: 700, tear: 650, deal: 90, flip: 520, sting: 260, rim: 380, epic: 1000, walk: 2500, reel: 5200, land: 700, ten: 260, tick: 1000, press: 1100 },
  buzz: { rare: [35], epic: [40, 50, 70], leg: [90, 60, 90, 60, 280] },
}

// ---- Progression (spec 5.4, Part 12) ----
// XP per card opened by rarity index (Common..Legendary). Level n needs XP.step * n more XP than level n - 1,
// so level 2 starts at 200 XP, level 3 at 500, level 4 at 900.
export const XP = { perRarity: [1, 2, 5, 15, 50], step: 100 }
// Collection score (spec 5.4): the sum over owned unique cards of these points by rarity index.
export const SCORE = [1, 2, 5, 15, 50]
// Every level gives LEVEL.coins; every LEVEL.megaEvery-th level also gives a free Mega (a stash pack).
export const LEVEL = { coins: 200, megaEvery: 5 }
// A reward is { coins }, { ink } or { pack: tier id }. Packs go to the free-pack stash.

// The 7-day login calendar. Day 7 loops back to Day 1; a missed local day resets to Day 1.
export const STREAK = [
  { coins: 200 }, { ink: 50 }, { pack: 'single' }, { coins: 400 }, { ink: 100 }, { pack: 'triple' }, { pack: 'mega' },
]

// Theme milestones: cards owned in one theme. `tab` marks the gold binder tab.
export const MILESTONES = [
  { n: 25, reward: { coins: 300 } },
  { n: 50, reward: { pack: 'triple' } },
  { n: 75, reward: { pack: 'mega' } },
  { n: 100, reward: { coins: 2000 }, tab: true },
]
// Category sets pay the sum of their cards' sell prices, rounded to the nearest SET.round coins.
export const SET = { round: 10 }
// Rarity badges: owning every card of one rarity across all themes, by rarity index.
export const BADGES = [{ coins: 500 }, { coins: 1000 }, { coins: 2500 }, { coins: 5000 }, { coins: 10000 }]

// What the welcome-back bundle gives a copied save, once (spec 5.1).
export const WELCOME = { coins: 1000, pack: 'mega' }

// Missions (spec 5.4). DAILY and WEEKLY missions are drawn from MISSIONS. `ev` is the event (or events) that
// counts toward it; `min` counts only cards of that rarity or better; `arcade` hides it until the Arcade is open.
// `d` / `w`: the goal `n` and `reward` when it is a daily / weekly mission (omit one to keep it out of that pool).
export const MISSION_COUNT = { d: 3, w: 3 }
export const MISSIONS = [
  { id: 'packs', ev: 'packOpened', text: 'Open {n} packs', d: { n: 5, reward: { coins: 150 } }, w: { n: 25, reward: { pack: 'triple' } } },
  { id: 'rare', ev: 'cardPulled', min: 2, text: 'Pull {n} Rare or better', d: { n: 1, reward: { ink: 40 } }, w: { n: 6, reward: { coins: 600 } } },
  { id: 'epic', ev: 'cardPulled', min: 3, text: 'Pull {n} Epic or better', w: { n: 2, reward: { pack: 'mega' } } },
  { id: 'cards', ev: 'cardPulled', text: 'Open {n} cards', d: { n: 12, reward: { coins: 150 } }, w: { n: 60, reward: { ink: 150 } } },
  { id: 'sell', ev: 'dupeSold', text: 'Sell {n} duplicates', d: { n: 5, reward: { coins: 100 } }, w: { n: 30, reward: { coins: 500 } } },
  { id: 'clear', ev: ['dupeSold', 'dupeShredded'], text: 'Sell or shred {n} duplicates', d: { n: 10, reward: { ink: 50 } }, w: { n: 40, reward: { pack: 'triple' } } },
  { id: 'shred', ev: 'dupeShredded', text: 'Shred {n} duplicates', d: { n: 5, reward: { ink: 30 } }, w: { n: 25, reward: { ink: 200 } } },
  { id: 'forge', ev: 'forged', text: 'Forge {n} time{s}', d: { n: 1, reward: { ink: 60 } }, w: { n: 3, reward: { coins: 600 } } },
  { id: 'hot', ev: 'hotDropOpened', text: 'Open {n} Hot Drop pack{s}', d: { n: 1, reward: { coins: 200 } }, w: { n: 5, reward: { pack: 'triple' } } },
  { id: 'battle', ev: 'battleWon', arcade: true, text: 'Win {n} Rip Battle{s}', d: { n: 1, reward: { coins: 200 } }, w: { n: 3, reward: { pack: 'mega' } } },
  { id: 'star', ev: 'starred', text: 'Add {n} star{s} to cards', d: { n: 2, reward: { coins: 150 } }, w: { n: 15, reward: { pack: 'triple' } } },
  { id: 'show', ev: 'showRound', arcade: true, text: 'Clear {n} Showdown rounds', d: { n: 3, reward: { coins: 200 } }, w: { n: 15, reward: { pack: 'mega' } } },
  { id: 'wonder', ev: 'wonderPicked', arcade: true, text: 'Use Wonder Pick {n} time{s}', d: { n: 1, reward: { ink: 50 } }, w: { n: 3, reward: { coins: 500 } } },
]

// Achievements (spec 5.4): lifetime goals with one-time rewards, shown in Stats. `stat` names a value in
// progress.js (statValue); the goal is met when it reaches `n`.
export const ACHIEVEMENTS = [
  { id: 'pack1', name: 'First Rip', text: 'Open your first pack', stat: 'packs', n: 1, reward: { coins: 100 } },
  { id: 'pack10', name: 'Getting Warm', text: 'Open 10 packs', stat: 'packs', n: 10, reward: { coins: 200 } },
  { id: 'pack100', name: 'Pack Machine', text: 'Open 100 packs', stat: 'packs', n: 100, reward: { pack: 'triple' } },
  { id: 'pack500', name: 'Rip Legend', text: 'Open 500 packs', stat: 'packs', n: 500, reward: { pack: 'mega' } },
  { id: 'hyper1', name: 'Going Hyper', text: 'Open a Hyper pack', stat: 'hyper', n: 1, reward: { coins: 300 } },
  { id: 'rare25', name: 'Rare Taste', text: 'Pull 25 Rares', stat: 'rares', n: 25, reward: { ink: 100 } },
  { id: 'epic10', name: 'Purple Patch', text: 'Pull 10 Epics', stat: 'epics', n: 10, reward: { coins: 500 } },
  { id: 'leg1', name: 'Golden Moment', text: 'Pull your first Legendary', stat: 'legs', n: 1, reward: { coins: 500 } },
  { id: 'leg10', name: 'Gold Rush', text: 'Pull 10 Legendaries', stat: 'legs', n: 10, reward: { pack: 'mega' } },
  { id: 'uniq50', name: 'Collector', text: 'Own 50 different cards', stat: 'unique', n: 50, reward: { coins: 300 } },
  { id: 'uniq200', name: 'Curator', text: 'Own 200 different cards', stat: 'unique', n: 200, reward: { pack: 'triple' } },
  { id: 'uniq400', name: 'Archivist', text: 'Own 400 different cards', stat: 'unique', n: 400, reward: { pack: 'mega' } },
  { id: 'th50', name: 'Well Rounded', text: 'Have 50+ cards in every theme', stat: 'themes50', n: 8, reward: { coins: 2000 } },
  { id: 'th100', name: 'Complete Set', text: 'Finish one theme (100 of 100)', stat: 'themes100', n: 1, reward: { coins: 1000 } },
  { id: 'sets1', name: 'Set Builder', text: 'Finish a category set', stat: 'sets', n: 1, reward: { coins: 200 } },
  { id: 'sets10', name: 'Set Maker', text: 'Finish 10 category sets', stat: 'sets', n: 10, reward: { pack: 'triple' } },
  { id: 'sell50', name: 'Fire Sale', text: 'Sell 50 duplicates', stat: 'sold', n: 50, reward: { coins: 300 } },
  { id: 'shred50', name: 'Shredder', text: 'Shred 50 duplicates', stat: 'shredded', n: 50, reward: { ink: 150 } },
  { id: 'forge1', name: 'Forged', text: 'Forge a card', stat: 'forged', n: 1, reward: { ink: 50 } },
  { id: 'forge10', name: 'Master Smith', text: 'Forge 10 times', stat: 'forged', n: 10, reward: { pack: 'triple' } },
  { id: 'craft1', name: 'Hand Made', text: 'Craft a card with Ink', stat: 'crafted', n: 1, reward: { coins: 150 } },
  { id: 'battle1', name: 'First Blood', text: 'Win a Rip Battle', stat: 'battles', n: 1, reward: { coins: 200 } },
  { id: 'battle10', name: 'Arena Regular', text: 'Win 10 Rip Battles', stat: 'battles', n: 10, reward: { pack: 'mega' } },
  { id: 'wonder1', name: 'Wonder Struck', text: 'Use Wonder Pick', stat: 'wonders', n: 1, reward: { coins: 100 } },
  { id: 'wonder10', name: 'Wonder Worker', text: 'Use Wonder Pick 10 times', stat: 'wonders', n: 10, reward: { ink: 200 } },
  { id: 'hot5', name: 'Hot Hand', text: 'Open 5 Hot Drop packs', stat: 'hots', n: 5, reward: { coins: 400 } },
  { id: 'streak7', name: 'Week Warrior', text: 'Log in 7 days in a row', stat: 'streak', n: 7, reward: { pack: 'mega' } },
  { id: 'streak30', name: 'Monthly Habit', text: 'Log in 30 days in a row', stat: 'streak', n: 30, reward: { coins: 5000 } },
  { id: 'lvl5', name: 'Level 5', text: 'Reach level 5', stat: 'level', n: 5, reward: { coins: 500 } },
  { id: 'lvl10', name: 'Level 10', text: 'Reach level 10', stat: 'level', n: 10, reward: { coins: 1500 } },
  { id: 'lgweek5', name: 'Regular', text: 'Finish 5 league weeks', stat: 'lgWeeks', n: 5, reward: { coins: 300 } },
  { id: 'lgpod1', name: 'On the Podium', text: 'Finish a league week in the top 3', stat: 'lgPodium', n: 1, reward: { coins: 400 } },
  { id: 'lgwin1', name: 'League Leader', text: 'Win a league week', stat: 'lgFirst', n: 1, reward: { pack: 'triple' } },
  { id: 'lgwin5', name: 'Dynasty', text: 'Win 5 league weeks', stat: 'lgFirst', n: 5, reward: { pack: 'mega' } },
  { id: 'uniq800', name: 'Every Last One', text: 'Own all 800 cards', stat: 'unique', n: 800, reward: { coins: 10000 } },
  { id: 'star1', name: 'Star Quality', text: 'Give a card its first star', stat: 'stars', n: 1, reward: { coins: 150 } },
  { id: 'star100', name: 'Star Map', text: 'Reach 100 stars', stat: 'stars', n: 100, reward: { pack: 'mega' } },
  { id: 'star1000', name: 'Galaxy', text: 'Reach 1,000 stars', stat: 'stars', n: 1000, reward: { coins: 10000 } },
  { id: 'max1', name: 'Polished', text: 'Take a card to 3 stars', stat: 'maxed', n: 1, reward: { ink: 100 } },
  { id: 'max100', name: 'Hall of Fame', text: 'Take 100 cards to 3 stars', stat: 'maxed', n: 100, reward: { pack: 'hyper' } },
  { id: 'show3', name: 'Show Off', text: 'Clear round 3 in one Showdown', stat: 'showBest', n: 3, reward: { coins: 300 } },
  { id: 'show6', name: 'Headliner', text: 'Clear round 6 in one Showdown', stat: 'showBest', n: 6, reward: { pack: 'mega' } },
  { id: 'show10', name: 'Showstopper', text: 'Clear round 10 in one Showdown', stat: 'showBest', n: 10, reward: { pack: 'hyper' } },
  { id: 'div1', name: 'Moving Up', text: 'Reach the Silver division', stat: 'division', n: 1, reward: { coins: 500 } },
  { id: 'div2', name: 'Going Gold', text: 'Reach the Gold division', stat: 'division', n: 2, reward: { coins: 1000 } },
  { id: 'div4', name: 'League Legend', text: 'Reach the Legend division', stat: 'division', n: 4, reward: { coins: 5000 } },
  { id: 'score1000', name: 'Score Chaser', text: 'Reach a collection score of 1,000', stat: 'score', n: 1000, reward: { pack: 'mega' } },
]

// ---- Simulated social (spec 5.7, Part 14) ----
// FEED: the live feed is rolled in slots of `slotMs`; each slot is one CPU opening one pack of the first
//   `tiers` pack tiers, with the real odds and no pity. Only Epic or better (`min`) is shown. `window` is how far
//   back the Home list and the ticker look; `list` and `ticker` are how many entries they show.
// LEAGUE: a week is one table of `cpus` CPU players and the player, ranked by collection score gained since local
//   Monday 00:00. A CPU's weekly total is low + (high - low) * u ^ skew, with u mixing the CPU's own steady skill
//   (`skill` share) and a seeded draw for that week; it rises through the week as p ^ e (e between `e` [lo, hi]).
//   `rewards` are for 1st, 2nd and 3rd place. `keep` is how many claimed results are remembered.
export const FEED = { slotMs: 20000, tiers: 3, min: 3, window: 3 * 60 * 60 * 1000, list: 8, ticker: 6, refresh: 20000 }
export const LEAGUE = {
  cpus: 20, low: 15, high: 230, skew: 1.15, skill: 0.5, e: [0.75, 1.3],
  rewards: [{ pack: 'mega' }, { pack: 'triple' }, { coins: 500 }], keep: 12,
}
// Divisions (CT Ripz 3): fixed and published. Each has its own CPU range (weekly totals low to high); Bronze is LEAGUE's.
// The top `up` finishers move up a division and the bottom `down` move down. `pay` is a weekly payment for finishing a
// week with any points in that division, on top of the podium prizes.
// POINTS: league points besides collection score gained: each claimed mission, and each round of the week's best Showdown.
export const DIVISIONS = [
  { id: 'bronze', name: 'Bronze', low: LEAGUE.low, high: LEAGUE.high, pay: 0 },
  { id: 'silver', name: 'Silver', low: 60, high: 450, pay: 200 },
  { id: 'gold', name: 'Gold', low: 150, high: 900, pay: 400 },
  { id: 'platinum', name: 'Platinum', low: 300, high: 1600, pay: 700 },
  { id: 'legend', name: 'Legend', low: 500, high: 2600, pay: 1000 },
]
export const MOVES = { up: 5, down: 5 }
export const POINTS = { mission: 10, round: 20 }
// Lifetime standing (no prizes): the same 20 CPU players' total collection scores. A CPU's total is
// start + rate * weeks since `epoch` (local date), never above `cap` (a bit under the best possible score, so a
// complete collection is always 1st). start and rate are spread by each CPU's seed: start = start[0] + (start[1] - start[0]) * u ^ skew.
export const LIFETIME = { epoch: [2026, 12, 14], start: [120, 2600], skew: 1.3, rate: [15, 110], cap: 4200 }
// ---- Arcade (spec 5.5, Part 13) ----
// Wonder Pick: `offers` CPU packs are on show and the player chooses which one to play for; they stay until one is used.
// One charge every `every` ms, up to `max`, building up while the game is closed. A new save starts with
// `start` charge ready. The CPU's pack is a TIERS[`tier`] pack (the 5-card Mega) rolled at the real odds with no pity.
// peek: how long the 5 cards show face up (skippable). shuffle: the cosmetic shuffle. gap: delay between the
// reveal of the other four. The pick itself is decided with rand at the moment of the pick, never by the shuffle.
export const WONDER = { every: 3 * 60 * 60 * 1000, max: 2, start: 1, tier: 2, offers: 3, ms: { peek: 2000, shuffle: 1500, gap: 260 } }
// Upgrader: chance = edge * stake sell / target sell, never above cap. spin: the dial's spin in ms (Fast halves it).
export const UPGRADER = { edge: 0.85, cap: 0.75, ms: { spin: 3600 } }
// Rip Battle: a win pays this fraction of the rival's total sell value (by tier id). Tuned so every tier's
// return (cards plus bonus, over the pack price) stays between 75% and 97% (tests/arcade.test.mjs, spec 5.5).
// ms.card: delay between each card pair being revealed; ms.start: wait before the first pair (Fast halves both);
// ms.startReduced: the same wait with reduced motion.
export const BATTLE_BONUS = { single: 1.0, triple: 1.0, mega: 0.6, hyper: 0.25 }
export const BATTLE = { ms: { card: 650, start: 600, startReduced: 250 } }

// ---- Showdown (CT Ripz 3) ----
// A free, solo score chase played with cards the player owns; no card is ever lost. A deck of `deck` owned cards (`captain`
// of them from the captain's theme where possible) is dealt in hands of `hand`. Each round allows `plays` plays of up to
// `max` cards and `swaps` swaps, and must reach target(round) = base * growth ^ (round - 1). There is no last round.
// A play scores (sum of card points) x (combo multiplier + links + boosts).
// points: by rarity index. star: extra share of a card's points per star. link: multiplier for each extra card sharing a category.
// ladder: rewards paid once each per local day for clearing that round. bounded, so Showdown can never be farmed.
export const SHOW = {
  need: 20, deck: 40, captain: 14, hand: 8, max: 5, plays: 2, swaps: 2, offers: 3,
  base: 160, growth: 1.72,
  points: [10, 15, 22, 32, 45], star: 0.2, link: 1,
  ladder: [
    { r: 1, reward: { ink: 20 } }, { r: 3, reward: { coins: 150 } }, { r: 5, reward: { ink: 80 } },
    { r: 7, reward: { pack: 'single' } }, { r: 9, reward: { pack: 'triple' } },
  ],
  ms: { count: 700 },
}
// Combos, weakest first. The best one that fits a play counts. Themes work like suits and rarity like ranks.
export const COMBOS = [
  { id: 'loose', name: 'Loose cards', text: 'Anything', mult: 1 },
  { id: 'pair', name: 'Pair', text: '2 of one theme', mult: 2 },
  { id: 'two', name: 'Two pair', text: '2 + 2 themes', mult: 3 },
  { id: 'trio', name: 'Trio', text: '3 of one theme', mult: 4 },
  { id: 'match', name: 'Matched set', text: '5 of one rarity', mult: 5 },
  { id: 'world', name: 'World tour', text: '5 different themes', mult: 5 },
  { id: 'full', name: 'Full house', text: '3 + 2 themes', mult: 7 },
  { id: 'four', name: 'Four up', text: '4 of one theme', mult: 8 },
  { id: 'rainbow', name: 'Rainbow', text: 'All 5 rarities', mult: 10 },
  { id: 'five', name: 'Full theme', text: '5 of one theme', mult: 12 },
]
// Boosts: after each cleared round the player keeps 1 of SHOW.offers. Each is held once and they stack. The rules are in showdown.js.
export const BOOSTS = [
  { id: 'common', name: 'Common ground', text: 'Commons score +12 points each' },
  { id: 'upper', name: 'Upper class', text: 'Epics and Legendaries score +30 points each' },
  { id: 'middle', name: 'Middle weight', text: 'Uncommons and Rares score +18 points each' },
  { id: 'park', name: 'Theme park', text: '3 or more of one theme: multiplier +4' },
  { id: 'globe', name: 'Globetrotter', text: '4 or more different themes: multiplier +5' },
  { id: 'crew', name: 'Small crew', text: '3 cards or fewer: multiplier +7' },
  { id: 'squad', name: 'Full squad', text: 'Exactly 5 cards: multiplier +3' },
  { id: 'star', name: 'Star power', text: 'Multiplier +1 for every star in the play' },
  { id: 'captain', name: 'Captain’s orders', text: 'Multiplier +1 for every card of your captain’s theme' },
  { id: 'links', name: 'Chain links', text: 'Cards sharing a category link for +3 instead of +1' },
  { id: 'finale', name: 'Grand finale', text: 'The last play of a round: multiplier +6' },
  { id: 'opener', name: 'Strong opener', text: 'The first play of a round: +60 points' },
  { id: 'snow', name: 'Snowball', text: 'Multiplier +1 for every round cleared' },
  { id: 'swap', name: 'Fresh hands', text: '2 more swaps every round' },
  { id: 'play', name: 'Encore', text: '1 more play every round' },
  { id: 'hand', name: 'Deep pockets', text: 'Hold 2 more cards' },
]
