// The Arcade (spec 5.5): Wonder Pick, Upgrader, Rip Battle. Seeded, pure rules from src/state/arcade.js.
import test from 'node:test'
import assert from 'node:assert/strict'
import { R, T } from '../src/data/game.js'
import { TIERS, WONDER, UPGRADER, BATTLE_BONUS } from '../src/data/economy.js'
import * as A from '../src/state/arcade.js'
import { rollPack, freshPity } from '../src/state/economy.js'
import { load, freshSave, KEY } from '../src/state/save.js'
import { loadStats, freshStats, recordWonder, recordUpgrade, recordBattle } from '../src/state/stats.js'
import { seeded } from '../src/state/rand.js'

const RUNS = 200_000
const card = (t, ri, n = 0) => t.cards.filter((c) => c.ri === ri)[n]
const T0 = T[0]

// ---- Upgrader ----
test('upgrade chance is 0.85 x stake sell / target sell, capped at 75%', () => {
  assert.equal(UPGRADER.edge, 0.85)
  assert.equal(UPGRADER.cap, 0.75)
  assert.equal(A.upgradeChance(0, 1), (0.85 * 10) / 30)
  assert.equal(A.upgradeChance(1, 2), (0.85 * 30) / 90)
  assert.equal(A.upgradeChance(3, 4), (0.85 * 300) / 1500)
  for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) {
    const p = A.upgradeChance(a, b)
    assert.ok(p > 0 && p <= 0.75, `${a}->${b} ${p}`)
    assert.equal(p, Math.min(0.75, (0.85 * R[a].sell) / R[b].sell))
  }
  assert.equal(A.chanceText(0.2833), '28.3%')
  assert.equal(A.chanceText(0.75), '75%')
})

test('the stake must be a spare copy, the target rarer and in the same theme', () => {
  const S = freshSave()
  const stake = card(T0, 1), other = T[1]
  S.owned[stake.key] = 1
  const before = JSON.stringify(S)
  const target = card(T0, 2)
  assert.deepEqual([A.upgradeCheck(S, stake.key, target.key).ok, A.upgradeCheck(S, stake.key, target.key).why], [false, 'duplicate']) // last copy
  S.owned[stake.key] = 2
  assert.equal(A.upgradeCheck(S, stake.key, target.key).ok, true)
  assert.equal(A.upgradeCheck(S, stake.key, card(T0, 1, 1).key).why, 'rarity') // same rarity
  assert.equal(A.upgradeCheck(S, stake.key, card(T0, 0).key).why, 'rarity') // lower
  assert.equal(A.upgradeCheck(S, stake.key, card(other, 2).key).why, 'theme')
  assert.equal(A.upgradeCheck(S, 'nope', target.key).why, 'unknown')
  assert.equal(A.upgradeCheck(S, card(T0, 3).key, target.key).why, 'duplicate') // not owned at all
  const r = A.upgrade(S, stake.key, card(other, 2).key, seeded(1))
  assert.equal(r.ok, false)
  assert.equal(r.S, S)
  S.owned[stake.key] = 1
  assert.equal(JSON.stringify(S), before)
  assert.ok(A.upgradeTargets(T0, 2).every((c) => c.ri > 2 && c.t.id === T0.id))
  assert.equal(A.upgradeTargets(T0, 4).length, 0)
})

test('a win gains the target and loses the stake, a loss loses only the stake, the old save is untouched', () => {
  const S = freshSave()
  const stake = card(T0, 1), target = card(T0, 2)
  S.owned[stake.key] = 3
  const win = A.upgrade(S, stake.key, target.key, () => 0)
  assert.equal(win.ok && win.win, true)
  assert.equal(win.isNew, true)
  assert.equal(win.S.owned[stake.key], 2)
  assert.equal(win.S.owned[target.key], 1)
  const loss = A.upgrade(S, stake.key, target.key, () => 0.9999)
  assert.equal(loss.win, false)
  assert.equal(loss.S.owned[stake.key], 2)
  assert.equal(loss.S.owned[target.key], undefined)
  assert.equal(S.owned[stake.key], 3)
  S.owned[target.key] = 1
  assert.equal(A.upgrade(S, stake.key, target.key, () => 0).isNew, false)
})

