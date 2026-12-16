// Part 14 simulated social: CPU handles, the live feed, the weekly league, its results and achievements.
import test from 'node:test'
import assert from 'node:assert/strict'
import { T } from '../src/data/game.js'
import '../src/art/helpers.js'
import { FEED, LEAGUE, LIFETIME, SCORE, ACHIEVEMENTS } from '../src/data/economy.js'
import { HANDLES } from '../src/data/social.js'
import * as SO from '../src/state/social.js'
import * as P from '../src/state/progress.js'
import { seeded } from '../src/state/rand.js'
import { load, freshSave, KEY, fill } from '../src/state/save.js'

const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) } }
const MON = new Date(2026, 11, 14, 0, 0, 0) // Monday 14 Dec 2026, local
const WEEK = P.weekKey(MON)

test('at least 60 made-up handles: unique, plain words, and a CPU every time', () => {
  assert.ok(HANDLES.length >= 60)
  assert.equal(new Set(HANDLES.map((h) => h.toLowerCase())).size, HANDLES.length)
  for (const h of HANDLES) assert.match(h, /^[A-Za-z0-9]{4,20}$/)
  const t = SO.league(WEEK, { gain: 10, at: SO.weekEnd(WEEK) })
  assert.equal(t.rows.length, LEAGUE.cpus + 1)
  assert.equal(new Set(t.rows.map((r) => r.name)).size, LEAGUE.cpus + 1)
  assert.equal(t.rows.filter((r) => r.cpu).length, LEAGUE.cpus)
  assert.ok(t.rows.filter((r) => !r.cpu).every((r) => r.you))
})

test('feed: the same time gives the same pulls, and only Epic or better ever shows', () => {
  const now = Date.UTC(2026, 11, 16, 12)
  const a = SO.feed(now - FEED.window, now), b = SO.feed(now - FEED.window, now)
  assert.deepEqual(a, b)
  assert.ok(a.length > 20)
  assert.ok(a.every((e) => e.cpu && e.ri >= 3 && e.who && e.key && e.t > now - FEED.window && e.t <= now))
  assert.deepEqual(a.map((e) => e.t), a.map((e) => e.t).sort((x, y) => y - x)) // newest first
  const later = SO.feed(now - FEED.window, now + 60000) // a reload a minute later keeps what was already there
  for (const e of a) assert.ok(later.some((l) => l.id === e.id))
  const mine = [{ id: 'me:1', t: now - 5, who: 'You', cpu: false, key: 'x', n: 'X', ri: 4 }]
  assert.ok(SO.feed(now - 1000, now, mine).some((e) => !e.cpu && e.who === 'You'))
})

test('feed: Epic against Legendary matches the real odds of 6 : 2, within 3%', () => {
  const t0 = Date.UTC(2026, 0, 1)
  const slots = 120000
  let epic = 0, leg = 0
  for (let s = 0; s < slots; s++) for (const e of SO.slotPulls(Math.floor(t0 / FEED.slotMs) + s)) { if (e.ri === 3) epic++; else if (e.ri === 4) leg++; else assert.fail('below Epic') }
  assert.ok(epic + leg > 10000)
  const share = epic / (epic + leg)
  assert.ok(Math.abs(share - 0.75) < 0.03, 'Epic share ' + share)
})

test('league: the same week and gain give the same table, sorted, with the CPU tag on every CPU', () => {
  const at = SO.weekStart(WEEK) + 3 * 86400000
  const a = SO.league(WEEK, { gain: 77, at }), b = SO.league(WEEK, { gain: 77, at })
  assert.deepEqual(a, b)
  for (let i = 1; i < a.rows.length; i++) assert.ok(a.rows[i - 1].gain >= a.rows[i].gain)
  assert.deepEqual(a.rows.map((r) => r.rank), a.rows.map((_, i) => i + 1))
  assert.notDeepEqual(a.rows.map((r) => r.name), SO.league(P.weekKey(new Date(2026, 11, 7)), { gain: 77, at }).rows.map((r) => r.name))
  assert.equal(SO.league(WEEK, { gain: 0, at: SO.weekStart(WEEK) }).rank, LEAGUE.cpus + 1) // all level at the start: the player is behind
})

