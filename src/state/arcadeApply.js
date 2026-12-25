// The Arcade's money and card changes as pure functions of a save `S` (mutated in place, except the Upgrader which
// returns a copy). game.js calls these, then saves and emits; tests call them on a plain save.
import { TIERS, INK, UNLOCK, WONDER } from '../data/economy.js'
import { RECENT_MAX } from './save.js'
import { recordPack, recordWonder, recordUpgrade, recordBattle } from './stats.js'
import * as P from './progress.js'
import * as A from './arcade.js'
import { hotDrop } from './economy.js'

const have = (S, c) => S.owned[c.key] || 0
/** Whether the player's level has opened the Arcade. */
export const arcadeOpen = (S) => P.levelFor(S.xp) >= UNLOCK.arcade
const recent = (S, keys) => { S.recent = keys.concat(S.recent.filter((k) => !keys.includes(k))).slice(0, RECENT_MAX) }

/** One Wonder Pick at a time: `start` spends a charge and deals, `take` finishes it. Both refuse when they should. */
export function wonderSession() {
  return {
    /** Kept for callers that replace the save: the deal now lives in the save itself, so there is nothing to drop. */
    clear() {},
    /** The CPU packs on offer, rolled once and kept in the save until one is used. */
    offers(S, rand = Math.random) {
      if (S.wonderPacks.length !== WONDER.offers) S.wonderPacks = A.wonderOffers(rand)
      return S.wonderPacks.map(A.fromOffer)
    },
    /** Returns the CPU's pack, or null (locked, no charge, or a deal is already open: nothing is spent). */
    start(S, rand = Math.random, now = Date.now(), pick = 0) {
      if (S.wonderOpen || !arcadeOpen(S) || !(pick >= 0 && pick < WONDER.offers)) return null
      const w = A.claimWonder(S.wonder, now)
      if (!w) return null
      S.wonder = w
      this.offers(S, rand)
      S.wonderOpen = S.wonderPacks[pick] // saved, so a refresh comes back to this deal
      S.wonderPacks = []
      return A.fromOffer(S.wonderOpen)
    },
    /** Decides the pick now and adds the card like a pulled one. Null (and nothing changes) if no deal is open. */
    take(S, slot, rand = Math.random) {
      if (!S.wonderOpen) return null
      const pack = A.fromOffer(S.wonderOpen)
      S.wonderOpen = null
      const { got, slots } = A.wonderDeal(pack.cards, slot, rand)
      const c = pack.cards[got], isNew = !have(S, c)
      S.owned[c.key] = have(S, c) + 1
      S.ink = (S.ink || 0) + INK.perCard
      recordWonder(S.stats, { key: c.key, ri: c.ri, isNew })
      recent(S, [c.key])
      P.track(S, 'cardPulled', 1, c.ri)
      P.track(S, 'wonderPicked')
      const xp = P.awardXp(S, P.xpOf([c.ri]))
      return { c, isNew, got, slots, xp }
    },
  }
}

/** Pays any bonus a won battle is still owed, once. Returns what was paid. */
export function battleSettle(S) {
  const n = S.battleDue > 0 ? S.battleDue : 0
  S.battleDue = 0
  S.coins += n
  return n
}

/** Upgrader on a copy of the save: refused (same S, nothing changes) if the Arcade is locked or the picks are not allowed. */
export function upgradeRun(S, stakeKey, targetKey, rand = Math.random) {
  if (!arcadeOpen(S)) return { ok: false, S, why: 'locked' }
  const r = A.upgrade(S, stakeKey, targetKey, rand)
  if (r.ok) recordUpgrade(r.S.stats, r.win)
  return r
}

/**
 * Rip Battle: settles any bonus still owed, then charges the price once, rolls both packs (no pity, S.pity untouched),
 * keeps the player's cards and owes the win bonus in S.battleDue. Null if locked, tier locked or too few coins.
 */
export function battleRun(S, t, ti, rand = Math.random, date = new Date()) {
  const tier = TIERS[ti]
  if (!arcadeOpen(S) || !tier || P.levelFor(S.xp) < tier.lvl || S.coins < tier.cost) return null
  const settled = battleSettle(S)
  S.coins -= tier.cost
  const hot = hotDrop(date)
  const b = A.battlePacks(t, tier, rand, hot, S.chase)
  S.chase = b.chase || null
  const handle = A.cpuHandle(rand)
  const { outcome, bonus } = A.battleOutcome(tier, b.mine, b.theirs)
  S.opened++
  S.ink = (S.ink || 0) + tier.n * INK.perCard
  const me = b.me.map(({ c, ri }) => { const isNew = !have(S, c); S.owned[c.key] = have(S, c) + 1; return { c, ri, isNew } })
  recordPack(S.stats, ti, tier.cost, me.map((p) => ({ key: p.c.key, ri: p.ri, isNew: p.isNew })))
  recent(S, [...new Set(me.map((p) => p.c.key))])
  P.track(S, 'packOpened')
  me.forEach((p) => P.track(S, 'cardPulled', 1, p.ri))
  if (t.id === hot.theme.id) P.track(S, 'hotDropOpened')
  recordBattle(S.stats, outcome, bonus)
  if (outcome === 'win') { P.track(S, 'battleWon'); S.battleDue = bonus }
  const xp = P.awardXp(S, P.xpOf(me.map((p) => p.ri)))
  return { me, rival: b.rival, mine: b.mine, theirs: b.theirs, handle, outcome, bonus, xp, tier, settled }
}
