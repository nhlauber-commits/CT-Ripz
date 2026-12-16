// Game state for CT Ripz 2. The one module that saves: localStorage key `ctripz-v3`.
// On first start a Classic save (packrip-v2) is copied across once and never written (src/state/save.js).
import { useSyncExternalStore } from 'react'
import { R, T } from '../data/game.js'
import { TIERS, CAP, WAIT, FREE, PITY, INK, OPEN, UNLOCK } from '../data/economy.js'
import '../art/helpers.js' // builds t.cards for every theme
import { recordPack, recordWonder, recordUpgrade, recordBattle } from './stats.js'
import { KEY, load, freshSave, freshSettings, RECENT_MAX } from './save.js'
import { rollPack, pickCard, accrue, accrueFree, claimFree, untilFree as freeIn, hotDrop } from './economy.js'
import * as P from './progress.js'
import { tellFor } from './opening.js'
import * as D from './dupes.js'
import * as A from './arcade.js' // Arcade (Part 13)
import { seeded } from './rand.js'

export { KEY }

let S = freshSave()
try { S = load(localStorage) } catch (e) {}

// Arcade (Part 13): a Rip Battle bonus still owed (the player left mid-reveal) is paid now.
if (S.battleDue > 0) { S.coins += S.battleDue; S.battleDue = 0 }
const save = () => { P.noteAchievements(S); try { localStorage.setItem(KEY, JSON.stringify(S)) } catch (e) {} }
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

// The game's clock for day-based rules (missions, streak, Hot Drop). Dev only: window.__ripz.days(n) moves it n days on.
let dayShift = 0
/** Now, as a Date (shifted in dev only). */
export const today = () => new Date(Date.now() + dayShift)

/** The player's level, from XP. */
export const level = () => P.levelFor(S.xp)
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
  const w = A.accrueWonder(S.wonder), wgot = w.n !== S.wonder.n // Arcade: a Wonder Pick charge
  S.wonder = w
  const newDay = P.syncMissions(S, today()) // a new day or week: fresh missions, and the streak card re-reads the date
  if (paid || got || wgot || newDay) { save(); emit() }
}

/** Free Triples ready to claim. */
export const freeCount = () => accrueFree(S.free).n
/** Milliseconds until the next free Triple, or null while the stack is full. */
export const untilFree = () => freeIn(S.free)
/** Cards left until each pity guarantee: { epic, leg }. */
export const pityLeft = () => ({ epic: PITY.epic - S.pity.epic, leg: PITY.leg - S.pity.leg })
/** Today's Hot Drop: { theme, card }. */
export const hot = () => hotDrop(today())

// Dev only, stripped from the production build: window.__ripz.pity(epic, leg) sets the counters, and
// window.__ripz.force(ri) makes the last card of the next pack (or of each pack in the next Open x10) rarity `ri`.
let forced = null
if (import.meta.env.DEV) {
  window.__ripz = {
    pity: (epic = S.pity.epic, leg = S.pity.leg) => { S.pity = { epic, leg }; save(); emit() },
    force: (ri = 4, packs = 1) => { forced = { ri, packs } },
    coins: (n) => { S.coins = n; save(); emit() },
    xp: (n) => { S.xp = n; save(); emit() },
    days: (n = 0) => { dayShift = n * 86400000; if (P.syncMissions(S, today())) save(); emit() },
  }
}

// Opens one pack for `cost` coins (0 for a free one): rolls it with pity and today's Hot Drop, then records it.
function open(t, ti, cost, rand) {
  const tier = TIERS[ti]
  S.opened++
  const { pulls: rolled, pity } = rollPack(t, tier, S.pity, rand, hotDrop(today()))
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
  const rs = rolled.map((r) => r.ri)
  P.track(S, 'packOpened')
  rs.forEach((ri) => P.track(S, 'cardPulled', 1, ri))
  if (t.id === hotDrop(today()).theme.id) P.track(S, 'hotDropOpened')
  const xp = P.awardXp(S, P.xpOf(rs)) // XP for every card; a new level pays its reward here, once
  save(); emit()
  return { pulls, rs, xp, tell: tellFor(rs, rand) } // the tear line's colour is decided here, with the pack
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
  return { packs, xp: P.mergeXp(packs.map((p) => p.xp)) }
}

/** Opens one free Triple in theme `t`, if one is ready. Counts toward pity and stats at cost 0. Returns the pulls, or null. */
export function openFree(t, rand = Math.random) {
  const f = claimFree(S.free)
  if (!f) return null
  S.free = f
  return open(t, FREE.tier, 0, rand)
}

