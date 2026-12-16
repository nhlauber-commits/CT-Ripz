import { PITY } from '../data/economy.js'
import { useGame, pityLeft } from '../state/game.js'

// The Hype meter: how close the next pity guarantees are (cards, across themes and tiers).
// Two loud bars, Epic or better and Legendary. The bars are drawn only; the sentence is the text for screen readers.
export default function HypeMeters({ compact = false }) {
  useGame()
  const left = pityLeft()
  const rows = [
    { id: 'epic', name: 'Epic+', full: 'Epic or better', left: left.epic, max: PITY.epic },
    { id: 'legendary', name: 'Legendary', full: 'Legendary', left: left.leg, max: PITY.leg },
  ]
  return (
    <div className={'hype' + (compact ? ' compact' : '')} role="group" aria-label="Hype meter">
      {rows.map((r) => {
        const now = r.left <= 1
        const text = now ? `${r.full} guaranteed on your next card` : `${r.full} guaranteed in ${r.left} cards`
        return (
          <p key={r.id} className={'hm' + (now ? ' now' : '')} data-r={r.id}>
            <span className="hm-name" aria-hidden="true">{r.name}</span>
            <span className="hm-bar" aria-hidden="true"><i style={{ width: (now ? 100 : ((r.max - r.left) / r.max) * 100) + '%' }} /></span>
            <span className="hm-text">{text}</span>
          </p>
        )
      })}
    </div>
  )
}
