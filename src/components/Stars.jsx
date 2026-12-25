import { STARS } from '../data/economy.js'

// A card's stars as a row of pips. `n` filled out of STARS.max.
export default function Stars({ n }) {
  return (
    <span className="starrow" role="img" aria-label={`${n} of ${STARS.max} stars`}>
      {Array.from({ length: STARS.max }, (_, i) => <i key={i} className={i < n ? 'on' : ''} aria-hidden="true">★</i>)}
    </span>
  )
}
