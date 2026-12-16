import { useState } from 'react'
import { R } from '../data/game.js'
import { ACHIEVEMENTS } from '../data/economy.js'
import { useGame, claimReward } from '../state/game.js'
import { ITEMS, reached, rewardText } from '../state/progress.js'

const fmt = (n) => n.toLocaleString('en-US')

// Stats: the rarity badges and the achievement sticker sheet. Locked ones are greyed with stripes.
export default function Achievements() {
  const S = useGame()
  const [say, setSay] = useState('')
  const claim = (id, what) => { const r = claimReward(id); setSay(r.ok ? `Claimed ${rewardText(r.reward)} for ${what}.` : '') }
  const state = (it) => (S.claimed[it.id] ? 'got' : reached(S, it) ? 'ready' : 'locked')
  const got = ACHIEVEMENTS.filter((a) => S.claimed['ach:' + a.id]).length
  return (
    <div className="sticker st-ach">
      <div className="rule"><h3>Achievements</h3><span className="ach-count num">{got}<i> / {ACHIEVEMENTS.length}</i></span></div>
      <ul className="badges" aria-label="Rarity badges">
        {R.map((r, ri) => {
          const it = ITEMS.get('rar:' + ri), st = state(it), [h, n] = it.prog(S)
          return (
            <li key={r.id} data-r={r.id} data-state={st}>
              <span className="bd-medal" aria-hidden="true">{r.name[0]}</span>
              <b>{r.name} set</b>
              <small>{st === 'got' ? 'Claimed' : `${fmt(h)} / ${fmt(n)} owned`}</small>
              {st === 'ready' && <button type="button" className="btn" data-snd="coin" onClick={() => claim(it.id, `the ${r.name} badge`)}>Claim {rewardText(it.reward)}</button>}
              {st === 'locked' && <span className="bd-r">{rewardText(it.reward)}</span>}
            </li>
          )
        })}
      </ul>
      <ul className="sheet-ach" aria-label="Achievements">
        {ACHIEVEMENTS.map((a, k) => {
          const it = ITEMS.get('ach:' + a.id), st = state(it), [h, n] = it.prog(S)
          return (
            <li key={a.id} data-state={st} style={{ '--k': k }}>
              <b>{a.name}</b>
              <span>{a.text}</span>
              <small className="num">{st === 'got' ? 'Claimed' : `${fmt(h)} / ${fmt(n)}`}</small>
              {st === 'ready'
                ? <button type="button" className="btn" data-snd="coin" onClick={() => claim(it.id, a.name)}>Claim {rewardText(a.reward)}</button>
                : <span className="ach-r">{st === 'got' ? 'Done' : rewardText(a.reward)}{st === 'locked' && <span className="vh"> (locked)</span>}</span>}
            </li>
          )
        })}
      </ul>
      <p className="vh" role="status">{say}</p>
    </div>
  )
}
