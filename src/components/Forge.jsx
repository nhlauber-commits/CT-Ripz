import { useState } from 'react'
import { R } from '../data/game.js'
import { FORGE } from '../data/economy.js'
import { useGame, forgeDefault, forgePool, forgeCards, BY } from '../state/game.js'
import Card from './Card.jsx'

// The Forge: 5 spare copies of one rarity in this theme become 1 card of the next rarity up.
// The result is decided (and saved) the moment you press Forge; the overlay only shows it.
export default function Forge({ theme, onForged }) {
  const S = useGame()
  const [ri, setRi] = useState(0)
  const [custom, setCustom] = useState(null) // { key: n } once the player changes the picks, else the default picks are used
  const [note, setNote] = useState('')

  const rows = theme.cards.filter((c) => c.ri === ri && (S.owned[c.key] || 0) > 1)
    .map((c) => ({ c, spare: S.owned[c.key] - 1 }))
  const dflt = {}
  forgeDefault(S, theme.id, ri).forEach((k) => { dflt[k] = (dflt[k] || 0) + 1 })
  // Picks are always kept within the spare copies that still exist.
  const picks = {}
  rows.forEach(({ c, spare }) => { const n = Math.min(spare, (custom || dflt)[c.key] || 0); if (n) picks[c.key] = n })
  const total = Object.values(picks).reduce((a, b) => a + b, 0)
  const spareTotal = rows.reduce((a, r) => a + r.spare, 0)
  const pool = forgePool(S, theme.id, ri)
  const missing = pool.filter((c) => !S.owned[c.key]).length
  const up = R[ri + 1]

  const change = (key, d) => {
    const cur = { ...picks }
    const n = (cur[key] || 0) + d
    if (n <= 0) delete cur[key]; else cur[key] = n
    setCustom(cur); setNote('')
  }
  const pickRarity = (x) => { setRi(x); setCustom(null); setNote('') }
  const go = () => {
    const keys = Object.entries(picks).flatMap(([k, n]) => Array(n).fill(k))
    const r = forgeCards(theme.id, ri, keys)
    if (!r.ok) { setNote('That forge was refused. Check the picks and try again.'); return }
    setCustom(null); setNote('')
    onForged({ theme, ri: ri + 1, c: BY[r.key], isNew: r.isNew })
  }

  return (
    <section className="forge sticker paper" aria-labelledby="forge-h">
      <div className="forge-in">
        <h3 id="forge-h" className="forge-h">Forge<small>{FORGE.n} spare {theme.name} cards of one rarity become 1 card a rarity up</small></h3>
        <div className="filters" role="group" aria-label="Rarity to forge from">
          {[0, 1, 2, 3].map((x) => (
            <button key={x} type="button" aria-pressed={ri === x} data-r={R[x].id} onClick={() => pickRarity(x)}>{R[x].name} to {R[x + 1].name}</button>
          ))}
        </div>
        <p className="forge-note">Legendary cannot be forged up. Only spare copies are used: one of each card always stays in your binder.</p>
        {rows.length === 0
          ? <p className="forge-empty">No spare {R[ri].name} cards in {theme.name} yet. Open packs, or switch rarity.</p>
          : (
            <ul className="forge-rows">
              {rows.map(({ c, spare }) => (
                <li key={c.key} className="forge-row" data-r={R[c.ri].id}>
                  <span className="forge-card" aria-hidden="true"><Card c={c} /></span>
                  <span className="forge-nm"><b>{c.n}</b><i>{spare} spare</i></span>
                  <span className="step" role="group" aria-label={`${c.n}, copies to forge`}>
                    <button type="button" aria-label={`Fewer ${c.n}`} disabled={!picks[c.key]} onClick={() => change(c.key, -1)}>-</button>
                    <output aria-live="off">{picks[c.key] || 0}</output>
                    <button type="button" aria-label={`More ${c.n}`} disabled={total >= FORGE.n || (picks[c.key] || 0) >= spare} onClick={() => change(c.key, 1)}>+</button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        <div className="say-box">
          <p className="forge-say">
            {total} of {FORGE.n} chosen{spareTotal < FORGE.n ? `. You have only ${spareTotal} spare, so you cannot forge yet.` : '.'}
            {' '}{missing ? `You get 1 ${up.name} you do not own yet (${missing} possible).` : `You own every ${up.name} here, so you get 1 of ${pool.length} at random.`}
          </p>
          <div role="status" className="live">{note && <p className="forge-err">{note}</p>}</div>
        </div>
        <div className="acts">
          <button type="button" className="btn" data-snd="tear" disabled={total !== FORGE.n} onClick={go}>Forge {FORGE.n} into 1 {up.name}</button>
          <button type="button" className="btn sec" disabled={!rows.length} onClick={() => { setCustom(null); setNote('') }}>Pick the most-owned</button>
        </div>
      </div>
    </section>
  )
}
