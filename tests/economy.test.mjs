// CT Ripz 2 economy (spec 5.2): a seeded simulation of 200,000 packs per tier, without pity and with it,
// plus Hot Drop and the timed free Triple.
// No tier may return 100% or more of its cost in card sell value, or coins would make coins.
import test from 'node:test'
import assert from 'node:assert/strict'
import { R } from '../src/data/game.js'
import { T } from '../src/data/game.js'
import { TIERS, START, PAY, WAIT, CAP, PITY, HOT, FREE } from '../src/data/economy.js'
import { rollRarities, roll, rollPack, hotDrop, hotDay, accrueFree, claimFree, untilFree, freshPity } from '../src/state/economy.js'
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

// ---- pity (the Hype meter) ----
function simulate(tier, k, packs = PACKS) {
  const rand = seeded(2000 + k)
  let pity = freshPity(), value = 0, cards = 0, legs = 0, sinceLeg = 0, sinceEpic = 0, maxLeg = 0, maxEpic = 0
  for (let p = 0; p < packs; p++) {
    const res = rollPack(T[p % T.length], tier, pity, rand, null)
    assert.equal(res.pulls.length, tier.n)
    if (tier.min) assert.ok(Math.max(...res.pulls.map((x) => x.ri)) >= tier.min)
    pity = res.pity
    for (const { c, ri } of res.pulls) {
      assert.equal(c.ri, ri)
      value += R[ri].sell; cards++
      sinceLeg++; sinceEpic++
      if (ri === 4) { legs++; sinceLeg = 0 }
      if (ri >= 3) sinceEpic = 0
      maxLeg = Math.max(maxLeg, sinceLeg); maxEpic = Math.max(maxEpic, sinceEpic)
    }
    // the stored counters always agree with what was actually pulled
    assert.deepEqual(pity, { epic: sinceEpic, leg: sinceLeg })
  }
  return { ret: value / (packs * tier.cost), perLeg: cards / legs, maxLeg, maxEpic }
}

test('with pity: every tier returns 75% to 95%, rising with pack size; Legendary every 30 to 45 cards; limits hold', () => {
  const sims = TIERS.map((tier, k) => simulate(tier, k))
  sims.forEach((s, k) => {
    console.log(`  ${TIERS[k].name}: return ${(s.ret * 100).toFixed(1)}%, ${s.perLeg.toFixed(1)} cards per Legendary, longest drought ${s.maxLeg} / ${s.maxEpic}`)
    assert.ok(s.ret >= 0.75 && s.ret <= 0.95, `${TIERS[k].name} returns ${(s.ret * 100).toFixed(1)}%`)
    assert.ok(s.perLeg >= 30 && s.perLeg <= 45, `${TIERS[k].name}: ${s.perLeg.toFixed(1)} cards per Legendary`)
    assert.ok(s.maxLeg < PITY.leg, `${TIERS[k].name}: ${s.maxLeg} cards without a Legendary`)
    assert.ok(s.maxEpic < PITY.epic, `${TIERS[k].name}: ${s.maxEpic} cards without an Epic or better`)
  })
  for (let k = 1; k < sims.length; k++) assert.ok(sims[k].ret > sims[k - 1].ret, `${TIERS[k].name} should beat ${TIERS[k - 1].name}`)
})

test('forced pity: the 90th card is a Legendary, the 30th an Epic or better, Legendary check first', () => {
  const rand = seeded(5)
  for (let i = 0; i < 200; i++) {
    const r = rollPack(T[i % 8], TIERS[0], { epic: 0, leg: PITY.leg - 1 }, rand)
    assert.equal(r.pulls[0].ri, 4)
    assert.deepEqual(r.pity, { epic: 0, leg: 0 })
    const e = rollPack(T[i % 8], TIERS[0], { epic: PITY.epic - 1, leg: 10 }, rand)
    assert.ok(e.pulls[0].ri >= 3)
    assert.deepEqual(e.pity, { epic: 0, leg: e.pulls[0].ri === 4 ? 0 : 11 })
    // both due at once: Legendary wins
    assert.equal(rollPack(T[0], TIERS[0], { epic: PITY.epic - 1, leg: PITY.leg - 1 }, rand).pulls[0].ri, 4)
  }
  // the forced Epic-or-better card is Epic or Legendary at 6 : 2
  let leg = 0
  for (let i = 0; i < 40000; i++) if (rollPack(T[0], TIERS[0], { epic: PITY.epic - 1, leg: 0 }, rand).pulls[0].ri === 4) leg++
  assert.ok(Math.abs(leg / 40000 - 0.25) < 0.01)
})

