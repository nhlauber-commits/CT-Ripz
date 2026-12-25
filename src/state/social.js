// Simulated social (spec 5.7, Part 14): CPU players, the live feed and the weekly league.
// Everything simulated sits behind feed(since), league(week) and claimLeague(week): synchronous for now, but they take
// and return plain data, so each could become a fetch later. No React, no localStorage; only src/state/game.js saves.
// CPU players are always shown with a CPU tag (`cpu: true` on every row and entry).
import { T } from '../data/game.js'
import { hash } from '../art/helpers.js' // also builds t.cards for every theme
import { TIERS, FEED, LEAGUE, LIFETIME, DIVISIONS, MOVES, POINTS } from '../data/economy.js'
import { HANDLES } from '../data/social.js'
import { seeded } from './rand.js'
import { rollPack } from './economy.js'
import { weekKey, grant, collectionScore } from './progress.js'

const DAY = 86400000
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

// ---- the live feed ----
/** CPU pulls of Epic or better in one time slot. The same slot always gives the same pulls, so reloads look continuous. */
const slotCache = new Map() // a slot never changes, so it is rolled once
export function slotPulls(slot) {
  let out = slotCache.get(slot)
  if (!out) {
    out = Object.freeze(rollSlot(slot).map((e) => Object.freeze(e))) // shared by every caller, so never changed
    if (slotCache.size > 4000) slotCache.clear()
    slotCache.set(slot, out)
  }
  return out
}
function rollSlot(slot) {
  const rand = seeded(hash('feed:' + slot))
  const tier = TIERS[Math.floor(rand() * Math.min(FEED.tiers, TIERS.length))]
  const t = T[Math.floor(rand() * T.length)]
  const who = HANDLES[Math.floor(rand() * HANDLES.length)]
  const at = slot * FEED.slotMs + Math.floor(rand() * FEED.slotMs)
  const { pulls } = rollPack(t, tier, null, rand, null) // the real odds, no pity
  return pulls.filter((p) => p.ri >= FEED.min).map((p, i) => ({ id: `cpu:${slot}:${i}`, t: at, who, cpu: true, key: p.c.key, n: p.c.n, ri: p.ri, theme: t.name }))
}

/**
 * The big pulls after `since` (ms) up to `now`, newest first: CPU pulls of Epic or better from the seeded clock
 * stream, plus `mine` (the player's own, already marked { cpu: false, who: 'You' }).
 */
export function feed(since, now = Date.now(), mine = []) {
  const from = Math.max(since, now - FEED.window * 4)
  const out = []
  for (let s = Math.floor(from / FEED.slotMs); s <= Math.floor(now / FEED.slotMs); s++) {
    for (const e of slotPulls(s)) if (e.t > from && e.t <= now) out.push(e)
  }
  for (const e of mine) if (e.t > from && e.t <= now) out.push(e)
  return out.sort((a, b) => b.t - a.t || (a.id < b.id ? -1 : 1))
}

/** The player's own Epic or better pulls from their pull log (S.stats.log: { k, t }), as feed entries. */
export function minePulls(S, byKey) {
  return S.stats.log.filter((e) => e.t > 0 && byKey[e.k] && byKey[e.k].ri >= FEED.min)
    .map((e, i) => ({ id: `me:${e.t}:${i}`, t: e.t, who: 'You', cpu: false, key: e.k, n: byKey[e.k].n, ri: byKey[e.k].ri, theme: byKey[e.k].t.name }))
}

// ---- the weekly league ----
/** The local Monday 00:00 that starts week `week` ('YYYY-MM-DD'), in ms, and the next Monday's. */
export const weekStart = (week) => { const [y, m, d] = week.split('-').map(Number); return new Date(y, m - 1, d).getTime() }
export const weekEnd = (week) => { const [y, m, d] = week.split('-').map(Number); return new Date(y, m - 1, d + 7).getTime() }

