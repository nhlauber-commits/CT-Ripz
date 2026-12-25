// Pure progression rules (spec 5.4, Part 12): XP and levels, daily and weekly missions, the login streak,
// collection rewards, achievements, the collection score and the backfill for copied saves.
// No React, no localStorage. Functions that change a save take it as `S` and change it in place; a refusal
// never changes anything. Dates are passed in (a `Date`), so Node can test the day and week boundaries.
// Only src/state/game.js saves.
import { R, T } from '../data/game.js'
import { hash } from '../art/helpers.js' // also builds t.cards for every theme
import {
  XP, LEVEL, SCORE, STREAK, MILESTONES, SET, BADGES, WELCOME, MISSIONS, MISSION_COUNT, ACHIEVEMENTS, TIERS, UNLOCK, STARS, POINTS,
} from '../data/economy.js'
import { seeded } from './rand.js'
import { starsOf, starTotal } from './stars.js'

// ---- XP and levels ----
/** XP the first time a card of rarity `ri` is opened, and every time: XP.perRarity. */
export const xpFor = (ri) => XP.perRarity[ri] || 0
/** The XP at which level `L` starts: level n needs XP.step * n more than level n - 1 (level 1 starts at 0). */
export const xpAt = (L) => (L <= 1 ? 0 : XP.step * ((L * (L + 1)) / 2 - 1))
/** The level reached with `xp` XP. */
export function levelFor(xp = 0) {
  let L = 1
  while (xp >= xpAt(L + 1)) L++
  return L
}
/** { level, into, need, pct }: the level, XP gained inside it, XP the level takes, and how full its bar is (0 to 1). */
export function levelInfo(xp = 0) {
  const level = levelFor(xp), base = xpAt(level), need = xpAt(level + 1) - base
  return { level, into: xp - base, need, pct: (xp - base) / need }
}
/** XP for a list of rarity indices. */
export const xpOf = (ris) => ris.reduce((n, ri) => n + xpFor(ri), 0)

/** What opening a level makes available: names of the screens and pack tiers that unlock exactly at level `L`. */
export const unlocksAt = (L) => [
  ...(UNLOCK.arcade === L ? ['Arcade'] : []),
  ...TIERS.filter((t) => t.lvl > 1 && t.lvl === L).map((t) => t.name + ' packs'),
]

const refuse = (why) => ({ ok: false, why })

/** Pays a reward ({ coins } | { ink } | { pack: tier id }). Packs go to the stash with where they came from. */
export function grant(S, reward, from) {
  if (reward.coins) S.coins += reward.coins
  if (reward.ink) S.ink = (S.ink || 0) + reward.ink
  if (reward.pack) S.freePacks.push({ tier: reward.pack, from })
}
/** A reward in words: "200 coins", "50 Ink", "a free Mega". */
export function rewardText(r) {
  if (r.coins) return r.coins.toLocaleString('en-US') + ' coins'
  if (r.ink) return r.ink.toLocaleString('en-US') + ' Ink'
  if (r.pack) return 'a free ' + r.pack[0].toUpperCase() + r.pack.slice(1)
  return ''
}

/**
 * Adds `gain` XP and pays every level reached, once each (recorded in `S.claimed` as `lvl:N`).
 * Returns { gain, xpFrom, xpTo, from, to, coins, packs, unlocks }.
 */
export function awardXp(S, gain) {
  const xpFrom = S.xp, from = levelFor(xpFrom)
  S.xp += gain
  const to = levelFor(S.xp), out = { gain, xpFrom, xpTo: S.xp, from, to, coins: 0, packs: [], unlocks: [] }
  for (let L = from + 1; L <= to; L++) {
    out.unlocks.push(...unlocksAt(L))
    if (S.claimed['lvl:' + L]) continue
    S.claimed['lvl:' + L] = true
    S.coins += LEVEL.coins; out.coins += LEVEL.coins
    if (L % LEVEL.megaEvery === 0) { S.freePacks.push({ tier: 'mega', from: 'level' }); out.packs.push('mega') }
  }
  return out
}
/** One XP result for several packs (Open x10). */
export const mergeXp = (list) => list.reduce((a, x) => ({
  gain: a.gain + x.gain, xpFrom: a.xpFrom, xpTo: x.xpTo, from: a.from, to: x.to,
  coins: a.coins + x.coins, packs: a.packs.concat(x.packs), unlocks: a.unlocks.concat(x.unlocks),
}))

