import { useState } from 'react'
import { useGame, setSetting, ready, streak, freeCount, wonderCharges, arcadeOpen } from '../state/game.js'
import Logo from './Logo.jsx'
import Wallet from './Wallet.jsx'
import Ink from './Ink.jsx'
import LevelBar from './LevelBar.jsx'
import Settings from './Settings.jsx'

// The Binder keeps the old `inventory` id (its panel and colours); only the label changed.
export const TABS = [['home', 'Home'], ['store', 'Store'], ['inventory', 'Binder'], ['arcade', 'Arcade'], ['stats', 'Stats']]

// Brand, the five tabs (a fixed bottom bar on phones), the wallet, the mute button and the Settings button.
export default function TopBar({ tab, setTab }) {
  const S = useGame()
  const [open, setOpen] = useState(false)
  const muted = !S.settings.sound
  // What is waiting in each tab, so a reward is never hidden behind the wrong one.
  const r = ready()
  const waiting = { home: r.missions + (streak().today ? 0 : 1) + freeCount() + S.freePacks.length, inventory: r.binder, arcade: arcadeOpen() ? wonderCharges() : 0, stats: r.stats }
  const onKey = (e, k) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = TABS[(k + step + TABS.length) % TABS.length][0]
    setTab(next)
    document.getElementById('tab-' + next)?.focus()
  }
  return (
    <header className="bar">
      <div className="brand">
        <span className="mark"><Logo /></span>
        <h1 className="misreg">CT <span>Ripz</span></h1>
      </div>
      <nav className="tabs" role="tablist" aria-label="Sections">
        {TABS.map(([id, name], k) => (
          <button key={id} type="button" role="tab" id={'tab-' + id} aria-controls={id} aria-selected={tab === id}
            tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)} onKeyDown={(e) => onKey(e, k)}>{name}{waiting[id] > 0 && <span className="tabdot num">{waiting[id] > 9 ? '9+' : waiting[id]}<span className="vh"> waiting</span></span>}</button>
        ))}
      </nav>
      <div className="purse"><LevelBar compact /><Wallet /><Ink /></div>
      <div className="tools">
        <button type="button" className="tool" aria-label="Mute sound" aria-pressed={muted} onClick={() => setSetting('sound', muted)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 9h4l5-4v14l-5-4H3z" />
            {muted ? <path className="line" d="M16 9l5 6M21 9l-5 6" /> : <path className="line" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />}
          </svg>
        </button>
        <button type="button" className="tool" aria-label="Settings" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path className="line" d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2.6" /><circle cx="8" cy="17" r="2.6" />
          </svg>
        </button>
      </div>
      <Settings open={open} onClose={() => setOpen(false)} />
    </header>
  )
}
