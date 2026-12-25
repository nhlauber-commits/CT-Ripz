// Showdown: combos, scoring, refusals, the daily ladder, and how hard the targets are for a seeded bot.
import test from 'node:test'
import assert from 'node:assert/strict'
import { T } from '../src/data/game.js'
import '../src/art/helpers.js'
import { SHOW, COMBOS, BOOSTS } from '../src/data/economy.js'
import { freshSave, fill as normalize } from '../src/state/save.js'
import * as SD from '../src/state/showdown.js'
import { seeded } from '../src/state/rand.js'
import { binder, sample } from './sim/showdown.mjs'

const DAY = new Date(2027, 0, 6, 12), NEXT = new Date(2027, 0, 7, 12)
const pick = (th, ri, i = 0) => T[th].cards.filter((c) => c.ri === ri)[i]
const combo = (...cs) => SD.comboOf(cs).id
const run0 = (o = {}) => ({ cap: T[0].id, boosts: [], plays: 2, r: 1, ...o })

test('each combo is recognised and the best one counts', () => {
  const a = T[0].cards, b = T[1].cards
  assert.equal(combo(a[0]), 'loose')
  assert.equal(combo(a[0], a[1]), 'pair')
  assert.equal(combo(a[0], a[1], b[0], b[1]), 'two')
  assert.equal(combo(a[0], a[1], a[2]), 'trio')
  assert.equal(combo(a[0], a[1], a[2], b[0], b[1]), 'full')
  assert.equal(combo(a[0], a[1], a[2], a[3]), 'four')
  assert.equal(combo(a[0], a[1], a[2], a[3], a[4]), 'five')
  assert.equal(combo(...[0, 1, 2, 3, 4].map((th) => pick(th, th === 0 ? 1 : 0))), 'world')
  assert.equal(combo(...[0, 1, 2, 3, 4].map((ri) => pick(ri, ri))), 'rainbow')
  assert.equal(combo(pick(0, 0), pick(0, 0, 1), pick(1, 0), pick(1, 0, 1), pick(2, 0)), 'match')
  for (let i = 1; i < COMBOS.length; i++) assert.ok(COMBOS[i].mult >= COMBOS[i - 1].mult)
})

test('a play is points times multiplier; stars and boosts add to it', () => {
  const S = freshSave(), cs = [pick(0, 4), pick(1, 0)], keys = cs.map((c) => c.key)
  const r = SD.scorePlay(S, run0(), keys)
  assert.equal(r.points, SHOW.points[4] + SHOW.points[0])
  assert.equal(r.total, r.points * r.mult)
  S.stars[cs[0].key] = 3
  assert.equal(SD.scorePlay(S, run0(), keys).points, Math.round(SHOW.points[4] * (1 + 3 * SHOW.star)) + SHOW.points[0])
  assert.equal(SD.scorePlay(S, run0({ boosts: ['crew', 'star'] }), keys).mult, r.mult + 7 + 3)
  assert.equal(SD.scorePlay(S, run0(), []).total, 0)
})

test('every boost changes a score or the round', () => {
  const S = freshSave(), hand = [0, 1, 2, 3, 4].map((ri) => pick(0, ri)), mixed = [0, 1, 2, 3].map((th) => pick(th, 0)), two = [pick(0, 0), pick(0, 0, 1)]
  const same = Object.values(Object.groupBy(T[0].cards, (c) => c.k)).find((l) => l.length > 1).slice(0, 2)
  S.stars[hand[0].key] = 1
  for (const b of BOOSTS) {
    const run = run0({ boosts: [b.id], r: 3 }), last = run0({ boosts: [b.id], r: 3, plays: 1 }), plain = run0({ r: 3 })
    const hit = [hand, mixed, two, same].some((cs) => { const k = cs.map((c) => c.key), p = SD.scorePlay(S, plain, k).total; return SD.scorePlay(S, run, k).total > p || SD.scorePlay(S, last, k).total > p })
    assert.ok(hit || SD.playsFor(run) > SHOW.plays || SD.swapsFor(run) > SHOW.swaps || SD.handFor(run) > SHOW.hand, b.id)
  }
})

test('a run needs enough cards, one at a time, and never touches the collection', () => {
  const poor = binder(SHOW.need - 1)
  assert.equal(SD.startRun(poor, T[0].id).why, 'cards')
  const S = binder(120), owned = structuredClone(S.owned), rand = seeded(3)
  assert.equal(SD.startRun(S, 'nope').why, 'theme')
  assert.ok(SD.startRun(S, T[0].id, rand).ok)
  assert.equal(SD.startRun(S, T[0].id).why, 'open')
  const run = S.show.run
  assert.equal(run.hand.length, SHOW.hand)
  assert.equal(new Set(run.deck).size, SHOW.deck)
  assert.equal(SD.playCards(S, []).why, 'cards')
  assert.equal(SD.playCards(S, [run.hand[0], run.hand[0]]).why, 'cards')
  assert.equal(SD.playCards(S, [run.draw[0]]).why, 'cards')
  assert.equal(SD.pickBoost(S, 'star').why, 'offer')
  for (let i = 0; i < SHOW.swaps; i++) assert.ok(SD.swapCards(S, run.hand.slice(0, 2)).ok)
  assert.equal(SD.swapCards(S, run.hand.slice(0, 1)).why, 'swaps')
  while (!run.over) { if (run.offer) SD.pickBoost(S, run.offer[0], rand); else SD.playCards(S, run.hand.slice(0, 1), rand, DAY) }
  assert.equal(S.show.runs, 1)
  assert.deepEqual(S.owned, owned)
})

test('the ladder pays each rung once a day, and turning the clock back does not reopen it', () => {
  const S = freshSave()
  assert.equal(SD.payLadder(S, 3, DAY).length, 2)
  assert.equal(SD.payLadder(S, 3, DAY).length, 0)
  assert.equal(SD.payLadder(S, 9, DAY).length, SHOW.ladder.length - 2)
  const coins = S.coins
  assert.equal(SD.payLadder(S, 9, new Date(2027, 0, 1)).length, 0)
  assert.equal(S.coins, coins)
  assert.equal(SD.payLadder(S, 1, NEXT).length, 1)
})

test('a run in play survives a reload exactly, and a damaged one is dropped', () => {
  const S = binder(150), rand = seeded(5)
  SD.startRun(S, T[2].id, rand); SD.swapCards(S, S.show.run.hand.slice(0, 3))
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(S))).show, S.show)
  const bad = JSON.parse(JSON.stringify(S)); bad.show.run.hand[0] = 'nope'; bad.show.best = 7
  assert.equal(normalize(bad).show.run, null)
  assert.equal(normalize(bad).show.best, 7)
  assert.deepEqual(normalize({ coins: 0, owned: {}, show: 5 }).show, SD.freshShow())
})

test('targets: round 1 is safe for a new binder, stars reach further, and nobody goes on for ever', () => {
  const small = sample(binder(30), 14, 'casual'), stars = sample(binder(800, 3), 14, 'keen'), plain = sample(binder(800), 14, 'keen'), first = sample(binder(30), 200, 'simple')
  assert.ok(first.at(1) >= 0.7, `a first-time player usually clears round 1 (${first.at(1)})`)
  assert.ok(small.at(1) >= 0.9, `new players clear round 1 (${small.at(1)})`)
  assert.ok(small.median >= 3 && small.median <= 6, `new median ${small.median}`)
  assert.ok(stars.mean >= plain.mean + 1, `stars ${stars.mean} against ${plain.mean}`)
  assert.ok(stars.max < 16, `best ${stars.max}`)
})
