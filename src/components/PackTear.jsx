import { useRef, useState } from 'react'
import { R } from '../data/game.js'
import Pack from './Pack.jsx'
import { useTimers } from './useStage.js'

// The jagged tear line, in percent of the pack: x across, y down near the top.
const JAG = Array.from({ length: 17 }, (_, i) => [i * 6.25, 15 + (i % 2 ? 5 : 0) + ((i * 7) % 3)])
const pts = JAG.map(([x, y]) => `${x}% ${y}%`)
const TOP = `polygon(0 0,100% 0,${pts.slice().reverse().join(',')})`
const BOTTOM = `polygon(${pts.join(',')},100% 100%,0 100%)`
const LINE = JAG.map(([x, y]) => `${x},${y}`).join(' ')

// Drop and tear: the pack bounces in; the player drags or swipes across the top, or presses Enter,
// Space or "Tear open". The wrapper rips along the jagged line and the top flies off. The line shows
// the tell: the best card's rarity colour when `tell` is set, neutral otherwise.
export default function PackTear({ theme, tier, tell, ms, onTorn, onDone }) {
  const later = useTimers()
  const [torn, setTorn] = useState(false)
  const [pull, setPull] = useState(0) // how far a drag has gone across, 0 to 1
  const drag = useRef(null)
  const zone = useRef(null)

  const tear = () => {
    if (torn) return
    setTorn(true); setPull(1)
    onTorn() // the tear sound and the flecks, at the moment it bursts
    later(onDone, ms('tear'))
  }
  const down = (e) => {
    if (torn) return
    drag.current = { x: e.clientX, w: zone.current.getBoundingClientRect().width, moved: false }
    zone.current.setPointerCapture?.(e.pointerId)
  }
  const move = (e) => {
    const d = drag.current
    if (!d || torn) return
    const p = Math.min(1, Math.abs(e.clientX - d.x) / (d.w * 0.6))
    if (p > 0.05) d.moved = true
    setPull(p)
    if (p >= 1) { drag.current = null; tear() }
  }
  const up = () => { if (drag.current && !torn) setPull(0); setTimeout(() => { drag.current = null }, 0) }

  const tc = tell != null ? `var(--${R[tell].id})` : 'var(--cream)'
  return (
    <div className={'tear' + (torn ? ' torn' : '')} style={{ '--tc': tc, '--ta': theme.a, '--tb': theme.b }} data-tell={tell != null ? R[tell].id : 'none'}>
      <div className="tear-pack">
        <div className="tp tp-bottom" style={{ clipPath: BOTTOM }}><Pack t={theme} tier={tier} /></div>
        <span className="tear-band" aria-hidden="true" />
        <div className="tp tp-top" style={{ clipPath: TOP }}><Pack t={theme} tier={tier} /></div>
        <svg className="tear-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline className="tl-ink" points={LINE} vectorEffect="non-scaling-stroke" />
          <polyline className="tl-col" points={LINE} vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="tear-perf" aria-hidden="true"><i style={{ transform: `scaleX(${pull})` }} /></span>
        <button type="button" ref={zone} className="tear-zone" autoFocus data-snd="none"
          aria-label={`Tear the ${tier.name} pack open. Drag across the top, or press Enter`}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onClick={() => { if (!drag.current?.moved) tear() }}>
          <span className="tear-hint" aria-hidden="true">Swipe to rip <b>→</b></span>
        </button>
      </div>
      <button type="button" className="btn tear-btn" data-snd="none" disabled={torn} onClick={tear}>Tear open</button>
    </div>
  )
}
