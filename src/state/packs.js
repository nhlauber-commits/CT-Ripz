// Buying and opening packs as pure functions of a save `S` (changed in place; a refusal changes nothing and
// returns null). game.js calls these, then saves and emits; tests and the balance simulation call them on a
// plain save. Every roll takes `rand`, every day rule takes `date`, so Node can seed and clock them.
import '../art/helpers.js' // builds t.cards for every theme
import { TIERS, FREE, INK, OPEN } from '../data/economy.js'
import { recordPack } from './stats.js'
import { RECENT_MAX } from './save.js'
import { rollPack, claimFree, hotDrop } from './economy.js'
import * as P from './progress.js'
import { tellFor } from './opening.js'

const have = (S, c) => S.owned[c.key] || 0
const unlocked = (S, tier) => P.levelFor(S.xp) >= tier.lvl

/**
 * Opens one pack of TIERS[ti] in theme `t` that has already been paid for (`cost`, 0 for a free one): rolls it with
 * pity and the day's Hot Drop, adds the cards, Ink, stats, missions and XP. `force(rolled, t, rand)` may change the
 * rolled cards (dev only). Returns { pulls: [{ c, isNew }], rs, xp, tell }.
 */
export function openInto(S, t, ti, cost, rand = Math.random, date = new Date(), force = null) {
  const tier = TIERS[ti], hot = hotDrop(date)
  S.opened++
  const { pulls: rolled, pity, chase } = rollPack(t, tier, S.pity, rand, hot, S.chase)
  if (force) force(rolled, t, rand)
  S.pity = pity
  S.chase = chase || null
  S.ink = (S.ink || 0) + tier.n * INK.perCard // 1 Ink for every card opened
  const pulls = rolled.map(({ c }) => {
    const isNew = !have(S, c)
    S.owned[c.key] = have(S, c) + 1
    return { c, isNew }
  })
  recordPack(S.stats, ti, cost, pulls.map((p) => ({ key: p.c.key, ri: p.c.ri, isNew: p.isNew })), date.getTime())
  const keys = [...new Set(pulls.map((p) => p.c.key))] // the same card twice in one pack is listed once
  S.recent = keys.concat(S.recent.filter((k) => !keys.includes(k))).slice(0, RECENT_MAX)
  const rs = rolled.map((r) => r.c.ri)
  P.track(S, 'packOpened')
  rs.forEach((ri) => P.track(S, 'cardPulled', 1, ri))
  if (t.id === hot.theme.id) P.track(S, 'hotDropOpened')
  const xp = P.awardXp(S, P.xpOf(rs)) // XP for every card; a new level pays its reward here, once
  return { pulls, rs, xp, tell: tellFor(rs, rand) } // the tear line's colour is decided here, with the pack
}

/** Whether TIERS[ti] is unlocked and `S` can pay for `k` of it. */
export const canBuy = (S, ti, k = 1) => { const tier = TIERS[ti]; return !!tier && unlocked(S, tier) && S.coins >= tier.cost * k }

/** Buys and opens one pack: null if it is locked or there are not enough coins. */
export function buyPack(S, t, ti, rand = Math.random, date = new Date(), force = null) {
  if (!canBuy(S, ti)) return null
  S.coins -= TIERS[ti].cost
  return openInto(S, t, ti, TIERS[ti].cost, rand, date, force)
}

/** Open x10: OPEN.ten packs of one tier, paid in coins (never stashed free packs). Null, and nothing spent, unless all can be paid for.
 *  Returns { packs, xp } (one merged XP result). */
export function buyTen(S, t, ti, rand = Math.random, date = new Date(), force = null) {
  if (!canBuy(S, ti, OPEN.ten)) return null
  const packs = []
  for (let i = 0; i < OPEN.ten; i++) packs.push(buyPack(S, t, ti, rand, date, force))
  return { packs, xp: P.mergeXp(packs.map((p) => p.xp)) }
}

/** Opens one timed free Triple in theme `t`, if one is ready (cost 0). Null if none is. */
export function openFreeInto(S, t, rand = Math.random, date = new Date(), force = null) {
  const f = claimFree(S.free, date.getTime())
  if (!f) return null
  S.free = f
  return openInto(S, t, FREE.tier, 0, rand, date, force)
}

/** Opens stash pack `freePacks[i]` in theme `t` (the player picked the theme). `tier` (its id), when given, must match, so a
 *  stale index from a double click can never open a different pack. Null if there is no such pack or its tier is locked. */
export function openStashInto(S, i, t, rand = Math.random, date = new Date(), force = null, tier = null) {
  const p = S.freePacks[i], ti = p ? TIERS.findIndex((x) => x.id === p.tier) : -1
  if (ti < 0 || (tier && p.tier !== tier) || !unlocked(S, TIERS[ti])) return null
  S.freePacks.splice(i, 1)
  return { ti, ...openInto(S, t, ti, 0, rand, date, force) }
}
