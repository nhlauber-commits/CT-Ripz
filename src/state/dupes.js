// Duplicates that matter (spec 5.2): sell, shred into Ink, craft with Ink, forge up a rarity.
// Pure rules: no React, no localStorage. Each function takes a save `S` and returns a result
// `{ ok, S, ... }`. `S` is never changed: a success carries a new copy, a refusal carries the same
// `S` back with a `why`. Only src/state/game.js saves. Rolling takes `rand` so tests can seed it.
import { R, T } from '../data/game.js'
import '../art/helpers.js' // builds t.cards for every theme
import { INK, FORGE } from '../data/economy.js'
import { starNeed } from './stars.js'
import { recordSale, recordShred, recordCraft, recordForge } from './stats.js'

export const CARD = {}
T.forEach((t) => t.cards.forEach((c) => { CARD[c.key] = c }))

/** Coins for selling one copy of a card of rarity `ri`. */
export const sellValue = (ri) => R[ri].sell
/** Ink for shredding one copy (half the sell price: 5 / 15 / 45 / 150 / 750). */
export const shredValue = (ri) => Math.floor(R[ri].sell * INK.shredShare)
/** Ink to craft one card that is not owned (5 times the sell price). */
export const craftCost = (ri) => R[ri].sell * INK.craftMult

const have = (S, key) => S.owned[key] || 0
const refuse = (S, why) => ({ ok: false, S, why })

// A deep copy, so the caller's save is never touched.
const copy = (S) => structuredClone(S)

/** A filter matches a card by theme id and/or rarity index. Missing or null parts match everything. */
const fits = (c, f) => (!f || f.themeId == null || c.t.id === f.themeId) && (!f || f.ri == null || c.ri === f.ri)

/** The spare copies (everything past the first) of every owned card that fits the filter: [{ key, ri, n }].
 *  With `filter.keep`, the copies a card still needs for its stars are held back. */
export function spares(S, filter) {
  const out = []
  for (const t of T) {
    if (filter && filter.themeId != null && t.id !== filter.themeId) continue
    for (const c of t.cards) {
      const n = have(S, c.key) - 1 - (filter && filter.keep ? starNeed(S, c.key) : 0)
      if (n > 0 && fits(c, filter)) out.push({ key: c.key, ri: c.ri, n })
    }
  }
  return out
}

/** What the spare copies that fit the filter are worth: { count, coins, ink }. */
export function totals(S, filter) {
  let count = 0, coins = 0, ink = 0
  for (const x of spares(S, filter)) { count += x.n; coins += x.n * sellValue(x.ri); ink += x.n * shredValue(x.ri) }
  return { count, coins, ink }
}

// Takes the listed copies out of the save and pays them out as coins ('sell') or Ink ('shred').
// `strict` refuses the whole list if any entry asks for more than the spare copies; otherwise it takes what it can.
function spend(S, list, mode, strict) {
  const next = copy(S)
  let count = 0, coins = 0, ink = 0
  const asked = new Map()
  for (const x of list) asked.set(x.key, (asked.get(x.key) || 0) + x.n)
  for (const [key, want] of asked) {
    const c = CARD[key]
    if (!c || !Number.isInteger(want) || want < 1) { if (strict) return refuse(S, 'bad'); continue }
    const room = have(next, key) - 1
    if (want > room && strict) return refuse(S, 'spare')
    const n = Math.min(want, Math.max(0, room))
    if (!n) continue
    next.owned[key] = have(next, key) - n
    count += n
    if (mode === 'sell') coins += n * sellValue(c.ri); else ink += n * shredValue(c.ri)
  }
  if (!count) return refuse(S, 'none')
  next.coins += coins
  next.ink = (next.ink || 0) + ink
  if (mode === 'sell') recordSale(next.stats, count, coins); else recordShred(next.stats, count, ink)
  return { ok: true, S: next, count, coins, ink }
}

/** Sells `n` spare copies of one card for coins. Refused if that would take the last copy. */
export const sell = (S, key, n = 1) => spend(S, [{ key, n }], 'sell', true)
/** Shreds `n` spare copies of one card into Ink, at half the sell price each. Never takes the last copy. */
export const shred = (S, key, n = 1) => spend(S, [{ key, n }], 'shred', true)
/** Sells every spare copy that fits the filter ({ themeId, ri }). Never touches a last copy. */
export const sellAll = (S, filter) => spend(S, spares(S, filter), 'sell', false)
/** Shreds every spare copy that fits the filter ({ themeId, ri }). Never touches a last copy. */
export const shredAll = (S, filter) => spend(S, spares(S, filter), 'shred', false)

/**
 * Crafts one card the player does not own, for 5 times its sell price in Ink.
 * Owned cards are refused, so crafting then shredding can never turn a profit.
 */
