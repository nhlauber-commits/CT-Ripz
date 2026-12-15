import { useEffect, useRef } from 'react'
import { R } from '../data/game.js'
import { fx } from '../art/helpers.js'
import {
  S,
  ui,
  calm,
  own,
  num,
  navList,
  revealing,
  revealNow,
  openPack,
  sellPackDupes,
  sellOne,
  stepCard,
  closeStage,
  IGNORE_KEYS_MS,
} from '../state/game.js'
import Coins from './Coins.jsx'
import Card from './Card.jsx'
import Pack from './Pack.jsx'
import { ROSETTE_SMALL } from '../vault/guilloche.js'

const BACK = { __html: `<svg class="guil" viewBox="-420 -420 840 840" aria-hidden="true">${ROSETTE_SMALL}</svg><span>CT</span>` }
// Touch screens have no Space bar, so the overlay talks about tapping there.
const touch = typeof matchMedia == 'function' && matchMedia('(pointer:coarse)').matches
// Rare (2) and better hint their rarity on the card back; Epic (3) and better get the full moment.
const HINT = 2,
  PEAK = 3

// A pack being opened: the sealed wrapper, then the cards flipping over, then the summary.
function packStage(st) {
  const { t, ti, tier, pulls, best, nw } = st
  const last = pulls.length - 1
  // The moment around an Epic or Legendary turned last: 'peaking' while it waits face down after
  // the others have turned, 'peaked' once it turns, 'settled' when the summary is up.
  let phase = ''
  if (st.flips && best >= PEAK) {
    const f = st.flips[last]
    if (st.done) phase = ' peaked settled'
    else if (f !== 'down') phase = ' peaked'
    else if (last == 0 || st.flips[last - 1] === 'up') phase = ' peaking'
  }
  const slotCls = 'slot n' + tier.n + phase
  const slot = st.flips ? (
    pulls.map((p, i) => (
      <div
        key={i}
        className={('flip ' + st.flips[i] + (i == last && best >= PEAK ? ' peak' : '')).trim()}
        data-r={p.c.ri >= HINT ? R[p.c.ri].id : undefined}
      >
        <Card c={p.c} />
        <div className="back" dangerouslySetInnerHTML={BACK}></div>
        {p.isNew ? (
          <span className="new">NEW</span>
        ) : (
          <span className="dupe-badge">{p.sold ? 'SOLD' : `DUPLICATE · +${R[p.c.ri].sell}`}</span>
        )}
      </div>
    ))
  ) : (
    <Pack t={t} ti={ti} />
  )
  if (!st.done) {
    return {
      slot,
      slotCls,
      result: (
        <>
          <b>
            Opening {t.name} {tier.name} pack…
          </b>
          <span>{touch ? 'Tap anywhere to reveal all at once' : 'Click anywhere or press Space to reveal all at once'}</span>
        </>
      ),
      actions: [{ cls: 'ghost', label: touch ? 'Reveal all now' : 'Reveal all now (Space)', fn: revealNow }],
    }
  }
  const unsold = pulls.filter((p) => !p.isNew && !p.sold && own(p.c) > 1)
  const dupeVal = unsold.reduce((sum, p) => sum + R[p.c.ri].sell, 0)
  const bestCard = pulls.find((p) => p.c.ri === best).c
  const s = (n) => (n == 1 ? '' : 's')
  const can = S.coins >= tier.cost,
    short = tier.cost - S.coins
  return {
    slot,
    slotCls,
    r: R[best].id,
    peak: best >= PEAK,
    result: (
      <>
        {best >= PEAK && <span className="seal">{R[best].name} pull</span>}
        <b>{bestCard.n}</b>
        <span className="best-label">{tier.n == 1 ? R[best].name : `${R[best].name} · best pull`}</span>
        <span>
          {unsold.length ? (
            <>
              {nw} new · {unsold.length} duplicate{s(unsold.length)} worth <Coins n={dupeVal} />
            </>
          ) : st.soldCount ? (
            <>
              {nw} new · Sold {st.soldCount} duplicate{s(st.soldCount)} for <Coins n={st.soldCoins} />
            </>
          ) : tier.n == 1 ? (
            'New to your binder!'
          ) : (
            `All ${nw} cards are new to your binder!`
          )}
        </span>
      </>
    ),
    actions: [
      {
        cls: 'primary',
        off: !can,
        fn: () => openPack(ti),
        label: can ? (
          <>
            Open another {tier.name} <Coins n={tier.cost} />
          </>
        ) : (
          <>
            Need <Coins n={short} /> more for {tier.name}
          </>
        ),
      },
      // only offered while there is something to sell; the summary line reports what was sold
      unsold.length && {
        cls: 'sell',
        fn: sellPackDupes,
        label: (
          <>
            Sell duplicates from this pack ({unsold.length}) +<Coins n={dupeVal} />
          </>
        ),
      },
      // the keyboard lands here, never on a button that spends or sells
      { cls: 'ghost', label: 'Done', fn: closeStage, home: true },
    ].filter(Boolean),
  }
}

