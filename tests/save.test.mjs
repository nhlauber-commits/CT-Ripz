// The CT Ripz 2 save (spec 5.1): a one-time copy from Classic's packrip-v2, defaults filled in,
// broken saves replaced, and free coins paid while the game was closed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { load, KEY, OLD_KEY, freshSave, brokenRaw, brokenBackupKey, BROKEN_KEY } from '../src/state/save.js'
import { accrue } from '../src/state/economy.js'
import { START, PAY, WAIT, CAP } from '../src/data/economy.js'

// A localStorage stand-in that records every write.
function store(init = {}) {
  const m = new Map(Object.entries(init)), writes = []
  return {
    writes,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { writes.push(k); m.set(k, String(v)) },
    removeItem: (k) => { writes.push(k); m.delete(k) },
  }
}
// What src/state/game.js does on start: load, then save under the new key.
const boot = (st, now) => { const S = load(st, now); st.setItem(KEY, JSON.stringify(S)); return S }

const NOW = 1_800_000_000_000
const v2 = {
  coins: 3210, opened: 42, last: NOW - 10 * 60_000,
  owned: { 'animals:0': 3, 'animals:96': 1, 'cars:12': 2 },
  recent: ['cars:12', 'animals:96', 'cars:12'],
  stats: { v: 1, since: 5, packs: { single: 2, triple: 10, mega: 30 }, cards: 180, byRarity: [99, 45, 22, 10, 4],
    dupesPulled: 50, dupesSold: 20, coinsSpent: 15000, coinsFromSales: 900, best: [{ k: 'animals:96', t: 9, p: 2, r: 4 }],
    log: [{ k: 'cars:12', t: 9, p: 2, r: 2 }], sinceLegendary: 3, firstLegendary: { k: 'animals:96', t: 9 } },
}

test('a packrip-v2 save is copied: coins, owned cards, opened count, recent pulls and stats', () => {
  const st = store({ [OLD_KEY]: JSON.stringify(v2) })
  const S = load(st, NOW)
  assert.equal(S.v, 3)
  assert.equal(S.coins, 3210 + 1000) // plus the one-time welcome-back coins (Part 12)
  assert.deepEqual(S.owned, v2.owned)
  assert.equal(S.opened, 42)
  assert.deepEqual(S.recent, ['cars:12', 'animals:96'])
  assert.equal(S.stats.cards, 180)
  assert.deepEqual(S.stats.packs, { single: 2, triple: 10, mega: 30, hyper: 0 })
  assert.deepEqual(S.stats.byRarity, [99, 45, 22, 10, 4])
  assert.equal(S.stats.firstLegendary.k, 'animals:96')
  assert.equal(S.migratedFrom, 'packrip-v2')
  assert.equal(S.backfilled, true) // Part 12 backfills it on load (tests/progress.test.mjs)
  // new fields get their defaults
  assert.ok(S.xp > 0)
  assert.deepEqual(S.freePacks, [{ tier: 'mega', from: 'welcome' }])
  assert.deepEqual(S.settings, { sound: true, haptics: true, speed: 'normal', reel: false, keep: false })
  // Classic's coin timer is not paid back-dated
  assert.equal(S.last, NOW)
})

test('the packrip-v2 key is never written', () => {
  const st = store({ [OLD_KEY]: JSON.stringify(v2) })
  boot(st, NOW)
  boot(st, NOW + 1000)
  assert.ok(!st.writes.includes(OLD_KEY))
  assert.deepEqual([...new Set(st.writes)], [KEY])
})

test('a second load reads ctripz-v3 and does not copy again', () => {
  const st = store({ [OLD_KEY]: JSON.stringify(v2) })
  const first = boot(st, NOW)
  first.coins = 77; first.owned['monsters:5'] = 1
  st.setItem(KEY, JSON.stringify(first))
  st.setItem(OLD_KEY, JSON.stringify({ ...v2, coins: 99999 })) // Classic keeps playing on its own save
  const again = load(st, NOW + 1000)
  assert.equal(again.coins, 77)
  assert.equal(again.owned['monsters:5'], 1)
  assert.equal(again.migratedFrom, 'packrip-v2')
})

