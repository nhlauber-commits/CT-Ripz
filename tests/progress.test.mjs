// Part 12 progression: XP and levels, missions, the streak, collection rewards, achievements, the score, the backfill.
import test from 'node:test'
import assert from 'node:assert/strict'
import { T } from '../src/data/game.js'
import '../src/art/helpers.js'
import { XP, LEVEL, STREAK, WELCOME, ACHIEVEMENTS, MISSIONS, UNLOCK, TIERS } from '../src/data/economy.js'
import * as P from '../src/state/progress.js'
import { load, freshSave, KEY, OLD_KEY, fill } from '../src/state/save.js'

const NOW = new Date(2026, 11, 16, 12, 0, 0) // Wed 16 Dec 2026, local
const day = (n, base = NOW) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + n, 12)
const fresh = () => { const S = freshSave(NOW.getTime()); P.syncMissions(S, NOW); return S }
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) } }

test('XP per card is 1 / 2 / 5 / 15 / 50 and level n needs 100 x n more XP', () => {
  assert.deepEqual(XP.perRarity, [1, 2, 5, 15, 50])
  assert.equal(P.xpOf([0, 1, 2, 3, 4]), 73)
  assert.equal(P.xpAt(1), 0)
  assert.equal(P.xpAt(2), 200)
  for (let n = 2; n < 30; n++) assert.equal(P.xpAt(n) - P.xpAt(n - 1), 100 * n)
  assert.equal(P.levelFor(0), 1); assert.equal(P.levelFor(199), 1); assert.equal(P.levelFor(200), 2)
  assert.equal(P.levelFor(499), 2); assert.equal(P.levelFor(500), 3)
  const i = P.levelInfo(250)
  assert.deepEqual([i.level, i.into, i.need], [2, 50, 300])
})

test('going from level 1 to 10 pays exactly the listed rewards, once', () => {
  const S = fresh()
  const coins0 = S.coins
  let got = 0
  for (let k = 0; k < 400; k++) { const r = P.awardXp(S, 50); got += r.packs.length } // far more than needed, in small steps
  assert.ok(P.levelFor(S.xp) > 10)
  const L = P.levelFor(S.xp)
  assert.equal(S.coins - coins0, (L - 1) * LEVEL.coins)
  assert.equal(S.freePacks.length, Math.floor(L / LEVEL.megaEvery))
  assert.ok(S.freePacks.every((p) => p.tier === 'mega' && p.from === 'level'))
  // exactly to level 10
  const T10 = fresh(); const c0 = T10.coins
  P.awardXp(T10, P.xpAt(10))
  assert.equal(P.levelFor(T10.xp), 10)
  assert.equal(T10.coins - c0, 9 * LEVEL.coins)
  assert.equal(T10.freePacks.length, 2) // levels 5 and 10
  // gaining XP again inside the same level pays nothing more
  P.awardXp(T10, 10)
  assert.equal(T10.coins - c0, 9 * LEVEL.coins)
  assert.equal(T10.freePacks.length, 2)
})

test('Arcade unlocks at level 3 and Hyper at level 5', () => {
  assert.equal(UNLOCK.arcade, 3)
  assert.equal(TIERS.find((t) => t.id === 'hyper').lvl, 5)
  const S = fresh()
  assert.deepEqual(P.awardXp(S, P.xpAt(3)).unlocks, ['Arcade'])
  assert.deepEqual(P.awardXp(S, P.xpAt(5) - S.xp).unlocks, ['Hyper packs'])
})

test('missions: three daily and three weekly, a seeded pick that a reload does not change', () => {
  const S = fresh()
  assert.equal(S.missions.d.list.length, 3)
  assert.equal(S.missions.w.list.length, 3)
  assert.equal(S.missions.d.key, '2026-12-16')
  assert.equal(S.missions.w.key, '2026-12-14') // the Monday
  const ids = S.missions.d.list.map((m) => m.id)
  assert.deepEqual(P.drawMissions('d', '2026-12-16', false).map((m) => m.id), ids)
  const again = load(mem({ [KEY]: JSON.stringify(S) }), NOW.getTime())
  assert.deepEqual(again.missions, S.missions)
  assert.ok(P.syncMissions(again, day(0)) === false)
  assert.equal(new Set(ids).size, 3)
  assert.ok(ids.every((id) => MISSIONS.find((m) => m.id === id).d))
})

