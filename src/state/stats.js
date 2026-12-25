// Player history, kept as one optional object (`stats`) inside the save (ctripz-v3; Classic's packrip-v2 has the same shape).
// Pure functions: no React, no localStorage, so they can be tested in Node.
export const BEST_MAX = 10
export const LOG_MAX = 50
export const TIER_IDS = ['single', 'triple', 'mega', 'hyper']
const noPacks = () => Object.fromEntries(TIER_IDS.map((id) => [id, 0]))

export const freshStats = (now = Date.now()) => ({
  v: 1, since: now, packs: noPacks(), cards: 0, byRarity: [0, 0, 0, 0, 0],
  dupesPulled: 0, dupesSold: 0, coinsSpent: 0, coinsFromSales: 0,
  best: [], log: [], sinceLegendary: 0, firstLegendary: null,
  shredded: 0, inkFromShreds: 0, crafted: 0, inkSpent: 0, forged: 0, // optional: old saves have none
  arcade: freshArcade(), // optional (Part 13)
})

/** Returns usable stats for a save. An old save has none, so start from what it does hold. */
export function loadStats(S, now = Date.now()) {
  const own = S.stats && typeof S.stats == 'object' && !Array.isArray(S.stats) ? Object.fromEntries(Object.entries(S.stats).filter(([k]) => k !== '__proto__' && k !== 'constructor')) : null
  const st = Object.assign(freshStats(now), own)
  st.packs = Object.assign(noPacks(), st.packs)
  if (!Array.isArray(st.byRarity) || st.byRarity.length != 5) st.byRarity = [0, 0, 0, 0, 0]
  if (!Array.isArray(st.best)) st.best = []
  if (!Array.isArray(st.log)) st.log = []
  if (!S.stats && Array.isArray(S.recent)) st.log = S.recent.map((k) => ({ k, t: 0, p: null }))
  const ok = (e) => e && typeof e == 'object' && typeof e.k == 'string'
  st.best = st.best.filter(ok).slice(0, BEST_MAX)
  st.log = st.log.filter(ok).slice(0, LOG_MAX)
  for (const k of ['cards', 'dupesPulled', 'dupesSold', 'coinsSpent', 'coinsFromSales', 'sinceLegendary', 'shredded', 'inkFromShreds', 'crafted', 'inkSpent', 'forged']) if (typeof st[k] != 'number') st[k] = 0
  if (st.firstLegendary && !ok(st.firstLegendary)) st.firstLegendary = null
  st.arcade = loadArcade(st.arcade)
  return st
}

/** One opened pack. `pulls` is [{ key, ri, isNew }], `p` the tier index, `cost` what it cost. */
export function recordPack(st, p, cost, pulls, now = Date.now()) {
  st.packs[TIER_IDS[p]]++
  st.cards += pulls.length
  st.coinsSpent += cost
  let legendary = false
  const entries = pulls.map((x) => {
    st.byRarity[x.ri]++
    if (!x.isNew) st.dupesPulled++
    if (x.ri == 4) {
      legendary = true
      if (!st.firstLegendary) st.firstLegendary = { k: x.key, t: now }
    }
    return { k: x.key, t: now, p, r: x.ri }
  })
  st.sinceLegendary = legendary ? 0 : st.sinceLegendary + 1
  st.log = entries.concat(st.log).slice(0, LOG_MAX)
  // best: highest rarity first, then newest
  st.best = entries.concat(st.best).sort((a, b) => (b.r ?? 0) - (a.r ?? 0) || b.t - a.t).slice(0, BEST_MAX)
  return st
}

export function recordSale(st, count, coins) {
  st.dupesSold += count
  st.coinsFromSales += coins
  return st
}

/** `count` duplicates shredded for `ink` Ink. */
export function recordShred(st, count, ink) {
  st.shredded += count
  st.inkFromShreds += ink
  return st
}

/** One card crafted for `ink` Ink. */
export function recordCraft(st, ink) {
  st.crafted++
  st.inkSpent += ink
  return st
}

/** One forge done. */
export function recordForge(st) {
  st.forged++
  return st
}

// ---- Arcade stats (Part 13): one optional `arcade` object inside `stats` ----
const ARCADE_KEYS = ['wonders', 'upgrades', 'upgradeWins', 'battles', 'battleWins', 'battleLosses', 'battleCoins']
/** Fresh Arcade counters. */
export function freshArcade() { return Object.fromEntries(ARCADE_KEYS.map((k) => [k, 0])) }
/** Repairs the Arcade counters of loaded stats (old saves have none). */
export function loadArcade(a) {
  const o = a && typeof a == 'object' ? a : {}
  return Object.fromEntries(ARCADE_KEYS.map((k) => [k, typeof o[k] == 'number' && o[k] >= 0 ? Math.floor(o[k]) : 0]))
}
/** A Wonder Pick card: counts like one pulled card (cards, rarity, duplicates, log, best) and as one Wonder Pick. Not a pack. */
export function recordWonder(st, pull, now = Date.now()) {
  st.arcade.wonders++
  st.cards++
  st.byRarity[pull.ri]++
  if (!pull.isNew) st.dupesPulled++
  if (pull.ri == 4) { st.sinceLegendary = 0; if (!st.firstLegendary) st.firstLegendary = { k: pull.key, t: now } } // `sinceLegendary` counts packs, and this is not one
  const e = { k: pull.key, t: now, p: null, r: pull.ri, w: 1 } // w: from Wonder Pick (the Stats log says so)
  st.log = [e].concat(st.log).slice(0, LOG_MAX)
  st.best = [e].concat(st.best).sort((a, b) => (b.r ?? 0) - (a.r ?? 0) || b.t - a.t).slice(0, BEST_MAX)
  return st
}
/** One Upgrader spin. */
export function recordUpgrade(st, win) { st.arcade.upgrades++; if (win) st.arcade.upgradeWins++; return st }
/** One Rip Battle finished: `outcome` win, loss or tie, and the coin bonus it paid. */
export function recordBattle(st, outcome, bonus) {
  st.arcade.battles++
  if (outcome === 'win') { st.arcade.battleWins++; st.arcade.battleCoins += bonus } else if (outcome === 'loss') st.arcade.battleLosses++
  return st
}