/** Opens a reward pack from the stash (`freePacks[i]`) in theme `t`; the player picked the theme. Returns the pulls, or null. */
export function openStash(i, t, rand = Math.random) {
  const p = S.freePacks[i], ti = p ? TIERS.findIndex((x) => x.id === p.tier) : -1
  if (ti < 0 || !unlocked(TIERS[ti].lvl)) return null
  S.freePacks.splice(i, 1)
  return { ti, ...open(t, ti, 0, rand) }
}

// Applies a result from src/state/dupes.js: a success replaces the save, a refusal changes nothing.
// `ev` names the progression event it counts as (dupeSold, dupeShredded, forged), with `n` of them.
function apply(r, ev, n = r.count) {
  if (r.ok) { S = r.S; if (ev) P.track(S, ev, n); save(); emit() }
  return r
}

export { sellValue, shredValue, craftCost, totals as dupeTotals, forgePool, forgeDefault, packDupes } from './dupes.js'
export const ink = () => S.ink || 0

/** Sells one spare copy of a card for coins. */
export const sellOne = (c) => apply(D.sell(S, c.key, 1), 'dupeSold')

/** Shreds `n` spare copies of a card into Ink. Returns the result ({ ok, ink, ... }). */
export const shredCard = (c, n = 1) => apply(D.shred(S, c.key, n), 'dupeShredded')
/** Sells every spare copy that fits `filter` ({ themeId, ri }, both optional). Returns { ok, count, coins }. */
export const sellDupes = (filter) => apply(D.sellAll(S, filter), 'dupeSold')
/** Shreds every spare copy that fits `filter` into Ink. Returns { ok, count, ink }. */
export const shredDupes = (filter) => apply(D.shredAll(S, filter), 'dupeShredded')
/** Crafts a card the player does not own, for Ink. Returns { ok, cost, ... }. */
export const craftCard = (c) => apply(D.craft(S, c.key))
/** Forges 5 spare copies (`keys`) of rarity `ri` in a theme into one card a rarity up. Returns { ok, key, isNew }. */
export const forgeCards = (themeId, ri, keys, rand = Math.random) => apply(D.forge(S, themeId, ri, keys, rand), 'forged', 1)
/** Pull summary (Part 11): sell the duplicates from one pack's `pulls` for coins. Never a last copy. */
export const sellPackDupes = (pulls) => apply(D.sellPack(S, pulls), 'dupeSold')
/** Pull summary (Part 11): shred the duplicates from one pack's `pulls` into Ink. Never a last copy. */
export const shredPackDupes = (pulls) => apply(D.shredPack(S, pulls), 'dupeShredded')

// Progression (Part 12). The pure rules are in progress.js; each of these saves a success and changes nothing on a refusal.
const done = (r) => { if (r.ok) { save(); emit() } return r }
/** Counts an event from outside this module (the Arcade: battleWon, wonderPicked). */
export const event = (name, n = 1) => { P.track(S, name, n); save(); emit() }
/** Claims today's login reward. */
export const claimStreakDay = () => done(P.claimStreak(S, today()))
/** Claims a finished mission (`scope` 'd' or 'w'). */
export const claimMissionReward = (scope, i) => done(P.claimMission(S, scope, i))
/** Claims a collection reward by id (milestone, category set, rarity badge or achievement). */
export const claimReward = (id) => done(P.claimItem(S, id))
/** Closes the welcome-back banner. */
export const dismissWelcome = () => { S.welcome = false; save(); emit() }
/** The login calendar's state for today. */
export const streak = () => P.streakInfo(S, today())
/** Collection score. */
export const score = () => P.collectionScore(S)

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

// ---- Arcade (Part 13): Wonder Pick, Upgrader, Rip Battle. The rules are pure, in arcade.js. ----
/** Wonder Pick charges ready. */
export const wonderCharges = () => A.accrueWonder(S.wonder).n
/** Milliseconds until the next Wonder Pick charge, or null while full. */
export const untilWonderCharge = () => A.untilWonder(S.wonder)

let wonderOpen = null // the CPU's pack of the Wonder Pick in play (kept here so the screen cannot swap it)
/** Spends a charge and deals a CPU player's 5-card pack: { theme, handle, cards }, or null (locked, or no charge). */
export function wonderStart(rand = Math.random) {
  if (!unlocked(UNLOCK.arcade)) return null
  const w = A.claimWonder(S.wonder)
  if (!w) return null
  S.wonder = w
  wonderOpen = A.wonderPack(rand)
  save(); emit()
  return wonderOpen
}
/** The player turned over face-down slot `slot`. Decided now with rand, then added like a pulled card (stats, Ink, XP, missions).
 *  Returns { c, isNew, got, slots, xp }, or null if no Wonder Pick is in play. */
