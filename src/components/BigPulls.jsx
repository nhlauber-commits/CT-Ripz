import { R } from '../data/game.js'
import { FEED } from '../data/economy.js'
import { useGame, bigPulls, today } from '../state/game.js'
import { useBeat } from './useBeat.js'
import CpuTag from './CpuTag.jsx'

const ago = (t, now) => {
  const m = Math.max(0, Math.floor((now - t) / 60000))
  return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : Math.floor(m / 60) + ' hr ago'
}

// Home: "Recent big pulls", the Epic and Legendary pulls from CPU players (always tagged CPU) and from you.
// A plain list, so screen readers can read it. It is not a live region: it changes every minute or so.
export default function BigPulls() {
  useGame(); useBeat(FEED.refresh)
  const now = today().getTime() // the game's clock, the same one the feed is rolled on
  const list = bigPulls(now).slice(0, FEED.list)
  return (
    <section className="sticker bigpulls paper" aria-labelledby="bp-h">
      <div className="ht" aria-hidden="true" />
      <div className="rule"><h3 id="bp-h">Recent big pulls</h3></div>
      {list.length ? (
        <ul>
          {list.map((e) => (
            <li key={e.id} data-r={R[e.ri].id} data-you={!e.cpu}>
              <b className="bp-who">{e.cpu ? <CpuTag handle={e.who} /> : 'You'}</b>
              <span className="bp-what">pulled <em>{e.n}</em></span>
              <span className="bp-r">{R[e.ri].name}</span>
              <small>{ago(e.t, now)}</small>
            </li>
          ))}
        </ul>
      ) : <p className="none">No big pulls in the last few hours. Check back soon.</p>}
      <p className="bp-note">CPU players are simulated and use the real odds. Only Epic and Legendary show.</p>
    </section>
  )
}
