// The balance pass's seeded player (Part 15). It plays the real pure rules (src/state/*) on a plain save, the way
// game.js would, and counts every coin by where it came from. Used by tests/balance.test.mjs; run it directly
// (node tests/sim/player.mjs) to print the first-week report.
//
// The player: opens the game VISITS times a day for `minutes` each; claims everything it can (free Triples, stash
// packs, the streak, missions, collection rewards, league prizes, Wonder Pick); does the cheap mission chores
// (a Hot Drop pack, a shred, a forge, a Single Rip Battle when a battle mission is up); crafts missing cards of its
// favourite theme with Ink; sells every other duplicate; and spends coins on the best-value pack it can afford,
// in its favourite theme (the theme it is collecting).
import { T } from '../../src/data/game.js'
import '../../src/art/helpers.js'
import { TIERS, UNLOCK, MISSIONS } from '../../src/data/economy.js'
import { freshSave } from '../../src/state/save.js'
import { accrue, accrueFree, hotDrop } from '../../src/state/economy.js'
import { accrueWonder } from '../../src/state/arcade.js'
import * as PK from '../../src/state/packs.js'
import * as P from '../../src/state/progress.js'
import * as D from '../../src/state/dupes.js'
import * as AP from '../../src/state/arcadeApply.js'
import * as ST from '../../src/state/stars.js'
import * as SO from '../../src/state/social.js'
import { seeded } from '../../src/state/rand.js'

export const VISITS = [8, 12.5, 17.5, 21] // local hours
const MIN = 60000
// Seconds one opening takes a player who skips ahead (tear, deal, summary): base plus a little per card.
export const PACK_SEC = { base: 10, card: 2 }
const secs = (ti) => PACK_SEC.base + PACK_SEC.card * TIERS[ti].n