test('over 60,000 seeded spins per pairing the win rate matches the shown chance within 1%', () => {
  for (const [a, b, seed] of [[0, 1, 11], [1, 2, 12], [2, 3, 13], [3, 4, 14], [0, 2, 15]]) {
    const S = freshSave(), stake = card(T0, a), target = card(T0, b)
    S.owned[stake.key] = 2
    const rand = seeded(seed), N = 60_000
    let wins = 0
    for (let i = 0; i < N; i++) if (A.upgrade(S, stake.key, target.key, rand).win) wins++
    const shown = A.upgradeChance(a, b)
    assert.ok(Math.abs(wins / N - shown) < 0.01, `${a}->${b} shown ${shown} got ${wins / N}`)
  }
})

// ---- Rip Battle ----
test('Rip Battle returns 75% to 97% of the pack price for every tier (200,000 seeded battles each)', () => {
  const out = TIERS.map((tier, k) => {
    const rand = seeded(500 + k)
    let cards = 0, bonus = 0, wins = 0
    for (let i = 0; i < RUNS; i++) {
      const b = A.battlePacks(T[i % T.length], tier, rand)
      assert.equal(b.me.length, tier.n)
      assert.equal(b.rival.length, tier.n)
      if (tier.min) assert.ok(Math.max(...b.me.map((p) => p.ri)) >= tier.min && Math.max(...b.rival.map((p) => p.ri)) >= tier.min)
      const o = A.battleOutcome(tier, b.mine, b.theirs)
      cards += b.mine
      bonus += o.bonus
      if (o.outcome === 'win') wins++
    }
    const ret = (cards + bonus) / (RUNS * tier.cost)
    console.log(`  ${tier.name}: bonus x${BATTLE_BONUS[tier.id]}, return ${(ret * 100).toFixed(1)}% (cards ${((cards / RUNS / tier.cost) * 100).toFixed(1)}%), win rate ${((wins / RUNS) * 100).toFixed(1)}%`)
    return ret
  })
  out.forEach((r, k) => assert.ok(r >= 0.75 && r <= 0.97, `${TIERS[k].name} returns ${(r * 100).toFixed(1)}%`))
})

test('a strictly higher total wins the tier fraction of the rival total; ties and losses pay nothing', () => {
  for (const tier of TIERS) {
    assert.deepEqual(A.battleOutcome(tier, 500, 200), { outcome: 'win', bonus: Math.floor(BATTLE_BONUS[tier.id] * 200) })
    assert.deepEqual(A.battleOutcome(tier, 200, 200), { outcome: 'tie', bonus: 0 })
    assert.deepEqual(A.battleOutcome(tier, 100, 200), { outcome: 'loss', bonus: 0 })
  }
  assert.deepEqual(Object.keys(BATTLE_BONUS), TIERS.map((t) => t.id))
})

test('battle packs use no pity and a pity-free roll leaves none to advance', () => {
  const pity = freshPity()
  pity.epic = 29; pity.leg = 89 // the next card would be forced with pity
  const { pity: after } = rollPack(T0, TIERS[3], null, seeded(2), null)
  assert.equal(after, null)
  assert.deepEqual(pity, { epic: 29, leg: 89 })
  // 20,000 pity-free Singles never show the forced rate: Legendaries stay near the real 2%
  const rand = seeded(5)
  let legs = 0
  for (let i = 0; i < 20000; i++) legs += A.battlePacks(T0, TIERS[0], rand).me.filter((p) => p.ri === 4).length
  assert.ok(Math.abs(legs / 20000 - 0.02) < 0.006)
  const b = A.battlePacks(T0, TIERS[2], seeded(9))
  assert.equal(b.mine, b.me.reduce((n, p) => n + R[p.ri].sell, 0))
  assert.deepEqual(A.runningTotals(b.me, b.rival, TIERS[2].n), { mine: b.mine, theirs: b.theirs })
  assert.deepEqual(A.runningTotals(b.me, b.rival, 0), { mine: 0, theirs: 0 })
})

