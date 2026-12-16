// CT Ripz 2 economy (spec 5.2): a seeded simulation of 200,000 packs per tier, without pity.
// No tier may return 100% or more of its cost in card sell value, or coins would make coins.
import test from 'node:test'
import assert from 'node:assert/strict'
import { R } from '../src/data/game.js'
import { TIERS, START, PAY, WAIT, CAP } from '../src/data/economy.js'
import { rollRarities, roll } from '../src/state/economy.js'
import { seeded } from '../src/state/rand.js'

const PACKS = 200_000

test('the tiers and coin rules are the spec values', () => {
  assert.deepEqual(TIERS.map((t) => [t.name, t.n, t.cost, t.min ?? 0, t.lvl]),
    [['Single', 1, 100, 0, 1], ['Triple', 3, 290, 0, 1], ['Mega', 5, 550, 2, 1], ['Hyper', 10, 1100, 3, 5]])
  assert.deepEqual([START, PAY, WAIT, CAP], [1000, 250, 300000, 2500])
})

test('every tier returns under 100% of its cost, and bigger packs return more', () => {
  const returns = TIERS.map((tier, k) => {
    const rand = seeded(1000 + k)
    let value = 0
    for (let p = 0; p < PACKS; p++) {
      const rs = rollRarities(tier, rand)
      assert.equal(rs.length, tier.n)
      if (tier.min) assert.ok(Math.max(...rs) >= tier.min)
      for (const ri of rs) value += R[ri].sell
    }
    return value / (PACKS * tier.cost)
  })
  returns.forEach((r, k) => assert.ok(r < 1, `${TIERS[k].name} returns ${(r * 100).toFixed(1)}%`))
  for (let k = 1; k < returns.length; k++) assert.ok(returns[k] > returns[k - 1], `${TIERS[k].name} should beat ${TIERS[k - 1].name}`)
})

test('a seeded run repeats exactly, and roll respects its minimum', () => {
  const a = seeded(7), b = seeded(7)
  for (let i = 0; i < 100; i++) assert.equal(roll(0, a), roll(0, b))
  const r = seeded(3)
  for (let i = 0; i < 1000; i++) assert.ok(roll(3, r) >= 3)
})
