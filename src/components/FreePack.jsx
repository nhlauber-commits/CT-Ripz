import { useEffect, useState } from 'react'
import { T } from '../data/game.js'
import { FREE } from '../data/economy.js'
import { useGame, freeCount, untilFree } from '../state/game.js'

const clock = (ms) => {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// For screen readers: the wait in words, to the minute (the ticking clock is hidden from them).
const words = (ms) => {
  const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60), r = m % 60
  return [h && `${h} hour${h === 1 ? '' : 's'}`, r && `${r} minute${r === 1 ? '' : 's'}`].filter(Boolean).join(' ')
}

// The timed free Triple. Claim it for the chosen theme; it opens through the normal overlay.
// With `pick`, a theme chooser is shown (Home). In the Store the shelf's own theme buttons choose.
export default function FreePack({ theme, setTheme, onClaim, pick = false }) {
  useGame()
  const [, beat] = useState(0)
  useEffect(() => { const id = setInterval(() => beat((n) => n + 1), 1000); return () => clearInterval(id) }, [])
  const n = freeCount(), wait = untilFree()
  return (
    <div className={'sticker freepack' + (n ? ' ready' : '')}>
      <div className="ht" aria-hidden="true" />
      <h3 className="misreg">Free Triple</h3>
      <p className="fp-count"><b className="num">{n}</b><span> of {FREE.max} ready</span></p>
      <p className="vh" role="status">{n} of {FREE.max} free Triples ready.</p>
      <p className="fp-note">
        {n ? `Pick a theme and open it. One more every ${FREE.every / 3600000} hours, up to ${FREE.max}.` : <>Next free Triple in <span aria-hidden="true">{clock(wait)}</span><span className="vh">about {words(wait)}</span>.</>}
        {n > 0 && wait != null && <><span aria-hidden="true"> Next one in {clock(wait)}.</span><span className="vh"> Next one in about {words(wait)}.</span></>}
      </p>
      <div className="acts">
        {pick && (
          <label className="fp-pick">
            <span>Theme</span>
            <select value={theme.id} onChange={(e) => setTheme(T.find((t) => t.id === e.target.value))}>
              {T.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        )}
        <button type="button" className="btn" disabled={!n} onClick={onClaim}>{n ? `Open free Triple: ${theme.name}` : 'None ready'}</button>
      </div>
    </div>
  )
}
