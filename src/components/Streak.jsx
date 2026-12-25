import { useState } from 'react'
import { STREAK } from '../data/economy.js'
import { useGame, streak, claimStreakDay } from '../state/game.js'
import { rewardText } from '../state/progress.js'
import Burst from './Burst.jsx'

const short = (r) => (r.coins ? r.coins : r.ink ? r.ink + ' Ink' : r.pack[0].toUpperCase() + r.pack.slice(1))
const unit = (r) => (r.coins ? 'coins' : r.ink ? '' : 'free pack')

// The 7-day login calendar. The reward is claimed with the button, once a day. Missing a day starts again at Day 1.
export default function Streak() {
  useGame()
  const [say, setSay] = useState('')
  const info = streak()
  const claim = () => {
    const r = claimStreakDay()
    setSay(r.ok ? `Day ${r.day} claimed: ${rewardText(r.reward)}.` : 'Already claimed today.')
  }
  return (
    <div className={'sticker streak' + (info.today ? ' rested' : ' ready')}>
      <div className="streak-sun" aria-hidden="true"><Burst /></div>
      <div className="ht" aria-hidden="true" />
      <div className="streak-head">
        <h2 className="misreg">Daily<b className="misreg">streak</b></h2>
        <p className="streak-note">{info.today ? `Day ${info.n} done. Come back tomorrow for ${info.n >= STREAK.length ? 'Day 1' : 'Day ' + (info.n + 1)}.` : info.alive ? `Day ${info.next} is waiting.` : 'Claim today to start Day 1.'}</p>
      </div>
      <ol className="streak-days" aria-label="Login rewards, Day 1 to Day 7">
        {STREAK.map((r, k) => {
          const day = k + 1
          const state = day <= (info.today ? info.n : info.next - 1) ? 'done' : day === info.next ? 'now' : 'later'
          return (
            <li key={day} data-state={state} style={{ '--k': k }}>
              <span className="d-n">Day {day}</span>
              <b className="num">{short(r)}</b>
              <span className="d-u">{unit(r)}</span>
              {state === 'done' && <span className="d-stamp">Got it</span>}
              <span className="vh">{state === 'done' ? ', claimed' : state === 'now' ? ', ready to claim' : ''}</span>
            </li>
          )
        })}
      </ol>
      <div className="acts">
        <button type="button" className="btn" data-snd="coin" disabled={info.today} onClick={claim}>{info.today ? 'Claimed today' : `Claim Day ${info.next}`}</button>
        {info.run > 0 && <span className="streak-run num"><span className="vh">Streak: </span>{info.run}<i> day{info.run === 1 ? '' : 's'} in a row</i></span>}
      </div>
      <p className="vh" role="status">{say}</p>
    </div>
  )
}
