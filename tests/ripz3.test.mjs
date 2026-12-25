// CT Ripz 3 rules that touch older systems: the chase card, divisions, Wonder Pick offers, Claim all, missed missions.
import test from 'node:test'
import assert from 'node:assert/strict'
import { T, R } from '../src/data/game.js'
import '../src/art/helpers.js'
import { TIERS, CHASE, DIVISIONS, LEAGUE, MOVES, POINTS, WONDER, MISSIONS } from '../src/data/economy.js'
import { freshSave, fill as normalize } from '../src/state/save.js'
import * as E from '../src/state/economy.js'
import * as SO from '../src/state/social.js'
import * as P from '../src/state/progress.js'
import * as AP from '../src/state/arcadeApply.js'
import { openInto } from '../src/state/packs.js'
import { seeded } from '../src/state/rand.js'

const t = T[0], legs = t.cards.filter((c) => c.ri === 4), want = legs[2]
const MON = new Date(2027, 0, 4, 12)

test('chase card: half of the theme\'s Legendaries, then certain after a miss, with rarity odds untouched', () => {
  const rand = seeded(11), hyper = TIERS[3]
  let chase = { key: want.key, miss: false }, miss = false, hits = 0, all = 0, fresh = 0, freshHits = 0
  const plain = [0, 0, 0, 0, 0], with_ = [0, 0, 0, 0, 0]
  const r2 = seeded(12)
  for (let i = 0; i < 40000; i++) {
    const r = E.rollPack(t, hyper, null, rand, null, chase)
    for (const p of r.pulls) {
      with_[p.ri]++
      if (p.ri !== 4) continue
      const hit = p.c.key === want.key
      if (miss) assert.ok(hit, 'a miss is always followed by the chase card')
      else { fresh++; if (hit) freshHits++ }
      miss = !hit; all++; if (hit) hits++
    }
    chase = r.chase
    E.rollPack(t, hyper, null, r2).pulls.forEach((p) => plain[p.ri]++)
  }
  assert.ok(Math.abs(freshHits / fresh - CHASE.share) < 0.03)
  assert.ok(hits / all > 0.62 && hits / all < 0.72, `overall ${hits / all}`)
  plain.forEach((n, ri) => assert.ok(Math.abs(n - with_[ri]) / n < 0.06, `rarity ${ri}: ${n} and ${with_[ri]}`))
})

test('chase card: published shares add up, other themes are not touched, and packs remember the miss', () => {
  const hot = { theme: t, card: legs[0] }
  for (const ch of [null, { key: want.key, miss: false }, { key: want.key, miss: true }]) for (const h of [null, hot, { theme: t, card: want }]) {
    const s = E.legendaryShares(t, h, ch)
    assert.equal(s.size, 4)
    assert.ok(Math.abs([...s.values()].reduce((a, b) => a + b, 0) - 1) < 1e-9)
    if (ch) assert.equal(s.get(want.key), ch.miss ? 1 : CHASE.share)
  }
  E.legendaryShares(T[1], null, { key: want.key, miss: true }).forEach((v) => assert.equal(v, 0.25))
  const S = freshSave(); S.chase = { key: want.key, miss: true }
  for (let i = 0, rand = seeded(4); i < 60; i++) openInto(S, T[1], 0, 0, rand, MON)
  assert.deepEqual(S.chase, { key: want.key, miss: true })
  assert.deepEqual(normalize({ coins: 0, owned: {}, chase: { key: t.cards[0].key } }).chase, null)
})

test('newChance: certain with nothing, zero with the whole theme', () => {
  const S = freshSave()
  assert.ok(Math.abs(E.newChance(S, t) - 1) < 1e-9)
  t.cards.filter((c) => c.ri === 0).forEach((c) => { S.owned[c.key] = 1 })
  assert.ok(Math.abs(E.newChance(S, t) - (1 - R[0].w / R.reduce((n, r) => n + r.w, 0))) < 1e-9)
  t.cards.forEach((c) => { S.owned[c.key] = 1 })
  assert.equal(E.newChance(S, t), 0)
})

test('divisions: harder ranges as they rise, top and bottom five move, ends stay put', () => {
  for (let d = 1; d < DIVISIONS.length; d++) {
    const mean = (x) => SO.roster('2027-01-04', x).reduce((n, c) => n + c.final, 0) / LEAGUE.cpus
    assert.ok(mean(d) > mean(d - 1)); assert.ok(DIVISIONS[d].pay > DIVISIONS[d - 1].pay)
  }
  assert.equal(SO.moveFor(MOVES.up, 0), 1); assert.equal(SO.moveFor(MOVES.up + 1, 0), 0)
  assert.equal(SO.moveFor(1, DIVISIONS.length - 1), 0)
  assert.equal(SO.moveFor(21, 0), 0); assert.equal(SO.moveFor(21, 2), -1); assert.equal(SO.moveFor(21 - MOVES.down, 2), 0)
})