// ---- dates ----
const pad = (n) => String(n).padStart(2, '0')
/** The local calendar day as 'YYYY-MM-DD'. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
/** The local day before `d`. */
export const prevDay = (d) => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1))
/** The local Monday that starts `d`'s week, as 'YYYY-MM-DD'. */
export const weekKey = (d = new Date()) => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)))
/** Milliseconds until the next local midnight (`scope` 'd') or Monday 00:00 (`scope` 'w'). */
export function untilReset(scope, d = new Date()) {
  const days = scope === 'w' ? 7 - ((d.getDay() + 6) % 7) : 1
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days) - d
}

// ---- events, missions ----
const BY_MISSION = Object.fromEntries(MISSIONS.map((m) => [m.id, m]))
export const freshMissions = () => ({ d: { key: '', list: [] }, w: { key: '', list: [] } })
export const freshStreak = () => ({ day: null, n: 0, run: 0, best: 0 })

/**
 * The missions for one day or week: a seeded pick, so the same key and Arcade state always give the same three.
 * `scope` is 'd' or 'w', `key` the day or Monday, `arcade` whether Arcade missions may appear.
 */
export function drawMissions(scope, key, arcade) {
  const pool = MISSIONS.filter((m) => m[scope] && (arcade || !m.arcade)).map((m) => m.id)
  const rand = seeded(hash(scope + ':' + key))
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]] }
  return pool.slice(0, MISSION_COUNT[scope]).map((id) => ({ id, p: 0, c: false }))
}
/** Starts a new day's or week's missions when the date has moved on. Finished missions nobody claimed are paid first
 *  (S.notice says how many), so a reward is never lost to the clock. Returns true if anything changed. */
export function syncMissions(S, date = new Date()) {
  let changed = false
  for (const scope of ['d', 'w']) {
    const key = scope === 'd' ? dayKey(date) : weekKey(date)
    const have = S.missions[scope].key
    if (have === key || have > key) continue // same period, or the clock moved back: keep what was drawn and claimed
    for (const m of missionList(S, scope)) {
      if (!m.done || m.c) continue
      S.missions[scope].list[m.i].c = true
      grant(S, m.reward, 'mission')
      S.notice = (S.notice || 0) + 1
    }
    S.missions[scope] = { key, list: drawMissions(scope, key, levelFor(S.xp) >= UNLOCK.arcade) }
    changed = true
  }
  return changed
}
/** The missions of a scope, ready to show: [{ i, id, text, goal, p, done, c, reward }]. */
export const missionList = (S, scope) => S.missions[scope].list.map((m, i) => {
  const def = BY_MISSION[m.id], g = def[scope]
  return { i, id: m.id, text: def.text.replace('{n}', g.n).replace('{s}', g.n === 1 ? '' : 's'), goal: g.n, p: Math.min(m.p, g.n), done: m.p >= g.n, c: m.c, reward: g.reward }
})

/**
 * Counts an event for the lifetime counters and for the missions that listen to it. Events: packOpened,
 * cardPulled (pass `ri`: a mission with `min` counts only cards of that rarity or better), dupeSold,
 * dupeShredded, forged, hotDropOpened, battleWon, wonderPicked. `n` is how many.
 */
