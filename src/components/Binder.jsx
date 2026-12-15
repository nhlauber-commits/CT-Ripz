import { useEffect, useState } from 'react'
import { R } from '../data/game.js'
import { ui, own, found, num, getFilteredBinder, resetBinderFilters, setView } from '../state/game.js'
import Cell from './Cell.jsx'

// A binder page holds nine cards, three by three, like a real nine-pocket sleeve.
const PER_PAGE = 9
// Wide screens show two facing pages at once; phones show one.
const narrow = () => typeof matchMedia == 'function' && matchMedia('(max-width:760px)').matches

function useNarrow() {
  const [n, setN] = useState(narrow)
  useEffect(() => {
    if (typeof matchMedia != 'function') return
    const m = matchMedia('(max-width:760px)')
    const on = () => setN(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return n
}

// One pocket: an owned card, or the quiet engraved outline of a card not found yet.
function Pocket({ c, navList }) {
  if (own(c)) return <Cell c={c} navList={navList} />
  return (
    <div className="slotc" data-r={R[c.ri].id} role="img" aria-label={`${num(c)}, ${R[c.ri].name}, not found yet`}>
      <span>{num(c)}</span>
      <i aria-hidden="true"></i>
    </div>
  )
}

// One theme's binder, opened at a spread of pages; filters and search decide which cards it holds.
export default function Binder() {
  const { cur, filter, ownedOnly, dupesOnly } = ui
  const filtered = getFilteredBinder(),
    ownedInView = filtered.filter(own)
  const one = useNarrow()
  const perSpread = one ? PER_PAGE : PER_PAGE * 2
  const spreads = Math.max(1, Math.ceil(filtered.length / perSpread))
  // a new theme, filter, search or sort opens the binder at its first page again
  const sig = [cur.id, filter, ownedOnly, dupesOnly, ui.searchQuery, ui.sortBy, one].join('|')
  const [at, setAt] = useState({ sig, i: 0 })
  useEffect(() => setAt((a) => (a.sig === sig ? a : { sig, i: 0 })), [sig])
  const i = at.sig === sig ? Math.min(at.i, spreads - 1) : 0
  const go = (n) => setAt({ sig, i: Math.max(0, Math.min(spreads - 1, n)) })

  if (!filtered.length) {
    const q = ui.searchQuery.trim()
    const parts = []
    if (q) parts.push(`matching “${q}”`)
    if (filter >= 0) parts.push(`in ${R[filter].name}`)
    if (dupesOnly) parts.push('with duplicates')
    else if (ownedOnly) parts.push('that you own')
    return (
      <div className="binder" id="binder">
        <div className="binder-empty">
          <div>
            <b>No cards match your filters</b>
            <span>
              Found 0 cards in {cur.name} {parts.join(' ')}.
            </span>
          </div>
          <div className="binder-empty-actions">
            <button className="ghost" type="button" onClick={resetBinderFilters}>
              Reset filters
            </button>
            {((ownedOnly && !found(cur)) || (dupesOnly && !cur.cards.some((c) => own(c) > 1))) && (
              <button className="primary" type="button" onClick={() => setView('store')}>
                Open {cur.name} packs
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  const start = i * perSpread
  const pages = one ? [0] : [0, 1]
  const totalPages = Math.ceil(filtered.length / PER_PAGE)
  const first = i * pages.length + 1,
    last = Math.min(first + pages.length - 1, totalPages)
  return (
    <div className="binder" id="binder">
      <div className={one ? 'spread one' : 'spread'}>
        {pages.map((p) => {
          const cards = filtered.slice(start + p * PER_PAGE, start + (p + 1) * PER_PAGE)
          if (!cards.length && p) return <div key={p} className="page blank" aria-hidden="true"></div>
          return (
            <div key={p} className="page">
              {cards.map((c) => (
                <Pocket key={c.key} c={c} navList={ownedInView} />
              ))}
              {/* a short last page keeps its empty sleeves, so the grid stays three by three */}
              {Array.from({ length: PER_PAGE - cards.length }, (_, k) => (
                <div key={'e' + k} className="sleeve" aria-hidden="true"></div>
              ))}
            </div>
          )
        })}
      </div>
      {spreads > 1 && (
        <nav className="pager" aria-label={`${cur.name} binder pages`}>
          <button className="ghost" type="button" disabled={i === 0} onClick={() => go(i - 1)}>
            ← Previous
          </button>
          <span aria-live="polite">
            {first === last ? `Page ${first}` : `Pages ${first}–${last}`} of {totalPages}
          </span>
          <button className="ghost" type="button" disabled={i === spreads - 1} onClick={() => go(i + 1)}>
            Next →
          </button>
        </nav>
      )}
    </div>
  )
}
