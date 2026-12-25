import { useRef, useState } from 'react'
import { useGame, leagueNow, lifetimeNow, leaguePoints } from '../state/game.js'
import { LEAGUE, DIVISIONS, POINTS } from '../data/economy.js'
import { rewardText } from '../state/progress.js'
import { prizeFor, moveFor, nth } from '../state/social.js'
import { useBeat } from './useBeat.js'
import CpuTag from './CpuTag.jsx'

const left = (ms) => { const h = Math.ceil(ms / 3600000); return h >= 24 ? Math.ceil(h / 24) + ' days' : h + ' hr' }
const TABS = [['weekly', 'Weekly'], ['life', 'Lifetime']]

// Stats: the league in two sections, Weekly (score gained since Monday 00:00, with prizes) and Lifetime (total score, no
// prizes). Every CPU player is tagged CPU. The tabs work with arrow keys, Home, End, touch and click.
export default function LeagueTable() {
  useGame(); useBeat(60000)
  const [tab, setTab] = useState('weekly')
  const refs = useRef({})
  const w = leagueNow(), l = lifetimeNow(), pts = leaguePoints(), D = DIVISIONS[w.div]
  const zone = (rank) => (tab === 'weekly' ? { 1: 'up', '-1': 'down' }[moveFor(rank, w.div)] : undefined)
  const key = (e) => {
    const i = TABS.findIndex(([id]) => id === tab), L = TABS.length
    const n = e.key === 'ArrowRight' ? (i + 1) % L : e.key === 'ArrowLeft' ? (i + L - 1) % L : e.key === 'Home' ? 0 : e.key === 'End' ? L - 1 : -1
    if (n < 0) return
    e.preventDefault(); setTab(TABS[n][0]); refs.current[TABS[n][0]]?.focus()
  }
  const rows = tab === 'weekly' ? w.rows : l.rows
  return (
    <section className="sticker st-league" aria-labelledby="lg-h">
      <div className="rule"><h3 id="lg-h">League</h3></div>
      <div className="lg-tabs" role="tablist" aria-label="League sections" onKeyDown={key}>
        {TABS.map(([id, name]) => (
          <button key={id} type="button" role="tab" id={'lg-t-' + id} aria-controls="lg-panel" aria-selected={tab === id} tabIndex={tab === id ? 0 : -1}
            ref={(el) => { refs.current[id] = el }} onClick={() => setTab(id)}>{name}</button>
        ))}
      </div>
      <div id="lg-panel" role="tabpanel" aria-labelledby={'lg-t-' + tab} tabIndex={0}>
        {tab === 'weekly' ? (
          <>
            <h4 className="lg-h">{D.name} division</h4>
            <ol className="lg-divs" aria-label="Divisions">{DIVISIONS.map((d, i) => <li key={d.id} aria-current={i === w.div || undefined} className={i < w.div ? 'past' : ''}>{d.name}</li>)}</ol>
            <p className="lg-left">Resets Monday 00:00, in {left(w.left)}</p>
            <p className="lg-rank">You are <b className="num">#{w.rank}</b> of {w.rows.length} with <b className="num">{w.gain}</b> points this week.</p>
            <ul className="lg-pts" aria-label="Where your points came from">
              <li><b className="num">{pts.cards}</b>new cards and stars</li>
              <li><b className="num">{pts.missions}</b>missions, {POINTS.mission} each</li>
              <li><b className="num">{pts.show}</b>best Showdown round, {POINTS.round} each</li>
            </ul>
            <p className="lg-prizes">{D.pay ? `Everyone with points here: ${D.pay} coins · ` : ''}{LEAGUE.rewards.map((r, i) => `${nth(i + 1)}: ${rewardText(r)}`).join(' · ')}</p>
          </>
        ) : (
          <>
            <h4 className="lg-h">Lifetime</h4>
            <p className="lg-left">Total collection score, no prizes</p>
            <p className="lg-rank">You are <b className="num">#{l.rank}</b> of {l.rows.length} with a collection score of <b className="num">{l.score}</b>.</p>
            <p className="lg-prizes">Each star counts like the card again. The CPU players keep growing, so keep collecting.</p>
          </>
        )}
        <table>
          <caption className="vh">{tab === 'weekly' ? 'Weekly league table, best first' : 'Lifetime table, best first'}</caption>
          <thead><tr><th scope="col">Place</th><th scope="col">Player</th><th scope="col">{tab === 'weekly' ? 'Points' : 'Collection score'}</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} data-you={r.you} data-zone={zone(r.rank)} data-top={tab === 'weekly' && prizeFor(r.rank) ? r.rank : undefined}>
                <td className="num">{r.rank}{zone(r.rank) && <span className="lg-z">{zone(r.rank) === 'up' ? '▲' : '▼'}<span className="vh">{zone(r.rank) === 'up' ? ' moves up' : ' moves down'}</span></span>}</td>
                <td>{r.cpu ? <CpuTag handle={r.name} /> : <b>You</b>}</td>
                <td className="num">{tab === 'weekly' ? r.gain : r.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="lg-note">{tab === 'weekly' ? '▲ moves up a division at the reset, ▼ moves down. Points come from new cards, stars, claimed missions and your best Showdown.' : 'Lifetime ranks your whole collection.'} CPU players are simulated.</p>
      </div>
    </section>
  )
}