test('missions reset at local midnight and at Monday 00:00', () => {
  const S = fresh()
  const d0 = S.missions.d.list.map((m) => m.id), w0 = S.missions.w.list.map((m) => m.id)
  const late = new Date(2026, 11, 16, 23, 59, 59)
  assert.equal(P.syncMissions(S, late), false)
  const midnight = new Date(2026, 11, 17, 0, 0, 0) // Thursday
  assert.equal(P.syncMissions(S, midnight), true)
  assert.equal(S.missions.d.key, '2026-12-17')
  assert.equal(S.missions.w.key, '2026-12-14') // same week
  assert.deepEqual(S.missions.w.list.map((m) => m.id), w0)
  const sunday = new Date(2026, 11, 20, 23, 59)
  P.syncMissions(S, sunday)
  assert.equal(S.missions.w.key, '2026-12-14')
  const monday = new Date(2026, 11, 21, 0, 0)
  assert.equal(P.syncMissions(S, monday), true)
  assert.equal(S.missions.w.key, '2026-12-21')
  assert.equal(S.missions.d.key, '2026-12-21')
  assert.ok(S.missions.d.list.every((m) => m.p === 0 && !m.c))
  assert.equal(P.untilReset('d', late), 1000)
  assert.equal(P.untilReset('w', sunday), 60_000)
  void d0
})

test('Arcade missions only appear once the Arcade is unlocked', () => {
  const arcade = new Set(MISSIONS.filter((m) => m.arcade).map((m) => m.id))
  for (let k = 0; k < 200; k++) for (const scope of ['d', 'w']) {
    assert.ok(P.drawMissions(scope, 'k' + k, false).every((m) => !arcade.has(m.id)))
  }
  let seen = false
  for (let k = 0; k < 200; k++) if (P.drawMissions('d', 'k' + k, true).some((m) => arcade.has(m.id))) seen = true
  assert.ok(seen)
  const S = fresh() // level 1: none
  assert.ok(S.missions.d.list.every((m) => !arcade.has(m.id)))
})

test('mission progress counts events and a reward is claimed once, by a button', () => {
  const S = fresh()
  S.missions.d.list = [{ id: 'packs', p: 0, c: false }, { id: 'rare', p: 0, c: false }, { id: 'forge', p: 0, c: false }]
  for (let i = 0; i < 4; i++) P.track(S, 'packOpened')
  assert.equal(P.claimMission(S, 'd', 0).why, 'unfinished')
  P.track(S, 'packOpened')
  P.track(S, 'cardPulled', 1, 1) // an Uncommon does not count toward "Rare or better"
  assert.equal(S.missions.d.list[1].p, 0)
  P.track(S, 'cardPulled', 1, 3)
  assert.equal(S.missions.d.list[1].p, 1)
  const c0 = S.coins
  const r = P.claimMission(S, 'd', 0)
  assert.ok(r.ok); assert.equal(S.coins - c0, 150)
  assert.equal(P.claimMission(S, 'd', 0).why, 'claimed')
  assert.equal(S.coins - c0, 150)
  assert.ok(P.claimMission(S, 'd', 1).ok); assert.equal(S.ink, 40)
  assert.equal(S.counts.packOpened, 5)
})

test('streak: consecutive days, a missed day, the Day 7 loop, and one claim a day', () => {
  const S = fresh()
  const rewards = []
  for (let n = 0; n < 7; n++) {
    const r = P.claimStreak(S, day(n))
    assert.ok(r.ok); assert.equal(r.day, n + 1)
    rewards.push(r.reward)
    // a second claim on the same day is refused and changes nothing
    const before = JSON.stringify(S)
    const again = P.claimStreak(S, day(n))
    assert.equal(again.ok, false); assert.equal(again.why, 'today')
    assert.equal(JSON.stringify(S), before)
  }
  assert.deepEqual(rewards, STREAK)
  assert.equal(S.coins, 1000 + 200 + 400)
  assert.equal(S.ink, 150)
  assert.deepEqual(S.freePacks.map((p) => p.tier), ['single', 'triple', 'mega'])
  assert.equal(P.claimStreak(S, day(7)).day, 1) // Day 7 loops to Day 1
  assert.equal(S.streak.run, 8)
  assert.equal(P.claimStreak(S, day(8)).day, 2)
  // a missed day: skip day 9, claim day 10
  const miss = P.claimStreak(S, day(10))
  assert.equal(miss.day, 1)
  assert.equal(S.streak.run, 1)
  assert.equal(S.streak.best, 9)
  const info = P.streakInfo(S, day(13))
  assert.equal(info.alive, false); assert.equal(info.n, 0); assert.equal(info.next, 1)
})

test('streak works across a month and DST boundary', () => {
  const S = fresh()
  const base = new Date(2026, 2, 5, 12)
  for (let n = 0; n < 40; n++) assert.ok(P.claimStreak(S, day(n, base)).ok)
  assert.equal(S.streak.run, 40)
})

