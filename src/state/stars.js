// Stars (CT Ripz 3): spare copies and Ink raise a card the player owns, up to STARS.max. Pure rules: no React, no
// localStorage. Like dupes.js, a success carries a new copy of the save and a refusal gives the same `S` back with a `why`.
import { R, T } from '../data/game.js'
import '../art/helpers.js' // builds t.cards for every theme
import { STARS, INK } from '../data/economy.js'

const CARDS = new Map(T.flatMap((t) => t.cards.map((c) => [c.key, c])))
const have = (S, key) => S.owned[key] || 0

/** The stars on a card (0 to STARS.max). */
export const starsOf = (S, key) => (S.stars && S.stars[key]) || 0
/** Every star the player has. */
export const starTotal = (S) => Object.values(S.stars || {}).reduce((a, b) => a + b, 0)
/** What the next star on a card of rarity `ri` with `n` stars takes: { copies, ink }, or null at the top. */
export const starCost = (ri, n) => (n >= STARS.max ? null : { copies: STARS.copies[n], ink: Math.floor(R[ri].sell * INK.shredShare) * STARS.ink[n] })
/** Spare copies a card can still use for stars: what "keep for stars" holds back. */
export const starNeed = (S, key) => (have(S, key) ? STARS.copies.slice(starsOf(S, key)).reduce((a, b) => a + b, 0) : 0)

/** Whether a card can take its next star now: { ok, cost, why }. The last copy is never used. */
export function starCheck(S, key) {
  const c = CARDS.get(key)
  if (!c || !have(S, key)) return { ok: false, why: 'owned', cost: null }
  const cost = starCost(c.ri, starsOf(S, key))
  if (!cost) return { ok: false, why: 'max', cost }
  if (have(S, key) - 1 < cost.copies) return { ok: false, why: 'copies', cost }
  if ((S.ink || 0) < cost.ink) return { ok: false, why: 'ink', cost }
  return { ok: true, cost }
}
function add(S, key, cost) { // changes S: only ever called on a copy
  S.owned[key] -= cost.copies
  S.ink -= cost.ink
  S.stars[key] = starsOf(S, key) + 1
}
const copy = (S) => { const n = structuredClone(S); n.stars = n.stars || {}; return n }

/** Adds one star to a card. */
export function starUp(S, key) {
  const k = starCheck(S, key)
  if (!k.ok) return { ok: false, S, why: k.why }
  const next = copy(S)
  add(next, key, k.cost)
  return { ok: true, S: next, count: 1, ink: k.cost.ink, copies: k.cost.copies, stars: next.stars[key] }
}

/** The cards that can take a star now, cheapest Ink first ({ themeId } optional). */
export const starReady = (S, filter) => T.filter((t) => !filter || filter.themeId == null || t.id === filter.themeId)
  .flatMap((t) => t.cards.filter((c) => starCheck(S, c.key).ok))
  .sort((a, b) => starCheck(S, a.key).cost.ink - starCheck(S, b.key).cost.ink)

/** Adds every star the spare copies and Ink allow, cheapest first. Returns { ok, S, count, ink, copies }. */
export function starUpAll(S, filter) {
  const next = copy(S), out = { count: 0, ink: 0, copies: 0 }
  for (let list = starReady(next, filter); list.length; list = starReady(next, filter)) {
    for (const c of list) {
      const k = starCheck(next, c.key)
      if (!k.ok) continue // the Ink ran out during this pass
      add(next, c.key, k.cost)
      out.count++; out.ink += k.cost.ink; out.copies += k.cost.copies
    }
  }
  return out.count ? { ok: true, S: next, ...out } : { ok: false, S, why: 'none' }
}

/** Repairs the `stars` field of a loaded save: whole numbers from 1 to STARS.max on cards the player owns. */
export function loadStars(v, owned) {
  const out = {}
  for (const [k, n] of Object.entries(v && typeof v == 'object' ? v : {})) {
    if (CARDS.has(k) && owned[k] > 0 && Number.isInteger(n) && n > 0) out[k] = Math.min(STARS.max, n)
  }
  return out
}
