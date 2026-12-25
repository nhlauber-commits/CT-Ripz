import { TIERS } from '../data/economy.js'
import { art } from '../art/art.js'
import { ART } from '../state/artFiles.js'
import Burst from './Burst.jsx'

// Which legendary each pack size shows: Mega gets the theme's flagship, Single, Triple and Hyper the other three.
export function packLegendary(t, tier) {
  const legs = t.cards.filter((c) => c.ri === 4)
  const flag = legs.find((c) => c.n === t.em) || legs[0]
  const rest = legs.filter((c) => c !== flag)
  return [rest[0], rest[1], flag, rest[2]][TIERS.indexOf(tier)] || flag
}

// Photos whose animal is not in the middle: which part of the picture the round window shows.
const FOCUS = {
  'animals:96': { objectPosition: '50% 30%', scale: '2', transformOrigin: '4% 45%' },
  'animals:98': { objectPosition: '50% 0', scale: '2', transformOrigin: '4% 2%' },
  'animals:99': { objectPosition: '50% 100%', scale: '1.15', transformOrigin: '70% 85%' },
}

// A crimped foil pack in the theme's colours. One legendary's art sits in the yellow sunburst.
export default function Pack({ t, tier }) {
  const c = packLegendary(t, tier)
  return (
    <div className="pack" aria-hidden="true" style={{ '--ta': t.a, '--tb': t.b }}>
      <div className="wrap">
        <span className="sun">
          <Burst />
          {ART.has(c.key)
            ? <span className="disc"><img src={`art/${t.id}_${c.i}.jpg`} alt="" style={FOCUS[c.key]} /></span>
            : <span className="disc" dangerouslySetInnerHTML={{ __html: art(c) }} />}
        </span>
        <b>{t.name}</b>
        <i>{tier.name}</i>
      </div>
    </div>
  )
}
