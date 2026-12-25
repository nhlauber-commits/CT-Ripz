import { useState } from 'react'
import { R } from '../data/game.js'
import { art } from '../art/art.js'
import { IMG, ART } from '../state/artFiles.js'
import { num } from '../state/game.js'

// One card: metal frame tinted by rarity, full-bleed art, name top-left, rarity tab top-right.
// Built from spans so it can sit inside a button. `stars` (0 to 3) shows as pips down the right edge; 3 also lights the frame.
export default function Card({ c, stars = 0 }) {
  const [broken, setBroken] = useState(false)
  const pips = stars > 0 && <span className="pip3" aria-hidden="true">{'★'.repeat(stars)}</span>
  const r = R[c.ri], photo = IMG[c.t.id + ':' + c.n]

  if (photo && !broken) {
    return (
      <span className="card photo" data-r={r.id} data-stars={stars || undefined}>
        <img src={photo} alt={c.n + ', ' + r.name} onError={() => setBroken(true)} />
        {pips}
        <span className="sheen" />
      </span>
    )
  }
  const painted = ART.has(c.key) && !broken
  return (
    <span className="card" data-r={r.id} data-stars={stars || undefined}>
      <span className="in">
        {painted
          ? <span className="art"><img src={`art/${c.t.id}_${c.i}.jpg`} alt="" loading="lazy" onError={() => setBroken(true)} /></span>
          : <span className="art" dangerouslySetInnerHTML={{ __html: art(c) }} />}
      </span>
      <span className="nm">{c.n}</span>
      <span className="tb">{r.name}</span>
      <span className="bl">{r.name}</span>
      <span className="br">{c.t.g[c.k]} · {num(c)}</span>
      {pips}
      <span className="sheen" />
    </span>
  )
}
