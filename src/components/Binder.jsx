import { useState } from 'react'
import { R } from '../data/game.js'
import { useGame, own } from '../state/game.js'
import Card from './Card.jsx'
import BulkBar from './BulkBar.jsx'

// One theme's album page: stitched spine, rarity filter, card slots, and bulk sell and shred.
export default function Binder({ theme, showCard }) {
  useGame()
  const [filter, setFilter] = useState(-1)
  const cards = filter < 0 ? theme.cards : theme.cards.filter((c) => c.ri === filter)

  return (
    <div className="sticker album paper">
      <div className="spine" aria-hidden="true"><i /><i /><i /></div>
      <div className="page">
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
        <div className="slots">
          {cards.map((c) => own(c) ? (
            <button key={c.key} type="button" className="slot" aria-label={`${c.n}, ${R[c.ri].name}, you own ${own(c)}`} onClick={() => showCard(c)}>
              {own(c) > 1 && <span className="cnt" aria-hidden="true">×{own(c)}</span>}
              <span className="cv"><Card c={c} /></span>
            </button>
          ) : (
            <button key={c.key} type="button" className="slot empty" data-r={R[c.ri].id} aria-label={`${c.n}, ${R[c.ri].name}, not collected. Look, or craft with Ink`} onClick={() => showCard(c)}>
              <div><span className="num"><span className="vh">Card </span>{String(c.i + 1).padStart(3, '0')}</span></div>
            </button>
          ))}
        </div>
        <BulkBar theme={theme} />
      </div>
    </div>
  )
}