test('a fresh player gets a fresh save, with no migration marks', () => {
  const S = load(store(), NOW)
  assert.deepEqual(S, freshSave(NOW))
  assert.equal(S.coins, START)
  assert.equal('migratedFrom' in S, false)
})

test('a broken save falls back to a fresh one', () => {
  for (const bad of ['{not json', 'null', '42', '"x"', JSON.stringify({ coins: 'lots', owned: {} }), JSON.stringify({ coins: 5 })]) {
    assert.deepEqual(load(store({ [KEY]: bad }), NOW), freshSave(NOW), 'ctripz-v3 ' + bad)
    assert.deepEqual(load(store({ [OLD_KEY]: bad }), NOW), freshSave(NOW), 'packrip-v2 ' + bad)
  }
  // a broken ctripz-v3 does not re-copy Classic's save
  const S = load(store({ [KEY]: '{oops', [OLD_KEY]: JSON.stringify(v2) }), NOW)
  assert.equal(S.coins, START)
  assert.deepEqual(S.owned, {})
})

test('a save with an array for owned, or a __proto__ key, is never trusted as-is', () => {
  assert.deepEqual(load(store({ [KEY]: JSON.stringify({ coins: 5, owned: ['animals:0'] }) }), NOW), freshSave(NOW))
  const raw = '{"v":3,"coins":700,"owned":{"animals:0":2,"__proto__":{"polluted":1}},"__proto__":{"evil":true},"settings":{"__proto__":{"x":1}},"stats":{"__proto__":{"y":1}}}'
  const S = load(store({ [KEY]: raw }), NOW)
  assert.equal(S.coins, 700)
  assert.deepEqual(S.owned, { 'animals:0': 2 })
  assert.equal(Object.getPrototypeOf(S), Object.prototype)
  assert.equal(Object.getPrototypeOf(S.owned), Object.prototype)
  assert.equal(Object.getPrototypeOf(S.settings), Object.prototype)
  assert.equal(Object.getPrototypeOf(S.stats), Object.prototype)
  assert.equal(S.evil, undefined)
  assert.equal({}.polluted, undefined)
})

test('a broken ctripz-v3 is reported (so game.js can back it up) and a good or missing one is not', () => {
  assert.equal(brokenRaw(store({ [KEY]: '{oops' })), '{oops')
  assert.equal(brokenRaw(store({ [KEY]: JSON.stringify({ coins: 'lots', owned: {} }) })), JSON.stringify({ coins: 'lots', owned: {} }))
  assert.equal(brokenRaw(store({ [KEY]: JSON.stringify(freshSave(NOW)) })), null)
  assert.equal(brokenRaw(store({})), null)
  assert.equal(brokenRaw({ getItem() { throw new Error('denied') } }), null)
})

test('a second broken save never overwrites the first backup', () => {
  assert.equal(brokenBackupKey(store({}), 1000), BROKEN_KEY)
  const one = store({ [BROKEN_KEY]: 'first' })
  assert.equal(brokenBackupKey(one, 1000), BROKEN_KEY + '-1000')
  const two = store({ [BROKEN_KEY]: 'first', [BROKEN_KEY + '-1000']: 'second' })
  assert.equal(brokenBackupKey(two, 1000), BROKEN_KEY + '-1000-2')
  const full = store({ [BROKEN_KEY]: 'a', [BROKEN_KEY + '-1000']: 'b', [BROKEN_KEY + '-1000-2']: 'c' })
  assert.equal(brokenBackupKey(full, 1000), null)
  assert.equal(brokenBackupKey({ getItem() { throw new Error('denied') } }), null)
})

test('storage that throws still loads a fresh save', () => {
  const st = { getItem() { throw new Error('denied') } }
  assert.deepEqual(load(st, NOW), freshSave(NOW))
})

