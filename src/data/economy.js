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
