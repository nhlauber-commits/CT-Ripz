// Game state for CT Ripz 2. The one module that saves: localStorage key `ctripz-v3`.
// On first start a Classic save (packrip-v2) is copied across once and never written (src/state/save.js).
import { useSyncExternalStore } from 'react'
import { R, T } from '../data/game.js'
import { TIERS, CAP, WAIT, FREE, PITY, INK, OPEN } from '../data/economy.js'
import '../art/helpers.js' // builds t.cards for every theme
import { recordPack } from './stats.js'
import { KEY, load, freshSave, freshSettings, RECENT_MAX } from './save.js'
import { rollPack, pickCard, accrue, accrueFree, claimFree, untilFree as freeIn, hotDrop } from './economy.js'
import { levelFor } from './progress.js'
import { tellFor } from './opening.js'
import * as D from './dupes.js'

export { KEY }

let S = freshSave()
try { S = load(localStorage) } catch (e) {}

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch (e) {} }
save() // a copied save now lives under ctripz-v3, so the next start never copies again

let version = 0
const subs = new Set()
const emit = () => { version++; subs.forEach((f) => f()) }
const subscribe = (f) => { subs.add(f); return () => subs.delete(f) }

/** Re-renders the caller whenever the game state changes, and returns it. */
export function useGame() {
  useSyncExternalStore(subscribe, () => version)
  return S
}

export const BY = {}
T.forEach((t) => t.cards.forEach((c) => { BY[c.key] = c }))

export const own = (c) => S.owned[c.key] || 0
export const found = (t) => t.cards.filter(own).length
export const totalFound = () => T.reduce((n, t) => n + found(t), 0)
export const num = (c) => '#' + String(c.i + 1).padStart(3, '0')

/** The player's level (always 1 until Part 12 adds XP). */
export const level = () => levelFor(S.xp)
/** Whether the player's level has reached `lvl`. */
export const unlocked = (lvl = 1) => level() >= lvl

export function dupeValue() {
  let v = 0
  T.forEach((t) => t.cards.forEach((c) => { if (own(c) > 1) v += (own(c) - 1) * R[c.ri].sell }))
  return v
}
export function dupeCount() {
  let n = 0
  T.forEach((t) => t.cards.forEach((c) => { if (own(c) > 1) n += own(c) - 1 }))
  return n
}

/** Milliseconds until the next free coins, or null while the balance is at the cap. */
export const untilPay = () => (S.coins >= CAP ? null : Math.max(0, WAIT - (Date.now() - S.last)))

/** Called once a second: pays free coins that are due, never past CAP. */
export function tick() {
  const { coins, last } = accrue(S.coins, S.last)
  const paid = coins !== S.coins
  S.coins = coins; S.last = last
  const f = accrueFree(S.free)
  const got = f.n !== S.free.n
  S.free = f
  if (paid || got) { save(); emit() }
}

/** Free Triples ready to claim. */
export const freeCount = () => accrueFree(S.free).n
/** Milliseconds until the next free Triple, or null while the stack is full. */
export const untilFree = () => freeIn(S.free)
/** Cards left until each pity guarantee: { epic, leg }. */
export const pityLeft = () => ({ epic: PITY.epic - S.pity.epic, leg: PITY.leg - S.pity.leg })
/** Today's Hot Drop: { theme, card }. */
export const hot = () => hotDrop(new Date())

// Dev only, stripped from the production build: window.__ripz.pity(epic, leg) sets the counters, and
// window.__ripz.force(ri) makes the last card of the next pack (or of each pack in the next Open x10) rarity `ri`.
let forced = null
if (import.meta.env.DEV) {
  window.__ripz = {
    pity: (epic = S.pity.epic, leg = S.pity.leg) => { S.pity = { epic, leg }; save(); emit() },
    force: (ri = 4, packs = 1) => { forced = { ri, packs } },
    coins: (n) => { S.coins = n; save(); emit() },
  }
}

