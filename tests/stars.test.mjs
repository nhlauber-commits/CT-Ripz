// Stars: spare copies plus Ink raise a card. Seeded and pure, no browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { T } from '../src/data/game.js'
import '../src/art/helpers.js'
import { STARS, SCORE } from '../src/data/economy.js'
import { freshSave, fill as normalize } from '../src/state/save.js'
import * as ST from '../src/state/stars.js'
import * as D from '../src/state/dupes.js'
import { collectionScore, statValue } from '../src/state/progress.js'

const [c, c2] = T[0].cards, leg = T[0].cards.find((x) => x.ri === 4)
const save = (owned, ink = 0) => Object.assign(freshSave(), { owned, ink })

test('a star uses spare copies and Ink, never the last copy', () => {
  const all = STARS.copies.reduce((a, b) => a + b, 0)
  let S = save({ [c.key]: all + 1 }, 1e6)
  const ink0 = S.ink
  let ink = 0
  for (let n = 1; n <= STARS.max; n++) {
    const cost = ST.starCost(c.ri, n - 1), r = ST.starUp(S, c.key)
    assert.ok(r.ok); assert.equal(r.stars, n); assert.equal(ST.starsOf(S, c.key), n - 1, 'the save passed in is not changed')
    S = r.S; ink += cost.ink
  }
  assert.equal(S.owned[c.key], 1)
  assert.equal(S.ink, ink0 - ink)
  assert.equal(ST.starUp(S, c.key).why, 'max')
})

test('a star is refused without the copies, the Ink or the card', () => {
  assert.equal(ST.starUp(save({}, 1e6), c.key).why, 'owned')
  assert.equal(ST.starUp(save({ [c.key]: 1 }, 1e6), c.key).why, 'copies')
  assert.equal(ST.starUp(save({ [leg.key]: 9 }, 0), leg.key).why, 'ink')
  assert.equal(ST.starUp(save({}, 1), 'nope').why, 'owned')
})

test('star up all stops when the Ink runs out and never goes below zero', () => {
  const S = save(Object.fromEntries(T[0].cards.map((x) => [x.key, 7])), 500)
  const r = ST.starUpAll(S)
  assert.ok(r.ok && r.count > 0)
  assert.ok(r.S.ink >= 0 && r.S.ink === 500 - r.ink)
  assert.equal(ST.starReady(r.S).length, 0)
  for (const x of T[0].cards) assert.ok(r.S.owned[x.key] >= 1)
  const full = ST.starUpAll({ ...S, ink: 1e7 })
  assert.equal(full.count, 100 * STARS.max)
  assert.equal(ST.starUpAll(full.S).ok, false)
})

test('each star is worth the card score once more', () => {
  const S = save({ [leg.key]: 1, [c.key]: 1 })
  const base = collectionScore(S)
  S.stars[leg.key] = 2
  assert.equal(collectionScore(S), base + 2 * SCORE[4])
  assert.equal(statValue(S, 'stars'), 2)
})

test('"keep spares for stars" holds back exactly what the stars still need', () => {
  const S = save({ [c.key]: 10, [c2.key]: 3 })
  const need = ST.starNeed(S, c.key)
  assert.equal(need, STARS.copies.reduce((a, b) => a + b, 0))
  const sold = D.sellAll(S, { keep: true })
  assert.equal(sold.count, 9 - need)
  assert.equal(sold.S.owned[c2.key], 3)
  assert.equal(D.sellAll(S, {}).count, 11)
  const pulls = [{ c, isNew: false }, { c: c2, isNew: false }].map((p) => ({ ...p, dup: true }))
  assert.equal(D.packTotals(S, pulls, true).count, D.sellPack(S, pulls, true).count || 0)
})

test('stars in a loaded save are repaired', () => {
  const S = normalize({ ...save({ [c.key]: 1 }), stars: { [c.key]: 99, [c2.key]: 2, nope: 1 } })
  assert.deepEqual(S.stars, { [c.key]: STARS.max })
  assert.deepEqual(normalize({ coins: 0, owned: {}, stars: 'x' }).stars, {})
})

test('every star of every rarity costs Ink', () => {
  for (const ri of [0, 1, 2, 3, 4]) for (let n = 0; n < STARS.max; n++) assert.ok(ST.starCost(ri, n).ink > 0)
})