test('league: CPU totals only rise through the week', () => {
  const start = SO.weekStart(WEEK), end = SO.weekEnd(WEEK)
  let prev = null
  for (let k = 0; k <= 28; k++) {
    const t = SO.league(WEEK, { at: start + ((end - start) * k) / 28 })
    const g = Object.fromEntries(t.rows.map((r) => [r.name, r.gain]))
    if (prev) for (const n in g) assert.ok(g[n] >= prev[n], n)
    prev = g
  }
  assert.ok(Object.values(prev).some((g) => g > 100))
})

test('the league resets exactly at local Monday 00:00', () => {
  const sun = new Date(2026, 11, 13, 23, 59, 59, 999), mon = new Date(2026, 11, 14, 0, 0, 0, 0)
  assert.equal(P.weekKey(sun), '2026-12-07')
  assert.equal(P.weekKey(mon), '2026-12-14')
  assert.equal(SO.weekEnd('2026-12-07'), mon.getTime())
  const S = freshSave(sun.getTime())
  assert.equal(S.league.week, '2026-12-07')
  assert.equal(SO.syncLeague(S, sun), false)
  assert.equal(S.league.results.length, 0)
  assert.equal(SO.syncLeague(S, mon), true)
  assert.equal(S.league.week, '2026-12-14')
  assert.equal(S.league.results.length, 1)
  assert.equal(S.league.results[0].week, '2026-12-07')
  assert.equal(SO.syncLeague(S, new Date(2026, 11, 14, 5)), false) // once
  assert.equal(S.league.results.length, 1)
})

test('score gained is measured from the week start, and settles into one pending result', () => {
  const S = freshSave(MON.getTime())
  S.owned = { 'animals:0': 1 }; S.league.start = 0 // nothing at the start; the score is now 1 or more
  const gain = P.collectionScore(S)
  assert.ok(gain >= 1)
  SO.syncLeague(S, new Date(2026, 11, 21))
  assert.equal(S.league.results[0].gain, gain)
  assert.equal(S.league.start, gain) // the new week starts from here
  assert.equal(SO.pending(S).week, WEEK)
  assert.equal(S.counts.leagueWeeks, 1)
})

test('a reward is claimed once: 1st a Mega, 2nd a Triple, 3rd 500 coins, the rest nothing', () => {
  const S = freshSave(MON.getTime())
  const coins = S.coins
  S.league.results = [1, 2, 3, 4].map((rank, i) => ({ week: '2026-11-0' + (i + 1), rank, gain: 5, claimed: false }))
  const r1 = SO.claimLeague(S, '2026-11-01')
  assert.deepEqual([r1.ok, r1.rank], [true, 1])
  assert.deepEqual(S.freePacks, [{ tier: 'mega', from: 'league' }])
  assert.equal(SO.claimLeague(S, '2026-11-01').ok, false)
  SO.claimLeague(S, '2026-11-02')
  assert.equal(S.freePacks[1].tier, 'triple')
  SO.claimLeague(S, '2026-11-03')
  assert.equal(S.coins, coins + 500)
  const r4 = SO.claimLeague(S, '2026-11-04')
  assert.equal(r4.ok, true); assert.equal(r4.reward, null)
  assert.equal(S.freePacks.length, 2); assert.equal(S.coins, coins + 500)
  assert.equal(SO.claimLeague(S, '2026-11-04').ok, false)
  assert.equal(SO.claimLeague(S, 'nope').ok, false)
  assert.equal(SO.pending(S), null)
})

