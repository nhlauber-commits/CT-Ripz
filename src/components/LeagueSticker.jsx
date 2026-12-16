import { nth } from '../state/social.js'
import { useGame, leagueNow } from '../state/game.js'
import { useBeat } from './useBeat.js'

const left = (ms) => { const h = Math.ceil(ms / 3600000); return h >= 24 ? Math.ceil(h / 24) + ' days' : h + ' hr' }

// Home: "You are #N", the player's place in this week's league. Taps through to the table in Stats.
export default function LeagueSticker({ go }) {
  useGame(); useBeat(60000)
  const t = leagueNow()
  return (
    <button type="button" className="sticker leaguechip" onClick={() => go('stats')} aria-label={`Weekly league: you are ${nth(t.rank)} of ${t.rows.length}, ${t.gain} points this week, resets in ${left(t.left)}. Open the table.`}>
      <div className="ht" aria-hidden="true" />
      <span className="lc-k" aria-hidden="true">Weekly league</span>
      <span className="lc-n num misreg" aria-hidden="true">#{t.rank}</span>
      <span className="lc-t" aria-hidden="true">You are {nth(t.rank)} of {t.rows.length}<small>+{t.gain} pts, resets in {left(t.left)}</small></span>
    </button>
  )
}
