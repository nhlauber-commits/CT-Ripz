import { useGame, score } from '../state/game.js'
import { levelInfo, unlocksAt, readyCount } from '../state/progress.js'
import LevelBar from './LevelBar.jsx'

const fmt = (n) => n.toLocaleString('en-US')

// Home: the level poster and the collection score, with what the next unlock is.
export default function Rank({ go }) {
  const S = useGame()
  const { level } = levelInfo(S.xp)
  let next = null
  for (let L = level + 1; L < level + 30 && !next; L++) { const u = unlocksAt(L); if (u.length) next = { L, u } }
  const ready = readyCount(S)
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
        <p className="rank-note">Every different card you own, worth 1 / 2 / 5 / 15 / 50 by rarity. Duplicates do not count.</p>
        {ready > 0 && <button type="button" className="btn" onClick={() => go('inventory')}>{ready} collection reward{ready === 1 ? '' : 's'} ready</button>}
      </div>
    </div>
  )
}