// ---- Wonder Pick ----
test('Wonder Pick: each of the 5 cards is won 20% (within 1%) whichever slot is tapped, and the other 4 fill the other slots', () => {
  const pack = A.wonderPack(seeded(3))
  assert.equal(pack.cards.length, 5)
  assert.ok(pack.cards.every((c) => c.t.id === pack.theme.id))
  for (let slot = 0; slot < 5; slot++) {
    const rand = seeded(40 + slot), seen = [0, 0, 0, 0, 0]
    for (let i = 0; i < RUNS; i++) {
      const { got, slots } = A.wonderDeal(pack.cards, slot, rand)
      seen[got]++
      if (i < 200) {
        assert.equal(slots[slot], pack.cards[got])
        assert.deepEqual([...slots].map((c) => c.key).sort(), pack.cards.map((c) => c.key).sort())
      }
    }
    seen.forEach((n, i) => assert.ok(Math.abs(n / RUNS - 0.2) < 0.01, `slot ${slot} card ${i}: ${n / RUNS}`))
  }
})

test('Wonder Pick packs are rolled at the real odds with a Mega guarantee and a CPU handle', () => {
  assert.equal(TIERS[WONDER.tier].n, 5)
  const rand = seeded(8)
  const seen = new Set()
  for (let i = 0; i < 400; i++) {
    const p = A.wonderPack(rand)
    seen.add(p.theme.id)
    assert.match(p.handle, /^[A-Z][A-Za-z]+\d{2}$/)
    assert.ok(Math.max(...p.cards.map((c) => c.ri)) >= TIERS[WONDER.tier].min)
  }
  assert.equal(seen.size, T.length)
})

test('Wonder Pick charges: one per 3 hours, up to 2, built up while closed, never past 2', () => {
  assert.equal(WONDER.every, 3 * 3600 * 1000)
  assert.equal(WONDER.max, 2)
  const t0 = 1_000_000
  let w = { n: 0, last: t0 }
  assert.deepEqual(A.accrueWonder(w, t0 + WONDER.every - 1), { n: 0, last: t0 })
  assert.deepEqual(A.accrueWonder(w, t0 + WONDER.every), { n: 1, last: t0 + WONDER.every })
  assert.equal(A.accrueWonder(w, t0 + 50 * WONDER.every).n, 2) // a long time closed stops at 2
  const full = A.accrueWonder(w, t0 + 50 * WONDER.every)
  assert.equal(A.untilWonder(full, t0 + 60 * WONDER.every), null)
  assert.equal(A.accrueWonder(full, full.last + 99 * WONDER.every).n, 2)
  const c = A.claimWonder(full, full.last + 5)
  assert.equal(c.n, 1)
  assert.equal(c.last, full.last + 5) // idle at the max, so the timer starts at the claim
  assert.equal(A.claimWonder({ n: 0, last: t0 }, t0 + 1), null)
  assert.equal(A.untilWonder({ n: 0, last: t0 }, t0 + 1000), WONDER.every - 1000)
  assert.equal(A.claimWonder({ n: 1, last: t0 }, t0 + 1000).last, t0) // the timer keeps its place
})

// ---- the save and stats ----
test('the save carries the Wonder Pick charges; older saves load; charges build while closed', () => {
  const fresh = freshSave(5000)
  assert.deepEqual(fresh.wonder, { n: WONDER.start, last: 5000 })
  const mem = (o) => ({ getItem: (k) => (k in o ? o[k] : null), setItem() {} })
  const old = freshSave(0)
  delete old.wonder
  const S1 = load(mem({ [KEY]: JSON.stringify(old) }), 1000)
  assert.ok(S1.wonder.n >= 0 && S1.wonder.n <= WONDER.max && typeof S1.wonder.last == 'number')
  const away = { ...freshSave(0), wonder: { n: 0, last: 0 } }
  const S2 = load(mem({ [KEY]: JSON.stringify(away) }), 7 * WONDER.every)
  assert.equal(S2.wonder.n, 2)
  const junk = { ...freshSave(0), wonder: { n: 'x', last: null } }
  assert.equal(load(mem({ [KEY]: JSON.stringify(junk) }), 10).wonder.n, WONDER.start)
})

