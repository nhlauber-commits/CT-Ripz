import { useEffect, useState } from 'react'
import { play } from '../audio/sound.js'
import { levelInfo } from '../state/progress.js'

const fmt = (n) => n.toLocaleString('en-US')

// The pull summary's XP line: what the pack gave, the level bar filling, and a level-up stamp with a
// coin burst and a sound (smaller than a Legendary). Reduced motion: no burst, the bar is already full.
export default function XpGain({ xp, fx, reduced, ms }) {
  const up = xp.to > xp.from
  const start = up ? 0 : levelInfo(xp.xpFrom).pct, end = levelInfo(xp.xpTo).pct
  const [pct, setPct] = useState(reduced ? end : start)
  useEffect(() => {
    const id = setTimeout(() => setPct(end), reduced ? 0 : ms('flip') * 0.6)
    let id2
    if (up) {
      id2 = setTimeout(() => {
        play('level')
        fx?.current?.({ y: 0.55, n: 40, colors: ['--yellow', '--orange', '--white'], power: 0.8 })
      }, reduced ? 0 : ms('flip') * 0.9)
    }
    return () => { clearTimeout(id); clearTimeout(id2) }
  }, [])
  const info = levelInfo(xp.xpTo)
  const bits = []
  if (xp.coins) bits.push(`+${fmt(xp.coins)} coins`)
  if (xp.packs.length) bits.push(xp.packs.length === 1 ? 'a free Mega in your reward packs' : `${xp.packs.length} free Megas in your reward packs`)
  return (
    <div className={'sum-xp' + (up ? ' up' : '')}>
      {up && (
        <div className="lvlup">
          <span className="lvlup-stamp">Level {xp.to}!</span>
          <p>{[bits.join(', '), ...xp.unlocks.map((u) => u + ' unlocked')].filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1)).join('. ')}.</p>
        </div>
      )}
      <div className="xp-row">
        <b className="num">+{fmt(xp.gain)}<i> XP</i></b>
        <span className="xp-bar" aria-hidden="true"><i style={{ transform: `scaleX(${pct})` }} /></span>
        <span className="xp-lv num" aria-hidden="true">Lv {info.level}</span>
      </div>
      <span className="vh">{[`Gained ${fmt(xp.gain)} XP`, ...(up ? [`Level up to ${xp.to}`, bits.join(', '), ...xp.unlocks.map((u) => u + ' unlocked')] : [`Level ${info.level}, ${fmt(info.into)} of ${fmt(info.need)} XP`])].filter(Boolean).join('. ') + '.'}</span>
    </div>
  )
}
