// Duplicates (spec 5.2): shred, craft and forge. Pure rules from src/state/dupes.js, seeded where they roll.
import test from 'node:test'
import assert from 'node:assert/strict'
import { R, T } from '../src/data/game.js'
import { INK, FORGE } from '../src/data/economy.js'
import { freshSave, fill } from '../src/state/save.js'
import { seeded } from '../src/state/rand.js'
import { shred, sell, sellAll, shredAll, craft, forge, forgeDefault, forgePool, totals, sellValue, shredValue, craftCost, packDupes, sellPack, shredPack } from '../src/state/dupes.js'

const theme = T[0]
const of = (ri) => theme.cards.filter((c) => c.ri === ri)
const clone = (x) => JSON.parse(JSON.stringify(x))
const save = (owned, extra = {}) => Object.assign(freshSave(1), { owned, ...extra })
const ALL = Object.fromEntries(T.flatMap((t) => t.cards.map((c) => [c.key, c])))
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0)

test('shred is half the sell price, craft is 5 times it', () => {
  assert.deepEqual(R.map((_, i) => shredValue(i)), [5, 15, 45, 150, 750])
  assert.deepEqual(R.map((_, i) => craftCost(i)), [50, 150, 450, 1500, 7500])
  assert.equal(INK.perCard, 1)
})

test('shred pays Ink, keeps the last copy, and refuses to take it', () => {
  const c = of(2)[0]
  const S = save({ [c.key]: 4 }, { ink: 3 })
  const r = shred(S, c.key, 3)
  assert.ok(r.ok)
  assert.equal(r.S.owned[c.key], 1)
  assert.equal(r.S.ink, 3 + 3 * 45)
  assert.equal(r.S.coins, S.coins)
  assert.equal(r.S.stats.shredded, 3)
  assert.equal(r.S.stats.inkFromShreds, 135)
  assert.equal(S.owned[c.key], 4, 'the input save is not touched')
  for (const n of [4, 0, -1, 1.5]) { const bad = shred(S, c.key, n); assert.ok(!bad.ok); assert.equal(bad.S, S) }
  assert.ok(!shred(save({ [c.key]: 1 }), c.key, 1).ok)
  assert.ok(!shred(save({}), c.key, 1).ok)
})

test('sell one pays coins and never takes the last copy', () => {
  const c = of(1)[0]
  const r = sell(save({ [c.key]: 2 }), c.key)
  assert.ok(r.ok); assert.equal(r.S.owned[c.key], 1); assert.equal(r.S.coins, 1000 + 30); assert.equal(r.S.stats.dupesSold, 1)
  assert.ok(!sell(save({ [c.key]: 1 }), c.key).ok)
})

test('bulk sell and shred follow the theme and rarity filter and never touch a last copy', () => {
  const a = of(0)[0], b = of(0)[1], c = of(3)[0], other = T[1].cards.find((x) => x.ri === 0)
  const S = save({ [a.key]: 3, [b.key]: 1, [c.key]: 2, [other.key]: 5 })
  assert.deepEqual(totals(S), { count: 2 + 1 + 4, coins: 2 * 10 + 300 + 4 * 10, ink: 2 * 5 + 150 + 4 * 5 })
  assert.deepEqual(totals(S, { themeId: theme.id, ri: 0 }), { count: 2, coins: 20, ink: 10 })
  const r = shredAll(S, { themeId: theme.id, ri: 0 })
  assert.ok(r.ok)
  assert.deepEqual([r.S.owned[a.key], r.S.owned[b.key], r.S.owned[c.key], r.S.owned[other.key]], [1, 1, 2, 5])
  assert.equal(r.S.ink, 10)
  const all = sellAll(S, null)
  assert.ok(all.ok)
  assert.deepEqual([all.S.owned[a.key], all.S.owned[b.key], all.S.owned[c.key], all.S.owned[other.key]], [1, 1, 1, 1])
  assert.equal(all.S.coins, 1000 + 20 + 300 + 40)
  assert.ok(!shredAll(save({ [a.key]: 1 }), null).ok)
})

test('craft: only unowned cards, for 5x sell in Ink', () => {
  const c = of(1)[0]
  const rich = save({}, { ink: 1000 })
  const r = craft(rich, c.key)
  assert.ok(r.ok); assert.equal(r.S.owned[c.key], 1); assert.equal(r.S.ink, 1000 - 150); assert.equal(r.S.stats.crafted, 1); assert.equal(r.S.stats.inkSpent, 150)
  assert.equal(rich.ink, 1000)
  assert.ok(!craft(r.S, c.key).ok, 'owned cards cannot be crafted')
  assert.equal(craft(save({}, { ink: 149 }), c.key).why, 'ink')
  assert.ok(!craft(rich, 'nope:1').ok)
})

