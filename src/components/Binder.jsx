import { useState } from 'react'
import { R } from '../data/game.js'
import { useGame, own, starsOf, starCheck } from '../state/game.js'
import Card from './Card.jsx'
import BulkBar from './BulkBar.jsx'
import StarBar from './StarBar.jsx'

// What to show besides a rarity: [id, name, test(save, card)].
const SHOW = [
  ['all', 'Every card', () => true], ['miss', 'Missing', (S, c) => !own(c)], ['spare', 'With spares', (S, c) => own(c) > 1], ['star', 'Can take a star', (S, c) => starCheck(S, c.key).ok],
]

// One theme's album page: stitched spine, rarity filter, card slots, and bulk sell and shred.
export default function Binder({ theme, showCard }) {
  const S = useGame()
  const [filter, setFilter] = useState(-1)
  const [show, setShow] = useState('all')
  const test = SHOW.find(([id]) => id === show)[2]
  const cards = theme.cards.filter((c) => (filter < 0 || c.ri === filter) && test(S, c))

  return (
    <div className="sticker album paper">
      <div className="spine" aria-hidden="true"><i /><i /><i /></div>
      <div className="page">
        <StarBar theme={theme} />
        <div className="filters" role="group" aria-label="Show rarity">
          {[-1, 0, 1, 2, 3, 4].map((ri) => {
            const list = ri < 0 ? theme.cards : theme.cards.filter((c) => c.ri === ri)
            return (
              <button key={ri} type="button" aria-pressed={filter === ri} data-r={ri < 0 ? undefined : R[ri].id} onClick={() => setFilter(ri)}>
                {ri < 0 ? 'All' : R[ri].name} {list.filter(own).length}/{list.length}
              </button>
            )
          })}
        </div>
        <div className="filters show-row" role="group" aria-label="Show cards">
          {SHOW.map(([id, name]) => <button key={id} type="button" aria-pressed={show === id} onClick={() => setShow(id)}>{name}</button>)}
        </div>
        {!cards.length && <p className="none-here">{show === 'miss' ? 'Nothing missing here. You have them all.' : 'No cards like that here yet.'}</p>}
        <div className="slots">
          {cards.map((c) => own(c) ? (
            <button key={c.key} type="button" className="slot" aria-label={`${c.n}, ${R[c.ri].name}, you own ${own(c)}${starsOf(S, c.key) ? `, ${starsOf(S, c.key)} stars` : ''}`} onClick={() => showCard(c)}>
              {own(c) > 1 && <span className="cnt" aria-hidden="true">×{own(c)}</span>}
              <span className="cv"><Card c={c} stars={starsOf(S, c.key)} /></span>
            </button>
          ) : (
            <button key={c.key} type="button" className="slot empty" data-r={R[c.ri].id} aria-label={`${c.n}, ${R[c.ri].name}, not collected. Look, or craft with Ink`} onClick={() => showCard(c)}>
              <div><span className="num"><span className="vh">Card </span>{String(c.i + 1).padStart(3, '0')}</span><small>{c.n}</small></div>
            </button>
          ))}
        </div>
        <BulkBar theme={theme} />
      </div>
    </div>
  )
}
