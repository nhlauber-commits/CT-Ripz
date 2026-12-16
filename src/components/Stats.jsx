import { R, T } from '../data/game.js'
import { TOTAL } from '../art/helpers.js'
import { S, own, found, dupeCount } from '../state/game.js'
import Coins from './Coins.jsx'
import Corners from './Corners.jsx'

// One ruled ledger line: the name, a dotted leader, the count, and an engraved fill line under it.
function Line({ name, n, total, rid }) {
  return (
    <li data-r={rid}>
      <span className="ln">
        {rid && <i></i>}
        {name}
      </span>
      <span className="lead" aria-hidden="true"></span>
      <span className="ct">
        {n}
        <small>/{total}</small>
      </span>
      <span className="fill" aria-hidden="true">
        <i style={{ width: (n / total) * 100 + '%' }}></i>
      </span>
    </li>
  )
}

// Stats tab: a collector's ledger page. Everything here is worked out from the saved
// collection; nothing extra is stored.
export default function Stats() {
  const all = T.flatMap((t) => t.cards)
  const totFound = all.filter(own).length
  const held = all.reduce((n, c) => n + own(c), 0)
  const worth = all.reduce((v, c) => v + own(c) * R[c.ri].sell, 0)
  const pct = Math.floor((totFound / TOTAL) * 100)
  return (
    <section className="ledger">
      <Corners />
      <h2 className="ledger-title">Collector’s ledger</h2>
      <div className="ledger-sums">
        <div className="ledger-big">
          <b id="stPct">{pct}%</b>
          <span>
            of the collection found · <span id="stFound">{totFound}</span> of {TOTAL} cards
          </span>
        </div>
        <dl>
          <div>
            <dt>Packs ripped</dt>
            <dd id="stOpened">{S.opened.toLocaleString('en-US')}</dd>
          </div>
          <div>
            <dt>Cards held</dt>
            <dd id="stHeld">{held.toLocaleString('en-US')}</dd>
          </div>
          <div>
            <dt>Duplicates</dt>
            <dd id="stDupes">{dupeCount().toLocaleString('en-US')}</dd>
          </div>
          <div>
            <dt>Collection worth</dt>
            <dd id="stWorth">
              <Coins n={worth} />
            </dd>
          </div>
        </dl>
      </div>
      <div className="ledger-cols">
        <div>
          <h3>By rarity</h3>
          <ul className="lines" id="stRarity">
            {R.map((r, ri) => {
              const cs = all.filter((c) => c.ri === ri)
              return <Line key={r.id} name={r.name} n={cs.filter(own).length} total={cs.length} rid={r.id} />
            })}
          </ul>
        </div>
        <div>
          <h3>By theme</h3>
          <ul className="lines" id="stTheme">
            {T.map((t) => (
              <Line key={t.id} name={t.name} n={found(t)} total={t.cards.length} />
            ))}
          </ul>
        </div>
      </div>
      {/* the card photos are Creative Commons: their authors and licences are listed here */}
      <p className="credits">
        <a href="credits.html">Photo credits</a>
      </p>
    </section>
  )
}
