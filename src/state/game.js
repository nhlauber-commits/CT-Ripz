// Game state for CT Ripz 2. The one module that saves: localStorage key `ctripz-v3`.
// On first start a Classic save (packrip-v2) is copied across once and never written (src/state/save.js).
import { useSyncExternalStore } from 'react'
import { R, T } from '../data/game.js'
import { TIERS, CAP, WAIT, PITY, OPEN, FEED, FREE, WONDER } from '../data/economy.js'
import '../art/helpers.js' // builds t.cards for every theme
import { KEY, load, brokenRaw, brokenBackupKey, freshSave, freshSettings } from './save.js'
import { pickCard, accrue, accrueFree, untilFree as freeIn, hotDrop, loadChase, legendaryShares, newChance as chanceNew } from './economy.js'
import * as PK from './packs.js'
import * as P from './progress.js'
import * as D from './dupes.js'
import * as SO from './social.js'
import * as A from './arcade.js' // Arcade (Part 13)
import * as AP from './arcadeApply.js'
import * as ST from './stars.js' // CT Ripz 3
import * as SD from './showdown.js'
import { seeded } from './rand.js'

export { KEY }

let S = freshSave()
// A broken ctripz-v3 is kept under BROKEN_KEY before the fresh save replaces it, so it can still be rescued by hand.
try { const bad = brokenRaw(localStorage); if (bad != null) { const k = brokenBackupKey(localStorage, Date.now()); if (k) localStorage.setItem(k, bad) } } catch (e) {}
try { S = load(localStorage) } catch (e) {}

// Arcade (Part 13): a Rip Battle bonus still owed (the player left mid-reveal) is paid now.
if (S.battleDue > 0) { S.coins += S.battleDue; S.battleDue = 0 }
let broken = false // the last save did not reach localStorage (full or blocked)
const save = () => { P.noteAchievements(S); try { localStorage.setItem(KEY, JSON.stringify(S)); broken = false } catch (e) { broken = true } }
/** Whether the last save failed, so the screen can say so. */
export const saveFailed = () => broken
save() // a copied save now lives under ctripz-v3, so the next start never copies again

let version = 0
const subs = new Set()
const emit = () => { version++; subs.forEach((f) => f()) }
const subscribe = (f) => { subs.add(f); return () => subs.delete(f) }
// Another tab saved: take its save, so this one never writes an older copy over it. Not saved again here (that would echo).
if (typeof window != 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { try { S = load(localStorage); emit() } catch (x) {} } })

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
  const f = accrueFree(S.free), got = f.n !== S.free.n
  if (f.n !== S.free.n || (f.n < FREE.max && f.last !== S.free.last)) S.free = f // a full stack only moves `last` (the claim restarts the timer from its own now), so nothing is reassigned every second
  const w = A.accrueWonder(S.wonder), wgot = w.n !== S.wonder.n // Arcade: a Wonder Pick charge
  if (w.n !== S.wonder.n || (w.n < WONDER.max && w.last !== S.wonder.last)) S.wonder = w
  const newDay = P.syncMissions(S, today()) // a new day or week: fresh missions, and the streak card re-reads the date
  const newWeek = SO.syncLeague(S, today()) // Part 14: a new Monday settles the league week
  if (paid || got || wgot || newDay || newWeek) { save(); emit() }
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
    days: (n = 0) => { dayShift = n * 86400000; const a = P.syncMissions(S, today()), b = SO.syncLeague(S, today()); if (a || b) save(); emit() },
  }
}

// Packs (src/state/packs.js decides; these save and emit). The dev force hook swaps the last card of the next pack(s).
const force = import.meta.env.DEV ? (rolled, t, rand) => {
  if (!forced) return
  rolled[rolled.length - 1] = { c: pickCard(t, forced.ri, rand), ri: forced.ri }
  if (--forced.packs < 1) forced = null
} : null
const saved = (r) => { if (r) { save(); emit() } return r }

