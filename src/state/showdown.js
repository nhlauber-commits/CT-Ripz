// Showdown (CT Ripz 3): a solo score chase played with the player's own cards. Pure rules: no React, no localStorage.
// Every roll takes `rand`. The run lives in the save (S.show.run) and is saved after every action, so a refresh
// neither loses it nor deals a different hand. Cards are only looked at: nothing here changes S.owned.
// The functions change `S` in place; a refusal returns { ok: false } and changes nothing.
import { T } from '../data/game.js'
import '../art/helpers.js' // builds t.cards for every theme
import { SHOW, COMBOS, BOOSTS } from '../data/economy.js'
import { starsOf } from './stars.js'
import { dayKey, grant, track } from './progress.js'

const CARDS = new Map(T.flatMap((t) => t.cards.map((c) => [c.key, c])))
export const cardOf = (key) => CARDS.get(key)
const COMBO = Object.fromEntries(COMBOS.map((c) => [c.id, c]))
const no = (why) => ({ ok: false, why })

export const freshShow = () => ({ run: null, best: 0, top: 0, runs: 0, day: '', paid: 0, cap: null })

function shuffle(list, rand) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

/** The score needed to clear round `r` (1-based), rounded to 10. */
export const target = (r) => Math.round((SHOW.base * Math.pow(SHOW.growth, r - 1)) / 10) * 10
const has = (run, id) => run.boosts.includes(id)
export const playsFor = (run) => SHOW.plays + (has(run, 'play') ? 1 : 0)
export const swapsFor = (run) => SHOW.swaps + (has(run, 'swap') ? 2 : 0)
export const handFor = (run) => SHOW.hand + (has(run, 'hand') ? 2 : 0)

/** The deck for a run: up to SHOW.deck owned cards, SHOW.captain of them from the captain's theme where it has enough. */
export function buildDeck(S, themeId, rand = Math.random) {
  const own = [...CARDS.values()].filter((c) => (S.owned[c.key] || 0) > 0)
  const mine = shuffle(own.filter((c) => c.t.id === themeId), rand), rest = shuffle(own.filter((c) => c.t.id !== themeId), rand)
  const lead = mine.slice(0, SHOW.captain)
  return lead.concat(rest, mine.slice(SHOW.captain)).slice(0, SHOW.deck).map((c) => c.key)
}

/** The best combo a list of cards makes (an entry of COMBOS). */
export function comboOf(cards) {
  if (!cards.length) return COMBO.loose
  const tally = (f) => { const m = new Map(); cards.forEach((c) => m.set(f(c), (m.get(f(c)) || 0) + 1)); return [...m.values()].sort((a, b) => b - a) }
  const th = tally((c) => c.t.id), ra = tally((c) => c.ri)
  const fits = {
    pair: th[0] >= 2, two: th[0] >= 2 && th[1] >= 2, trio: th[0] >= 3, match: ra[0] >= 5, world: th.length >= 5,
    full: th[0] >= 3 && th[1] >= 2, four: th[0] >= 4, rainbow: ra.length >= 5, five: th[0] >= 5,
  }
  return COMBOS.reduce((best, c) => (fits[c.id] && c.mult > best.mult ? c : best), COMBO.loose)
}

/**
 * Exactly what a play is worth: { combo, points, mult, total, links, cards: [{ key, points }], notes: [boost ids that counted] }.
 * The screen shows this before the play, and play() uses the same function.
 */