// One owned card in detail, with Previous / Next through the list it was opened from.
function cardStage(st) {
  const c = st.c,
    n = own(c),
    r = R[c.ri]
  const list = navList(),
    idx = list.indexOf(c),
    tot = list.length
  return {
    r: r.id,
    slotCls: 'slot n1',
    slot: (
      <div key={c.key} className="flip up">
        <Card c={c} />
        <span className={n > 1 ? 'new' : 'dupe-badge'}>OWNED ×{n}</span>
      </div>
    ),
    result: (
      <>
        <b>
          {c.n} · {r.name}
        </b>
        <span>
          {c.t.g[c.k]} · {num(c)} · You own {n} {n == 1 ? 'copy' : 'copies'} · Duplicate sells for <Coins n={r.sell} />
          {idx >= 0 && tot > 0 ? ` · Card ${idx + 1} of ${tot}` : ''}
        </span>
      </>
    ),
    actions: [
      { cls: 'ghost', label: '← Previous', off: idx <= 0, fn: () => stepCard(-1) },
      {
        cls: 'primary',
        off: n < 2,
        fn: () => sellOne(c),
        label:
          n > 1 ? (
            <>
              Sell one duplicate · +<Coins n={r.sell} />
            </>
          ) : (
            'Only copy, nothing to sell'
          ),
      },
      { cls: 'ghost', label: 'Next →', off: idx < 0 || idx >= tot - 1, fn: () => stepCard(1) },
      { cls: 'ghost', label: 'Close', fn: closeStage, home: true },
    ],
  }
}

// True for a moment after the reveal ends, while a key or tap may still be meant for "reveal".
const settling = () => {
  const st = ui.stage
  return !!(st && st.doneAt && Date.now() - st.doneAt < IGNORE_KEYS_MS)
}

export default function OpeningOverlay() {
  const st = ui.stage
  const stage = useRef(null),
    actions = useRef(null)
  const focus = st ? st.focus : 0

  // Each new set of buttons puts the keyboard on a safe button: the one the player was using
  // (Previous / Next in the card detail), else Done / Close, never one that spends or sells.
  useEffect(() => {
    if (!focus) return
    const keep = actions.current.querySelectorAll('button')[ui.stage && ui.stage.focusIdx]
    const f =
      keep && !keep.disabled
        ? keep
        : actions.current.querySelector('button[data-home]') || actions.current.querySelector('button:not(:disabled)')
    if (f) f.focus()
  }, [focus])

  // While the stage is open it is a modal dialog: the page behind can't be reached with Tab or a
  // screen reader, and closing it puts the keyboard back where it was.
  const open = !!st
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement
    const behind = document.querySelectorAll('header, .wrap')
    behind.forEach((el) => (el.inert = true))
    return () => {
      behind.forEach((el) => (el.inert = false))
      if (opener && opener.isConnected && opener.focus) opener.focus()
    }
  }, [open])

  useEffect(() => {
    function key(e) {
      if (!ui.stage) return
      if (revealing() && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) {
        e.preventDefault()
        revealNow()
        return
      }
      if (settling() && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        return
      }
      if (ui.stage.kind == 'card' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        if (stepCard(e.key === 'ArrowLeft' ? -1 : 1)) e.preventDefault()
        return
      }
      if (e.key === 'Escape') closeStage()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  function click(e) {
    if (revealing()) {
      if (!e.target.closest || !e.target.closest('#actions button')) revealNow()
      return
    }
    if (e.target === stage.current) closeStage()
  }
  // The face-up card leans toward the pointer and its foil follows it.
  function move(e) {
    const f = e.target.closest && e.target.closest('.flip.up')
    if (!f || calm) return
    const b = f.getBoundingClientRect(),
      px = (e.clientX - b.left) / b.width,
      py = (e.clientY - b.top) / b.height
    f.classList.add('tilt')
    f.style.transform = `rotateY(${fx((px - 0.5) * 24)}deg) rotateX(${fx((0.5 - py) * 24)}deg)`
    f.style.setProperty('--mx', fx(px * 100) + '%')
    f.style.setProperty('--my', fx(py * 100) + '%')
  }
  function out(e) {
    const f = e.target.closest && e.target.closest('.flip.up')
    if (f && !f.contains(e.relatedTarget)) {
      f.classList.remove('tilt')
      f.style.transform = ''
    }
  }

  const v = !st ? null : st.kind == 'pack' ? packStage(st) : cardStage(st)
  return (
    <div
      className="stage"
      id="stage"
      ref={stage}
      hidden={!st}
      role="dialog"
      aria-modal="true"
      aria-labelledby="result"
      onClick={click}
      onPointerMove={move}
      onPointerOut={out}
    >
      <div className="stage-in">
        <div className={v ? v.slotCls || 'slot n' + st.tier.n : 'slot'} id="slot">
          {v && v.slot}
        </div>
        {/* a div, not the <p> of pack-rip.html, so the summary can hold block content */}
        <div className={v && v.peak ? 'result peak' : 'result'} id="result" aria-live="polite" data-r={v ? v.r : undefined}>
          {v && v.result}
        </div>
        <div className="actions" id="actions" ref={actions} hidden={!v}>
          {v &&
            v.actions.map((a, i) => (
              <button
                key={i}
                className={a.cls}
                type="button"
                disabled={!!a.off}
                data-home={a.home ? '' : undefined}
                onClick={(e) => {
                  // a second tap in the instant the reveal ends was meant for "reveal", not this
                  if (settling() && !a.home) return e.stopPropagation()
                  a.fn()
                }}
              >
                {a.label}
              </button>
            ))}
        </div>
      </div>
    </div>
  )
}