test('pity counts across a pack, the guarantee resets it, and the input is never changed', () => {
  const rand = seeded(9)
  const start = { epic: 28, leg: 50 }
  const r = rollPack(T[0], TIERS[1], start, rand)
  assert.deepEqual(start, { epic: 28, leg: 50 })
  assert.ok(r.pulls.some((p) => p.ri >= 3), 'the 30th card in a row must be Epic or better')
  // Hyper's guarantee resets the Epic counter even though no pity forced it
  for (let i = 0; i < 500; i++) {
    const h = rollPack(T[0], TIERS[3], { epic: 0, leg: 0 }, rand)
    const lastHigh = h.pulls.map((p) => p.ri).lastIndexOf(4)
    assert.ok(h.pulls.some((p) => p.ri >= 3))
    assert.ok(h.pity.epic <= 9 && h.pity.leg <= 10 && (lastHigh < 0 || h.pity.leg === 9 - lastHigh))
  }
  // no pity (Rip Battle): pity stays null, still honours the guarantee
  const n = rollPack(T[0], TIERS[2], null, rand)
  assert.equal(n.pity, null)
  assert.ok(n.pulls.some((p) => p.ri >= 2))
})

// ---- Hot Drop ----
test('hotDrop: same all local day, next theme next day, all 8 themes in 8 days', () => {
  const morning = hotDrop(new Date(2027, 2, 3, 0, 0, 1)), night = hotDrop(new Date(2027, 2, 3, 23, 59, 59))
  assert.equal(morning.theme.id, night.theme.id)
  assert.equal(morning.card.key, night.card.key)
  const day0 = hotDrop(new Date(...HOT.start.map((v, i) => (i === 1 ? v - 1 : v))))
  assert.equal(day0.theme.id, T[0].id)
  const seen = new Set()
  for (let d = 0; d < 8; d++) {
    const h = hotDrop(new Date(2027, 2, 3 + d, 12))
    const next = hotDrop(new Date(2027, 2, 4 + d, 12))
    assert.equal(T.indexOf(next.theme), (T.indexOf(h.theme) + 1) % 8)
    assert.equal(h.card.ri, 4)
    assert.ok(h.theme.cards.includes(h.card))
    seen.add(h.theme.id)
  }
  assert.equal(seen.size, 8)
  // a theme's featured Legendary steps through its 4 Legendaries over 4 visits, across a DST change too
  const cards = new Set()
  for (let v = 0; v < 4; v++) cards.add(hotDrop(new Date(2027, 2, 3 + 8 * v, 12)).card.key)
  assert.equal(cards.size, 4)
  assert.equal(hotDay(new Date(2027, 3, 1, 12)) - hotDay(new Date(2027, 2, 1, 12)), 31)
  assert.ok(T.includes(hotDrop(new Date(2020, 0, 1)).theme)) // before the start date still works
})

test('the featured card is 50% of Hot Drop Legendaries, the rest are the other three evenly', () => {
  const hot = hotDrop(new Date(2027, 5, 9, 12))
  const rand = seeded(77)
  const tally = {}
  let n = 0
  for (let i = 0; i < 100000; i++) {
    const { pulls } = rollPack(hot.theme, TIERS[3], null, rand, hot)
    for (const p of pulls) if (p.ri === 4) { n++; tally[p.c.key] = (tally[p.c.key] || 0) + 1 }
  }
  assert.ok(n > 5000)
  assert.ok(Math.abs(tally[hot.card.key] / n - 0.5) < 0.02, `featured share ${(tally[hot.card.key] / n).toFixed(3)}`)
  assert.equal(Object.keys(tally).length, 4)
  for (const [k, v] of Object.entries(tally)) if (k !== hot.card.key) assert.ok(Math.abs(v / n - 1 / 6) < 0.02)
  // another theme is untouched: its four Legendaries are even
  const other = T.find((t) => t.id !== hot.theme.id), t2 = {}
  let m = 0
  for (let i = 0; i < 40000; i++) for (const p of rollPack(other, TIERS[3], null, rand, hot).pulls) if (p.ri === 4) { m++; t2[p.c.key] = (t2[p.c.key] || 0) + 1 }
  Object.values(t2).forEach((v) => assert.ok(Math.abs(v / m - 0.25) < 0.03))
})

