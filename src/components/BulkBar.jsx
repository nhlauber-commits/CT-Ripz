import { useEffect, useRef, useState } from 'react'
import { R } from '../data/game.js'
import { useGame, dupeTotals, sellDupes, shredDupes } from '../state/game.js'

const fmt = (n) => n.toLocaleString('en-US')
const plural = (n, w) => `${fmt(n)} ${w}${n === 1 ? '' : 's'}`

// Bulk sell or shred of spare copies, for this theme or all themes and for one rarity or all.
// The total shows first, then an in-page confirmation. The last copy of a card is never touched.
export default function BulkBar({ theme }) {
  const S = useGame()
  const [scope, setScope] = useState('theme')
  const [ri, setRi] = useState(-1)
  const [asking, setAsking] = useState(null) // 'sell' | 'shred' | null
  const [done, setDone] = useState('')
  const [said, setSaid] = useState(0) // a new key per result, so the same words twice are still announced
  const first = useRef(null), status = useRef(null), was = useRef(null)
  const filter = { themeId: scope === 'theme' ? theme.id : null, ri: ri < 0 ? null : ri, keep: S.settings.keep }
  const { count, coins, ink } = dupeTotals(S, filter)
  const where = scope === 'theme' ? theme.name : 'all themes', what = ri < 0 ? 'duplicates' : R[ri].name + ' duplicates'

  // Back to the plain buttons when the filter changes or the spares run out.
  useEffect(() => { was.current = null; setAsking(null); setDone('') }, [scope, ri, theme.id]) // focus stays on the filter just pressed
  useEffect(() => { if (!count) setAsking(null) }, [count])
  // When the confirm buttons go away, focus goes to what replaced them.
  useEffect(() => {
    if (was.current && !asking) (first.current || status.current)?.focus()
    was.current = asking
  }, [asking])

  const run = (kind) => {
    const r = kind === 'sell' ? sellDupes(filter) : shredDupes(filter)
    setDone(r.ok ? (kind === 'sell' ? `Sold ${plural(r.count, 'card')}. ${fmt(r.coins)} coins added.` : `Shredded ${plural(r.count, 'card')}. ${fmt(r.ink)} Ink added.`) : 'Nothing to do.')
    setSaid((n) => n + 1)
    setAsking(null)
  }

  return (
    <div className="bulk" role="group" aria-label="Sell or shred duplicates">
      <div className="bulk-pick">
        <div className="filters" role="group" aria-label="Which themes">
          <button type="button" aria-pressed={scope === 'theme'} onClick={() => setScope('theme')}>This theme</button>
          <button type="button" aria-pressed={scope === 'all'} onClick={() => setScope('all')}>All themes</button>
        </div>
        <div className="filters" role="group" aria-label="Which rarity">
          {[-1, 0, 1, 2, 3, 4].map((x) => (
            <button key={x} type="button" aria-pressed={ri === x} data-r={x < 0 ? undefined : R[x].id} onClick={() => setRi(x)}>{x < 0 ? 'Any rarity' : R[x].name}</button>
          ))}
        </div>
      </div>
      <div className="say-box">
        <p ref={status} tabIndex={-1} className="bulk-say">
          {count
            ? <><b>{plural(count, 'spare')}</b> in {where} ({what}): worth {fmt(coins)} coins, or {fmt(ink)} Ink shredded. One copy of each card always stays{S.settings.keep ? ', and so do the copies stars still need' : ''}.</>
            : `No spare copies ${S.settings.keep ? 'beyond the ones kept for stars ' : ''}in ${where}${ri < 0 ? '' : ' at ' + R[ri].name}.`}
        </p>
        <div role="status" className="live">{done && <p key={said} className="bulk-done">{done}</p>}</div>
      </div>
      {count > 0 && !asking && (
        <div className="acts">
          <button type="button" className="btn sec" ref={first} onClick={() => setAsking('sell')}>Sell duplicates</button>
          <button type="button" className="btn sec" onClick={() => setAsking('shred')}>Shred duplicates</button>
        </div>
      )}
      {count > 0 && asking === 'sell' && (
        <div className="acts">
          <button type="button" className="btn" data-snd="coin" autoFocus onClick={() => run('sell')}>Sell {fmt(count)} for {fmt(coins)} coins</button>
          <button type="button" className="btn sec" onClick={() => setAsking(null)}>Keep them</button>
        </div>
      )}
      {count > 0 && asking === 'shred' && (
        <div className="acts">
          <button type="button" className="btn" data-snd="tear" autoFocus onClick={() => run('shred')}>Shred {fmt(count)} for {fmt(ink)} Ink</button>
          <button type="button" className="btn sec" onClick={() => setAsking(null)}>Keep them</button>
        </div>
      )}
    </div>
  )
}
