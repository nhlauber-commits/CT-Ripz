import { CHASE } from '../data/economy.js'
import { useGame, own, setChase, legShares, BY } from '../state/game.js'
import Card from './Card.jsx'

const pct = (x) => Math.round(x * 1000) / 10 + '%'

// Store: choose one Legendary to chase. The share of each Legendary is printed, and a miss guarantees the next one.
export default function ChasePick({ theme }) {
  const S = useGame()
  const c = S.chase && BY[S.chase.key], here = c && c.t.id === theme.id
  const shares = legShares(theme)
  return (
    <div className="sticker chase" style={{ '--ta': theme.a, '--tb': theme.b }}>
      <div className="ht" aria-hidden="true" />
      <div className="ch-head">
        <h3 className="misreg">Chase card</h3>
        <p>{here
          ? S.chase.miss ? <>Your next {theme.name} Legendary <b>is {c.n}</b>. Guaranteed, because the last one was not.</> : <>{Math.round(CHASE.share * 100)}% of {theme.name} Legendaries are now <b>{c.n}</b>. If one misses, the next is guaranteed.</>
          : <>Pick a Legendary. It takes {Math.round(CHASE.share * 100)}% of the Legendaries from its theme, and if one misses, the next is guaranteed. Rarity odds stay the same.{c && <> You are chasing <b>{c.n}</b> in {c.t.name}.</>}</>}</p>
      </div>
      <ul>
        {theme.cards.filter((x) => x.ri === 4).map((x) => {
          const on = here && c.key === x.key
          return (
            <li key={x.key}>
              <button type="button" aria-pressed={!!on} aria-label={`${on ? 'Stop chasing' : 'Chase'} ${x.n}. ${own(x) ? `You own ${own(x)}` : 'Not owned'}. ${pct(shares.get(x.key))} of ${theme.name} Legendaries.`} onClick={() => setChase(on ? null : x.key)}>
                <Card c={x} stars={S.stars[x.key]} />
                {!own(x) && <span className="up-new">New</span>}
                <span className="ch-pct num">{pct(shares.get(x.key))}</span>
                {on && <span className="ch-on">Chasing</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
