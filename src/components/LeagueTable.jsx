import { useGame, leagueNow } from '../state/game.js'
import { LEAGUE } from '../data/economy.js'
import { rewardText } from '../state/progress.js'
import { prizeFor } from '../state/social.js'
import { useBeat } from './useBeat.js'

const left = (ms) => { const h = Math.ceil(ms / 3600000); return h >= 24 ? Math.ceil(h / 24) + ' days' : h + ' hr' }

// Stats: this week's league. The player and 20 CPU players (each tagged CPU), by collection score gained since Monday 00:00.
export default function LeagueTable() {
  useGame(); useBeat(60000)
  const t = leagueNow()
  return (
    <section className="sticker st-league" aria-labelledby="lg-h">
      <div className="rule"><h3 id="lg-h">Weekly league</h3><span className="lg-left">Resets Monday 00:00, in {left(t.left)}</span></div>
      <p className="lg-rank">You are <b className="num">#{t.rank}</b> of {t.rows.length} with <b className="num">{t.gain}</b> points gained this week.</p>
      <p className="lg-prizes">{LEAGUE.rewards.map((r, i) => `${['1st', '2nd', '3rd'][i]}: ${rewardText(r)}`).join(' · ')}</p>
      <table>
        <caption className="vh">League table, best first</caption>
        <thead><tr><th scope="col">Place</th><th scope="col">Player</th><th scope="col">Points gained</th></tr></thead>
        <tbody>
          {t.rows.map((r) => (
            <tr key={r.name} data-you={r.you} data-top={prizeFor(r.rank) ? r.rank : undefined}>
              <td className="num">{r.rank}</td>
              <td>{r.cpu ? <><span className="tag">CPU</span> {r.name}</> : <b>You</b>}</td>
              <td className="num">{r.gain}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="lg-note">Points are the collection score you gain this week. CPU players are simulated.</p>
    </section>
  )
}
