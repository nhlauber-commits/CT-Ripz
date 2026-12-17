import { useState } from 'react'
import { MILESTONES } from '../data/economy.js'
import { useGame, claimReward } from '../state/game.js'
import { ITEMS, reached, setsOf, rewardText } from '../state/progress.js'

// A theme's binder rewards: milestone stickers (25 / 50 / 75 / 100 cards) and its category sets ("Farm 6/8").
// Each reward is claimed once with a button.
export default function CollectionSets({ theme }) {
  const S = useGame()
  const [say, setSay] = useState('')
  const claim = (id, what) => { const r = claimReward(id); setSay(r.ok ? `Claimed ${rewardText(r.reward)} for ${what}.` : '') }
  const state = (it) => (S.claimed[it.id] ? 'got' : reached(S, it) ? 'ready' : 'locked')
  return (
    <div className="sticker csets paper" style={{ '--ta': theme.a, '--tb': theme.b }}>
      <div className="ht" aria-hidden="true" />
      <div className="rule"><h3>{theme.name} rewards</h3></div>
      <ul className="miles" aria-label="Milestones">
        {MILESTONES.map((m) => {
          const it = ITEMS.get(`ms:${theme.id}:${m.n}`), st = state(it), [h, n] = it.prog(S)
          return (
            <li key={m.n} data-state={st} className={m.tab ? 'gold' : ''}>
              <b className="num">{m.n}</b>
              <span className="mi-t">{rewardText(m.reward)}{m.tab && ' + gold tab'}</span>
              <small>{st === 'got' ? 'Claimed' : `${Math.min(h, n)} / ${n} cards`}</small>
              {st === 'ready' && <button type="button" className="btn" data-snd="coin" onClick={() => claim(it.id, `${m.n} ${theme.name} cards`)}>Claim<span className="vh"> {m.n} card milestone</span></button>}
            </li>
          )
        })}
      </ul>
      <ul className="setlist" aria-label="Category sets">
        {setsOf(theme).map((s) => {
          const it = ITEMS.get(s.id), st = state(it), [h, n] = it.prog(S)
          return (
            <li key={s.id} data-state={st}>
              <span className="cs-name">{s.name} <b className="num">{h}/{n}</b></span>
              <span className="cs-bar" aria-hidden="true"><i style={{ transform: `scaleX(${h / n})` }} /></span>
              <small>{st === 'got' ? 'Claimed' : `Complete it for ${rewardText(s.reward)}`}</small>
              {st === 'ready' && <button type="button" className="btn" data-snd="coin" onClick={() => claim(it.id, `the ${s.name} set`)}>Claim<span className="vh"> {s.name} set</span></button>}
            </li>
          )
        })}
      </ul>
      <p className="vh" role="status">{say}</p>
    </div>
  )
}