export function wonderTake(slot, rand = Math.random) {
  if (!wonderOpen) return null
  const pack = wonderOpen
  wonderOpen = null
  const { got, slots } = A.wonderDeal(pack.cards, slot, rand)
  const c = pack.cards[got], isNew = !own(c)
  S.owned[c.key] = own(c) + 1
  S.ink = (S.ink || 0) + INK.perCard
  recordWonder(S.stats, { key: c.key, ri: c.ri, isNew })
  S.recent = [c.key].concat(S.recent.filter((k) => k !== c.key)).slice(0, RECENT_MAX)
  P.track(S, 'cardPulled', 1, c.ri)
  P.track(S, 'wonderPicked')
  const xp = P.awardXp(S, P.xpOf([c.ri]))
  save(); emit()
  return { c, isNew, got, slots, xp }
}

let forcedUp = null, forcedBattle = null // dev only (see window.__ripz below)
/** Upgrader: stakes a spare copy for a rarer card in its theme. The dial only shows what is decided here (arcade.js upgrade()). */
export function upgradeCards(stakeKey, targetKey, rand = Math.random) {
  if (import.meta.env.DEV && forcedUp) { const f = forcedUp; forcedUp = null; rand = () => (f === 'win' ? 0 : 0.9999) }
  const r = A.upgrade(S, stakeKey, targetKey, rand)
  if (r.ok) { S = r.S; recordUpgrade(S.stats, r.win); save(); emit() }
  return r
}

/** Rip Battle: pays for the pack, rolls both packs (no pity), and keeps the player's cards. The bonus is owed (saved) until
 *  battleSettle() is called when the reveal ends. Returns { me, rival, mine, theirs, handle, outcome, bonus, xp, tier }, or null. */
export function battleStart(t, ti, rand = Math.random) {
  const tier = TIERS[ti]
  if (!tier || !unlocked(tier.lvl) || S.coins < tier.cost) return null
  S.coins -= tier.cost
  if (import.meta.env.DEV && forcedBattle) {
    const want = forcedBattle
    forcedBattle = null
    for (let n = 1; n < 20000; n++) {
      const b = A.battlePacks(t, tier, seeded(n))
      if (A.battleOutcome(tier, b.mine, b.theirs).outcome === want) { rand = seeded(n); break }
    }
  }
  const b = A.battlePacks(t, tier, rand)
  const handle = A.cpuHandle(rand)
  const { outcome, bonus } = A.battleOutcome(tier, b.mine, b.theirs)
  S.opened++
  S.ink = (S.ink || 0) + tier.n * INK.perCard
  const me = b.me.map(({ c, ri }) => { const isNew = !own(c); S.owned[c.key] = own(c) + 1; return { c, ri, isNew } })
  recordPack(S.stats, ti, tier.cost, me.map((p) => ({ key: p.c.key, ri: p.ri, isNew: p.isNew })))
  const keys = [...new Set(me.map((p) => p.c.key))]
  S.recent = keys.concat(S.recent.filter((k) => !keys.includes(k))).slice(0, RECENT_MAX)
  P.track(S, 'packOpened')
  me.forEach((p) => P.track(S, 'cardPulled', 1, p.ri))
  recordBattle(S.stats, outcome, bonus)
  if (outcome === 'win') { P.track(S, 'battleWon'); S.battleDue = bonus }
  const xp = P.awardXp(S, P.xpOf(me.map((p) => p.ri)))
  save(); emit()
  return { me, rival: b.rival, mine: b.mine, theirs: b.theirs, handle, outcome, bonus, xp, tier }
}
/** Pays the bonus a won battle is owed (once). Called when the reveal ends or is skipped. */
export function battleSettle() {
  if (!(S.battleDue > 0)) return 0
  const n = S.battleDue
  S.coins += n; S.battleDue = 0
  save(); emit()
  return n
}

// Dev only: window.__ripz.charge(n) sets the Wonder Pick charges, give(key, n) sets copies owned, upgrade('win'|'loss') and
// battle('win'|'loss'|'tie') force the next Upgrader or Rip Battle result (a seeded search), level(n) sets the level.
if (import.meta.env.DEV) {
  Object.assign(window.__ripz, {
    charge: (n = 2) => { S.wonder = { n, last: Date.now() }; save(); emit() },
    give: (key, n = 2) => { if (BY[key]) { S.owned[key] = n; save(); emit() } },
    upgrade: (v = 'win') => { forcedUp = v },
    battle: (v = 'win') => { forcedBattle = v },
    level: (n = 3) => { S.xp = P.xpAt(n); save(); emit() },
  })
}