const cardsOf = (t, k) => t.cards.filter((c) => c.k === k)

test('a category set pays the sum of its sell prices once, and selling then re-pulling never pays again', () => {
  const t = T[0]
  const set = P.SETS.find((s) => s.themeId === t.id && s.k === 'farm')
  assert.ok(set.cards.length >= 8)
  const sum = set.cards.reduce((n, c) => n + [10, 30, 90, 300, 1500][c.ri], 0)
  assert.equal(set.reward.coins, Math.round(sum / 10) * 10)
  const S = fresh()
  set.cards.slice(1).forEach((c) => { S.owned[c.key] = 1 })
  assert.equal(P.claimItem(S, set.id).why, 'unmet')
  S.owned[set.cards[0].key] = 1
  const c0 = S.coins
  assert.ok(P.claimItem(S, set.id).ok)
  assert.equal(S.coins - c0, set.reward.coins)
  assert.equal(P.claimItem(S, set.id).why, 'claimed')
  // the card goes away and comes back: still no second claim
  delete S.owned[set.cards[0].key]
  S.owned[set.cards[0].key] = 1
  assert.equal(P.claimItem(S, set.id).ok, false)
  assert.equal(S.coins - c0, set.reward.coins)
  void cardsOf
})

test('every theme has category sets and the sets cover its cards', () => {
  for (const t of T) {
    const sets = P.setsOf(t)
    assert.ok(sets.length >= 4, t.id)
    assert.equal(sets.reduce((n, s) => n + s.cards.length, 0), t.cards.length)
  }
})

test('theme milestones at 25 / 50 / 75 / 100 pay once', () => {
  const t = T[1], S = fresh()
  t.cards.slice(0, 50).forEach((c) => { S.owned[c.key] = 1 })
  assert.ok(P.claimItem(S, `ms:${t.id}:25`).ok)
  assert.ok(P.claimItem(S, `ms:${t.id}:50`).ok)
  assert.equal(P.claimItem(S, `ms:${t.id}:75`).why, 'unmet')
  assert.equal(P.claimItem(S, `ms:${t.id}:25`).why, 'claimed')
  assert.deepEqual(S.freePacks.map((p) => p.tier), ['triple'])
})

test('the collection score counts owned unique cards by rarity, not copies', () => {
  const S = fresh()
  const by = (ri) => T[0].cards.find((c) => c.ri === ri)
  S.owned[by(0).key] = 5; S.owned[by(4).key] = 2; S.owned[by(2).key] = 1
  assert.equal(P.collectionScore(S), 1 + 50 + 5)
})

test('there are at least 20 achievements covering the required areas', () => {
  assert.ok(ACHIEVEMENTS.length >= 20)
  const stats = new Set(ACHIEVEMENTS.map((a) => a.stat))
  for (const s of ['packs', 'legs', 'themes50', 'forged', 'crafted', 'battles', 'wonders', 'streak', 'rares', 'epics']) assert.ok(stats.has(s), s)
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length)
  const S = fresh()
  S.opened = 1
  assert.ok(P.claimItem(S, 'ach:pack1').ok)
  assert.equal(P.claimItem(S, 'ach:pack1').ok, false)
  assert.equal(P.claimItem(S, 'ach:pack10').why, 'unmet')
  P.noteAchievements(S)
  assert.ok(S.achievements.pack1)
})

test('a brand-new save starts with one free Triple ready; a copied save keeps its timer', () => {
  const S = load(mem(), NOW.getTime())
  assert.equal(S.free.n, 1)
  const copied = load(mem({ [OLD_KEY]: JSON.stringify({ coins: 100, owned: {}, opened: 0 }) }), NOW.getTime())
  assert.equal(copied.free.n, 0)
  assert.equal(copied.free.last, NOW.getTime())
})

test('old saves load with every new progression field filled in', () => {
  const S = load(mem({ [KEY]: JSON.stringify({ v: 3, coins: 50, owned: { 'animals:0': 1 } }) }), NOW.getTime())
  assert.equal(S.xp, 0)
  assert.deepEqual(S.claimed, {}); assert.deepEqual(S.counts, {}); assert.deepEqual(S.achievements, {})
  assert.equal(S.streak.n, 0); assert.equal(S.streak.day, null)
  assert.equal(S.missions.d.list.length, 3); assert.equal(S.missions.w.list.length, 3)
  assert.equal(S.backfilled, undefined)
  const bad = fill({ coins: 1, owned: {}, claimed: 5, counts: { x: 'y' }, streak: { n: 99, day: 4 }, missions: { d: { key: 'k', list: [{ id: 'nope' }, { id: 'packs', p: -3 }] } } })
  assert.deepEqual(bad.claimed, {}); assert.deepEqual(bad.counts, { x: 0 })
  assert.equal(bad.streak.n, 7); assert.equal(bad.streak.day, null)
  assert.deepEqual(bad.missions.d.list, [{ id: 'packs', p: 0, c: false }])
})