/** The division a save or result is in, always a valid index. */
const divOf = (d) => clamp(Number.isInteger(d) ? d : 0, 0, DIVISIONS.length - 1)
/** The 20 CPU players of one week in one division (an index into DIVISIONS): [{ name, final, e }], the handles picked by a seeded shuffle of the list. */
export function roster(week, div = 0) {
  const D = DIVISIONS[divOf(div)]
  const rand = seeded(hash('lg:' + week + (div ? ':' + div : '')))
  const pool = HANDLES.slice()
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]] }
  return pool.slice(0, LEAGUE.cpus).map((name) => {
    const skill = seeded(hash('skill:' + name))() // the CPU's steady strength, the same every week
    const u = LEAGUE.skill * skill + (1 - LEAGUE.skill) * rand()
    const [e0, e1] = LEAGUE.e
    return { name, final: Math.round(D.low + (D.high - D.low) * Math.pow(u, LEAGUE.skew)), e: e0 + (e1 - e0) * rand() }
  })
}

/**
 * The table for `week` (a Monday key): the CPU players and the player ({ gain }), sorted best first.
 * Rows are { rank, name, cpu, you, gain }. `at` is the time to show (ms); at or after the week's end it is the final table.
 * Returns { week, rows, rank (the player's place), gain, p (0 to 1 through the week), final, left (ms to the reset) }.
 */
export function league(week, { gain = 0, at = Date.now(), div = 0 } = {}) {
  const a = weekStart(week), b = weekEnd(week)
  const p = clamp((at - a) / (b - a), 0, 1)
  const rows = roster(week, div).map((c) => ({ name: c.name, cpu: true, you: false, gain: Math.floor(c.final * Math.pow(p, c.e)) }))
  rows.push({ name: 'You', cpu: false, you: true, gain: Math.max(0, Math.floor(gain)) })
  // best first; on a tie the CPU stays ahead of the player
  rows.sort((x, y) => y.gain - x.gain || (x.you ? 1 : y.you ? -1 : 0))
  rows.forEach((r, i) => { r.rank = i + 1 })
  return { week, div: divOf(div), rows, rank: rows.find((r) => r.you).rank, gain: rows.find((r) => r.you).gain, p, final: p >= 1, left: Math.max(0, b - at) }
}

// ---- lifetime standing ----
/** The 20 CPU players of the lifetime table: a fixed seeded pick of the handles, each with a start score and a weekly rate. */
const lifeRoster = (() => {
  const rand = seeded(hash('life'))
  const pool = HANDLES.slice()
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]] }
  const [s0, s1] = LIFETIME.start, [r0, r1] = LIFETIME.rate
  return pool.slice(0, LEAGUE.cpus).map((name) => ({
    name, start: Math.round(s0 + (s1 - s0) * Math.pow(rand(), LIFETIME.skew)), rate: r0 + (r1 - r0) * rand(),
  }))
})()
/**
 * The lifetime table at time `now` (ms): the CPU players' total collection scores and the player's (`playerScore`).
 * A CPU total only rises. Rows are { rank, name, cpu, you, score }; no prizes. Returns { rows, rank, score }.
 */
export function lifetime(now = Date.now(), playerScore = 0) {
  const [y, m, d] = LIFETIME.epoch
  const weeks = Math.max(0, (now - new Date(y, m - 1, d).getTime()) / (7 * DAY))
  const rows = lifeRoster.map((c) => ({ name: c.name, cpu: true, you: false, score: Math.min(LIFETIME.cap, Math.floor(c.start + c.rate * weeks)) }))
  rows.push({ name: 'You', cpu: false, you: true, score: Math.max(0, Math.floor(playerScore)) })
  rows.sort((a, b) => b.score - a.score || (a.you ? 1 : b.you ? -1 : 0))
  rows.forEach((r, i) => { r.rank = i + 1 })
  const me = rows.find((r) => r.you)
  return { rows, rank: me.rank, score: me.score }
}