export function scorePlay(S, run, keys) {
  const cards = keys.map(cardOf), combo = comboOf(cards), notes = new Set()
  const add = (id, ok) => { if (has(run, id) && ok) { notes.add(id); return true } return false }
  const each = cards.map((c) => {
    let p = Math.round(SHOW.points[c.ri] * (1 + SHOW.star * starsOf(S, c.key)))
    if (add('common', c.ri === 0)) p += 12
    if (add('middle', c.ri === 1 || c.ri === 2)) p += 18
    if (add('upper', c.ri >= 3)) p += 30
    return { key: c.key, points: p }
  })
  const n = cards.length
  const kinds = new Map(), themes = new Map()
  cards.forEach((c) => { const k = c.t.id + ':' + c.k; kinds.set(k, (kinds.get(k) || 0) + 1); themes.set(c.t.id, (themes.get(c.t.id) || 0) + 1) })
  const extra = [...kinds.values()].reduce((a, m) => a + m - 1, 0)
  const links = extra * (add('links', extra > 0) ? 3 : SHOW.link)
  let mult = combo.mult + links
  if (add('park', Math.max(0, ...themes.values()) >= 3)) mult += 4
  if (add('globe', themes.size >= 4)) mult += 5
  if (add('crew', n > 0 && n <= 3)) mult += 7
  if (add('squad', n === 5)) mult += 3
  const stars = keys.reduce((a, k) => a + starsOf(S, k), 0)
  if (add('star', stars > 0)) mult += stars
  const led = cards.filter((c) => c.t.id === run.cap).length
  if (add('captain', led > 0)) mult += led
  if (add('finale', n > 0 && run.plays === 1)) mult += 6
  if (add('snow', run.r > 1)) mult += run.r - 1
  let points = each.reduce((a, x) => a + x.points, 0)
  if (add('opener', n > 0 && run.plays === playsFor(run))) points += 60
  return { combo, points, mult, total: n ? points * mult : 0, links, cards: each, notes: [...notes] }
}

const draw = (run) => { while (run.hand.length < handFor(run) && run.draw.length) run.hand.push(run.draw.pop()) }
function deal(run, rand) { // a new round: the whole deck is shuffled again
  run.draw = shuffle(run.deck, rand); run.hand = []
  run.score = 0; run.plays = playsFor(run); run.swaps = swapsFor(run)
  draw(run)
}

/** How many different cards the player owns. */
export const ownedCount = (S) => Object.values(S.owned).filter((n) => n > 0).length

/** Starts a run led by theme `themeId`. Refused with a run in play, or with fewer than SHOW.need different cards. */
export function startRun(S, themeId, rand = Math.random) {
  if (S.show.run && !S.show.run.over) return no('open')
  if (!T.some((t) => t.id === themeId)) return no('theme')
  if (ownedCount(S) < SHOW.need) return no('cards')
  const run = { cap: themeId, deck: buildDeck(S, themeId, rand), draw: [], hand: [], r: 1, score: 0, plays: 0, swaps: 0, boosts: [], offer: null, over: false, top: 0 }
  deal(run, rand)
  S.show.run = run; S.show.cap = themeId
  return { ok: true, run }
}

const live = (S) => { const r = S.show.run; return r && !r.over && !r.offer ? r : null }
const picks = (run, keys) => Array.isArray(keys) && keys.length > 0 && keys.length <= SHOW.max && new Set(keys).size === keys.length && keys.every((k) => run.hand.includes(k))

/** Swaps 1 to SHOW.max cards of the hand for new ones. */
export function swapCards(S, keys) {
  const run = live(S)
  if (!run) return no('run')
  if (run.swaps < 1) return no('swaps')
  if (!picks(run, keys)) return no('cards')
  if (!run.draw.length) return no('deck')
  run.swaps--
  run.hand = run.hand.filter((k) => !keys.includes(k))
  draw(run)
  return { ok: true }
}

/** Ends the run and books it. */
function finish(S, run) { run.over = true; run.offer = null; S.show.runs++ }

/** Pays the day's ladder for having cleared round `r`: each rung once per local day. Returns the rewards paid. */
export function payLadder(S, r, date = new Date()) {
  const day = dayKey(date)
  if (S.show.day < day) { S.show.day = day; S.show.paid = 0 } // a clock that went back never opens the ladder again
  const out = []
  while (S.show.paid < SHOW.ladder.length && SHOW.ladder[S.show.paid].r <= r) {
    const rung = SHOW.ladder[S.show.paid++]
    grant(S, rung.reward, 'showdown'); out.push(rung)
  }
  return out
}
/** How many rungs of today's ladder are paid. */
export const ladderPaid = (S, date = new Date()) => (S.show.day >= dayKey(date) ? S.show.paid : 0)