/** Buys and opens one pack. Returns { pulls, rs, xp, tell }, or null if it is locked or there are not enough coins. */
export const openPack = (t, ti, rand = Math.random) => saved(PK.buyPack(S, t, ti, rand, today(), force))

/** Whether the player can afford an Open x10 of tier `ti` (and has it unlocked). */
export const canTen = (ti) => PK.canBuy(S, ti, OPEN.ten)

/** Open x10: buys and opens OPEN.ten packs of one tier back to back, paid in coins (never stashed free packs).
 *  Returns { packs: [{ pulls, rs, tell }], xp }, or null unless all of them can be paid for. */
export const openTen = (t, ti, rand = Math.random) => saved(PK.buyTen(S, t, ti, rand, today(), force))

/** Opens one free Triple in theme `t`, if one is ready. Counts toward pity and stats at cost 0. Returns the pulls, or null. */
export const openFree = (t, rand = Math.random) => saved(PK.openFreeInto(S, t, rand, today(), force))

/** Opens a reward pack from the stash (`freePacks[i]`, which must still be a `tier` pack) in theme `t`. Returns the pulls, or null. */
export const openStash = (i, t, tier = null, rand = Math.random) => saved(PK.openStashInto(S, i, t, rand, today(), force, tier))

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
// Bulk sales hold back the copies stars still need while the "Keep spares for stars" setting is on.
const keeping = (f) => ({ ...f, keep: S.settings.keep })
/** Sells every spare copy that fits `filter` ({ themeId, ri }, both optional). Returns { ok, count, coins }. */
export const sellDupes = (filter) => apply(D.sellAll(S, keeping(filter)), 'dupeSold')
/** Shreds every spare copy that fits `filter` into Ink. Returns { ok, count, ink }. */
export const shredDupes = (filter) => apply(D.shredAll(S, keeping(filter)), 'dupeShredded')
/** Crafts a card the player does not own, for Ink. Returns { ok, cost, ... }. */
export const craftCard = (c) => apply(D.craft(S, c.key))
/** Forges 5 spare copies (`keys`) of rarity `ri` in a theme into one card a rarity up. Returns { ok, key, isNew }. */
export const forgeCards = (themeId, ri, keys, rand = Math.random) => apply(D.forge(S, themeId, ri, keys, rand), 'forged', 1)
/** Pull summary (Part 11): sell the duplicates from one pack's `pulls` for coins. Never a last copy. */
export const sellPackDupes = (pulls) => apply(D.sellPack(S, pulls, S.settings.keep), 'dupeSold')
/** Pull summary (Part 11): shred the duplicates from one pack's `pulls` into Ink. Never a last copy. */
export const shredPackDupes = (pulls) => apply(D.shredPack(S, pulls, S.settings.keep), 'dupeShredded')

/** What the pack's duplicates would pay now, less any kept for stars: { count, coins, ink }. */
export const packPays = (pulls) => D.packTotals(S, pulls, S.settings.keep)

// ---- CT Ripz 3: stars, the chase card and Showdown. The rules are in stars.js, economy.js and showdown.js. ----
export { starsOf, starCheck, starTotal, starReady } from './stars.js'
/** Adds a star to a card. Returns { ok, stars, ink, copies } or { ok: false, why }. */
export const starCard = (c) => apply(ST.starUp(S, c.key), 'starred')
/** Adds every star the spares and Ink allow ({ themeId } optional). Returns { ok, count, ink, copies }. */
export const starAll = (filter) => apply(ST.starUpAll(S, filter), 'starred')
/** Chooses the chase card (a Legendary), or none with null. A miss already owed stays only with the same card. */
export function setChase(key) { S.chase = S.chase && S.chase.key === key ? S.chase : loadChase({ key }); save(); emit() }
/** The published chance of each Legendary in theme `t` today: Map of card key to share. */
export const legShares = (t) => legendaryShares(t, hot(), S.chase)
/** The chance that a card at the base odds from theme `t` is new to the player. */
export const newChance = (t) => chanceNew(S, t)

