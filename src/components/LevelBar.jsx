import { useGame } from '../state/game.js'
import { levelInfo } from '../state/progress.js'

const fmt = (n) => n.toLocaleString('en-US')

// The player's level and how far into the next one. `compact` is the top-bar chip; otherwise a wide bar.
export default function LevelBar({ compact = false }) {
  const S = useGame()
  const i = levelInfo(S.xp)
  const words = `Level ${i.level}, ${fmt(i.into)} of ${fmt(i.need)} XP to the next level`
  return (
    <div className={'lvl' + (compact ? ' lvl-chip' : '')} role="img" aria-label={words}>
      <span className="lvl-n" aria-hidden="true"><small>Lv</small><b className="num">{i.level}</b></span>
      <span className="lvl-bar" aria-hidden="true"><i style={{ transform: `scaleX(${i.pct})` }} /></span>
      {!compact && <span className="lvl-xp num" aria-hidden="true">{fmt(i.into)}<i> / {fmt(i.need)} XP</i></span>}
    </div>
  )
}
