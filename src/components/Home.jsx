import { R } from '../data/game.js'
import { WELCOME } from '../data/economy.js'
import { TOTAL } from '../art/helpers.js'
import { useGame, BY, own, totalFound, starTotal, level, dismissWelcome } from '../state/game.js'
import Card from './Card.jsx'
import Streak from './Streak.jsx'
import Stash from './Stash.jsx'
import Missions from './Missions.jsx'
import NextUp from './NextUp.jsx'
import HotDrop from './HotDrop.jsx'
import FreePack from './FreePack.jsx'
import Legendaries from './Legendaries.jsx'
import LeagueSticker from './LeagueSticker.jsx'
import BigPulls from './BigPulls.jsx'

const fmt = (n) => n.toLocaleString('en-US')

export default function Home({ active, go, showCard, theme, setTheme, onClaim, onStash }) {
  const S = useGame()
  const got = totalFound()
  const recent = S.recent.map((k) => BY[k]).filter((c) => c && own(c)).slice(0, 5)

  return (
    <section className="view home" id="home" role="tabpanel" aria-labelledby="tab-home" hidden={!active}>
      {S.welcome && (
        <div className="sticker welcome">
          <div className="ht" aria-hidden="true" />
          <h2 className="misreg">Welcome back</h2>
          <p>Your cards came across from Classic and put you at level {level()}. Here is {fmt(WELCOME.coins)} coins and a free Mega in your reward packs.</p>
          <button type="button" className="btn" onClick={dismissWelcome}>Got it</button>
        </div>
      )}

      <NextUp theme={theme} go={go} onClaim={onClaim} onStash={onStash} />

      <div className="home-top">
        <Streak />
        <div className="home-packs">
          {S.freePacks.length > 0 && <Stash theme={theme} setTheme={setTheme} onOpen={onStash} />}
          <FreePack theme={theme} setTheme={setTheme} onClaim={onClaim} pick />
        </div>
      </div>

      <Missions />

      <HotDrop poster onGo={(t) => { setTheme(t); go('store') }} />
      {/* Part 14: simulated social */}
      <div className="home-social"><LeagueSticker go={go} /><BigPulls /></div>

      <dl className="ledger paper">
        <div className="tile">
          <dt>Cards collected</dt>
          <dd className="num">{got}<i>of {TOTAL}</i></dd>
          <div className="meter" aria-hidden="true"><i style={{ width: (got / TOTAL) * 100 + '%' }} /></div>
        </div>
        <div className="tile"><dt>Packs ripped</dt><dd className="num">{fmt(S.opened)}</dd></div>
        <div className="tile"><dt>Stars added</dt><dd className="num">{fmt(starTotal(S))}<i>★</i></dd></div>
      </dl>

      <div className="sticker case">
        <div className="rule"><h3>Last pulls</h3></div>
        {recent.length ? (
          <div className="row">
            {recent.map((c) => (
              <button key={c.key} type="button" className="slot" aria-label={`${c.n}, ${R[c.ri].name}, you own ${own(c)}`} onClick={() => showCard(c)}><Card c={c} /></button>
            ))}
          </div>
        ) : (
          <div className="empty">
            <p>No cards yet. Your newest pulls will show up here.</p>
            <button type="button" className="btn" onClick={() => go('store')}>Go to the store</button>
          </div>
        )}
        <div className="lip" aria-hidden="true" />
      </div>

      <Legendaries active={active} />

      <details className="sticker odds paper">
        <summary>Odds and sell prices</summary>
        <table>
          <thead><tr><th scope="col">Rarity</th><th scope="col">Chance</th><th scope="col">Sells for</th></tr></thead>
          <tbody>
            {R.map((r) => (
              <tr key={r.id} data-r={r.id} style={{ '--w': r.w + '%' }}><td>{r.name}</td><td className="num">{r.w}%</td><td className="num">{fmt(r.sell)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}