test('a full collection can still win weeks: points from missions and Showdown move it up, a quiet week moves it down', () => {
  const S = freshSave(MON.getTime())
  T.forEach((x) => x.cards.forEach((c) => { S.owned[c.key] = 1 }))
  S.league.start = P.collectionScore(S)
  S.league.pts = 20 * POINTS.mission; S.league.round = 8
  assert.deepEqual(SO.leaguePoints(S), { cards: 0, missions: 200, show: 8 * POINTS.round, total: 200 + 8 * POINTS.round })
  SO.syncLeague(S, new Date(2027, 0, 11, 12))
  assert.equal(S.league.div, 1); assert.equal(S.league.results[0].div, 0); assert.equal(S.counts.divBest, 1)
  assert.equal(S.league.pts, 0); assert.equal(S.league.round, 0)
  S.league.pts = 70
  SO.syncLeague(S, new Date(2027, 0, 18, 12))
  const r = S.league.results[0], coins = S.coins
  assert.equal(r.div, 1)
  const c = SO.claimLeague(S, r.week)
  assert.equal(c.pay, DIVISIONS[1].pay); assert.ok(S.coins >= coins + c.pay)
  assert.equal(SO.claimLeague(S, r.week).ok, false)
  const d = S.league.div
  SO.syncLeague(S, new Date(2027, 0, 25, 12))
  assert.equal(S.league.div, Math.max(0, d - 1))
  assert.equal(SO.payFor(S.league.results[0]), 0, 'a week with no points pays nothing')
})

test('Wonder Pick: three packs from different themes stay until one is used, and a refresh keeps the deal', () => {
  const S = freshSave(); S.xp = P.xpAt(5); S.wonder = { n: 2, last: MON.getTime() }
  const w = AP.wonderSession(), a = w.offers(S, seeded(1)), again = w.offers(S, seeded(2))
  assert.equal(a.length, WONDER.offers); assert.equal(new Set(a.map((o) => o.theme.id)).size, WONDER.offers)
  assert.deepEqual(a.map((o) => o.cards.map((c) => c.key)), again.map((o) => o.cards.map((c) => c.key)))
  assert.equal(w.start(S, seeded(3), MON.getTime(), 9), null); assert.equal(S.wonder.n, 2)
  const p = w.start(S, seeded(3), MON.getTime(), 1)
  assert.deepEqual(p.cards.map((c) => c.key), a[1].cards.map((c) => c.key)); assert.equal(S.wonder.n, 1)
  const L = normalize(JSON.parse(JSON.stringify(S))), w2 = AP.wonderSession()
  assert.ok(L.wonderOpen); assert.equal(w2.start(L, seeded(3), MON.getTime(), 0), null)
  const got = w2.take(L, 0, seeded(6))
  assert.ok(p.cards.some((c) => c.key === got.c.key)); assert.equal(L.wonderOpen, null); assert.equal(w2.take(L, 1), null)
})

test('a Hot Drop battle counts for the Hot Drop mission', () => {
  const S = freshSave(); S.xp = P.xpAt(5); S.coins = 5000
  P.syncMissions(S, MON)
  S.missions.d.list[0] = { id: 'hot', p: 0, c: false }
  AP.battleRun(S, E.hotDrop(MON).theme, 0, seeded(1), MON)
  assert.equal(S.missions.d.list[0].p, 1)
})

test('finished missions are paid at the reset instead of being lost, once', () => {
  const S = freshSave(); P.syncMissions(S, MON)
  const m = S.missions.d.list[0], g = MISSIONS.find((x) => x.id === m.id).d
  S.missions.d.list.forEach((x) => { x.p = 0 }); m.p = g.n
  const before = [S.coins, S.ink, S.freePacks.length].join()
  P.syncMissions(S, new Date(2027, 0, 5, 12))
  assert.equal(S.notice, 1); assert.notEqual([S.coins, S.ink, S.freePacks.length].join(), before)
  const after = [S.coins, S.ink, S.freePacks.length].join()
  P.syncMissions(S, new Date(2027, 0, 5, 18)); assert.equal([S.coins, S.ink, S.freePacks.length].join(), after)
})

test('Claim all takes everything that is ready, once', () => {
  const S = freshSave(); P.syncMissions(S, MON)
  t.cards.forEach((c) => { S.owned[c.key] = 1 })
  S.missions.w.list.forEach((x) => { x.p = 1e6 })
  const r = P.readyRewards(S), n = r.binder + r.stats + P.readyMissions(S)
  assert.ok(r.binder > 0 && r.stats > 0); assert.equal(r.theme, t.id)
  const coins = S.coins, got = P.claimAll(S)
  assert.ok(got.count >= n); assert.ok(S.coins >= coins + got.coins)
  assert.equal(P.readyCount(S) + P.readyMissions(S), 0); assert.equal(P.claimAll(S).ok, false)
})