export function track(S, ev, n = 1, ri = null) {
  if (!(n > 0)) return
  S.counts[ev] = (S.counts[ev] || 0) + n
  for (const scope of ['d', 'w']) {
    for (const m of S.missions[scope].list) {
      const def = BY_MISSION[m.id]
      if (!def || !def[scope] || !([].concat(def.ev)).includes(ev)) continue
      if (def.min != null && !(ri >= def.min)) continue
      m.p = Math.min(def[scope].n, m.p + n)
    }
  }
}
/** Claims a finished mission's reward with a button. Once each. */
export function claimMission(S, scope, i) {
  const m = S.missions[scope] && S.missions[scope].list[i]
  if (!m) return refuse('none')
  const g = BY_MISSION[m.id][scope]
  if (m.c) return refuse('claimed')
  if (m.p < g.n) return refuse('unfinished')
  m.c = true
  grant(S, g.reward, 'mission')
  if (S.league) S.league.pts = (S.league.pts || 0) + POINTS.mission // league points for this week
  return { ok: true, reward: g.reward }
}

// ---- login streak ----
/** The calendar: { today (already claimed), alive, n (days lit), next (the day a claim would be, or null), run }. */
export function streakInfo(S, date = new Date()) {
  // A claim dated today or later (the clock moved back) counts as today's: nothing more can be claimed.
  const st = S.streak, today = st.day >= dayKey(date), alive = today || st.day === prevDay(date)
  const n = alive ? st.n : 0
  return { today, alive, n, next: today ? null : n >= STREAK.length ? 1 : n + 1, run: alive ? st.run : 0 }
}
/** Claims today's login reward: the next day on a consecutive day, Day 1 after a miss, Day 1 after Day 7. One a day. */
export function claimStreak(S, date = new Date()) {
  const info = streakInfo(S, date)
  if (info.today) return refuse('today')
  const day = info.next, reward = STREAK[day - 1], run = info.run + 1
  S.streak = { day: dayKey(date), n: day, run, best: Math.max(S.streak.best, run) }
  grant(S, reward, 'streak')
  return { ok: true, day, reward }
}

// ---- collections ----
const have = (S, c) => (S.owned[c.key] || 0) > 0
const foundIn = (S, t) => t.cards.filter((c) => have(S, c)).length
const round = (n) => Math.round(n / SET.round) * SET.round

/** Every category set: { id, themeId, k, name, cards, reward } (a set is every card of one `g` key in a theme). */
export const SETS = T.flatMap((t) => Object.keys(t.g).map((k) => {
  const cards = t.cards.filter((c) => c.k === k)
  return { id: `set:${t.id}:${k}`, themeId: t.id, k, name: t.g[k], cards, reward: { coins: round(cards.reduce((n, c) => n + R[c.ri].sell, 0)) } }
}).filter((s) => s.cards.length))
/** A set's progress: { have, total, done }. */
export function setProgress(S, set) {
  const n = set.cards.filter((c) => have(S, c)).length
  return { have: n, total: set.cards.length, done: n === set.cards.length }
}
/** The sets of one theme. */
export const setsOf = (t) => SETS.filter((s) => s.themeId === t.id)

// Collection score: owned unique cards by rarity, and the same again for each star on them (duplicates do not count).
export function collectionScore(S) {
  let n = 0
  for (const t of T) for (const c of t.cards) if (have(S, c)) n += SCORE[c.ri] * (1 + starsOf(S, c.key))
  return n
}