test('arcade stats are optional and count wonders, upgrades and battles', () => {
  const st = loadStats({ stats: { v: 1 } })
  assert.deepEqual(st.arcade, freshStats().arcade)
  recordWonder(st, { key: 'k', ri: 4, isNew: false })
  recordUpgrade(st, true); recordUpgrade(st, false)
  recordBattle(st, 'win', 120); recordBattle(st, 'loss', 0); recordBattle(st, 'tie', 0)
  assert.deepEqual(st.arcade, { wonders: 1, upgrades: 2, upgradeWins: 1, battles: 3, battleWins: 1, battleLosses: 1, battleCoins: 120 })
  assert.equal(st.cards, 1)
  assert.equal(st.byRarity[4], 1)
  assert.equal(st.dupesPulled, 1)
  assert.equal(st.log[0].k, 'k')
  assert.equal(st.firstLegendary.k, 'k')
  assert.deepEqual(loadStats({ stats: JSON.parse(JSON.stringify(st)) }).arcade, st.arcade)
})

// ---- the appliers game.js calls (src/state/arcadeApply.js): no path makes coins or cards for free ----
import { wonderSession, battleRun, battleSettle, upgradeRun, arcadeOpen } from '../src/state/arcadeApply.js'
import { xpAt } from '../src/state/progress.js'

const open = (o = {}) => { const S = freshSave(); S.xp = xpAt(5); S.coins = 10_000; return Object.assign(S, o) }
const countCards = (S) => Object.values(S.owned).reduce((a, b) => a + b, 0)

test('the Arcade is locked below its level for every applier', () => {
  const S = freshSave()
  assert.equal(arcadeOpen(S), false)
  assert.equal(wonderSession().start(S, seeded(1)), null)
  assert.equal(S.wonder.n, WONDER.start)
  assert.equal(battleRun(S, T0, 0, seeded(1)), null)
  assert.equal(S.coins, freshSave().coins)
  const stake = card(T0, 1), target = card(T0, 2)
  S.owned[stake.key] = 3
  assert.equal(upgradeRun(S, stake.key, target.key, () => 0).ok, false)
})

test('Wonder Pick: a second start while a deal is open is refused and spends nothing; a second take adds nothing', () => {
  const S = open({ wonder: { n: 2, last: Date.now() } })
  const w = wonderSession()
  assert.equal(w.take(S, 0, seeded(1)), null) // nothing dealt yet
  const p = w.start(S, seeded(2))
  assert.ok(p && p.cards.length === 5)
  assert.equal(S.wonder.n, 1)
  assert.equal(w.start(S, seeded(3)), null)
  assert.equal(S.wonder.n, 1)
  const before = countCards(S), xp = S.xp
  const r = w.take(S, 2, seeded(4))
  assert.ok(r && r.c)
  assert.equal(countCards(S), before + 1)
  assert.equal(S.owned[r.c.key] >= 1, true)
  assert.ok(S.xp > xp)
  assert.equal(S.counts.wonderPicked, 1)
  assert.equal(w.take(S, 2, seeded(5)), null)
  assert.equal(countCards(S), before + 1)
  assert.equal(w.start(S, seeded(6)) !== null, true) // a new deal needs another charge
  assert.equal(S.wonder.n, 0)
  assert.equal(w.take(S, 0, seeded(7)) !== null, true)
  assert.equal(w.start(S, seeded(8)), null) // none left
})