export { target as showTarget, scorePlay, bestPlay, cardOf, roundsOf, playsFor, swapsFor } from './showdown.js'
/** Rungs of today's Showdown ladder already paid. */
export const showPaid = () => SD.ladderPaid(S, today())
export const showStart = (themeId, rand = Math.random) => (arcadeOpen() ? done(SD.startRun(S, themeId, rand)) : { ok: false, why: 'locked' })
export const showSwap = (keys) => done(SD.swapCards(S, keys))
export const showPlay = (keys, rand = Math.random) => done(SD.playCards(S, keys, rand, today()))
export const showBoost = (id, rand = Math.random) => done(SD.pickBoost(S, id, rand))
export const showQuit = () => done(SD.quitRun(S))
/** Whether the player's level has opened the Arcade. */
export const arcadeOpen = () => AP.arcadeOpen(S)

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
/** Claims every finished mission and collection reward at once. Returns { ok, count, coins, ink, packs }. */
export const claimEverything = () => done(P.claimAll(S))
/** Rewards waiting: { binder, stats, theme, missions }. */
export const ready = () => ({ ...P.readyRewards(S), missions: P.readyMissions(S) })
/** Closes the note about missions that were paid at the reset. */
export const dismissNotice = () => { S.notice = 0; save(); emit() }
/** Closes the welcome-back banner. */
export const dismissWelcome = () => { S.welcome = false; save(); emit() }
/** The login calendar's state for today. */
export const streak = () => P.streakInfo(S, today())
/** Collection score. */
export const score = () => P.collectionScore(S)

// Simulated social (Part 14). The rules are in social.js; these read the save and the game's clock.
/** Big pulls (Epic or better) from the last FEED.window: CPU players and the player's own, newest first. */
let feedMemo = { key: '', list: [] }
export const bigPulls = (now = today().getTime()) => {
  const key = Math.floor(now / FEED.slotMs) + ':' + S.stats.log.length + ':' + (S.stats.log[0]?.t || 0) // one list per feed slot and pull
  if (feedMemo.key !== key) feedMemo = { key, list: SO.feed(now - FEED.window, now, SO.minePulls(S, BY)) }
  return feedMemo.list
}
/** The league table for this week with the player's gain so far. */
export const leagueNow = () => SO.league(S.league.week, { gain: SO.leaguePoints(S).total, at: today().getTime(), div: S.league.div })
/** This week's league points by source: { cards, missions, show, total }. */
export const leaguePoints = () => SO.leaguePoints(S)
/** The lifetime standing: the player's total collection score against the CPU players'. */
export const lifetimeNow = () => SO.lifetime(today().getTime(), P.collectionScore(S))
/** The finished league week waiting on the results screen, or null. */
export const leagueResult = () => SO.pending(S)
/** Claims a league result (once): pays 1st a Mega, 2nd a Triple, 3rd 500 coins. */
export const claimLeagueResult = (week) => done(SO.claimLeague(S, week))
/** The table of a finished week, as the results screen shows it. */
export const leagueOf = (week) => { const r = S.league.results.find((x) => x.week === week); return r && SO.league(week, { gain: r.gain, at: SO.weekEnd(week), div: r.div }) }

/** Changes one setting (sound, haptics, speed, reel). Unknown keys and values are ignored. */
export function setSetting(k, v) {
  const d = freshSettings()
  if (!(k in d)) return
  if (k === 'speed' ? v !== 'normal' && v !== 'fast' : typeof v != 'boolean') return
  S.settings = { ...S.settings, [k]: v }; save(); emit()
}

/** Start over: wipes coins and cards in ctripz-v3 only (Classic's save is untouched). Settings are kept.
 *  The fresh save is written, not removed, so Classic's save is never copied in again. */
