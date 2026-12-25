import { useEffect, useRef, useState } from 'react'
import { useGame, setSetting, reset } from '../state/game.js'

// One on/off row: a switch button that says its state in words as well as colour.
function Toggle({ id, label, hint, on }) {
  return (
    <div className="set-row">
      <span className="set-label" id={id + '-l'}>{label}<small>{hint}</small></span>
      <button type="button" className="switch" role="switch" aria-checked={on} aria-labelledby={id + '-l'} onClick={() => setSetting(id, !on)}>
        <span aria-hidden="true">{on ? 'On' : 'Off'}</span>
      </button>
    </div>
  )
}

// The Settings sheet, opened from the top bar. A modal <dialog>: focus stays inside, Escape closes it.
export default function Settings({ open, onClose }) {
  const S = useGame(), set = S.settings
  const ref = useRef(null)
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    const d = ref.current
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
    if (!open) setArmed(false)
  }, [open])

  // Wiping takes two different buttons, and the safe one gets the focus: holding or repeating a key can never confirm it.
  const wipe = () => { setArmed(false); reset(); ref.current.close() }

  return (
    <dialog className="sheet" ref={ref} aria-labelledby="set-title" onClose={onClose}>
      <div className="sheet-in paper">
        <div className="sheet-head">
          <h2 id="set-title" className="misreg">Settings</h2>
          <button type="button" className="btn sec" autoFocus onClick={() => ref.current.close()}>Close</button>
        </div>
        <Toggle id="sound" label="Sound" hint="Rips, flips, stings and coins" on={set.sound} />
        <Toggle id="haptics" label="Haptics" hint="Buzz on Rare and better, where the phone allows" on={set.haptics} />
        <div className="set-row">
          <span className="set-label" id="speed-l">Reveal speed<small>Fast halves the opening animations</small></span>
          <div className="seg" role="group" aria-labelledby="speed-l">
            {[['normal', 'Normal'], ['fast', 'Fast']].map(([v, name]) => (
              <button key={v} type="button" aria-pressed={set.speed === v} onClick={() => setSetting('speed', v)}>{name}</button>
            ))}
          </div>
        </div>
        <Toggle id="reel" label="Reel" hint="Single packs spin a reel of cards first (not with reduced motion)" on={set.reel} />
        <Toggle id="keep" label="Keep spares for stars" hint="Selling and shredding in bulk holds back copies stars still need" on={set.keep} />
        <div className="danger">
          <p>Start over wipes your coins and cards in this game. Classic keeps its own save.</p>
          {armed
            ? <div className="acts"><button type="button" className="btn sec" key="no" autoFocus onKeyDown={(e) => e.repeat && e.preventDefault()} onClick={() => setArmed(false)}>Keep my cards</button><button type="button" className="btn hot" key="yes" onClick={wipe}>Wipe everything</button></div>
            : <button type="button" className="btn sec" key="ask" onClick={() => setArmed(true)}>Start over</button>}
          <span className="vh" role="status">{armed ? 'Are you sure? This cannot be undone.' : ''}</span>
        </div>
      </div>
    </dialog>
  )
}