/** A lifetime number an achievement counts (see ACHIEVEMENTS `stat`). */
export function statValue(S, stat) {
  const st = S.stats, by = st.byRarity
  switch (stat) {
    case 'packs': return S.opened
    case 'hyper': return st.packs.hyper
    case 'rares': return by[2]
    case 'epics': return by[3]
    case 'legs': return by[4]
    case 'unique': return T.reduce((n, t) => n + foundIn(S, t), 0)
    case 'themes50': return T.filter((t) => foundIn(S, t) >= 50).length
    case 'themes100': return T.filter((t) => foundIn(S, t) >= t.cards.length).length
    case 'sets': return SETS.filter((s) => setProgress(S, s).done).length
    case 'sold': return st.dupesSold
    case 'shredded': return st.shredded
    case 'forged': return st.forged
    case 'crafted': return st.crafted
    case 'battles': return S.counts.battleWon || 0
    case 'wonders': return S.counts.wonderPicked || 0
    case 'hots': return S.counts.hotDropOpened || 0
    case 'streak': return S.streak.best
    case 'level': return levelFor(S.xp)
    case 'score': return collectionScore(S)
    // Part 14: league finishes (counted in social.js when a week is settled)
    case 'lgWeeks': return S.counts.leagueWeeks || 0
    case 'lgFirst': return S.counts.leagueFirst || 0
    case 'lgPodium': return S.counts.leaguePodium || 0
    // CT Ripz 3: stars, Showdown and divisions
    case 'stars': return starTotal(S)
    case 'maxed': return Object.values(S.stars || {}).filter((n) => n >= STARS.max).length
    case 'showBest': return S.show ? S.show.best : 0
    case 'division': return S.counts.divBest || 0
    default: return 0
  }
}

/**
 * Every claimable collection reward, by id: theme milestones (`ms:theme:n`), category sets (`set:theme:key`),
 * rarity badges (`rar:ri`) and achievements (`ach:id`). Each is { id, kind, reward, met(S), prog(S) -> [have, total] }.
 */
export const ITEMS = new Map()
T.forEach((t) => MILESTONES.forEach((m) => ITEMS.set(`ms:${t.id}:${m.n}`, { id: `ms:${t.id}:${m.n}`, kind: 'ms', reward: m.reward, met: (S) => foundIn(S, t) >= m.n, prog: (S) => [foundIn(S, t), m.n] })))
SETS.forEach((s) => ITEMS.set(s.id, { id: s.id, kind: 'set', reward: s.reward, met: (S) => setProgress(S, s).done, prog: (S) => { const p = setProgress(S, s); return [p.have, p.total] } }))
R.forEach((r, ri) => {
  const cards = T.flatMap((t) => t.cards.filter((c) => c.ri === ri))
  ITEMS.set('rar:' + ri, { id: 'rar:' + ri, kind: 'rar', reward: BADGES[ri], met: (S) => cards.every((c) => have(S, c)), prog: (S) => [cards.filter((c) => have(S, c)).length, cards.length] })
})
ACHIEVEMENTS.forEach((a) => ITEMS.set('ach:' + a.id, { id: 'ach:' + a.id, kind: 'ach', reward: a.reward, met: (S) => statValue(S, a.stat) >= a.n, prog: (S) => [Math.min(a.n, statValue(S, a.stat)), a.n] }))

/** Whether a reward can be claimed: its condition holds now, or it is an achievement that was reached once (it stays reached). */
export const reached = (S, it) => (it.kind === 'ach' && !!S.achievements[it.id.slice(4)]) || it.met(S)
/** Claims a collection reward once. Selling a card and pulling it again never earns it a second time. */
export function claimItem(S, id) {
  const it = ITEMS.get(id)
  if (!it) return refuse('none')
  if (S.claimed[id]) return refuse('claimed')
  if (!reached(S, it)) return refuse('unmet')
  S.claimed[id] = true
  grant(S, it.reward, it.kind === 'ach' ? 'achievement' : 'collection')
  return { ok: true, reward: it.reward }
}
/** Which collection rewards are ready, by where they are claimed: { binder, stats, theme } (`theme`: the id of the first
 *  theme with a Binder reward, or null). Rarity badges and achievements are in Stats, milestones and sets in the Binder. */