// ---- the timed free Triple ----
test('free Triples: one per 6 hours, stack to 2, build while closed, restart the timer on a full claim', () => {
  const H = 60 * 60 * 1000, t0 = 1_000_000_000_000
  assert.deepEqual([FREE.every, FREE.max], [6 * H, 2])
  assert.deepEqual(accrueFree({ n: 0, last: t0 }, t0 + 5 * H), { n: 0, last: t0 })
  assert.deepEqual(accrueFree({ n: 0, last: t0 }, t0 + 6 * H), { n: 1, last: t0 + 6 * H })
  // a 20-hour gap: three would be due, but it stops at 2 and the timer idles
  assert.deepEqual(accrueFree({ n: 0, last: t0 }, t0 + 20 * H), { n: 2, last: t0 + 20 * H })
  // 13 hours: two payments, with the 1 hour left over kept
  assert.deepEqual(accrueFree({ n: 0, last: t0 }, t0 + 13 * H), { n: 2, last: t0 + 13 * H })
  assert.deepEqual(accrueFree({ n: 0, last: t0 }, t0 + 11 * H), { n: 1, last: t0 + 6 * H })
  assert.equal(untilFree({ n: 0, last: t0 }, t0 + 11 * H), H)
  assert.equal(untilFree({ n: 2, last: t0 }, t0 + 99 * H), null)
  // claiming
  assert.equal(claimFree({ n: 0, last: t0 }, t0 + H), null)
  const full = claimFree({ n: 0, last: t0 }, t0 + 20 * H) // full stack: timer restarts now
  assert.deepEqual(full, { n: 1, last: t0 + 20 * H })
  assert.deepEqual(claimFree(full, t0 + 20 * H), { n: 0, last: t0 + 20 * H })
  const part = claimFree({ n: 0, last: t0 }, t0 + 8 * H) // 1 ready, timer keeps its place
  assert.deepEqual(part, { n: 0, last: t0 + 6 * H })
  assert.deepEqual(accrueFree(part, t0 + 12 * H), { n: 1, last: t0 + 12 * H })
  // a clock that went back never pays
  assert.equal(accrueFree({ n: 1, last: t0 }, t0 - H).n, 1)
})

test('the odds panel\'s "at least one" odds are exact, with and without the Hype meter, and match a seeded simulation', async () => {
  const { atLeastOdds } = await import('../src/state/economy.js')
  const tail = (k) => R.slice(k).reduce((n, r) => n + r.w, 0) / 100
  // no pity: the closed form
  assert.ok(Math.abs(atLeastOdds(TIERS[1], 2) - (1 - Math.pow(1 - tail(2), 3))) < 1e-12)
  assert.equal(atLeastOdds(TIERS[2], 2), 1)
  assert.equal(atLeastOdds(TIERS[3], 3, { epic: 0, leg: 0 }), 1)
  // pity due inside the pack: certain
  assert.equal(atLeastOdds(TIERS[0], 4, { epic: 0, leg: PITY.leg - 1 }), 1)
  assert.equal(atLeastOdds(TIERS[1], 3, { epic: PITY.epic - 3, leg: 0 }), 1)
  // against rollPack, for a few meter positions and tiers
  for (const [ti, pity] of [[1, { epic: 20, leg: 80 }], [2, { epic: 27, leg: 87 }], [3, { epic: 5, leg: 85 }]]) {
    const rand = seeded(31 + ti), N = 60000
    const hits = [0, 0, 0]
    for (let i = 0; i < N; i++) {
      const rs = rollPack(T[0], TIERS[ti], pity, rand).pulls.map((p) => p.ri), best = Math.max(...rs)
      ;[2, 3, 4].forEach((k, j) => { if (best >= k) hits[j]++ })
    }
    ;[2, 3, 4].forEach((k, j) => assert.ok(Math.abs(hits[j] / N - atLeastOdds(TIERS[ti], k, pity)) < 0.01, `${TIERS[ti].name} k${k}: ${hits[j] / N} vs ${atLeastOdds(TIERS[ti], k, pity)}`))
  }
})