test('1,000 simulated weeks: a typical player finishes 1st in 5% to 30% of them, and can finish anywhere', () => {
  const rand = seeded(2026)
  const places = new Set()
  let wins = 0, d = new Date(2026, 0, 5)
  for (let w = 0; w < 1000; w++, d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)) {
    const gain = Math.round(TYPICAL * (0.5 + rand())) // the fixed seeded play pattern: 50% to 150% of a typical week
    const t = SO.league(P.weekKey(d), { gain, at: SO.weekEnd(P.weekKey(d)) })
    places.add(t.rank)
    if (t.rank === 1) wins++
  }
  assert.ok(wins >= 50 && wins <= 300, wins + ' wins in 1000 weeks')
  assert.ok(places.has(1) && [...places].some((p) => p >= LEAGUE.cpus), 'finishes from 1st to near last')
  assert.ok(places.size >= 15)
})
// The weekly gain the CPU curve (LEAGUE) is tuned around: a mid-collection player's week. Kept as a named target on purpose:
// the Part 15 player sim (tests/sim/player.mjs) gains far more in its first week and almost nothing once its collection is done,
// so neither end is "typical". LEAGUE.low and LEAGUE.high are tuned so this gain wins 5% to 30% of weeks.
const TYPICAL = 140

test('a league week is settled across the reset in a loaded save, and old saves load', () => {
  const S = freshSave(MON.getTime())
  const store = mem({ [KEY]: JSON.stringify({ ...S, league: undefined }) }) // an older save with no league field
  const L = load(store, new Date(2026, 11, 16, 9).getTime())
  assert.equal(L.league.week, WEEK)
  assert.deepEqual(L.league.results, [])
  const next = load(mem({ [KEY]: JSON.stringify(L) }), new Date(2026, 11, 22, 9).getTime())
  assert.equal(next.league.week, '2026-12-21')
  assert.equal(next.league.results.length, 1)
  assert.equal(fill({ owned: {}, coins: 1, league: { week: 5, start: 'x', results: [null, { week: 'a', rank: 0 }, { week: '2026-11-02', rank: 2, gain: 9 }] } }).league.results.length, 1)
})

test('league achievements exist, count finishes and pay once', () => {
  const ids = ACHIEVEMENTS.filter((a) => /^lg/.test(a.id))
  assert.ok(ids.length >= 3)
  const S = freshSave(MON.getTime())
  S.counts = { leagueWeeks: 5, leagueFirst: 1, leaguePodium: 2 }
  assert.equal(P.claimItem(S, 'ach:lgwin1').ok, true)
  assert.equal(P.claimItem(S, 'ach:lgwin1').ok, false)
  assert.equal(P.claimItem(S, 'ach:lgwin5').ok, false)
  assert.equal(P.claimItem(S, 'ach:lgpod1').ok, true)
  assert.equal(P.claimItem(S, 'ach:lgweek5').ok, true)
})

test('a clock that goes back a week and forward again settles the week once', () => {
  const S = freshSave(MON.getTime())
  S.owned = { 'animals:0': 1 }
  const nextMon = new Date(2026, 11, 21), backWed = new Date(2026, 11, 9, 12)
  SO.syncLeague(S, nextMon)
  assert.equal(S.league.week, '2026-12-21')
  assert.equal(SO.syncLeague(S, backWed), false) // back in time: nothing moves
  assert.equal(S.league.week, '2026-12-21')
  SO.syncLeague(S, nextMon); SO.syncLeague(S, new Date(2026, 11, 28))
  assert.equal(S.league.results.filter((r) => r.week === WEEK).length, 1)
  assert.equal(S.league.results.length, 2) // WEEK and 2026-12-21, one each
  assert.equal(S.counts.leagueWeeks, 2)
})

test('a save with a duplicate result loads with one, and it can be claimed', () => {
  const dup = { week: '2026-12-07', rank: 1, gain: 9 }
  const L = SO.loadLeague({ week: '2026-12-14', start: 0, results: [{ ...dup, claimed: false }, { ...dup, claimed: true }, { ...dup, rank: 3, claimed: false }] })
  assert.equal(L.results.length, 1)
  assert.equal(L.results[0].claimed, true)
  const S = freshSave(MON.getTime())
  S.league = SO.loadLeague({ week: '2026-12-14', start: 0, results: [{ ...dup, claimed: false }, { ...dup, claimed: false }] })
  assert.equal(S.league.results.length, 1)
  assert.equal(SO.claimLeague(S, dup.week).ok, true)
  assert.equal(SO.pending(S), null)
})

