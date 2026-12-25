// Part 15 balance pass: the first-week simulation, coins per hour, the Upgrader's 85%, buying packs (single, x10,
// free, stash) and proof that every coin source outside packs pays a limited number of times.
// Pack returns per tier (with and without pity) are in economy.test.mjs; Rip Battle's 75-97% in arcade.test.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import { R, T } from '../src/data/game.js'
import '../src/art/helpers.js'
import { TIERS, OPEN, INK, FREE, WONDER, LEVEL, STREAK } from '../src/data/economy.js'
import { freshSave } from '../src/state/save.js'
import * as PK from '../src/state/packs.js'
import * as P from '../src/state/progress.js'
import * as A from '../src/state/arcade.js'
import * as AP from '../src/state/arcadeApply.js'
import * as SO from '../src/state/social.js'
import { seeded } from '../src/state/rand.js'
import { play } from './sim/player.mjs'

const NOW = new Date(2027, 0, 6, 12) // a Wednesday, local
const fresh = (coins = 1000) => { const S = freshSave(NOW.getTime()); S.coins = coins; return S }

test('first week: level 5 within 3 days, a first Legendary on day 1, and coins only ever recycle below 100%', () => {
  for (const seed of [1, 2]) {
    const r = play({ seed, days: 7, minutes: 10, pick: 'hot' })
    console.log(`  seed ${seed}, 7 days: level 5 on day ${r.hit.level5}, first Legendary day ${r.hit.legendary}, 50% of a theme day ${r.hit.half}, 100% day ${r.hit.full}; ` +
      `level ${r.level}, ${r.packs} packs, net income ${Math.round((r.coins.free + r.coins.rewards + r.coins.battle) / r.hours)} coins per hour of play`)
    assert.ok(r.hit.level5 && r.hit.level5 <= 3, `level 5 on day ${r.hit.level5}`)
    assert.equal(r.hit.legendary, 1)
    assert.ok(r.S.coins >= 0)
    // selling everything back never pays for the packs: card sales are below what the packs cost
    assert.ok(r.coins.sales < r.coins.spent, `sales ${r.coins.sales} vs spent ${r.coins.spent}`)
  }
})

test('coins per hour of play: free coins and rewards give a sensible, bounded income', () => {
  const r = play({ seed: 3, days: 7, minutes: 10, pick: 'spread' })
  const net = (r.coins.free + r.coins.rewards + r.coins.battle) / r.hours
  console.log(`  spread player, 7 days: ${Math.round(net)} coins per hour from free coins and rewards, ${Math.round(r.packs / r.hours)} packs per hour, level ${r.level}`)
  assert.ok(net > 2000 && net < 40000, `${net} coins per hour`)
})

test('Upgrader returns 85% of the stake on average for every pairing (exact by its formula, checked by 100,000 seeded spins)', () => {
  for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) {
    const p = A.upgradeChance(a, b)
    assert.ok(Math.abs((p * R[b].sell) / R[a].sell - 0.85) < 1e-12, `${a}->${b}`) // no pairing reaches the 75% cap
  }
  const t = T[1], stake = t.cards.find((c) => c.ri === 0), target = t.cards.find((c) => c.ri === 1)
  const rand = seeded(15)
  let back = 0
  const N = 100_000
  for (let i = 0; i < N; i++) { const S = { owned: { [stake.key]: 2 } }; const r = A.upgrade(S, stake.key, target.key, rand); if (r.win) back += R[1].sell }
  assert.ok(Math.abs(back / (N * R[0].sell) - 0.85) < 0.01, `returned ${(back / (N * R[0].sell)).toFixed(3)}`)
})

test('buying: a pack charges its price once; Open x10 charges exactly 10 prices, or nothing at 10 x price - 1', () => {
  const t = T[2]
  for (const ti of [0, 1, 2]) {
    const S = fresh(5000), rand = seeded(ti), ink0 = S.ink
    const r = PK.buyPack(S, t, ti, rand, NOW)
    assert.equal(S.coins, 5000 - TIERS[ti].cost)
    assert.equal(r.pulls.length, TIERS[ti].n)
    assert.equal(S.ink, ink0 + TIERS[ti].n * INK.perCard, '1 Ink per card opened')
    assert.equal(S.opened, 1)
    assert.ok(r.tell === null || r.tell === Math.max(...r.rs), 'the tell is the best rarity or neutral')
  }
  const cost = TIERS[2].cost * OPEN.ten
  const short = fresh(cost - 1)
  const before = JSON.stringify(short)
  assert.equal(PK.canBuy(short, 2, OPEN.ten), false)
  assert.equal(PK.buyTen(short, t, 2, seeded(1), NOW), null)
  assert.equal(JSON.stringify(short), before, 'a refused x10 changes nothing')
  const S = fresh(cost), ink10 = S.ink
  const ten = PK.buyTen(S, t, 2, seeded(2), NOW)
  assert.equal(ten.packs.length, OPEN.ten)
  assert.equal(S.coins - ten.xp.coins, 0, 'exactly 10 prices (plus any level coins it earned)')
  assert.equal(S.opened, OPEN.ten)
  assert.equal(S.ink, ink10 + OPEN.ten * TIERS[2].n * INK.perCard, '1 Ink per card, ten packs')
  assert.equal(S.stats.packs.mega, OPEN.ten)
  assert.equal(S.stats.coinsSpent, cost)
  ten.packs.forEach((p) => assert.ok(p.tell === null || p.tell === Math.max(...p.rs)))
  assert.equal(ten.xp.gain, ten.packs.reduce((n, p) => n + p.xp.gain, 0))
  // Hyper stays locked below its level, for one pack and for ten
  const lo = fresh(99999)
  assert.equal(PK.buyPack(lo, t, 3, seeded(3), NOW), null)
  assert.equal(PK.buyTen(lo, t, 3, seeded(3), NOW), null)
  assert.equal(lo.coins, 99999)
})

