// Game state for CT Ripz 2. The one module that saves: localStorage key `ctripz-v3`.
// On first start a Classic save (packrip-v2) is copied across once and never written (src/state/save.js).
import { useSyncExternalStore } from 'react'
import { R, T } from '../data/game.js'
import { TIERS, CAP, WAIT } from '../data/economy.js'
import '../art/helpers.js' // builds t.cards for every theme
import { recordPack, recordSale } from './stats.js'
import { KEY, load, freshSave, freshSettings, RECENT_MAX } from './save.js'
import { rollRarities, pickCard, accrue } from './economy.js'
import { levelFor } from './progress.js'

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
  if (paid) { save(); emit() }
}

/** Buys and opens one pack. Returns the pulls, or null if it is locked or there are not enough coins. */
export function openPack(t, ti, rand = Math.random) {
  const tier = TIERS[ti]
  if (!tier || !unlocked(tier.lvl) || S.coins < tier.cost) return null
  S.coins -= tier.cost; S.opened++
  const rs = rollRarities(tier, rand)
  const pulls = rs.map((ri) => {
    const c = pickCard(t, ri, rand), isNew = !own(c)
    S.owned[c.key] = own(c) + 1
    return { c, isNew }
  })
  recordPack(S.stats, ti, tier.cost, pulls.map((p) => ({ key: p.c.key, ri: p.c.ri, isNew: p.isNew })))
  const keys = [...new Set(pulls.map((p) => p.c.key))] // the same card twice in one pack is listed once
  S.recent = keys.concat(S.recent.filter((k) => !keys.includes(k))).slice(0, RECENT_MAX)
  save(); emit()
  return { pulls, rs }
}

export function sellAll() {
  const v = dupeValue()
  if (!v) return 0
  recordSale(S.stats, dupeCount(), v)
  Object.keys(S.owned).forEach((k) => { if (S.owned[k] > 1) S.owned[k] = 1 })
  S.coins += v; save(); emit()
  return v
}

export function sellOne(c) {
  const n = own(c)
  if (n < 2) return
  S.owned[c.key] = n - 1; S.coins += R[c.ri].sell; recordSale(S.stats, 1, R[c.ri].sell); save(); emit()
}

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
