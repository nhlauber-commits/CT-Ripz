// Pure Opening 2.0 rules (spec 5.3): the honest tell, deal order, rim steps, the reel strip and the
// pull summary's sorting and totals. No React, no DOM, so Node can test them. Rolls take `rand`.
// Animations only ever show what openPack already decided: nothing here changes a result.
import { R } from '../data/game.js'
import { OPEN } from '../data/economy.js'
import { roll, pickCard } from './economy.js'
import { shredValue } from './dupes.js'

/**
 * The colour of the tear line, as a rarity index, or null for neutral. On a pack whose best card is
 * Rare or better it is that best rarity OPEN.tell of the time; below Rare it is always neutral.
 * It can only ever be the true best rarity or neutral, never higher.
 */
export function tellFor(rs, rand = Math.random) {
  const best = Math.max(...rs)
  if (!(best >= OPEN.tellMin)) return null
  return rand() < OPEN.tell ? best : null
}

/**
 * The order the cards are dealt in, as indices into the pack. In a tier with a guarantee (Mega, Hyper)
 * the guaranteed card, the pack's best (the last one of that rarity), is dealt last. Others keep pack order.
 */
export function dealOrder(rs, tier) {
  const idx = rs.map((_, i) => i)
  if (!tier || tier.min == null || !rs.length) return idx
  const best = Math.max(...rs)
  const g = rs.lastIndexOf(best)
  return idx.filter((i) => i !== g).concat(g)
}

/** The rim colours a face-down card steps through before it flips: Rare, then Epic, then Legendary, up to its own rarity. */
export function rimSteps(ri) {
  const out = []
  for (let r = OPEN.tellMin; r <= ri; r++) out.push(r)
  return out
}

/**
 * The reel strip for a Single pack: OPEN.reel.len cards of theme `t`, every one rolled at the real
 * odds, with the pulled card `card` placed at OPEN.reel.land. Filler beside the landing spot is
 * rolled exactly like the rest: nothing is chosen to look close.
 */
export function buildReel(t, card, rand = Math.random, len = OPEN.reel.len, land = OPEN.reel.land) {
  const strip = []
  for (let i = 0; i < len; i++) strip.push(i === land ? card : pickCard(t, roll(0, rand), rand))
  return strip
}

/** Where inside the landing card the reel stops, as a fraction of a card width (-0.35 to 0.35). Cosmetic only. */
export const reelNudge = (rand = Math.random) => (rand() - 0.5) * 0.7

/** The pulls sorted best first (rarity, then new before duplicate), each with its pack index `at`. Stable. */
export function bestFirst(pulls) {
  return pulls.map((p, at) => ({ ...p, at })).sort((a, b) => b.c.ri - a.c.ri || (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || a.at - b.at)
}

/** Totals for a pull summary: cards, new, duplicates, what the duplicates sell or shred for, and cards per rarity. */
export function pullTotals(pulls) {
  const byRarity = R.map(() => 0)
  let fresh = 0, coins = 0, ink = 0
  for (const p of pulls) {
    byRarity[p.c.ri]++
    if (p.isNew) fresh++
    else { coins += R[p.c.ri].sell; ink += shredValue(p.c.ri) }
  }
  const dupes = pulls.length - fresh
  return { cards: pulls.length, fresh, dupes, coins, ink, byRarity, best: pulls.length ? Math.max(...pulls.map((p) => p.c.ri)) : 0 }
}

/** The opening durations as CSS custom properties (--t-flip: 520ms ...), so the stylesheet times match the script.
 *  `ms(name)` gives the duration for the current speed (Fast halves it). Set on the root of every animated stage. */
export const msVars = (ms) => Object.fromEntries(Object.keys(OPEN.ms).map((k) => ['--t-' + k, ms(k) + 'ms']))
