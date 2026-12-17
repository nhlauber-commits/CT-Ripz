// Opening 2.0 (spec 5.3): the honest tell, deal order and the reel. Pure rules from src/state/opening.js, seeded.
import test from 'node:test'
import assert from 'node:assert/strict'
import { R, T } from '../src/data/game.js'
import { TIERS, OPEN } from '../src/data/economy.js'
import { seeded } from '../src/state/rand.js'
import { rollPack, freshPity } from '../src/state/economy.js'
import { tellFor, dealOrder, rimSteps, buildReel, reelNudge, bestFirst, pullTotals, msVars } from '../src/state/opening.js'

test('the tell chance and reel size are the spec values', () => {
  assert.equal(OPEN.tell, 0.6)
  assert.equal(OPEN.tellMin, 2)
  assert.equal(OPEN.ten, 10)
  assert.ok(OPEN.reel.len >= 36 && OPEN.reel.len <= 44)
  assert.ok(OPEN.reel.land > 0 && OPEN.reel.land < OPEN.reel.len - 2)
})

test('the tell never shows a rarity above the best card, is 60% true on Rare+ and always neutral below Rare', () => {
  const rand = seeded(11)
  let pity = freshPity(), rarePlus = 0, shown = 0
  for (let k = 0; k < 120000; k++) {
    const t = T[k % T.length], tier = TIERS[k % TIERS.length]
    const r = rollPack(t, tier, pity, rand)
    pity = r.pity
    const rs = r.pulls.map((p) => p.ri), best = Math.max(...rs)
    const tell = tellFor(rs, rand)
    if (best < 2) { assert.equal(tell, null, 'neutral below Rare'); continue }
    rarePlus++
    if (tell !== null) { assert.equal(tell, best, 'the tell is the true best rarity'); shown++ }
  }
  const share = shown / rarePlus
  assert.ok(rarePlus > 20000)
  assert.ok(Math.abs(share - 0.6) <= 0.02, `true colour in ${(share * 100).toFixed(2)}% of Rare-or-better packs`)
})

test('the tell on hand-made packs', () => {
  const always = () => 0, never = () => 0.99
  assert.equal(tellFor([0, 1, 1], always), null)
  assert.equal(tellFor([0, 2, 1], always), 2)
  assert.equal(tellFor([3, 4, 0], always), 4)
  assert.equal(tellFor([3, 4, 0], never), null)
  assert.equal(tellFor([4], () => 0.5999), 4)
  assert.equal(tellFor([4], () => 0.6), null)
})

test('deal order: the guaranteed card is dealt last in Mega and Hyper', () => {
  const rand = seeded(5)
  for (const ti of [2, 3]) {
    const tier = TIERS[ti]
    let pity = freshPity()
    for (let k = 0; k < 20000; k++) {
      const r = rollPack(T[k % T.length], tier, pity, rand)
      pity = r.pity
      const rs = r.pulls.map((p) => p.ri), order = dealOrder(rs, tier)
      assert.deepEqual([...order].sort((a, b) => a - b), rs.map((_, i) => i), 'every card dealt once')
      const last = rs[order[order.length - 1]]
      assert.ok(last >= tier.min, 'the last card meets the guarantee')
      assert.equal(last, Math.max(...rs), 'the last card is the best')
    }
  }
  // when the guarantee re-rolled the last card, it stays last
  assert.deepEqual(dealOrder([0, 1, 0, 0, 2], TIERS[2]), [0, 1, 2, 3, 4])
  // an earlier best card moves to the end; the rest keep their order
  assert.deepEqual(dealOrder([0, 3, 0, 2, 1], TIERS[2]), [0, 2, 3, 4, 1])
  assert.deepEqual(dealOrder([0, 1, 2], TIERS[1]), [0, 1, 2], 'no guarantee, pack order')
})

test('rim steps climb one rarity at a time from Rare to the true rarity', () => {
  assert.deepEqual(rimSteps(0), [])
  assert.deepEqual(rimSteps(1), [])
  assert.deepEqual(rimSteps(2), [2])
  assert.deepEqual(rimSteps(3), [2, 3])
  assert.deepEqual(rimSteps(4), [2, 3, 4])
})

test('reel: the landing card is always the rolled card, and filler is rolled at the real odds', () => {
  const rand = seeded(3), counts = R.map(() => 0)
  let filler = 0
  for (let k = 0; k < 4000; k++) {
    const t = T[k % T.length]
    const { pulls } = rollPack(t, TIERS[0], null, rand)
    const strip = buildReel(t, pulls[0].c, rand)
    assert.equal(strip.length, OPEN.reel.len)
    assert.equal(strip[OPEN.reel.land], pulls[0].c, 'lands on the rolled card')
    strip.forEach((c, i) => {
      assert.equal(c.t.id, t.id, 'every reel card is from the theme')
      if (i !== OPEN.reel.land) { counts[c.ri]++; filler++ }
    })
    const n = reelNudge(rand)
    assert.ok(n >= -0.35 && n <= 0.35)
  }
  const w = R.reduce((a, r) => a + r.w, 0)
  R.forEach((r, i) => assert.ok(Math.abs(counts[i] / filler - r.w / w) < 0.01, `${r.name} filler at its odds`))
})

test('the summary lists best first, new before duplicates, and totals the duplicates', () => {
  const c = (ri, i = 0) => T[0].cards.filter((x) => x.ri === ri)[i]
  const pulls = [{ c: c(0), isNew: false }, { c: c(3), isNew: false }, { c: c(3, 1), isNew: true }, { c: c(1), isNew: true }]
  assert.deepEqual(bestFirst(pulls).map((p) => p.at), [2, 1, 3, 0])
  const tot = pullTotals(pulls)
  assert.equal(tot.cards, 4); assert.equal(tot.fresh, 2); assert.equal(tot.dupes, 2); assert.equal(tot.best, 3)
  assert.equal(tot.coins, R[0].sell + R[3].sell)
  assert.equal(tot.ink, Math.floor(R[0].sell / 2) + Math.floor(R[3].sell / 2))
  assert.deepEqual(tot.byRarity, [1, 1, 0, 2, 0])
})

test('msVars gives every opening duration as a CSS variable, halved at Fast (the Arcade root uses it)', () => {
  const normal = msVars((n) => OPEN.ms[n]), fast = msVars((n) => OPEN.ms[n] * 0.5)
  assert.equal(normal['--t-flip'], OPEN.ms.flip + 'ms')
  assert.equal(fast['--t-flip'], OPEN.ms.flip / 2 + 'ms')
  assert.deepEqual(Object.keys(normal).sort(), Object.keys(OPEN.ms).map((k) => '--t-' + k).sort())
})