test('Rip Battle: the price is charged once, pity is untouched, cards are kept, the bonus is paid once', () => {
  const S = open()
  S.pity = { epic: 12, leg: 40 }
  const tier = TIERS[2], coins = S.coins, cards = countCards(S)
  // find a seed that wins
  let r, seed = 0
  do { const T1 = structuredClone(S); r = battleRun(T1, T0, 2, seeded(++seed)); if (r.outcome === 'win') { Object.assign(S, T1); break } } while (seed < 500)
  assert.equal(r.outcome, 'win')
  assert.equal(S.coins, coins - tier.cost)
  assert.equal(countCards(S), cards + tier.n)
  assert.deepEqual(S.pity, { epic: 12, leg: 40 })
  assert.equal(S.battleDue, r.bonus)
  assert.ok(r.bonus > 0)
  assert.equal(battleSettle(S), r.bonus)
  assert.equal(S.coins, coins - tier.cost + r.bonus)
  assert.equal(battleSettle(S), 0)
  assert.equal(S.coins, coins - tier.cost + r.bonus)
  assert.equal(S.battleDue, 0)
})

test('Rip Battle: a bonus still owed is paid, not overwritten, when the next battle starts; refusals change nothing', () => {
  const S = open({ battleDue: 777 })
  const coins = S.coins, tier = TIERS[0]
  const r = battleRun(S, T0, 0, seeded(3))
  assert.equal(r.settled, 777)
  assert.equal(S.coins, coins + 777 - tier.cost)
  assert.equal(S.battleDue, r.outcome === 'win' ? r.bonus : 0)
  const poor = open({ coins: tier.cost - 1, battleDue: 50 })
  assert.equal(battleRun(poor, T0, 0, seeded(3)), null)
  assert.equal(poor.coins, tier.cost - 1)
  assert.equal(poor.battleDue, 50) // a refusal settles nothing
  const lvl3 = open({ xp: xpAt(3) })
  assert.equal(arcadeOpen(lvl3), true) // the Arcade is open, so the refusal is the tier's own level
  assert.equal(battleRun(lvl3, T0, 3, seeded(1)), null) // Hyper is locked until level 5
  assert.equal(lvl3.coins, 10_000)
})

test('Upgrader: staking the last copy is refused with coins and cards unchanged; a win moves one stake out and one target in', () => {
  const S = open()
  const stake = card(T0, 1), target = card(T0, 2)
  S.owned[stake.key] = 1
  const snap = JSON.stringify(S)
  const refused = upgradeRun(S, stake.key, target.key, () => 0)
  assert.equal(refused.ok, false)
  assert.equal(JSON.stringify(S), snap)
  assert.equal(JSON.stringify(refused.S), snap)
  S.owned[stake.key] = 3
  const win = upgradeRun(S, stake.key, target.key, () => 0)
  assert.equal(win.ok && win.win, true)
  assert.equal(win.S.owned[stake.key], 2)
  assert.equal(win.S.owned[target.key], 1)
  assert.equal(countCards(win.S), countCards(S))
  assert.equal(win.S.coins, S.coins)
  assert.equal(win.S.stats.arcade.upgradeWins, 1)
  const loss = upgradeRun(S, stake.key, target.key, () => 0.9999)
  assert.equal(countCards(loss.S), countCards(S) - 1)
  assert.equal(loss.S.coins, S.coins)
  assert.equal(S.owned[stake.key], 3) // the original save is never touched
})

test('Start over drops an open Wonder deal: a late take adds nothing and a new start works', () => {
  const w = wonderSession()
  const S = open({ wonder: { n: 2, last: Date.now() } })
  assert.ok(w.start(S, seeded(1)))
  w.clear() // what game.js reset() does
  const fresh = open({ wonder: { n: 1, last: Date.now() } })
  assert.equal(w.take(fresh, 0, seeded(2)), null)
  assert.equal(countCards(fresh), 0)
  assert.ok(w.start(fresh, seeded(3)))
  assert.equal(fresh.wonder.n, 0)
})