test('no loop: shred then craft always loses Ink, and crafting an owned card is refused', () => {
  for (let ri = 0; ri < R.length; ri++) {
    assert.ok(shredValue(ri) < craftCost(ri), 'a craft costs more Ink than a shred of the same rarity pays')
  }
  const [a, b] = of(1)
  let S = save({ [a.key]: 2 }, { ink: 0 })
  S = shred(S, a.key, 1).S
  assert.ok(!craft(S, b.key).ok)           // not enough Ink
  assert.ok(!craft(S, a.key).ok)           // owned, so cannot be crafted back
})

test('forge refuses bad input and leaves the state unchanged', () => {
  const com = of(0), ok = [com[0].key, com[0].key, com[1].key, com[1].key, com[2].key]
  const S = save({ [com[0].key]: 3, [com[1].key]: 3, [com[2].key]: 2 })
  const before = clone(S)
  const refusals = {
    'wrong theme': () => forge(S, T[1].id, 0, ok, seeded(1)),
    'unknown theme': () => forge(S, 'nope', 0, ok, seeded(1)),
    'wrong rarity': () => forge(S, theme.id, 1, ok, seeded(1)),
    'fewer than 5': () => forge(S, theme.id, 0, ok.slice(0, 4), seeded(1)),
    'more than 5': () => forge(S, theme.id, 0, [...ok, com[2].key], seeded(1)),
    'a non-duplicate': () => forge(save({ [com[0].key]: 3, [com[1].key]: 3, [com[2].key]: 1 }), theme.id, 0, ok, seeded(1)),
    'more copies than spare': () => forge(S, theme.id, 0, [com[2].key, com[2].key, com[0].key, com[1].key, com[0].key], seeded(1)),
    'a card from another rarity': () => forge(S, theme.id, 0, [...ok.slice(0, 4), of(1)[0].key], seeded(1)),
    'legendary': () => forge(save({ [of(4)[0].key]: 9 }), theme.id, 4, Array(5).fill(of(4)[0].key), seeded(1)),
    'bad rarity number': () => forge(S, theme.id, 7, ok, seeded(1)),
    'not an array': () => forge(S, theme.id, 0, null, seeded(1)),
  }
  for (const [name, f] of Object.entries(refusals)) {
    const r = f()
    assert.ok(!r.ok, name)
  }
  assert.deepEqual(S, before)
  const r = forge(S, theme.id, 0, ok, seeded(1))
  assert.ok(r.ok)
  assert.equal(sum(r.S.owned), sum(S.owned) - FORGE.n + 1)
  assert.equal(CARDRI(r.key), 1)
  assert.deepEqual([r.S.owned[com[0].key], r.S.owned[com[1].key], r.S.owned[com[2].key]], [1, 1, 1])
  assert.equal(r.S.stats.forged, 1)
  assert.equal(r.S.coins, S.coins); assert.equal(r.S.ink, S.ink)
})
const CARDRI = (key) => theme.cards.find((c) => c.key === key).ri

test('forge refusals return the very same save object', () => {
  const S = save({ [of(0)[0].key]: 9 })
  const r = forge(S, theme.id, 0, Array(4).fill(of(0)[0].key), seeded(1))
  assert.equal(r.S, S)
})

test('forge prefers missing cards: with one missing, it is always that card', () => {
  const up = of(1), missing = up[7]
  const owned = Object.fromEntries(up.filter((c) => c !== missing).map((c) => [c.key, 1]))
  const key = of(0)[0].key
  owned[key] = 6
  for (let seed = 1; seed <= 200; seed++) {
    const r = forge(save({ ...owned }), theme.id, 0, Array(5).fill(key), seeded(seed))
    assert.ok(r.ok)
    assert.equal(r.key, missing.key); assert.ok(r.isNew)
  }
  assert.deepEqual(forgePool(save(owned), theme.id, 0).map((c) => c.key), [missing.key])
})

test('forge picks from every card of that rarity when none are missing, and reaches them all', () => {
  const up = of(1), key = of(0)[0].key
  const owned = Object.fromEntries(up.map((c) => [c.key, 1])); owned[key] = 6
  const seen = new Set(), rand = seeded(5)
  for (let i = 0; i < 600; i++) {
    const r = forge(save({ ...owned }), theme.id, 0, Array(5).fill(key), rand)
    assert.ok(!r.isNew); assert.equal(r.S.owned[r.key], 2); seen.add(r.key)
  }
  assert.equal(seen.size, up.length)
})

