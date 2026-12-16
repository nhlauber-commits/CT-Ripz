import { useEffect, useRef } from 'react'
import Card from './Card.jsx'
import Logo from './Logo.jsx'
import Burst from './Burst.jsx'
import { play } from '../audio/sound.js'
import { buzz } from '../audio/haptics.js'
import { useTimers } from './useStage.js'

// The Legendary walkout, about OPEN.ms.walk long (half at Fast) and skippable with a tap or any key:
// the stage dims, the theme colours flash, the category label then the theme name slam in, the card
// flips on turning rays with a foil sweep and a short shake, then the plaque and, for a first one, the stamp.
// The whole sequence is one CSS timeline scaled by --t-walk; the script only adds the sting, buzz and flecks.
export default function Walkout({ p, theme, ms, haptics, fx, onEnd: end }) {
  const later = useTimers()
  const over = useRef(false)
  const onEnd = () => { if (!over.current) { over.current = true; end() } } // a tap, a key and the timer can all land
  const c = p.c, w = ms('walk')
  useEffect(() => {
    later(() => { play('sting4'); buzz(4, haptics); fx.current?.({ y: 0.42, n: 120, colors: ['--legendary', '--yellow', '--white', '--orange'], power: 1.2 }) }, w * 0.52)
    later(onEnd, w)
    const key = (e) => { if (e.key !== 'Tab' && !e.repeat) { e.preventDefault(); onEnd() } } // a held key from the last card never skips it
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return (
    <div className="walk" style={{ '--ta': theme.a, '--tb': theme.b }}>
      <button type="button" className="walk-skip" autoFocus data-snd="none" aria-label={`Legendary! ${c.n}. Skip the reveal`} onClick={onEnd} />
      <div className="w-shake" aria-hidden="true">
        <span className="w-dim" />
        <span className="w-flash"><i /><i /><i /></span>
        <span className="w-rays" />
        <span className="w-cat misreg">{theme.g[c.k]}</span>
        <span className="w-theme">{theme.name}</span>
        <span className="w-card">
          <span className="inner">
            <span className="face backface"><Burst /><span className="mark"><Logo /></span></span>
            <span className="face front"><Card c={c} /><span className="foil" /></span>
          </span>
        </span>
        <span className="w-plaque"><b>Legendary</b>{c.n}</span>
        {p.isNew && <span className="w-stamp">New to the binder</span>}
      </div>
    </div>
  )
}
