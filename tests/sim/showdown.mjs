// A bot that plays Showdown on the real rules, to tune SHOW's targets. Used by tests/showdown.test.mjs;
// run it directly (node tests/sim/showdown.mjs) to print how far each kind of player gets.
// simple: plays the cards of its biggest theme in the hand, never swaps, keeps a random boost (a first-time player).
// casual: plays its best hand, never swaps, keeps a random boost. keen: also swaps toward its biggest theme or a Rainbow
// and keeps the boost it can use most often.
import { T } from '../../src/data/game.js'
import '../../src/art/helpers.js'
import { SHOW } from '../../src/data/economy.js'
import { freshSave } from '../../src/state/save.js'
import * as SD from '../../src/state/showdown.js'
import { seeded } from '../../src/state/rand.js'

const NOW = new Date(2027, 0, 6, 12)
const LIKES = ['park', 'captain', 'squad', 'links', 'play', 'snow', 'swap', 'finale', 'hand', 'star', 'middle', 'opener', 'globe', 'common', 'upper', 'crew']

/** A save owning `n` different cards spread over the themes (all of a rarity mix like real pulls), each with `stars`. */
export function binder(n, stars = 0, seed = 1) {
  const S = freshSave(NOW.getTime()), rand = seeded(seed), w = [55, 25, 12, 6, 2]
  const all = T.flatMap((t) => t.cards)
  const pool = all.map((c) => ({ c, k: -Math.log(1 - rand()) / (w[c.ri] / [40, 28, 18, 10, 4][c.ri]) })).sort((a, b) => a.k - b.k)
  pool.slice(0, n).forEach(({ c }) => { S.owned[c.key] = 1; if (stars) S.stars[c.key] = stars })
  return S
}

/** Plays one run to its end (or `cap` rounds) and returns the rounds cleared. */
export function runOnce(S, rand, kind, cap = 40) {
  const keen = kind === 'keen'
  const counts = T.map((t) => [t.id, t.cards.filter((c) => S.owned[c.key]).length]).sort((a, b) => b[1] - a[1])
  SD.startRun(S, counts[0][0], rand)
  const run = S.show.run
  while (!run.over && run.r <= cap) {
    if (run.offer) { SD.pickBoost(S, keen ? run.offer.slice().sort((a, b) => LIKES.indexOf(a) - LIKES.indexOf(b))[0] : run.offer[0], rand); continue }
    if (kind === 'simple') {
      const by = Object.values(Object.groupBy(run.hand, (k) => SD.cardOf(k).t.id)).sort((a, b) => b.length - a.length)[0]
      SD.playCards(S, by.slice(0, SHOW.max), rand, NOW)
      continue
    }
    const best = SD.bestPlay(S, run)
    if (keen && run.swaps > 0 && run.draw.length) {
      const need = (SD.target(run.r) - run.score) / run.plays
      if (SD.scorePlay(S, run, best).total < need) {
        const by = {}
        run.hand.forEach((k) => { const t = SD.cardOf(k).t.id; (by[t] = by[t] || []).push(k) })
        const top = Object.values(by).sort((a, b) => b.length - a.length)[0]
        const out = run.hand.filter((k) => !top.includes(k)).slice(0, SHOW.max)
        if (out.length && SD.swapCards(S, out).ok) continue
      }
    }
    SD.playCards(S, best, rand, NOW)
  }
  const n = SD.roundsOf(run)
  S.show.run = null
  return n
}
/** `runs` runs by one kind of player: { median, mean, at(r): share reaching round r }. */
export function sample(S, runs, kind, seed = 1) {
  const rand = seeded(seed), out = Array.from({ length: runs }, () => runOnce(S, rand, kind)).sort((a, b) => a - b)
  return { median: out[Math.floor(runs / 2)], mean: out.reduce((a, b) => a + b, 0) / runs, max: out[runs - 1], at: (r) => out.filter((x) => x >= r).length / runs }
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tests/sim/showdown.mjs')) {
  const runs = +(process.argv[2] || 60)
  if (process.argv[3]) SHOW.base = +process.argv[3]
  if (process.argv[4]) SHOW.growth = +process.argv[4]
  console.log(`base ${SHOW.base}, growth ${SHOW.growth}, targets ${[1, 2, 3, 5, 7, 10].map((r) => SD.target(r)).join(' ')}`)
  for (const [name, n, st] of [['30 cards', 30, 0], ['150 cards', 150, 0], ['800 cards', 800, 0], ['800 cards, 3 stars', 800, 3]]) for (const kind of ['simple', 'casual', 'keen']) {
    const s = sample(binder(n, st), runs, kind)
    console.log(`${name.padEnd(19)} ${kind} median ${s.median}, mean ${s.mean.toFixed(1)}, best ${s.max}; clears r1 ${(s.at(1) * 100).toFixed(0)}% r3 ${(s.at(3) * 100).toFixed(0)}% r6 ${(s.at(6) * 100).toFixed(0)}% r10 ${(s.at(10) * 100).toFixed(0)}%`)
  }
}