test('backfill: a copied save with 400 cards gets XP, levels, one welcome bundle and no back-dated rewards', () => {
  const owned = {}
  let xp = 0
  const all = T.flatMap((t) => t.cards)
  for (let i = 0; i < 400; i++) { const c = all[(i * 2) % all.length] ; owned[c.key] = (owned[c.key] || 0) + 1 }
  for (const [k, n] of Object.entries(owned)) xp += n * XP.perRarity[all.find((c) => c.key === k).ri]
  const st = mem({ [OLD_KEY]: JSON.stringify({ coins: 700, owned, opened: 120, stats: { packs: { single: 0, triple: 0, mega: 120 }, cards: 600, byRarity: [300, 150, 90, 45, 15] } }) })
  const S = load(st, NOW.getTime())
  const cards = Object.keys(S.owned).length
  assert.equal(S.xp, xp)
  assert.equal(S.backfilled, true)
  assert.equal(S.welcome, true)
  const L = P.levelFor(xp)
  assert.ok(L >= 5)
  assert.equal(S.coins, 700 + WELCOME.coins) // no level rewards paid
  assert.deepEqual(S.freePacks, [{ tier: 'mega', from: 'welcome' }]) // exactly one bundle, and no level Megas
  for (let n = 2; n <= L; n++) assert.ok(S.claimed['lvl:' + n])
  // everything already met is claimed and so can never be paid
  for (const it of P.ITEMS.values()) if (it.met(S)) { assert.ok(S.claimed[it.id], it.id); assert.equal(P.claimItem(S, it.id).ok, false) }
  assert.ok(Object.keys(S.claimed).some((k) => k.startsWith('ms:')) || cards < 25)
  assert.equal(P.readyCount(S), 0)
  // a reload (save, then load again) does not run it again
  st.setItem(KEY, JSON.stringify(S))
  const again = load(st, NOW.getTime() + 1000)
  assert.equal(again.coins, S.coins)
  assert.equal(again.freePacks.length, 1)
  assert.equal(again.xp, xp)
})

test('a reached achievement stays claimable, and noting achievements counts each stat once', () => {
  const S = fresh()
  S.stats.dupesSold = 50
  assert.ok(P.noteAchievements(S))
  assert.equal(S.achievements.sell50, 1)
  S.stats.dupesSold = 0 // the stat falls back (a repaired save): the badge was reached, so it can still be claimed once
  assert.equal(P.readyCount(S), 1) // counted as ready, the same rule claimItem uses
  assert.ok(P.claimItem(S, 'ach:sell50').ok)
  assert.equal(P.readyCount(S), 0)
  assert.equal(P.claimItem(S, 'ach:sell50').why, 'claimed')
  assert.equal(P.claimItem(S, 'ach:sell50' + 'x').why, 'none')
  assert.equal(P.claimItem(S, 'ach:shred50').why, 'unmet')
})

test('the clock moving back pays no login reward and keeps claimed missions; moving forward is normal again', () => {
  const S = fresh()
  const first = P.claimStreak(S, day(1)) // the player claims "tomorrow"
  assert.ok(first.ok)
  P.syncMissions(S, day(1))
  P.track(S, 'packOpened', 99)
  const i = S.missions.d.list.findIndex((m) => P.missionList(S, 'd')[S.missions.d.list.indexOf(m)].done)
  assert.ok(P.claimMission(S, 'd', i).ok)
  const coins = S.coins, miss = JSON.stringify(S.missions)
  // back a day: nothing to claim, nothing redrawn
  assert.equal(P.streakInfo(S, day(0)).next, null)
  assert.equal(P.claimStreak(S, day(0)).ok, false)
  assert.equal(P.syncMissions(S, day(0)), false)
  assert.equal(JSON.stringify(S.missions), miss)
  assert.equal(S.coins, coins)
  assert.equal(S.missions.d.list[i].c, true)
  // forward again: the next day pays Day 2, and fresh missions are drawn
  const next = P.claimStreak(S, day(2))
  assert.ok(next.ok); assert.equal(next.day, 2)
  assert.equal(P.syncMissions(S, day(2)), true)
  assert.equal(S.missions.d.key, P.dayKey(day(2)))
})
