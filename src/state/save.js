// Pure load and migrate logic for the CT Ripz 2 save (spec 5.1). No React and no global
// localStorage: callers pass a storage object (localStorage in the app, a fake in tests).
// Only src/state/game.js writes the save.
import { START, FREE, PITY } from '../data/economy.js'
import { loadStats, freshStats } from './stats.js'
import { accrue, accrueFree, freshPity } from './economy.js'
import { freshLeague, loadLeague, syncLeague } from './social.js'
import { freshWonder, loadWonder, accrueWonder } from './arcade.js' // Arcade (Part 13)
import { freshMissions, freshStreak, loadProgress, syncMissions, backfill, noteAchievements } from './progress.js'

export const KEY = 'ctripz-v3'
export const OLD_KEY = 'packrip-v2' // Classic's save: read once to copy, never written
export const RECENT_MAX = 7

export const freshSettings = () => ({ sound: true, haptics: true, speed: 'normal', reel: false })

/** A new player's save. A brand-new player starts with one free Triple ready, so they can rip at once. */
export const freshSave = (now = Date.now()) => syncDay({
  v: 3, coins: START, ink: 0, opened: 0, owned: {}, last: now, recent: [], stats: freshStats(now),
  xp: 0, pity: freshPity(), free: { n: 1, last: now }, freePacks: [], settings: freshSettings(),
  claimed: {}, counts: {}, achievements: {}, missions: freshMissions(), streak: freshStreak(),
  league: freshLeague(), // Part 14: the week, the score it started with, and results waiting for the results screen
  wonder: freshWonder(now), // Arcade (Part 13): Wonder Pick charges { n, last }
}, now)
function syncDay(S, now) { syncMissions(S, new Date(now)); syncLeague(S, new Date(now)); return S }

const usable = (s) => !!s && typeof s == 'object' && !!s.owned && typeof s.owned == 'object' && typeof s.coins == 'number' && isFinite(s.coins)

function read(storage, key) {
  try {
    const raw = storage.getItem(key)
    return raw == null ? undefined : JSON.parse(raw)
  } catch (e) { return null } // there, but broken
}

/** Fills in every missing or damaged field of a usable save with its default. */
export function fill(s, now = Date.now()) {
  const S = Object.assign(freshSave(now), s, { v: 3 })
  const owned = {}
  for (const [k, n] of Object.entries(s.owned)) if (typeof n == 'number' && n >= 1) owned[k] = Math.floor(n)
  S.owned = owned
  S.coins = Math.max(0, Math.floor(s.coins))
  if (typeof S.opened != 'number' || !(S.opened >= 0)) S.opened = 0
  if (typeof S.last != 'number' || !isFinite(S.last)) S.last = now
  S.recent = Array.isArray(s.recent) ? [...new Set(s.recent.filter((k) => typeof k == 'string'))].slice(0, RECENT_MAX) : []
  S.stats = loadStats({ stats: s.stats, recent: S.recent }, now)
  S.ink = typeof s.ink == 'number' && isFinite(s.ink) && s.ink >= 0 ? Math.floor(s.ink) : 0
  if (typeof S.xp != 'number' || !(S.xp >= 0)) S.xp = 0
  const cnt = (v, max) => (typeof v == 'number' && v >= 0 ? Math.min(max - 1, Math.floor(v)) : 0)
  S.pity = { epic: cnt(s.pity?.epic, PITY.epic), leg: cnt(s.pity?.leg, PITY.leg) }
  const f = s.free && typeof s.free == 'object' ? s.free : {}
  S.free = { n: typeof f.n == 'number' && f.n >= 0 ? Math.min(FREE.max, Math.floor(f.n)) : 0, last: typeof f.last == 'number' && isFinite(f.last) ? f.last : now }
  S.freePacks = Array.isArray(s.freePacks) ? s.freePacks.filter((p) => p && typeof p == 'object' && typeof p.tier == 'string') : []
  const set = Object.assign(freshSettings(), s.settings && typeof s.settings == 'object' ? s.settings : null)
  for (const k of ['sound', 'haptics', 'reel']) set[k] = typeof set[k] == 'boolean' ? set[k] : freshSettings()[k]
  if (set.speed !== 'fast') set.speed = 'normal'
  S.settings = set
  Object.assign(S, loadProgress(s))
  S.welcome = s.welcome === true
  S.league = loadLeague(s.league)
  S.wonder = loadWonder(s.wonder, now) // Arcade (Part 13)
  return S
}

/**
 * Loads the save from `storage`:
 * - a ctripz-v3 save is filled in and used;
 * - with none, a packrip-v2 save is copied once (coins, owned, opened, recent, stats) and marked
 *   `migratedFrom: 'packrip-v2', backfilled: false`, then backfilled once (XP, claimed rewards, welcome bundle);
 * - anything broken falls back to a fresh save. A broken ctripz-v3 never re-copies packrip-v2.
 * Free coins earned while closed are paid on load (stopping at CAP).
 * Nothing is written here: the caller saves the result under KEY, so a second load reads it back.
 */
export function load(storage, now = Date.now()) {
  let S
  const mine = read(storage, KEY)
  if (mine !== undefined) S = usable(mine) ? fill(mine, now) : freshSave(now)
  else {
    const old = read(storage, OLD_KEY)
    if (usable(old)) {
      const { coins, owned, opened, recent, stats } = old
      // `last` starts now: Classic's own coin timer must not pay back-dated coins here.
      S = fill({ coins, owned, opened, recent, stats, last: now }, now)
      S.migratedFrom = OLD_KEY
      S.backfilled = false
    } else S = freshSave(now)
  }
  if (S.migratedFrom && !S.backfilled) backfill(S) // once, for a copied save
  syncMissions(S, new Date(now))
  syncLeague(S, new Date(now)) // Part 14: settle a finished league week
  noteAchievements(S)
  Object.assign(S, accrue(S.coins, S.last, now))
  S.free = accrueFree(S.free, now)
  S.wonder = accrueWonder(S.wonder, now) // Arcade (Part 13): charges built up while closed
  return S
}