export function readyRewards(S) {
  const out = { binder: 0, stats: 0, theme: null }
  for (const it of ITEMS.values()) {
    if (S.claimed[it.id] || !reached(S, it)) continue
    if (it.kind === 'ms' || it.kind === 'set') { out.binder++; out.theme = out.theme || it.id.split(':')[1] } else out.stats++
  }
  return out
}
/** How many collection rewards are ready to claim. */
export const readyCount = (S) => { const r = readyRewards(S); return r.binder + r.stats }
/** Finished missions waiting for their button. */
export const readyMissions = (S) => ['d', 'w'].reduce((n, sc) => n + missionList(S, sc).filter((m) => m.done && !m.c).length, 0)
/** Claims every finished mission and collection reward. Returns { ok, count, coins, ink, packs: [tier ids] }. */
export function claimAll(S) {
  const out = { ok: false, count: 0, coins: 0, ink: 0, packs: [] }
  const add = (r) => { if (!r.ok) return; out.ok = true; out.count++; out.coins += r.reward.coins || 0; out.ink += r.reward.ink || 0; if (r.reward.pack) out.packs.push(r.reward.pack) }
  for (const sc of ['d', 'w']) for (const m of missionList(S, sc)) if (m.done && !m.c) add(claimMission(S, sc, m.i))
  for (const it of ITEMS.values()) if (!S.claimed[it.id] && reached(S, it)) add(claimItem(S, it.id))
  return out
}
/** Remembers achievements that have been reached (so a locked sticker stays unlocked). Returns true if any are new. */
export function noteAchievements(S) {
  let any = false
  const seen = new Map() // each stat is worked out once per call (several achievements share one)
  for (const a of ACHIEVEMENTS) {
    if (S.achievements[a.id]) continue
    if (!seen.has(a.stat)) seen.set(a.stat, statValue(S, a.stat))
    if (seen.get(a.stat) >= a.n) { S.achievements[a.id] = 1; any = true }
  }
  return any
}

// ---- backfill for copied saves (spec 5.1) ----
/**
 * Once, for a save copied from Classic: XP from every owned copy, levels unlocked without level rewards, every
 * milestone, category set, rarity badge and achievement already met marked claimed and not paid, then one
 * welcome-back bundle (WELCOME). Does nothing if it has run (`backfilled`).
 */
export function backfill(S) {
  if (S.backfilled) return false
  const by = {}
  T.forEach((t) => t.cards.forEach((c) => { by[c.key] = c }))
  let xp = 0
  for (const [k, n] of Object.entries(S.owned)) if (by[k]) xp += n * xpFor(by[k].ri)
  S.xp = xp
  for (let L = 2; L <= levelFor(xp); L++) S.claimed['lvl:' + L] = true
  for (const it of ITEMS.values()) if (it.met(S)) S.claimed[it.id] = true
  noteAchievements(S)
  grant(S, { coins: WELCOME.coins }, 'welcome')
  grant(S, { pack: WELCOME.pack }, 'welcome')
  S.backfilled = true
  S.welcome = true
  return true
}

// ---- loading ----
const num = (v) => (typeof v == 'number' && isFinite(v) && v >= 0 ? Math.floor(v) : 0)
const flags = (v) => Object.fromEntries(Object.entries(v && typeof v == 'object' ? v : {}).filter(([, x]) => x))
/** Repairs the progression fields of a loaded save: { claimed, counts, achievements, missions, streak }. */
export function loadProgress(s) {
  const counts = {}
  for (const [k, v] of Object.entries(s.counts && typeof s.counts == 'object' ? s.counts : {})) counts[k] = num(v)
  const missions = freshMissions()
  for (const scope of ['d', 'w']) {
    const m = s.missions && s.missions[scope]
    if (!m || typeof m.key != 'string' || !Array.isArray(m.list)) continue
    missions[scope] = {
      key: m.key,
      list: m.list.filter((e) => e && BY_MISSION[e.id] && BY_MISSION[e.id][scope]).map((e) => ({ id: e.id, p: num(e.p), c: !!e.c })).slice(0, MISSION_COUNT[scope]),
    }
  }
  const t = s.streak && typeof s.streak == 'object' ? s.streak : {}
  const streak = { day: typeof t.day == 'string' ? t.day : null, n: Math.min(STREAK.length, num(t.n)), run: num(t.run), best: num(t.best) }
  return { claimed: flags(s.claimed), counts, achievements: flags(s.achievements), missions, streak }
}