export function reset() { wonder.clear(); S = { ...freshSave(), settings: S.settings }; save(); emit() }

// ---- Arcade (Part 13): Wonder Pick, Upgrader, Rip Battle. The rules are pure, in arcade.js. ----
/** Wonder Pick charges ready. */
export const wonderCharges = () => A.accrueWonder(S.wonder).n
/** Milliseconds until the next Wonder Pick charge, or null while full. */
export const untilWonderCharge = () => A.untilWonder(S.wonder)

const wonder = AP.wonderSession() // the Wonder Pick in play lives here so the screen cannot swap its pack
/** The CPU packs on offer: [{ theme, handle, cards }]. Rolled once and saved; they stay until one is used. */
export function wonderOffers(rand = Math.random) {
  const had = S.wonderPacks.length, list = wonder.offers(S, rand)
  if (!had) save() // no emit: this is read while rendering
  return list
}
/** A deal the player left before picking (a refresh or another tab), or null. */
export const wonderOpen = () => (S.wonderOpen ? A.fromOffer(S.wonderOpen) : null)
/** Spends a charge and deals CPU pack `pick` of the offers: { theme, handle, cards }, or null (locked, no charge, or a deal already open). */
export function wonderStart(pick = 0, rand = Math.random) {
  const p = wonder.start(S, rand, Date.now(), pick)
  if (p) { save(); emit() }
  return p
}
/** The player turned over face-down slot `slot`. Decided now with rand, then added like a pulled card (stats, Ink, XP, missions).
 *  Returns { c, isNew, got, slots, xp }, or null if no Wonder Pick is in play. */
export function wonderTake(slot, rand = Math.random) {
  const r = wonder.take(S, slot, rand)
  if (r) { save(); emit() }
  return r
}

let forcedUp = null, forcedBattle = null // dev only (see window.__ripz below)
/** Upgrader: stakes a spare copy for a rarer card in its theme. The dial only shows what is decided here (arcade.js upgrade()). */
export function upgradeCards(stakeKey, targetKey, rand = Math.random) {
  if (import.meta.env.DEV && forcedUp) { const f = forcedUp; forcedUp = null; rand = () => (f === 'win' ? 0 : 0.9999) }
  const r = AP.upgradeRun(S, stakeKey, targetKey, rand)
  if (r.ok) { S = r.S; save(); emit() }
  return r
}

/** Rip Battle: settles any bonus still owed, pays for the pack, rolls both packs (no pity) and keeps the player's cards. The new bonus is
 *  owed (saved) until battleSettle() is called when the reveal ends. Returns { me, rival, mine, theirs, handle, outcome, bonus, xp, tier }, or null. */
export function battleStart(t, ti, rand = Math.random) {
  const tier = TIERS[ti]
  if (import.meta.env.DEV && forcedBattle && tier) {
    const want = forcedBattle
    forcedBattle = null
    for (let n = 1; n < 20000; n++) {
      const b = A.battlePacks(t, tier, seeded(n), hot(), S.chase)
      if (A.battleOutcome(tier, b.mine, b.theirs).outcome === want) { rand = seeded(n); break }
      if (n === 19999) console.warn(`__ripz.battle: no seeded ${want} found for ${tier.name}; this battle is a normal roll`)
    }
  }
  const r = AP.battleRun(S, t, ti, rand, today())
  if (r) { save(); emit() }
  return r
}
/** Pays the bonus a won battle is owed (once). Called when the reveal ends or is skipped. */
export function battleSettle() {
  const n = AP.battleSettle(S)
  if (n) { save(); emit() }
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
    all: (n = 1, stars = 0) => { T.forEach((t) => t.cards.forEach((c) => { S.owned[c.key] = n; if (stars) S.stars[c.key] = stars })); save(); emit() }, // the whole collection
    ink: (n) => { S.ink = n; save(); emit() },
    level: (n = 3) => { S.xp = P.xpAt(n); save(); emit() },
  })
}