export function craft(S, key) {
  const c = CARD[key]
  if (!c) return refuse(S, 'bad')
  if (have(S, key)) return refuse(S, 'owned')
  const cost = craftCost(c.ri)
  if ((S.ink || 0) < cost) return refuse(S, 'ink')
  const next = copy(S)
  next.ink = (S.ink || 0) - cost
  next.owned[key] = 1
  recordCraft(next.stats, cost)
  return { ok: true, S: next, key, cost }
}

/** The cards a forge from rarity `ri` in a theme could give: the missing ones, or all of that rarity if none are missing. */
export function forgePool(S, themeId, ri) {
  const t = T.find((x) => x.id === themeId)
  if (!t || !(ri >= 0 && ri < R.length - 1)) return []
  const up = t.cards.filter((c) => c.ri === ri + 1)
  const missing = up.filter((c) => !have(S, c.key))
  return missing.length ? missing : up
}

/**
 * Forges FORGE.n spare copies of rarity `ri` in one theme (`keys`, which may repeat a card) into one
 * card of rarity `ri + 1` in that theme, picked with `rand` from the cards still missing, or from all
 * of that rarity if none are missing. Refuses Legendary, the wrong theme or rarity, the wrong number
 * of keys, and any key that is not a spare copy. A refusal leaves the save unchanged.
 */
export function forge(S, themeId, ri, keys, rand = Math.random) {
  const t = T.find((x) => x.id === themeId)
  if (!t) return refuse(S, 'theme')
  if (!Number.isInteger(ri) || ri < 0 || ri >= R.length - 1) return refuse(S, 'rarity')
  if (!Array.isArray(keys) || keys.length !== FORGE.n) return refuse(S, 'count')
  const use = new Map()
  for (const k of keys) {
    const c = CARD[k]
    if (!c || c.t.id !== themeId || c.ri !== ri) return refuse(S, 'card')
    use.set(k, (use.get(k) || 0) + 1)
  }
  for (const [k, n] of use) if (n > have(S, k) - 1) return refuse(S, 'spare')
  const pool = forgePool(S, themeId, ri)
  if (!pool.length) return refuse(S, 'pool')
  const out = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]
  const next = copy(S)
  for (const [k, n] of use) next.owned[k] = have(next, k) - n
  next.owned[out.key] = have(next, out.key) + 1
  recordForge(next.stats)
  return { ok: true, S: next, key: out.key, isNew: !have(S, out.key) }
}

/**
 * The FORGE.n spare copies to preselect for a forge: the most-owned cards of that rarity in that
 * theme first. Returns a list of keys (a card repeats once per spare copy), or fewer than FORGE.n
 * keys if there are not enough spares.
 */
export function forgeDefault(S, themeId, ri) {
  const t = T.find((x) => x.id === themeId)
  if (!t) return []
  const list = spares(S, { themeId, ri }).sort((a, b) => b.n - a.n || CARD[a.key].i - CARD[b.key].i)
  const keys = []
  for (const x of list) for (let i = 0; i < x.n && keys.length < FORGE.n; i++) keys.push(x.key)
  return keys
}

/** The pulls of one pack that were duplicates, as [{ key, n }]: what the pull summary can sell or shred. */
export function packDupes(pulls) {
  const m = new Map()
  for (const p of pulls) if (!p.isNew) m.set(p.c.key, (m.get(p.c.key) || 0) + 1)
  return [...m].map(([key, n]) => ({ key, n }))
}

// The pack's duplicates, less the copies held back for stars when `keep` is on.
const packList = (S, pulls, keep) => (keep ? packDupes(pulls).map((x) => ({ key: x.key, n: Math.min(x.n, have(S, x.key) - 1 - starNeed(S, x.key)) })).filter((x) => x.n > 0) : packDupes(pulls))
/** What a pack's duplicates would pay now: { count, coins, ink }. */
export function packTotals(S, pulls, keep = false) {
  return packList(S, pulls, keep).reduce((a, x) => {
    const n = Math.min(x.n, have(S, x.key) - 1), ri = CARD[x.key].ri
    return n > 0 ? { count: a.count + n, coins: a.coins + n * sellValue(ri), ink: a.ink + n * shredValue(ri) } : a
  }, { count: 0, coins: 0, ink: 0 })
}
/** Sells the duplicates from one pack (never a last copy). Returns a result like `sellAll`. */
export const sellPack = (S, pulls, keep = false) => spend(S, packList(S, pulls, keep), 'sell', false)
/** Shreds the duplicates from one pack into Ink (never a last copy). */
export const shredPack = (S, pulls, keep = false) => spend(S, packList(S, pulls, keep), 'shred', false)
