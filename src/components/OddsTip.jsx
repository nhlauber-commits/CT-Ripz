import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { R } from '../data/game.js'
import { PITY } from '../data/economy.js'
import { atLeastOdds } from '../state/economy.js'
import { useGame, hot, legShares } from '../state/game.js'
const pct = (x) => (x * 100 >= 99.95 ? '100' : (x * 100).toFixed(1).replace(/\.0$/, '')) + '%'

// The "i" on a pack. Hovering or focusing it shows a small card with that pack's odds; a tap toggles it.
// Nothing opens over the page: the card sits beside the icon and goes away when the pointer leaves.
export default function OddsTip({ tier, theme }) {
  const S = useGame() // the "at least one" odds count the Hype meter where it stands now
  const h = hot()
  const shares = legShares(theme)
  const id = useId()
  const [open, setOpen] = useState(false)
  const btn = useRef(null), tip = useRef(null)
  const { epic, leg } = S.pity
  const atLeast = useMemo(() => [[2, 'Rare+'], [3, 'Epic+'], [4, 'Legendary']].map(([k, label]) => [k, label, pct(atLeastOdds(tier, k, { epic, leg }))]), [tier, epic, leg])
  // Opened by a tap: any press elsewhere closes it (touch screens do not blur or "leave" a button reliably).
  useEffect(() => {
    if (!open) return
    const away = (e) => { if (!btn.current?.contains(e.target) && !tip.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  return (
    <span className="tipwrap">
      <button type="button" className="info" ref={btn} aria-label={`${tier.name} pack odds`} aria-describedby={id} aria-expanded={open}
        onClick={() => setOpen((o) => !o)} onBlur={() => setOpen(false)} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOpen(false) }}
        onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(false); e.currentTarget.blur() } }}>
        <span aria-hidden="true">i</span>
      </button>
      {/* an open card takes its own taps, so none reaches a buy button behind it */}
      <span className={'tip paper' + (open ? ' open' : '')} role="tooltip" id={id} ref={tip} onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(false)}>
        <b>{tier.name} odds</b>
        <span className="rows">
          {R.map((r) => <span key={r.id} data-r={r.id}><i />{r.name}<em>{r.w}%</em></span>)}
        </span>
        <b>At least one, this pack</b>
        <span className="rows">
          {atLeast.map(([k, label, p]) => (
            <span key={k} data-r={R[k].id}><i />{label}<em>{p}</em></span>
          ))}
        </span>
        <b>Hype meter</b>
        <span className="note">Every {PITY.leg}th card in a row without a Legendary is one. Every {PITY.epic}th without an Epic or better is an Epic or a Legendary. It counts cards, across all themes and packs, and the "at least one" odds above already include where it stands.</span>
        <b>If it is a {theme.name} Legendary</b>
        <span className="rows">
          {theme.cards.filter((c) => c.ri === 4).map((c) => <span key={c.key} data-r="legendary"><i />{c.n}<em>{pct(shares.get(c.key))}</em></span>)}
        </span>
        <span className="note">{h.theme === theme ? 'Today’s Hot Drop and your' : 'Your'} chase card move these shares. Rarity odds never change.</span>
      </span>
    </span>
  )
}
