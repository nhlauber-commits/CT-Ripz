import { useEffect, useRef, useState } from 'react'
import { R } from '../data/game.js'
import { ui, own, found, dupeValue, dupeCount, sellAll, setFilter, setSearch, setSort, toggleOwned, toggleDupes } from '../state/game.js'
import Coins from './Coins.jsx'
import Rack from './Rack.jsx'
import Binder from './Binder.jsx'

// "Sell all duplicates" sells across all eight themes, so it asks for a second tap within three seconds.
function SellAllButton() {
  const [armed, setArmed] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const dv = dupeValue()
  function click() {
    if (!armed) {
      setArmed(true)
      timer.current = setTimeout(() => setArmed(false), 3000)
      return
    }
    clearTimeout(timer.current)
    setArmed(false)
    sellAll()
  }
  return (
    <button className="sell" id="sellAll" type="button" disabled={!dv} data-armed={armed ? '' : undefined} onClick={click}>
      {!dv ? (
        'No duplicates to sell'
      ) : armed ? (
        <>
          Tap again to sell {dupeCount()} from all themes · +<Coins n={dv} />
        </>
      ) : (
        <>
          Sell all duplicates · +<Coins n={dv} />
        </>
      )}
    </button>
  )
}

export default function Inventory() {
  const { cur, filter } = ui
  const search = useRef(null)
  // on phones, sort and the ownership toggles fold away behind a Filters button
  const [more, setMore] = useState(false)
  const extra = (ui.sortBy !== 'num') + ui.ownedOnly + ui.dupesOnly
  const baseRarity = filter < 0 ? cur.cards : cur.cards.filter((c) => c.ri === filter)
  return (
    <>
      <section>
        <h2>Pick a binder</h2>
        <Rack id="rackI" />
      </section>
      <section className={more ? 'inv more-open' : 'inv'}>
        <div className="head">
          <h2 id="binderTitle">
            {cur.name} binder · {found(cur)}/{cur.cards.length}
          </h2>
        </div>
        <div className="inv-tools">
          <div className="search-wrap">
            <input
              ref={search}
              className="search"
              id="invSearch"
              type="search"
              placeholder="Search this binder…"
              aria-label="Search cards by name"
              autoComplete="off"
              value={ui.searchQuery}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button
              className="search-clear"
              id="invClear"
              type="button"
              aria-label="Clear search"
              hidden={!ui.searchQuery.length}
              onClick={() => {
                setSearch('')
                search.current.focus()
              }}
            >
              ×
            </button>
          </div>
          <button
            className="ghost more-btn"
            type="button"
            aria-expanded={more}
            aria-controls="invSort togOwned togDupes"
            onClick={() => setMore(!more)}
          >
            {more ? 'Hide filters' : extra ? `Filters (${extra})` : 'Filters'}
          </button>
          <label className="sort-wrap more" htmlFor="invSort">
            <span className="label">Sort by</span>
            <select className="sort" id="invSort" value={ui.sortBy} onChange={(e) => setSort(e.target.value)}>
              <option value="num">Card number (#001–100)</option>
              <option value="rarity">Rarity (high to low)</option>
              <option value="copies">Most copies</option>
            </select>
          </label>
        </div>
        <div className="inv-filters">
          <div className="tabs" id="tabs" role="group" aria-label="Filter by rarity">
            {[-1, 0, 1, 2, 3, 4].map((ri) => {
              const list = ri < 0 ? cur.cards : cur.cards.filter((c) => c.ri === ri)
              return (
                <button
                  key={ri}
                  type="button"
                  data-r={ri >= 0 ? R[ri].id : undefined}
                  aria-pressed={filter === ri}
                  onClick={() => setFilter(ri)}
                >
                  {ri >= 0 && <i></i>}
                  {(ri < 0 ? 'All' : R[ri].name) + ' ' + list.filter(own).length + '/' + list.length}
                </button>
              )
            })}
          </div>
          <div className="toggles more" role="group" aria-label="Filter by ownership">
            <button type="button" id="togOwned" aria-pressed={ui.ownedOnly} onClick={toggleOwned}>
              Owned only ({baseRarity.filter(own).length})
            </button>
            <button type="button" id="togDupes" aria-pressed={ui.dupesOnly} onClick={toggleDupes}>
              Duplicates only ({baseRarity.filter((c) => own(c) > 1).length})
            </button>
          </div>
        </div>
        <Binder />
        {/* selling touches all eight binders, so it sits apart from the filters, at the binder's foot */}
        <div className="binder-foot">
          <SellAllButton />
        </div>
      </section>
    </>
  )
}