test('forge never makes value: output sell is at most the sum of the inputs, for every rarity (Epic to Legendary is equal)', () => {
  for (let ri = 0; ri < 4; ri++) {
    const key = of(ri)[0].key
    const r = forge(save({ [key]: 6 }), theme.id, ri, Array(5).fill(key), seeded(ri + 1))
    assert.ok(r.ok)
    assert.ok(sellValue(CARDRI(r.key)) <= FORGE.n * sellValue(ri), `rarity ${ri}`)
  }
  assert.equal(sellValue(4), FORGE.n * sellValue(3))
})

test('nothing creates coins or Ink out of thin air and no owned card falls to 0 (random operations)', () => {
  const rand = seeded(99)
  let S = save({}, { ink: 400 })
  const keys = T.flatMap((t) => t.cards.map((c) => c.key))
  for (const k of keys.slice(0, 120)) S.owned[k] = 1 + Math.floor(rand() * 6)
  for (let i = 0; i < 400; i++) {
    const was = clone(S), k = keys[Math.floor(rand() * 120)]
    const op = Math.floor(rand() * 6)
    const r = op === 0 ? shred(S, k, 1 + Math.floor(rand() * 3)) : op === 1 ? craft(S, keys[Math.floor(rand() * keys.length)])
      : op === 2 ? shredAll(S, { themeId: T[Math.floor(rand() * 8)].id, ri: Math.floor(rand() * 5) }) : op === 3 ? sellAll(S, null)
      : op === 4 ? sell(S, k, 1) : forge(S, T[Math.floor(rand() * 8)].id, Math.floor(rand() * 4), Array(5).fill(k), rand)
    S = r.S
    for (const key of Object.keys(was.owned)) assert.ok((S.owned[key] || 0) >= 1, 'an owned card stayed owned')
    // coins and Ink only move the way each rule says, and a forge never raises the binder's sell value
    const cardValue = (o) => Object.entries(o).reduce((a, [key, n]) => a + n * sellValue(ALL[key].ri), 0)
    if (op === 1) assert.equal(S.ink, was.ink - (r.ok ? r.cost : 0))
    if (op === 0 || op === 2) assert.ok(S.ink >= was.ink && S.coins === was.coins)
    if (op === 3 || op === 4) assert.ok(S.coins >= was.coins && S.ink === was.ink)
    if (op === 5) assert.ok(cardValue(S.owned) <= cardValue(was.owned) && S.coins === was.coins && S.ink === was.ink)
  }
})

test('pack duplicates: only repeat pulls, never a last copy', () => {
  const [a, b] = of(0)
  const pulls = [{ c: a, isNew: true }, { c: a, isNew: false }, { c: b, isNew: false }]
  assert.deepEqual(packDupes(pulls), [{ key: a.key, n: 1 }, { key: b.key, n: 1 }])
  const S = save({ [a.key]: 2, [b.key]: 1 })  // b was pulled as a duplicate but its earlier copy is gone: only one copy now
  const r = sellPack(S, pulls)
  assert.ok(r.ok); assert.equal(r.count, 1); assert.equal(r.coins, 10); assert.equal(r.S.owned[b.key], 1)
  const s = shredPack(S, pulls)
  assert.ok(s.ok); assert.equal(s.ink, 5); assert.equal(s.S.owned[a.key], 1)
  assert.ok(!sellPack(save({ [a.key]: 1 }), pulls).ok)
})

test('an old save loads with Ink 0 and the new stats fields', () => {
  const S = fill({ coins: 50, owned: {}, stats: { v: 1, cards: 3 } })
  assert.equal(S.ink, 0)
  for (const k of ['shredded', 'inkFromShreds', 'crafted', 'inkSpent', 'forged']) assert.equal(S.stats[k], 0)
  assert.equal(fill({ coins: 50, owned: {}, ink: 12.7 }).ink, 12)
  assert.equal(fill({ coins: 50, owned: {}, ink: -4 }).ink, 0)
})

test('forgeDefault picks the most-owned spares first', () => {
  const [a, b, c] = of(0)
  const S = save({ [a.key]: 2, [b.key]: 5, [c.key]: 3 })
  assert.deepEqual(forgeDefault(S, theme.id, 0), [b.key, b.key, b.key, b.key, c.key])
  assert.equal(forgeDefault(save({ [a.key]: 2 }), theme.id, 0).length, 1)
})