test('loading keeps every unclaimed result, however many, and trims only claimed ones', () => {
  const results = []
  for (let i = 0; i < LEAGUE.keep + 15; i++) results.push({ week: `2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + Math.floor(i / 12)).padStart(2, '0')}`, rank: 2, gain: 1, claimed: i % 3 !== 0 })
  const L = SO.loadLeague({ week: '2026-12-14', start: 0, results })
  assert.equal(L.results.filter((r) => !r.claimed).length, results.filter((r) => !r.claimed).length)
  assert.equal(L.results.filter((r) => r.claimed).length, LEAGUE.keep)
  for (let i = 1; i < L.results.length; i++) assert.ok(L.results[i - 1].week > L.results[i].week, 'newest first')
})

test('weeks closed: one result for the last active week, nothing for the skipped weeks', () => {
  const S = freshSave(MON.getTime()) // week A = 2026-12-14, score 0 at its start
  S.owned = { 'animals:0': 1, 'animals:1': 1 } // played in week A
  const gain = P.collectionScore(S), coins = S.coins
  const back = new Date(2027, 0, 5, 10) // closed for three weeks, reopened in 2027-01-04's week
  SO.syncLeague(S, back)
  assert.equal(S.league.results.length, 1)
  assert.equal(S.league.results[0].week, WEEK)
  assert.equal(S.league.results[0].gain, gain)
  assert.equal(S.counts.leagueWeeks, 1)
  assert.equal(S.league.week, P.weekKey(back))
  assert.equal(S.league.start, gain) // the new week starts from the current score
  assert.equal(S.coins, coins); assert.equal(S.freePacks.length, 0) // nothing paid for the skipped weeks
})

test('lifetime: deterministic, sorted, CPU totals rise, a new player is near the bottom and a full collection is 1st', () => {
  const t0 = new Date(2026, 11, 14).getTime(), wk = 7 * 86400000
  const a = SO.lifetime(t0 + 3 * wk, 100), b = SO.lifetime(t0 + 3 * wk, 100)
  assert.deepEqual(a, b)
  for (let i = 1; i < a.rows.length; i++) assert.ok(a.rows[i - 1].score >= a.rows[i].score)
  assert.equal(a.rows.length, LEAGUE.cpus + 1)
  assert.ok(a.rows.filter((r) => r.cpu).length === LEAGUE.cpus)
  let prev = null
  for (let w = 0; w <= 60; w += 2) {
    const t = SO.lifetime(t0 + w * wk, 0), g = Object.fromEntries(t.rows.filter((r) => r.cpu).map((r) => [r.name, r.score]))
    if (prev) for (const n in g) assert.ok(g[n] >= prev[n])
    prev = g
  }
  const max = T.reduce((n, t) => n + t.cards.reduce((m, c) => m + SCORE[c.ri], 0), 0)
  assert.ok(max > LIFETIME.cap, 'a full collection beats every CPU cap')
  for (const w of [0, 4, 26, 200]) {
    assert.ok(SO.lifetime(t0 + w * wk, 0).rank >= LEAGUE.cpus - 1, 'score 0 is near the bottom')
    assert.equal(SO.lifetime(t0 + w * wk, max).rank, 1, 'every card is 1st')
  }
  assert.ok(SO.lifetime(t0 + 8 * wk, 2500).rank <= 8) // a dedicated collector climbs
})

test('loading sorts newest first before trimming: an out-of-order save keeps the newest claimed results', () => {
  const week = (i) => `2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + Math.floor(i / 12)).padStart(2, '0')}`
  const n = LEAGUE.keep + 6, results = []
  for (let i = 0; i < n; i++) results.push({ week: week(i), rank: 2, gain: 1, claimed: true })
  results.reverse() // oldest first
  const L = SO.loadLeague({ week: '2026-12-14', start: 0, results })
  const newest = results.map((r) => r.week).sort().reverse().slice(0, LEAGUE.keep)
  assert.deepEqual(L.results.map((r) => r.week), newest)
})
