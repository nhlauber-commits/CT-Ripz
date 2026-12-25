// Arcade rules (spec 5.5): Wonder Pick, Upgrader, Rip Battle. Pure functions: no React, no localStorage,
// every roll takes `rand` so tests can seed it. Only src/state/game.js saves.
import { R, T } from '../data/game.js'
import '../art/helpers.js' // builds t.cards for every theme
import { TIERS, WONDER, UPGRADER, BATTLE_BONUS } from '../data/economy.js'
import { rollPack } from './economy.js'
import { CARD } from './dupes.js'

// ---- CPU players: made-up handles, never real names. Every place that shows one also shows a "CPU" tag. ----
const HEAD = ['Rip', 'Pack', 'Foil', 'Holo', 'Mint', 'Slab', 'Flip', 'Hyper', 'Chase', 'Gold', 'Neon', 'Turbo', 'Glitch', 'Pixel']
const TAIL = ['Lord', 'Goblin', 'Wizard', 'Pilot', 'Hawk', 'Baron', 'Ninja', 'Whale', 'Fox', 'King', 'Ghost', 'Boss', 'Gremlin', 'Monk']
/** A made-up CPU handle such as "FoilGoblin47". */
export function cpuHandle(rand = Math.random) {
  return HEAD[Math.floor(rand() * HEAD.length)] + TAIL[Math.floor(rand() * TAIL.length)] + (10 + Math.floor(rand() * 90))
}

// ---- Wonder Pick ----
/** A new save's charges. */
export const freshWonder = (now = Date.now()) => ({ n: WONDER.start, last: now })
/** Repairs a loaded `wonder` field. */
export function loadWonder(w, now = Date.now()) {
  const o = w && typeof w == 'object' ? w : {}
  return { n: typeof o.n == 'number' && o.n >= 0 ? Math.min(WONDER.max, Math.floor(o.n)) : WONDER.start, last: typeof o.last == 'number' && isFinite(o.last) ? o.last : now }
}
/** Charges after time has passed: +1 per whole WONDER.every since `last`, up to WONDER.max (also while the game was closed). */
export function accrueWonder(w, now = Date.now()) {
  let { n, last } = w
  if (!(last <= now)) return { n, last: now } // a clock that went back
  if (n >= WONDER.max) return { n, last: now }
  const k = Math.floor((now - last) / WONDER.every)
  if (k < 1) return { n, last }
  n = Math.min(WONDER.max, n + k)
  return { n, last: n >= WONDER.max ? now : last + k * WONDER.every }
}
/** One charge spent: the new { n, last }, or null if none is ready. The timer keeps its place unless it was idle at the max. */
export function claimWonder(w, now = Date.now()) {
  const f = accrueWonder(w, now)
  if (f.n < 1) return null
  return { n: f.n - 1, last: f.n >= WONDER.max ? now : f.last }
}
/** Milliseconds until the next charge, or null while full. */
export function untilWonder(w, now = Date.now()) {
  const f = accrueWonder(w, now)
  return f.n >= WONDER.max ? null : Math.max(0, WONDER.every - (now - f.last))
}

/** A CPU player's pack for Wonder Pick: random theme (from `themes`), real odds, no pity. Returns { theme, handle, cards: [card x5] }. */
export function wonderPack(rand = Math.random, themes = T) {
  const theme = themes[Math.floor(rand() * themes.length)]
  const handle = cpuHandle(rand)
  const { pulls } = rollPack(theme, TIERS[WONDER.tier], null, rand, null)
  return { theme, handle, cards: pulls.map((p) => p.c) }
}
// A CPU pack is saved as plain data: { t: theme id, who: handle, keys: [card keys] }.
const toOffer = (p) => ({ t: p.theme.id, who: p.handle, keys: p.cards.map((c) => c.key) })
/** A saved CPU pack ready to show: { theme, handle, cards }. */
export const fromOffer = (o) => ({ theme: T.find((t) => t.id === o.t), handle: o.who, cards: o.keys.map((k) => CARD[k]) })
/** Repairs one saved CPU pack, or null. */
export const loadOffer = (o) => (o && typeof o == 'object' && typeof o.who == 'string' && T.some((t) => t.id === o.t) && Array.isArray(o.keys) && o.keys.length === TIERS[WONDER.tier].n && o.keys.every((k) => CARD[k]) ? { t: o.t, who: o.who, keys: o.keys } : null)
/** WONDER.offers CPU packs, each from a different theme. */
export function wonderOffers(rand = Math.random) {
  const out = []
  while (out.length < WONDER.offers) out.push(toOffer(wonderPack(rand, T.filter((t) => !out.some((o) => o.t === t.id)))))
  return out
}

