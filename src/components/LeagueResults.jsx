import { useEffect, useRef } from 'react'
import { useGame, leagueResult, leagueOf, claimLeagueResult } from '../state/game.js'
import { rewardText } from '../state/progress.js'
import { DIVISIONS } from '../data/economy.js'
import { prizeFor, payFor, moveFor, nth } from '../state/social.js'
import CpuTag from './CpuTag.jsx'

// The results screen: shown on the first visit after a league week ends. A modal <dialog>. Claim pays the prize once;
// outside the top 3 it just closes. Hidden while a pack is open (`hold`).
export default function LeagueResults({ hold }) {
  useGame()
  const ref = useRef(null)
  const res = hold ? null : leagueResult()
  const week = res && res.week
  useEffect(() => {
    const d = ref.current
    if (res && !d.open) d.showModal()
    if (!res && d.open) d.close()
  }, [week, res])
  const t = res && leagueOf(res.week)
  const prize = res && prizeFor(res.rank)
  const pay = res ? payFor(res) : 0, move = res ? moveFor(res.rank, res.div) : 0
  const medal = res && res.rank <= 3
  return (
    <dialog className="sheet league-res" ref={ref} aria-labelledby="lr-title" onCancel={(e) => e.preventDefault()}>
      {res && (
        <div className="sheet-in paper" data-top={medal ? res.rank : undefined}>
          <div className="lr-rays" aria-hidden="true" />
          <div className="sheet-head"><h2 id="lr-title" className="misreg">League results</h2></div>
          <p className="lr-week">{DIVISIONS[res.div].name} · Week of {res.week}</p>
          <p className="lr-place"><span className="num misreg">{nth(res.rank)}</span><span>of {t.rows.length} with {res.gain} points</span></p>
          <ol className="lr-top" aria-label="Top three">
            {t.rows.slice(0, 3).map((r) => <li key={r.name}><span className="num">{r.rank}</span> {r.cpu ? <CpuTag handle={r.name} /> : <b>You</b>}<small>{r.gain} pts</small></li>)}
          </ol>
          <p className={'lr-move ' + (move > 0 ? 'up' : move < 0 ? 'down' : '')}>{move > 0 ? `Up to ${DIVISIONS[res.div + 1].name}!` : move < 0 ? `Down to ${DIVISIONS[res.div - 1].name}` : `You stay in ${DIVISIONS[res.div].name}`}</p>
          <p className="lr-prize">{pay > 0 && <>{DIVISIONS[res.div].name} pay: <b>{pay} coins</b>. </>}{prize ? <>Your prize: <b>{rewardText(prize)}</b>{prize.pack ? ' in your reward packs' : ''}.</> : 'The podium pays 1st to 3rd. Climb the table this week.'}</p>
          <button type="button" className="btn" data-snd={prize || pay ? 'coin' : undefined} autoFocus onClick={() => claimLeagueResult(res.week)}>{prize ? 'Claim ' + rewardText(prize) : pay ? `Claim ${pay} coins` : 'Next week'}</button>
        </div>
      )}
    </dialog>
  )
}
