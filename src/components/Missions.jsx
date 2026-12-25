import { useState } from 'react'
import { useGame, today, claimMissionReward } from '../state/game.js'
import { useBeat } from './useBeat.js'
import { missionList, untilReset, rewardText } from '../state/progress.js'

const left = (ms) => {
  const m = Math.ceil(ms / 60000), h = Math.floor(m / 60)
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : h ? `${h}h ${m % 60}m` : `${m}m`
}

function Board({ scope, title, note, say }) {
  const S = useGame(); useBeat(30000) // the reset clock keeps moving
  const list = missionList(S, scope)
  return (
    <div className={'sticker mboard paper ' + (scope === 'd' ? 'daily' : 'weekly')}>
      <div className="ht" aria-hidden="true" />
      <div className="rule"><h3>{title}</h3><span className="m-reset">{note} {left(untilReset(scope, today()))}</span></div>
      <ul>
        {list.map((m) => (
          <li key={m.i} className={m.c ? 'got' : m.done ? 'done' : ''}>
            <div className="m-text">
              <b>{m.text}</b>
              <span className="m-bar" aria-hidden="true"><i style={{ transform: `scaleX(${m.p / m.goal})` }} /></span>
              <small className="num"><span className="vh">Progress </span>{m.p}<i> / {m.goal}</i></small>
            </div>
            <div className="m-pay">
              <span className="m-reward">{rewardText(m.reward)}</span>
              <button type="button" className="btn" data-snd="coin" disabled={!m.done || m.c}
                onClick={() => { const r = claimMissionReward(scope, m.i); say(r.ok ? `Claimed ${rewardText(r.reward)} for ${m.text}.` : '') }}>
                {m.c ? 'Claimed' : m.done ? 'Claim' : 'In progress'}<span className="vh">: {m.text}</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Three daily and three weekly missions. Each is claimed with a button; a finished one left at the reset is paid then.
export default function Missions() {
  const [say, setSay] = useState('')
  return (
    <div className="missions">
      <Board scope="d" title="Daily missions" note="Resets in" say={setSay} />
      <Board scope="w" title="Weekly missions" note="Resets in" say={setSay} />
      <p className="vh" role="status">{say}</p>
    </div>
  )
}