// `pick`: 'hot' buys in the day's Hot Drop theme, 'spread' takes the themes in turn (both craft toward the theme closest to
// done); `stars`: once a theme is complete, spends spares and Ink on its stars and keeps the copies it still needs (CT Ripz 3); 'focus' buys and crafts in T[focus].
export function play({ seed = 1, days = 28, minutes = 15, focus = 0, visits = VISITS, pick = 'hot', stars = false } = {}) {
  const rand = seeded(seed)
  const t0 = new Date(2027, 0, 4).getTime() // a Monday, local midnight
  let theme = T[focus] // the theme packs are bought in
  let goal = T[focus] // the theme it crafts toward
  let S = freshSave(t0 + visits[0] * 3600000)
  const coins = { free: 0, sales: 0, rewards: 0, battle: 0, spent: 0 }
  const hit = { level5: null, legendary: null, half: null, full: null }
  const wonder = AP.wonderSession()
  let date = new Date(t0), day = 0, playMs = 0, packs = 0, budget = 0 // seconds of play left this minute
  const ownedIn = (t) => t.cards.filter((c) => S.owned[c.key] > 0).length
  const owned = () => Math.max(...T.map(ownedIn)) // the best theme

  // Runs `f` and books the change in coins under `kind` (purchases come out of `spent` in buy()).
  const book = (kind, f) => { const c = S.coins; const r = f(); coins[kind] += S.coins - c; return r }
  const buy = (ti, t = theme) => { budget -= secs(ti); coins.spent += TIERS[ti].cost; const c = S.coins; const r = PK.buyPack(S, t, ti, rand, date); coins.rewards += S.coins - c + TIERS[ti].cost; packs++; return r }
  const tally = () => {
    const d = day + 1
    if (!hit.level5 && P.levelFor(S.xp) >= 5) hit.level5 = d
    if (!hit.legendary && S.stats.byRarity[4] > 0) hit.legendary = d
    if (!hit.half && owned() >= 50) hit.half = d
    if (!hit.full && owned() >= 100) hit.full = d
  }
  const mission = (ev) => ['d', 'w'].some((sc) => P.missionList(S, sc).some((m) => !m.done && [].concat(missionDef(m.id).ev).includes(ev)))

  function chores() {
    const lv = P.levelFor(S.xp)
    // a Hot Drop pack, when the mission asks for one and the hot theme is not the favourite
    const hot = hotDrop(date)
    if (mission('hotDropOpened') && hot.theme.id !== theme.id && PK.canBuy(S, 0)) buy(0, hot.theme)
    // shred one spare when a shred mission is open
    while (mission('dupeShredded')) {
      const sp = D.spares(S).sort((a, b) => a.ri - b.ri)[0]
      if (!sp) break
      const r = D.shred(S, sp.key, 1); if (!r.ok) break
      S = r.S; P.track(S, 'dupeShredded', 1)
    }
    // forge the cheapest five spares of one rarity in one theme when a forge mission is open
    if (mission('forged')) {
      outer: for (let ri = 0; ri < 4; ri++) for (const t of T) {
        const keys = D.forgeDefault(S, t.id, ri)
        if (keys.length === 5) { const r = D.forge(S, t.id, ri, keys, rand); if (r.ok) { S = r.S; P.track(S, 'forged', 1) } break outer }
      }
    }
    // a Single Rip Battle while a battle mission is open (at most 5 tries a visit)
    for (let k = 0; mission('battleWon') && lv >= UNLOCK.arcade && k < 5 && S.coins >= TIERS[0].cost; k++) {
      coins.spent += TIERS[0].cost
      const c = S.coins
      const b = AP.battleRun(S, T[k % T.length], 0, rand)
      coins.rewards += S.coins - c + TIERS[0].cost
      book('battle', () => AP.battleSettle(S))
      if (b.outcome === 'win') break
    }
  }

  function claimAll() {
    book('rewards', () => {
      for (const sc of ['d', 'w']) P.missionList(S, sc).forEach((m) => { if (m.done && !m.c) P.claimMission(S, sc, m.i) })
      for (const it of P.ITEMS.values()) if (!S.claimed[it.id] && it.met(S)) P.claimItem(S, it.id)
      for (const r of S.league.results) if (!r.claimed) SO.claimLeague(S, r.week)
    })
  }

  function act() {
    for (let guard = 0; guard < 400; guard++) {
      if (budget <= 0) return
      book('rewards', () => { while (PK.openFreeInto(S, theme, rand, date)) budget -= secs(1) })
      for (let i = S.freePacks.length - 1; i >= 0; i--) book('rewards', () => { const r = PK.openStashInto(S, i, theme, rand, date); if (r) budget -= secs(r.ti) })
      if (wonder.start(S, rand, date.getTime())) book('rewards', () => wonder.take(S, Math.floor(rand() * 5), rand))
      chores()
      // craft missing favourite-theme cards with Ink, cheapest first
      if (pick !== 'focus') goal = T.reduce((a, t) => (ownedIn(t) > ownedIn(a) ? t : a))
      if (pick === 'hot') theme = hotDrop(date).theme
      if (pick === 'spread') theme = T[packs % T.length]
      for (const c of goal.cards.filter((c) => !S.owned[c.key]).sort((a, b) => a.ri - b.ri)) {
        const r = D.craft(S, c.key); if (r.ok) S = r.S
      }
      claimAll()
      if (stars) for (const t of T) if (ownedIn(t) === t.cards.length) { const r = ST.starUpAll(S, { themeId: t.id }); if (r.ok) S = r.S }
      // sell every other spare (a stars player keeps the copies its cards still need)
      const sold = D.sellAll(S, stars && owned() >= 100 ? { keep: true } : undefined)
      if (sold.ok) { S = sold.S; coins.sales += sold.coins; P.track(S, 'dupeSold', sold.count) }
      claimAll()
      // the best-value pack it can afford: the biggest unlocked tier
      let ti = -1
      for (let k = TIERS.length - 1; k >= 0; k--) if (PK.canBuy(S, k)) { ti = k; break }
      tally()
      if (ti < 0 || budget <= 0) return
      buy(ti)
      tally()
    }
  }

  const weekly = [] // collection score gained in each week (t0 is a Monday)
  let weekStart = 0
  for (day = 0; day < days; day++) {
    if (day % 7 === 0 && day) { const sc = P.collectionScore(S); weekly.push(sc - weekStart); weekStart = sc }
    for (const h of visits) {
      const start = t0 + day * 86400000 + h * 3600000
      for (let m = 0; m < minutes; m++) {
        date = new Date(start + m * MIN)
        const now = date.getTime()
        book('free', () => Object.assign(S, accrue(S.coins, S.last, now)))
        S.free = accrueFree(S.free, now)
        S.wonder = accrueWonder(S.wonder, now)
        P.syncMissions(S, date); SO.syncLeague(S, date)
        if (m === 0) book('rewards', () => P.claimStreak(S, date))
        budget = Math.min(budget, 0) + 60
        act()
        playMs += MIN
      }
    }
  }
  if (days % 7 === 0) weekly.push(P.collectionScore(S) - weekStart)
  const hours = playMs / 3600000
  return { S, hit, coins, hours, packs, weekly, perHour: (coins.free + coins.sales + coins.rewards + coins.battle) / hours, level: P.levelFor(S.xp), owned: owned(), score: P.collectionScore(S) }
}

const DEFS = new Map(MISSIONS.map((m) => [m.id, m]))
const missionDef = (id) => DEFS.get(id)

// node tests/sim/player.mjs: the report over a few seeds.
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tests/sim/player.mjs')) {
  const pick = process.argv[2] || 'hot'
  for (const seed of [1, 2, 3, 4, 5]) {
    const r = play({ seed, pick, minutes: +(process.argv[3] || 10), days: +(process.argv[4] || 28) })
    console.log(`seed ${seed}: level 5 day ${r.hit.level5}, first Legendary day ${r.hit.legendary}, 50% day ${r.hit.half}, 100% day ${r.hit.full}; ` +
      `level ${r.level}, ${r.owned}/100, ${r.packs} packs, ${Math.round(r.perHour)} coins/h (free ${r.coins.free}, sales ${r.coins.sales}, rewards ${r.coins.rewards}, battle ${r.coins.battle}, spent ${r.coins.spent})`)
  }
}
