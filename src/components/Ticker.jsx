import { R } from '../data/game.js'
import { FEED } from '../data/economy.js'
import { useGame, bigPulls } from '../state/game.js'
import { useBeat } from './useBeat.js'

// The scrolling strip along the top. Decorative: hidden from assistive tech (the same pulls are listed on Home).
// The three phrases stay; big pulls (Epic or better) from CPU players and the player's own are mixed in.
const ITEMS = ['Rip it', 'Rip that shit', 'Rip, Rip, Rip that shit']

export default function Ticker() {
  useGame(); useBeat(FEED.refresh)
  const pulls = bigPulls().slice(0, FEED.ticker)
  return (
    <div className="ticker" aria-hidden="true">
      <div>
        {[0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => {
          const p = pulls.length ? pulls[k % pulls.length] : null
          return [
            ...ITEMS.flatMap((t, i) => [<span key={k + 't' + i}>{t}</span>, <span key={k + 's' + i}>✶</span>]),
            ...(p ? [<span key={k + 'f'} className="feed" data-r={R[p.ri].id}><b>{p.cpu ? 'CPU' : 'You'}</b>{p.cpu ? ' · ' + p.who : ''} pulled {p.n}</span>, <span key={k + 'g'}>✶</span>] : []),
          ]
        })}
      </div>
    </div>
  )
}
