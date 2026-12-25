import { useState } from 'react'
import { useGame, found, starReady, starAll, starTotal, setSetting } from '../state/game.js'

const fmt = (n) => n.toLocaleString('en-US')

// Binder: how many cards can take a star, one button that adds them all, and the switch that keeps the copies stars
// still need out of bulk sales. Stars use spare copies and Ink, never the last copy.
export default function StarBar({ theme }) {
  const S = useGame()
  const [say, setSay] = useState('')
  const here = starReady(S, { themeId: theme.id }).length, all = starReady(S).length, keep = S.settings.keep
  const missing = theme.cards.length - found(theme)
  const run = (filter) => {
    const r = starAll(filter)
    setSay(r.ok ? `Added ${fmt(r.count)} star${r.count === 1 ? '' : 's'} for ${fmt(r.copies)} spare cards and ${fmt(r.ink)} Ink.` : 'Nothing can take a star right now.')
  }
  return (
    <div className="starbar" role="group" aria-label="Card stars">
      <p className="sb-n"><b className="num">{fmt(starTotal(S))}</b> stars</p>
      <p className="sb-t">{here ? <><b>{here}</b> {theme.name} card{here === 1 ? '' : 's'} can take a star now.</> : all ? <>Nothing in {theme.name} yet, but <b>{all}</b> elsewhere can.</> : 'Spare copies plus Ink add stars. Each star adds the card’s score again and makes it stronger in Showdown.'}</p>
      {here > 0 && missing > 0 && <p className="sb-t sb-note">Stars cost Ink. Ink also crafts the {missing} {theme.name} card{missing === 1 ? '' : 's'} you are missing.</p>}
      <div className="acts">
        {here > 0 && <button type="button" className="btn" data-snd="sting2" onClick={() => run({ themeId: theme.id })}>Star up {theme.name}</button>}
        {all > here && <button type="button" className="btn sec" data-snd="sting2" onClick={() => run()}>Star up all themes</button>}
        <button type="button" className="keep" role="switch" aria-checked={keep} onClick={() => setSetting('keep', !keep)}><i aria-hidden="true" />Keep spares for stars</button>
      </div>
      <p className="sb-say" role="status">{say}</p>
    </div>
  )
}
