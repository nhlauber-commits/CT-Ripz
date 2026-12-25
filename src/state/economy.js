// Pure economy rules: rolling packs and paying free coins. No React, no localStorage,
// so Node can test them. Every roll takes `rand` so tests can seed it.
import { R, T } from '../data/game.js'
import '../art/helpers.js' // builds t.cards for every theme
import { PAY, WAIT, CAP, PITY, HOT, FREE, CHASE } from '../data/economy.js'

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

const pickFrom = (pool, rand) => pool[Math.floor(rand() * pool.length)]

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

// ---- the chase card (CT Ripz 3): S.chase is { key, miss } or null. `miss`: the last Legendary from its theme was another card. ----
const LEGS = new Map(T.flatMap((t) => t.cards.filter((c) => c.ri === 4).map((c) => [c.key, c])))
/** The chased card, or null. */
export const chaseCard = (chase) => (chase && LEGS.get(chase.key)) || null
/** Repairs a loaded `chase` field. */
export const loadChase = (v) => (v && typeof v == 'object' && LEGS.has(v.key) ? { key: v.key, miss: !!v.miss } : null)
/**
 * The chance each Legendary of theme `t` has when a Legendary comes from it: Map of card key to share. The chase card
 * takes CHASE.share (or everything after a miss), then the Hot Drop's featured card HOT.share of what is left, then evenly.
 */
export function legendaryShares(t, hot = null, chase = null) {
  const out = new Map(), legs = t.cards.filter((c) => c.ri === 4), c = chaseCard(chase)
  let left = 1, rest = legs
  const take = (card, share) => { out.set(card.key, left * share); left *= 1 - share; rest = rest.filter((x) => x.key !== card.key) }
  if (c && c.t.id === t.id) take(c, chase.miss ? 1 : CHASE.share)
  if (hot && hot.theme.id === t.id && rest.some((x) => x.key === hot.card.key)) take(hot.card, HOT.share)
  rest.forEach((x) => out.set(x.key, left / rest.length))
  return out
}
/** The chance that one card at the base odds (no Hype meter, no pack guarantee) from theme `t` is new to the player. */
export function newChance(S, t) {
  const total = R.reduce((n, r) => n + r.w, 0)
  return R.reduce((p, r, ri) => { const l = t.cards.filter((c) => c.ri === ri); return p + (r.w / total) * (l.filter((c) => !(S.owned[c.key] > 0)).length / l.length) }, 0)
}

/** A Legendary of `t`. The chase card is tried first (see legendaryShares). In the Hot Drop theme it is the featured card HOT.share of the time, else one of the others, evenly. */
function pickLegendary(t, hot, rand, chase = null) {
  const want = chaseCard(chase)
  if (want && want.t.id === t.id) {
    if (chase.miss || rand() < CHASE.share) return want
    const left = t.cards.filter((c) => c.ri === 4 && c.key !== want.key)
    if (hot && hot.theme.id === t.id && hot.card.key !== want.key) {
      if (rand() < HOT.share) return hot.card
      return pickFrom(left.filter((c) => c.key !== hot.card.key), rand)
    }
    return pickFrom(left, rand)
  }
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
 * `hot` is hotDrop()'s result, or null. `chase` is S.chase, or null; the returned `chase` carries its new `miss`.
 * The pity and chase passed in are never changed.
 */
export function rollPack(t, tier, pity, rand = Math.random, hot = null, chase = null) {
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
  const want = chaseCard(chase)
  let ch = chase
  const pulls = rs.map((ri) => {
    if (ri !== 4) return { c: pickCard(t, ri, rand), ri }
    const c = pickLegendary(t, hot, rand, ch)
    if (want && want.t.id === t.id) ch = { key: ch.key, miss: c.key !== want.key }
    return { c, ri }
  })
  return { pulls, pity: p, chase: ch }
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

/**
 * The honest "at least one" odds for the odds panel: the chance one pack of `tier` holds a card of rarity `k` or better,
 * with the Hype meter where it stands now (`pity` { epic, leg }, or null for none) and the tier guarantee. Exact: it walks
 * every pity state card by card (the guarantee re-rolls the last card only when nothing reached the minimum, and a
 * forced card is always above any minimum, so the re-roll is added on top).
 */
export function atLeastOdds(tier, k, pity = null) {
  const tail = (m) => R.slice(m).reduce((n, r) => n + r.w, 0) / R.reduce((n, r) => n + r.w, 0)
  if (tier.min != null && k <= tier.min) return 1
  // the chance of a card at each rarity, given the counters before it
  const dist = (p) => {
    if (p && p.leg + 1 >= PITY.leg) return R.map((_, i) => (i === 4 ? 1 : 0))
    const from = p && p.epic + 1 >= PITY.epic ? 3 : 0, w = R.slice(from).reduce((n, r) => n + r.w, 0)
    return R.map((r, i) => (i >= from ? r.w / w : 0))
  }
  // states: counters (or none) plus whether a card >= k (hit) and >= the minimum (hitMin) has shown up
  let states = new Map([[JSON.stringify([pity && pity.epic, pity && pity.leg, false, false]), 1]])
  for (let c = 0; c < tier.n; c++) {
    const next = new Map()
    for (const [key, pr] of states) {
      const [e, l, hit, hitMin] = JSON.parse(key)
      const p = pity ? { epic: e, leg: l } : null
      dist(p).forEach((q, ri) => {
        if (!q) return
        const np = p ? [ri >= 3 ? 0 : e + 1, ri === 4 ? 0 : l + 1] : [null, null]
        const nk = JSON.stringify([...np, hit || ri >= k, hitMin || (tier.min != null && ri >= tier.min)])
        next.set(nk, (next.get(nk) || 0) + pr * q)
      })
    }
    states = next
  }
  let p = 0, none = 0
  for (const [key, pr] of states) { const [, , hit, hitMin] = JSON.parse(key); if (hit) p += pr; if (tier.min != null && !hitMin) none += pr }
  const out = tier.min != null ? p + (none * tail(k)) / tail(tier.min) : p
  return Math.min(1, out > 1 - 1e-12 ? 1 : out) // a sure thing reads as exactly 1
}
