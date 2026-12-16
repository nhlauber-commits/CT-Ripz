import { R } from '../data/game.js'
import Card from './Card.jsx'
import Logo from './Logo.jsx'
import Burst from './Burst.jsx'

// One dealt card. Face down it shows the pack back; `rim` (a rarity index) colours its thin edge as it
// steps up before a Rare or better flips, and `step` restarts the shiver at each step. `hit` plays the
// Epic moment (rim and foil sweep). `label` is the name of a face-down card that is not for turning over (the Arcade). A Legendary face up carries its plaque, and a first one a stamp.
export default function FlipCard({ ref, p, n, up, rim, step, hit, fade, autoFocus, onTurn, label }) {
  const c = p.c, r = R[c.ri]
  const cls = ['flip', c.ri === 4 && up ? 'legend' : '', hit ? 'epic-hit' : '', step ? (step % 2 ? 'shiver-a' : 'shiver-b') : '', fade ? 'fade-up' : ''].filter(Boolean).join(' ')
  return (
    <button type="button" ref={ref} className={cls} style={{ '--i': n }} data-rim={rim != null ? R[rim].id : undefined} aria-pressed={!!up} autoFocus={autoFocus}
      data-snd="none" aria-label={up ? `${c.n}, ${r.name}${p.isNew ? ', new' : ''}` : rim != null ? `Face-down card, its rim shows ${R[rim].name}` : label || 'Face-down card. Turn over'}
      onClick={onTurn}>
      <span className="inner">
        <span className="face backface">
          <Burst />
          <span className="mark"><Logo /></span>
        </span>
        <span className="face front"><Card c={c} />{c.ri >= 3 && <span className="foil" aria-hidden="true" />}</span>
      </span>
      {up && c.ri === 4 && <span className="legtag" aria-hidden="true">Legendary<small>{c.n}</small></span>}
      {up && c.ri === 3 && hit && <span className="epictag" aria-hidden="true">Epic!</span>}
      {up && p.isNew && (c.ri === 4 ? <span className="stamp-new" aria-hidden="true">New to the binder</span> : <span className="new">New</span>)}
    </button>
  )
}