test('stash packs: a stale index (double click) never opens a different pack', () => {
  const S = fresh()
  S.freePacks = [{ tier: 'mega', from: 'level' }, { tier: 'triple', from: 'streak' }]
  const r = PK.openStashInto(S, 0, T[0], seeded(4), NOW, null, 'mega')
  assert.equal(r.ti, 2)
  assert.equal(PK.openStashInto(S, 0, T[0], seeded(4), NOW, null, 'mega'), null, 'index 0 is now the Triple')
  assert.deepEqual(S.freePacks, [{ tier: 'triple', from: 'streak' }])
  assert.equal(S.stats.coinsSpent, 0)
})

test('no repeatable coin source: every reward outside packs pays a limited number of times', () => {
  const H = 3600000
  // the timed free Triple: at most FREE.max ready plus one per FREE.every, however often it is claimed
  let S = fresh(), got = 0
  for (let m = 0; m < 24 * 60; m += 5) if (PK.openFreeInto(S, T[0], seeded(m), new Date(NOW.getTime() + m * 60000))) got++
  assert.ok(got <= FREE.max + Math.ceil((24 * H) / FREE.every), `${got} free Triples in a day`)
  // missions: once each
  S = fresh(0)
  S.missions.d.list = [{ id: 'packs', p: 5, c: false }]
  assert.ok(P.claimMission(S, 'd', 0).ok)
  const afterMission = S.coins
  assert.equal(P.claimMission(S, 'd', 0).ok, false)
  P.track(S, 'packOpened', 50)
  assert.equal(P.claimMission(S, 'd', 0).ok, false)
  assert.equal(S.coins, afterMission)
  // the streak: one claim a local day, and seven days pay exactly the calendar
  S = fresh(0)
  let coins = 0
  for (let d = 0; d < 7; d++) {
    const day = new Date(2027, 0, 6 + d, 9)
    assert.ok(P.claimStreak(S, day).ok)
    assert.equal(P.claimStreak(S, new Date(2027, 0, 6 + d, 22)).ok, false)
  }
  coins = STREAK.reduce((n, r) => n + (r.coins || 0), 0)
  assert.equal(S.coins, coins)
  // level rewards: losing XP and earning it again pays nothing twice
  S = fresh(0)
  P.awardXp(S, P.xpAt(6))
  const lv = S.coins, packs = S.freePacks.length
  assert.equal(lv, 5 * LEVEL.coins)
  S.xp = 0
  P.awardXp(S, P.xpAt(6))
  assert.deepEqual([S.coins, S.freePacks.length], [lv, packs])
  // collection rewards and rarity badges: once, even after selling down and pulling again
  S = fresh(0)
  T.forEach((t) => t.cards.forEach((c) => { if (c.ri === 0) S.owned[c.key] = 1 }))
  assert.ok(P.claimItem(S, 'rar:0').ok)
  const badge = S.coins
  assert.equal(P.claimItem(S, 'rar:0').ok, false)
  assert.equal(S.coins, badge)
  // the league: one claim per finished week
  S = fresh(0)
  S.league.results = [{ week: '2027-01-04', rank: 3, gain: 9, claimed: false }]
  assert.ok(SO.claimLeague(S, '2027-01-04').ok)
  assert.equal(SO.claimLeague(S, '2027-01-04').ok, false)
  assert.equal(S.coins, 500)
  // Wonder Pick: a card, never coins, and only with a charge (at most WONDER.max banked)
  S = fresh(0)
  S.xp = P.xpAt(3)
  S.wonder = { n: WONDER.max, last: NOW.getTime() }
  const w = AP.wonderSession()
  let picks = 0
  for (let i = 0; i < 10; i++) if (w.start(S, seeded(i), NOW.getTime())) { w.take(S, 0, seeded(i)); picks++ }
  assert.equal(picks, WONDER.max)
  assert.equal(S.coins, 0) // no coins from picks (two cards of XP cannot reach level 4)
  // a battle bonus is paid once
  S = fresh(0)
  S.battleDue = 77
  assert.equal(AP.battleSettle(S), 77)
  assert.equal(AP.battleSettle(S), 0)
  assert.equal(S.coins, 77)
})

test('a finished collection still earns league points every week (stars, CT Ripz 3)', () => {
  const r = play({ seed: 1, pick: 'hot', minutes: 10, days: 50, stars: true })
  assert.equal(Object.values(r.S.owned).filter((n) => n > 0).length, 800, 'every card is owned')
  for (const w of r.S.league.results.slice(0, 3)) assert.ok(w.gain >= 200, `week ${w.week} gained ${w.gain}`)
})
