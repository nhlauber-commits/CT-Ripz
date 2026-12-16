// Pure economy rules: rolling packs and paying free coins. No React, no localStorage,
// so Node can test them. Every roll takes `rand` so tests can seed it.
import { R } from '../data/game.js'
import { PAY, WAIT, CAP } from '../data/economy.js'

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