/**
 * Plays 1 to SHOW.max cards. Returns { ok, res (scorePlay), cleared, over, paid }. Reaching the target clears the round
 * and offers boosts; running out of plays below it ends the run.
 */
export function playCards(S, keys, rand = Math.random, date = new Date()) {
  const run = live(S)
  if (!run) return no('run')
  if (!picks(run, keys)) return no('cards')
  const res = scorePlay(S, run, keys)
  run.score += res.total; run.plays--
  run.top = Math.max(run.top, res.total); S.show.top = Math.max(S.show.top, res.total)
  run.hand = run.hand.filter((k) => !keys.includes(k))
  let paid = [], cleared = false
  if (run.score >= target(run.r)) {
    cleared = true
    S.show.best = Math.max(S.show.best, run.r)
    S.league.round = Math.max(S.league.round || 0, run.r)
    track(S, 'showRound')
    paid = payLadder(S, run.r, date)
    run.offer = shuffle(BOOSTS.filter((b) => !has(run, b.id)).map((b) => b.id), rand).slice(0, SHOW.offers)
    if (!run.offer.length) { run.offer = null; run.r++; deal(run, rand) } // every boost is held
  } else if (run.plays < 1 || (!run.hand.length && !run.draw.length)) finish(S, run)
  else draw(run)
  return { ok: true, res, cleared, over: run.over, paid }
}

/** Keeps one of the boosts on offer and deals the next round. */
export function pickBoost(S, id, rand = Math.random) {
  const run = S.show.run
  if (!run || run.over || !run.offer || !run.offer.includes(id)) return no('offer')
  run.boosts.push(id); run.offer = null; run.r++
  deal(run, rand)
  return { ok: true }
}

/** Ends a run early. Rounds already cleared still count. */
export function quitRun(S) {
  const run = S.show.run
  if (!run || run.over) return no('run')
  finish(S, run)
  return { ok: true }
}
/** Rounds cleared in a run. */
export const roundsOf = (run) => (run ? run.r - (run.offer ? 0 : 1) : 0)

/** The strongest play in the hand right now, by trying every choice of up to SHOW.max cards (at most 637). */
export function bestPlay(S, run) {
  let best = [], top = -1
  const h = run.hand
  const go = (from, keys) => {
    if (keys.length) { const s = scorePlay(S, run, keys).total; if (s > top) { top = s; best = keys } }
    if (keys.length < SHOW.max) for (let i = from; i < h.length; i++) go(i + 1, keys.concat(h[i]))
  }
  go(0, [])
  return best
}

const num = (v) => (typeof v == 'number' && isFinite(v) && v >= 0 ? Math.floor(v) : 0)
/** Repairs the `show` field of a loaded save. A run that does not add up is dropped; the records are kept. */
export function loadShow(v) {
  const o = v && typeof v == 'object' ? v : {}, out = freshShow()
  for (const k of ['best', 'top', 'runs']) out[k] = num(o[k])
  out.paid = Math.min(SHOW.ladder.length, num(o.paid))
  if (typeof o.day == 'string') out.day = o.day
  if (T.some((t) => t.id === o.cap)) out.cap = o.cap
  const r = o.run, keys = (l) => Array.isArray(l) && l.every((k) => CARDS.has(k)), ids = (l) => Array.isArray(l) && l.every((id) => BOOSTS.some((b) => b.id === id))
  if (r && typeof r == 'object' && keys(r.deck) && keys(r.draw) && keys(r.hand) && ids(r.boosts) && (r.offer == null || (ids(r.offer) && r.offer.length > 0)) &&
    T.some((t) => t.id === r.cap) && num(r.r) >= 1 && (r.over || r.offer || (num(r.plays) >= 1 && r.hand.length > 0))) {
    out.run = { cap: r.cap, deck: r.deck, draw: r.draw, hand: r.hand, r: num(r.r), score: num(r.score), plays: num(r.plays), swaps: num(r.swaps), boosts: r.boosts, offer: r.offer || null, over: !!r.over, top: num(r.top) }
  }
  return out
}
