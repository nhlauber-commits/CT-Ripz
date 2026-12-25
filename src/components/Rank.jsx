import { useGame, score, ready as waiting } from '../state/game.js'
import { levelInfo, unlocksAt } from '../state/progress.js'
import LevelBar from './LevelBar.jsx'

const fmt = (n) => n.toLocaleString('en-US')

// Stats: the level poster and the collection score, with what the next unlock is.
export default function Rank({ go }) {
  const S = useGame()
  const { level } = levelInfo(S.xp)
  let next = null
  for (let L = level + 1; L < level + 30 && !next; L++) { const u = unlocksAt(L); if (u.length) next = { L, u } }
  const ready = waiting()
  return (
    <div className="sticker rank">
      <div className="rank-rays" aria-hidden="true" />
      <div className="ht" aria-hidden="true" />
      <div className="rank-level paper">
        <h3>Level</h3>
        <p className="num misreg" aria-hidden="true">{level}</p>
        <LevelBar />
        <p className="rank-next">{next ? <>Level {next.L} unlocks {next.u.join(' and ')}.</> : 'Everything is unlocked.'}</p>
      </div>
      <div className="rank-score paper">
        <h3>Collection score</h3>
        <p className="num misreg">{fmt(score())}</p>
        <p className="rank-note">Every different card you own, worth 1 / 2 / 5 / 15 / 50 by rarity, and the same again for each star on it.</p>
        {ready.stats > 0 && <button type="button" className="btn" onClick={() => go('stats', 'ach')}>{ready.stats} achievement{ready.stats === 1 ? '' : 's'} ready</button>}
        {ready.binder > 0 && <button type="button" className="btn" onClick={() => go('inventory', 'sets')}>{ready.binder} Binder reward{ready.binder === 1 ? '' : 's'} ready</button>}
      </div>
    </div>
  )
}
