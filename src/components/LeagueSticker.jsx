import { DIVISIONS } from '../data/economy.js'
import { nth } from '../state/social.js'
import { useGame, leagueNow, lifetimeNow } from '../state/game.js'
import { useBeat } from './useBeat.js'

const left = (ms) => { const h = Math.ceil(ms / 3600000); return h >= 24 ? Math.ceil(h / 24) + ' days' : h + ' hr' }

// Home: "You are #N", the player's place in this week's league. Taps through to the table in Stats.
export default function LeagueSticker({ go }) {
  useGame(); useBeat(60000)
  const t = leagueNow(), l = lifetimeNow()
  return (
    <button type="button" className="sticker leaguechip" onClick={() => go('stats', 'league')} aria-label={`${DIVISIONS[t.div].name} league: you are ${nth(t.rank)} of ${t.rows.length} this week with ${t.gain} points, resets in ${left(t.left)}, and ${nth(l.rank)} of ${l.rows.length} all time. Open the table.`}>
      <div className="ht" aria-hidden="true" />
      <span className="lc-k" aria-hidden="true">{DIVISIONS[t.div].name} league · this week</span>
      <span className="lc-n num misreg" aria-hidden="true">#{t.rank}</span>
      <span className="lc-t" aria-hidden="true">#{t.rank} this week · #{l.rank} all time<small>+{t.gain} pts this week, resets in {left(t.left)}</small></span>
    </button>
  )
}