// Opens one pack for `cost` coins (0 for a free one): rolls it with pity and today's Hot Drop, then records it.
function open(t, ti, cost, rand) {
  const tier = TIERS[ti]
  S.opened++
  const { pulls: rolled, pity } = rollPack(t, tier, S.pity, rand, hotDrop(new Date()))
  if (import.meta.env.DEV && forced) {
    rolled[rolled.length - 1] = { c: pickCard(t, forced.ri, rand), ri: forced.ri }
    if (--forced.packs < 1) forced = null
  }
  S.pity = pity
  S.ink = (S.ink || 0) + tier.n * INK.perCard // 1 Ink for every card opened
  const pulls = rolled.map(({ c }) => {
    const isNew = !own(c)
    S.owned[c.key] = own(c) + 1
    return { c, isNew }
  })
  recordPack(S.stats, ti, cost, pulls.map((p) => ({ key: p.c.key, ri: p.c.ri, isNew: p.isNew })))
  const keys = [...new Set(pulls.map((p) => p.c.key))] // the same card twice in one pack is listed once
  S.recent = keys.concat(S.recent.filter((k) => !keys.includes(k))).slice(0, RECENT_MAX)
  save(); emit()
  const rs = rolled.map((r) => r.ri)
  return { pulls, rs, tell: tellFor(rs, rand) } // the tear line's colour is decided here, with the pack
}

/** Buys and opens one pack. Returns the pulls, or null if it is locked or there are not enough coins. */
export function openPack(t, ti, rand = Math.random) {
  const tier = TIERS[ti]
  if (!tier || !unlocked(tier.lvl) || S.coins < tier.cost) return null
  S.coins -= tier.cost
  return open(t, ti, tier.cost, rand)
}

/** Whether the player can afford an Open x10 of tier `ti` (and has it unlocked). */
export const canTen = (ti) => { const tier = TIERS[ti]; return !!tier && unlocked(tier.lvl) && S.coins >= tier.cost * OPEN.ten }

/** Open x10: buys and opens OPEN.ten packs of one tier back to back, paid in coins (never stashed free packs).
 *  Returns { packs: [{ pulls, rs, tell }] }, or null unless all of them can be paid for. */
export function openTen(t, ti, rand = Math.random) {
  if (!canTen(ti)) return null
  const packs = []
  for (let i = 0; i < OPEN.ten; i++) packs.push(openPack(t, ti, rand))
  return { packs }
}

/** Opens one free Triple in theme `t`, if one is ready. Counts toward pity and stats at cost 0. Returns the pulls, or null. */
export function openFree(t, rand = Math.random) {
  const f = claimFree(S.free)
  if (!f) return null
  S.free = f
  return open(t, FREE.tier, 0, rand)
}

// Applies a result from src/state/dupes.js: a success replaces the save, a refusal changes nothing.
function apply(r) {
  if (r.ok) { S = r.S; save(); emit() }
  return r
}

export { sellValue, shredValue, craftCost, totals as dupeTotals, forgePool, forgeDefault, packDupes } from './dupes.js'
export const ink = () => S.ink || 0

/** Sells one spare copy of a card for coins. */
export const sellOne = (c) => apply(D.sell(S, c.key, 1))

/** Shreds `n` spare copies of a card into Ink. Returns the result ({ ok, ink, ... }). */
export const shredCard = (c, n = 1) => apply(D.shred(S, c.key, n))
/** Sells every spare copy that fits `filter` ({ themeId, ri }, both optional). Returns { ok, count, coins }. */
export const sellDupes = (filter) => apply(D.sellAll(S, filter))
/** Shreds every spare copy that fits `filter` into Ink. Returns { ok, count, ink }. */
export const shredDupes = (filter) => apply(D.shredAll(S, filter))
/** Crafts a card the player does not own, for Ink. Returns { ok, cost, ... }. */
export const craftCard = (c) => apply(D.craft(S, c.key))
/** Forges 5 spare copies (`keys`) of rarity `ri` in a theme into one card a rarity up. Returns { ok, key, isNew }. */
export const forgeCards = (themeId, ri, keys, rand = Math.random) => apply(D.forge(S, themeId, ri, keys, rand))
/** Pull summary (Part 11): sell the duplicates from one pack's `pulls` for coins. Never a last copy. */
export const sellPackDupes = (pulls) => apply(D.sellPack(S, pulls))
/** Pull summary (Part 11): shred the duplicates from one pack's `pulls` into Ink. Never a last copy. */
export const shredPackDupes = (pulls) => apply(D.shredPack(S, pulls))

/** Changes one setting (sound, haptics, speed, reel). Unknown keys and values are ignored. */
export function setSetting(k, v) {
  const d = freshSettings()
  if (!(k in d)) return
  if (k === 'speed' ? v !== 'normal' && v !== 'fast' : typeof v != 'boolean') return
  S.settings = { ...S.settings, [k]: v }; save(); emit()
}

/** Start over: wipes coins and cards in ctripz-v3 only (Classic's save is untouched). Settings are kept.
 *  The fresh save is written, not removed, so Classic's save is never copied in again. */
export function reset() { S = { ...freshSave(), settings: S.settings }; save(); emit() }