// ---- the player's league record (S.league) ----
/** div: the division (index into DIVISIONS). pts: this week's points from missions. round: this week's best Showdown round. */
export const freshLeague = () => ({ week: '', start: 0, results: [], div: 0, pts: 0, round: 0 })
/** This week's league points and where they came from: { cards, missions, show, total }. */
export function leaguePoints(S) {
  const cards = Math.max(0, collectionScore(S) - S.league.start), missions = S.league.pts || 0, show = (S.league.round || 0) * POINTS.round
  return { cards, missions, show, total: cards + missions + show }
}
/** Where a finish in place `rank` leads: 1 up a division, -1 down, 0 stays. */
export function moveFor(rank, div) {
  if (rank <= MOVES.up && div < DIVISIONS.length - 1) return 1
  if (rank > LEAGUE.cpus + 1 - MOVES.down && div > 0) return -1
  return 0
}
const num = (v) => (typeof v == 'number' && isFinite(v) && v >= 0 ? Math.floor(v) : 0)
/** Repairs S.league from a loaded save. */
const newest = (a, b) => (a.week < b.week ? 1 : a.week > b.week ? -1 : 0)
export function loadLeague(s) {
  const l = s && typeof s == 'object' ? s : {}
  const results = (Array.isArray(l.results) ? l.results : [])
    .filter((r) => r && typeof r.week == 'string' && num(r.rank) >= 1)
    .map((r) => ({ week: r.week, rank: num(r.rank), gain: num(r.gain), div: divOf(r.div), claimed: !!r.claimed }))
  const byWeek = new Map() // one result per week: an older save may hold a duplicate (keep the claimed one)
  for (const r of results) if (!byWeek.has(r.week) || (r.claimed && !byWeek.get(r.week).claimed)) byWeek.set(r.week, r)
  const one = results.filter((r) => byWeek.get(r.week) === r)
  // every unclaimed result is kept (it still owes a prize); claimed ones are trimmed to LEAGUE.keep
  const kept = one.filter((r) => !r.claimed).concat(one.filter((r) => r.claimed).sort(newest).slice(0, LEAGUE.keep))
  return { week: typeof l.week == 'string' ? l.week : '', start: num(l.start), results: kept.sort((a, b) => (a.week < b.week ? 1 : -1)), div: divOf(l.div), pts: num(l.pts), round: num(l.round) }
}

/**
 * Keeps S.league on the current week. The first time it only starts the week (the player's score now is the starting
 * score). When a new Monday has begun, the week that ended is settled once: the player's final place is recorded as a
 * pending result for the results screen, and the counters for the achievements go up. Returns true if S changed.
 */
export function syncLeague(S, date = new Date()) {
  const now = weekKey(date), L = S.league
  if (L.week === now || L.week > now) return false // never move back: a clock that went back must not reopen a week
  const score = collectionScore(S)
  // After weeks closed, one result is right: the score cannot change while the game is closed, so all of the gain
  // happened in the last active week (L.week). The skipped weeks had no activity and pay nothing.
  if (L.week && !L.results.some((r) => r.week === L.week)) {
    const div = divOf(L.div), t = league(L.week, { gain: leaguePoints(S).total, at: weekEnd(L.week), div })
    L.results.unshift({ week: L.week, rank: t.rank, gain: t.gain, div, claimed: false })
    L.div = div + moveFor(t.rank, div)
    S.counts.divBest = Math.max(S.counts.divBest || 0, L.div)
    S.counts.leagueWeeks = (S.counts.leagueWeeks || 0) + 1
    if (t.rank === 1) S.counts.leagueFirst = (S.counts.leagueFirst || 0) + 1
    if (t.rank <= LEAGUE.rewards.length) S.counts.leaguePodium = (S.counts.leaguePodium || 0) + 1
    const open = L.results.filter((r) => !r.claimed), done = L.results.filter((r) => r.claimed).slice(0, LEAGUE.keep)
    L.results = open.concat(done).sort((a, b) => (a.week < b.week ? 1 : -1))
  }
  L.week = now; L.start = score; L.pts = 0; L.round = 0
  return true
}

/** 1 -> '1st', 2 -> '2nd', 11 -> '11th'. */
export const nth = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]) }

/** The reward for finishing in place `rank` (1-based), or null below the podium. */
export const prizeFor = (rank) => LEAGUE.rewards[rank - 1] || null

/** The division's weekly payment for a result (nothing for a week with no points). */
export const payFor = (r) => (r.gain > 0 ? DIVISIONS[divOf(r.div)].pay : 0)

/** Claims a finished week's result once: pays the prize (a stash pack or coins) and marks it. Below the podium it just closes. */
export function claimLeague(S, week) {
  const r = S.league.results.find((x) => x.week === week)
  if (!r) return { ok: false, why: 'none' }
  if (r.claimed) return { ok: false, why: 'claimed' }
  r.claimed = true
  const reward = prizeFor(r.rank)
  if (reward) grant(S, reward, 'league')
  const pay = payFor(r)
  if (pay) grant(S, { coins: pay }, 'league')
  return { ok: true, rank: r.rank, reward, pay }
}
/** The oldest finished week not yet claimed, or null. */
export const pending = (S) => S.league.results.filter((r) => !r.claimed).slice(-1)[0] || null
