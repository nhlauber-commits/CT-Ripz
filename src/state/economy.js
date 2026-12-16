// Pure economy rules: rolling packs and paying free coins. No React, no localStorage,
// so Node can test them. Every roll takes `rand` so tests can seed it.
import { R, T } from '../data/game.js'
import '../art/helpers.js' // builds t.cards for every theme
import { PAY, WAIT, CAP, PITY, HOT, FREE } from '../data/economy.js'

/** One card's rarity index, rolled from R's weights, at `min` or better. */
export function roll(min = 0, rand = Math.random) {
  const pool = R.slice(min)
  let x = rand() * pool.reduce((n, r) => n + r.w, 0)
  for (let i = 0; i < pool.length; i++) { if (x < pool[i].w) return i + min; x -= pool[i].w }
  return min
}

/** The rarities in one pack of `tier`. A pack with nothing at its guarantee gets its last card rolled again at it. */
export function rollRarities(tier, rand = Math.random) {
  const rs = []
  for (let i = 0; i < tier.n; i++) rs.push(roll(0, rand))
  if (tier.min && Math.max(...rs) < tier.min) rs[tier.n - 1] = roll(tier.min, rand)
  return rs
}

/** A random card of rarity `ri` from theme `t` (t.cards built by src/art/helpers.js). */
export function pickCard(t, ri, rand = Math.random) {
  const pool = t.cards.filter((c) => c.ri === ri)
  return pool[Math.floor(rand() * pool.length)]
}

/**
 * Free coins: +PAY for every whole WAIT since `last`, stopping at CAP.
 * The timer never takes the balance past CAP, and never lowers a balance already above it.
 * Returns the new { coins, last }.
 */
export function accrue(coins, last, now = Date.now()) {
  if (coins >= CAP || !(last <= now)) return { coins, last: now } // at the cap, or a clock that went back
  const n = Math.floor((now - last) / WAIT)
  if (n < 1) return { coins, last }
  const paid = Math.min(CAP, coins + n * PAY)
  return { coins: paid, last: paid >= CAP ? now : last + n * WAIT }
}

/** Fresh pity counters: cards in a row without an Epic or better, and without a Legendary. */
export const freshPity = () => ({ epic: 0, leg: 0 })

/** Whole local calendar days from HOT.start to `date` (negative before it). DST-proof: counts dates, not hours. */
export function hotDay(date = new Date()) {
  const [y, m, d] = HOT.start
  return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(y, m - 1, d)) / 86400000)
}

const mod = (a, n) => ((a % n) + n) % n

/**
 * The day's Hot Drop: { theme, card, day }. The theme steps through T in order, one per local day; the
 * featured card steps through that theme's 4 Legendaries each time the theme comes round again.
 */
export function hotDrop(date = new Date()) {
  const day = hotDay(date)
  const theme = T[mod(day, T.length)]
  const legs = theme.cards.filter((c) => c.ri === 4)
  return { theme, card: legs[mod(Math.floor(day / T.length), legs.length)], day }
}

/** A Legendary of `t`. In the Hot Drop theme it is the featured card HOT.share of the time, else one of the others, evenly. */
function pickLegendary(t, hot, rand) {
  if (!hot || hot.theme.id !== t.id) return pickCard(t, 4, rand)
  if (rand() < HOT.share) return hot.card
  const others = t.cards.filter((c) => c.ri === 4 && c.key !== hot.card.key)
  return others[Math.floor(rand() * others.length)]
}

/**
 * Rolls one pack of `tier` in theme `t`. Returns { pulls: [{ c, ri }], pity }.
 * `pity` is { epic, leg } (cards since the last Epic+ and Legendary), or null for no pity (Rip Battle).
 * Before each card the Legendary limit is checked, then the Epic limit; then the tier guarantee is applied
 * to the last card, as before. A counter resets whenever a card of that rarity or higher appears.
 * `hot` is hotDrop()'s result, or null. The pity passed in is never changed.
 */
export function rollPack(t, tier, pity, rand = Math.random, hot = null) {
  let p = pity ? { epic: pity.epic, leg: pity.leg } : null
  const step = (q, ri) => ({ epic: ri >= 3 ? 0 : q.epic + 1, leg: ri === 4 ? 0 : q.leg + 1 })
  const rs = []
  let before = p // counters before the last card
  for (let i = 0; i < tier.n; i++) {
    if (i === tier.n - 1) before = p
    const ri = p && p.leg + 1 >= PITY.leg ? 4 : p && p.epic + 1 >= PITY.epic ? roll(3, rand) : roll(0, rand)
    rs.push(ri)
    if (p) p = step(p, ri)
  }
  if (tier.min && Math.max(...rs) < tier.min) { // the guarantee: roll the last card again at the minimum or better
    rs[tier.n - 1] = roll(tier.min, rand)
    if (p) p = step(before, rs[tier.n - 1])
  }
  const pulls = rs.map((ri) => ({ c: ri === 4 ? pickLegendary(t, hot, rand) : pickCard(t, ri, rand), ri }))
  return { pulls, pity: p }
}

/**
 * The timed free Triples: +1 per whole FREE.every since `free.last`, up to FREE.max. At the max the timer
 * is idle, so it restarts from the moment a pack is claimed. Returns a new { n, last }.
 */
export function accrueFree(free, now = Date.now()) {
  let { n, last } = free
  if (!(last <= now)) return { n, last: now } // a clock that went back
  if (n >= FREE.max) return { n, last: now }
  const k = Math.floor((now - last) / FREE.every)
  if (k < 1) return { n, last }
  n = Math.min(FREE.max, n + k)
  return { n, last: n >= FREE.max ? now : last + k * FREE.every }
}

/** Takes one free Triple: { n, last } after the claim, or null if none is ready. The timer keeps its place unless it was idle. */
export function claimFree(free, now = Date.now()) {
  const f = accrueFree(free, now)
  if (f.n < 1) return null
  return { n: f.n - 1, last: f.n >= FREE.max ? now : f.last }
}

/** Milliseconds until the next free Triple, or null while the stack is full. */
export function untilFree(free, now = Date.now()) {
  const f = accrueFree(free, now)
  return f.n >= FREE.max ? null : Math.max(0, FREE.every - (now - f.last))
}