test('missing and damaged fields are filled in, unknown later fields kept', () => {
  const st = store({ [KEY]: JSON.stringify({ v: 3, coins: 500, owned: { 'a:1': 2, 'a:2': 0, 'a:3': 'x' }, last: NOW,
    settings: { sound: false, speed: 'warp', reel: 'yes' }, freePacks: [{ tier: 'mega', from: 'level' }, null], ink: 40 }) })
  const S = load(st, NOW)
  assert.deepEqual(S.owned, { 'a:1': 2 })
  assert.deepEqual(S.settings, { sound: false, haptics: true, speed: 'normal', reel: false, keep: false })
  assert.deepEqual(S.freePacks, [{ tier: 'mega', from: 'level' }])
  assert.equal(S.opened, 0)
  assert.equal(S.ink, 40)
  assert.deepEqual(S.stats.packs, { single: 0, triple: 0, mega: 0, hyper: 0 })
})

test('coins earned while closed are paid on load, stopping at CAP', () => {
  const saved = (coins, away) => store({ [KEY]: JSON.stringify({ ...freshSave(NOW - away), coins }) })
  assert.equal(load(saved(1000, 3 * WAIT + 5), NOW).coins, 1000 + 3 * PAY)
  assert.equal(load(saved(1000, WAIT - 1), NOW).coins, 1000)
  assert.equal(load(saved(1000, 1000 * WAIT), NOW).coins, CAP)
  assert.equal(load(saved(CAP - 10, 5 * WAIT), NOW).coins, CAP) // one payment would pass CAP: it stops at CAP
})

test('a balance already above CAP is not reduced', () => {
  const st = store({ [KEY]: JSON.stringify({ ...freshSave(NOW - 50 * WAIT), coins: 9000 }) })
  const S = load(st, NOW)
  assert.equal(S.coins, 9000)
  assert.equal(S.last, NOW)
})

test('accrue keeps the part of a wait already served, and ignores a clock that went back', () => {
  assert.deepEqual(accrue(0, 0, 2.5 * WAIT), { coins: 2 * PAY, last: 2 * WAIT })
  assert.deepEqual(accrue(100, 0, WAIT / 2), { coins: 100, last: 0 })
  assert.deepEqual(accrue(100, NOW + 5000, NOW), { coins: 100, last: NOW })
  assert.deepEqual(accrue(CAP + 1, 0, 99 * WAIT), { coins: CAP + 1, last: 99 * WAIT })
})

test('pity and the free Triple get defaults on old saves, and damaged values are repaired', async () => {
  const { load } = await import('../src/state/save.js')
  const mem = (o) => ({ getItem: (k) => (k in o ? o[k] : null) })
  const t0 = 1_700_000_000_000
  const old = load(mem({ 'ctripz-v3': JSON.stringify({ v: 3, coins: 10, owned: {} }) }), t0)
  assert.deepEqual(old.pity, { epic: 0, leg: 0 })
  assert.equal(old.free.n, 0)
  const bad = load(mem({ 'ctripz-v3': JSON.stringify({ v: 3, coins: 10, owned: {}, pity: { epic: 'x', leg: 500 }, free: { n: 9, last: t0 } }) }), t0)
  assert.deepEqual(bad.pity, { epic: 0, leg: 89 })
  assert.equal(bad.free.n, 2)
  // free Triples build up while the game is closed
  const gap = load(mem({ 'ctripz-v3': JSON.stringify({ v: 3, coins: 10, owned: {}, free: { n: 0, last: t0 } }) }), t0 + 13 * 3600 * 1000)
  assert.equal(gap.free.n, 2)
})

test('fill drops stashed packs of unknown tiers and ignores a non-number battleDue', async () => {
  const { fill } = await import('../src/state/save.js')
  const a = fill({ coins: 5, owned: {}, freePacks: [{ tier: 'mega', from: 'level' }, { tier: 'nope' }, { tier: 'single' }], battleDue: '500' }, NOW)
  assert.deepEqual(a.freePacks.map((p) => p.tier), ['mega', 'single'])
  assert.equal(a.battleDue, 0)
  assert.equal(fill({ coins: 5, owned: {}, battleDue: 40.7 }, NOW).battleDue, 40)
  assert.equal(fill({ coins: 5, owned: {}, battleDue: -3 }, NOW).battleDue, 0)
})