/**
 * The player turned over face-down slot `slot`. Decided here, with rand, and uniform: each card of the pack is
 * equally likely whichever slot is tapped (the shuffle on screen is only for show).
 * Returns { got, slots }: `got` is the index in `cards` of the card won, and `slots[s]` the card to show in slot s
 * (the other cards fill the other slots in a random order).
 */
export function wonderDeal(cards, slot, rand = Math.random) {
  const got = Math.floor(rand() * cards.length)
  const rest = cards.map((c, i) => i).filter((i) => i !== got)
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]] }
  const slots = []
  for (let s = 0; s < cards.length; s++) slots.push(cards[s === slot ? got : rest.shift()])
  return { got, slots }
}

// ---- Upgrader ----
/** Chance (0 to UPGRADER.cap) of turning a stake of rarity `stakeRi` into a target of rarity `targetRi`. */
export const upgradeChance = (stakeRi, targetRi) => Math.min(UPGRADER.cap, (UPGRADER.edge * R[stakeRi].sell) / R[targetRi].sell)
/** The chance in words: "28%" or "0.6%" (rounded to one decimal; the roll uses the exact value). */
export const chanceText = (p) => (Math.round(p * 1000) / 10).toString() + '%'
/** Cards of theme `theme` that are rarer than rarity `ri`. */
export const upgradeTargets = (theme, ri) => theme.cards.filter((c) => c.ri > ri)

/** Whether staking `stakeKey` for `targetKey` is allowed: the stake is a duplicate, the target is rarer and in the same theme. */
export function upgradeCheck(S, stakeKey, targetKey) {
  const stake = CARD[stakeKey], target = CARD[targetKey]
  if (!stake || !target) return { ok: false, why: 'unknown' }
  if ((S.owned[stakeKey] || 0) < 2) return { ok: false, why: 'duplicate' } // the last copy is never staked
  if (stake.t.id !== target.t.id) return { ok: false, why: 'theme' }
  if (target.ri <= stake.ri) return { ok: false, why: 'rarity' }
  return { ok: true, stake, target, chance: upgradeChance(stake.ri, target.ri) }
}
/**
 * Plays an upgrade on a copy of the save: the roll is `rand()` against the shown chance. A win gains the target and
 * loses the stake, a loss loses the stake. Returns { ok, S, win, chance, roll, isNew } (a refusal gives the same S and a `why`).
 */
export function upgrade(S, stakeKey, targetKey, rand = Math.random) {
  const c = upgradeCheck(S, stakeKey, targetKey)
  if (!c.ok) return { ok: false, S, why: c.why }
  const next = structuredClone(S)
  next.owned[stakeKey] -= 1
  const roll = rand(), win = roll < c.chance
  const isNew = win && !(next.owned[targetKey] > 0)
  if (win) next.owned[targetKey] = (next.owned[targetKey] || 0) + 1
  return { ok: true, S: next, win, chance: c.chance, roll, isNew, stake: c.stake, target: c.target }
}

// ---- Rip Battle ----
const value = (pulls) => pulls.reduce((n, p) => n + R[p.ri].sell, 0)
/** Both packs of a battle, rolled at the real odds with no pity; the day's Hot Drop counts for both and the chase card for the player: { me, rival, mine, theirs } (pulls are { c, ri }). */
export function battlePacks(t, tier, rand = Math.random, hot = null, chase = null) {
  const { pulls: me, chase: after } = rollPack(t, tier, null, rand, hot, chase)
  const rival = rollPack(t, tier, null, rand, hot).pulls
  return { me, rival, mine: value(me), theirs: value(rival), chase: after }
}
/** Who won, and the coin bonus: a strictly higher total wins BATTLE_BONUS[tier] of the rival's total. Ties and losses pay nothing. */
export function battleOutcome(tier, mine, theirs) {
  if (mine > theirs) return { outcome: 'win', bonus: Math.floor(BATTLE_BONUS[tier.id] * theirs) }
  return { outcome: mine === theirs ? 'tie' : 'loss', bonus: 0 }
}
/** Running totals after `k` cards of each pack have been shown. */
export const runningTotals = (me, rival, k) => ({ mine: value(me.slice(0, k)), theirs: value(rival.slice(0, k)) })
