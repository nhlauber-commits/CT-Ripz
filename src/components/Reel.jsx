import { useEffect, useRef, useState } from 'react'
import { OPEN } from '../data/economy.js'
import { buildReel, reelNudge } from '../state/opening.js'
import { play } from '../audio/sound.js'
import { useTimers } from './useStage.js'
import Card from './Card.jsx'

// The reel (Single packs, when the setting is on, never under reduced motion): a strip of OPEN.reel.len
// cards from the theme, filler rolled at the real odds, spinning and slowing onto the card already pulled.
// It hands over to the normal reveal. A tick plays as each card passes the marker.
export default function Reel({ theme, card, ms, say, onDone }) {
  const later = useTimers()
  const strip = useRef(buildReel(theme, card)).current
  const nudge = useRef(reelNudge()).current
  const win = useRef(null)
  const [x, setX] = useState(0)
  const [phase, setPhase] = useState('ready') // ready, spin, landed

  useEffect(() => {
    const w = win.current, item = w.querySelector('li')
    const size = item.getBoundingClientRect().width + parseFloat(getComputedStyle(item.parentElement).columnGap || 0)
    const target = w.clientWidth / 2 - (OPEN.reel.land + 0.5 + nudge) * size
    const d = ms('reel')
    say('The reel is spinning.')
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { setPhase('spin'); setX(target) }) })
    // card k passes the marker when the ease-out (about 1 - (1 - t)^3) reaches it
    const span = OPEN.reel.land + 0.5 + nudge - w.clientWidth / 2 / size
    for (let k = 1; k <= span; k++) later(() => play('tap'), d * (1 - Math.cbrt(1 - k / span)))
    later(() => { setPhase('landed'); play('flip') }, d + 60)
    later(onDone, d + 60 + ms('land'))
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className={'reel ' + phase}>
      <h2 id="rip-title" className="misreg">Reel<small>{theme.name}. Every card in the strip is rolled at the real odds.</small></h2>
      <div className="reel-win" ref={win}>
        <span className="reel-mark" aria-hidden="true" />
        <ol className="reel-strip" style={{ transform: `translateX(${x}px)` }} aria-hidden="true">
          {strip.map((c, i) => <li key={i} className={i === OPEN.reel.land && phase === 'landed' ? 'hit' : ''}><Card c={c} /></li>)}
        </ol>
      </div>
      <div className="acts"><button type="button" className="btn sec" autoFocus onClick={onDone}>Skip</button></div>
    </div>
  )
}
