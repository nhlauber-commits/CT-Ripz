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
