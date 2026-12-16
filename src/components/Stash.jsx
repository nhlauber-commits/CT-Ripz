import { useState } from 'react'
import { T } from '../data/game.js'
import { TIERS } from '../data/economy.js'
import { useGame } from '../state/game.js'

const FROM = { level: 'Level reward', streak: 'Login streak', mission: 'Mission', collection: 'Collection', achievement: 'Achievement', welcome: 'Welcome back', league: 'League' }

// Reward packs waiting to be opened (levels, the streak, missions, sets, achievements). The player picks the theme.
export default function Stash({ theme, setTheme, onOpen }) {
  const S = useGame()
  const [say, setSay] = useState('')
  const list = S.freePacks.map((p, i) => ({ ...p, i })).filter((p) => TIERS.some((t) => t.id === p.tier))
  const open = (p) => { onOpen(p.i, p.tier); setSay('Opening a reward pack.') }
  return (
    <div className={'sticker stash' + (list.length ? ' ready' : '')}>
      <div className="ht" aria-hidden="true" />
      <h3 className="misreg">Reward packs</h3>
      <p className="fp-count"><b className="num">{list.length}</b><span> waiting</span></p>
      <p className="vh" role="status">{list.length} reward packs waiting. {say}</p>
      {list.length ? (
        <>
          <label className="fp-pick">
            <span>Theme</span>
            <select value={theme.id} onChange={(e) => setTheme(T.find((t) => t.id === e.target.value))}>
              {T.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <ul className="stash-list">
            {list.slice(0, 6).map((p) => {
              const tier = TIERS.find((t) => t.id === p.tier)
              return (
                <li key={p.i}>
                  <span className="st-tier">{tier.name}<small>{FROM[p.from] || 'Reward'}</small></span>
                  <button type="button" className="btn" onClick={() => open(p)}><span className="vh">Open a {tier.name} reward pack in {theme.name}: </span>Open</button>
                </li>
              )
            })}
          </ul>
          {list.length > 6 && <p className="fp-note">And {list.length - 6} more.</p>}
        </>
      ) : (
        <p className="fp-note">Empty. Level-ups, the streak, missions, finished sets and achievements drop free packs here.</p>
      )}
    </div>
  )
}
