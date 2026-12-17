import { useRef } from 'react'
import { R } from '../data/game.js'
import { useGame, own, sellOne, shredCard, craftCard, shredValue, craftCost } from '../state/game.js'
import Card from './Card.jsx'
import { useTimers } from './useStage.js'

const fmt = (n) => n.toLocaleString('en-US')

// One owned (or missing) card up close: sell or shred one spare, or craft it with Ink.
export default function CardView({ c, close }) {
  const S = useGame()
  const later = useTimers()
  const shut = useRef(null)
  const r = R[c.ri], n = own(c), ink = S.ink || 0, cost = craftCost(c.ri), shred = shredValue(c.ri)
  // When an action changes or disables the buttons, focus moves to Close rather than falling off the page.
  const toClose = () => later(() => shut.current?.focus(), 0)
  const after = (f) => () => { f(); toClose() }
  const spare = (f) => () => { const last = n === 2; f(); if (last) toClose() } // the button disables on the last spare
  return (
    <>
      <h2 id="rip-title" className="misreg">{c.n}<small>{c.t.name}, {c.t.g[c.k]}</small></h2>
      <div className="pull"><span className={'flip solo' + (c.ri === 4 && n ? ' legend up' : '') + (n ? '' : ' ghost')} data-r={r.id}><Card c={c} /></span></div>
      {n ? (
        <p className="result" data-r={r.id} role="status"><b>{r.name}</b>You own {n}. Each spare sells for {fmt(r.sell)} coins or shreds into {fmt(shred)} Ink. You have {fmt(ink)} Ink.</p>
      ) : (
        <p className="result" data-r={r.id} role="status"><b>{r.name}, not owned</b>Craft it for {fmt(cost)} Ink. You have {fmt(ink)} Ink{ink < cost ? `, so you need ${fmt(cost - ink)} more` : ''}.</p>
      )}
      <div className="acts">
        {n ? (
          <>
            <button type="button" className="btn" data-snd="coin" disabled={n < 2} onClick={spare(() => sellOne(c))}>{n > 1 ? `Sell one · +${fmt(r.sell)} coins` : 'Only copy, nothing to sell'}</button>
            <button type="button" className="btn" data-snd="tear" disabled={n < 2} onClick={spare(() => shredCard(c, 1))}>{n > 1 ? `Shred one · +${fmt(shred)} Ink` : 'Only copy, nothing to shred'}</button>
          </>
        ) : (
          <button type="button" className="btn" data-snd={'sting' + c.ri} disabled={ink < cost} onClick={after(() => craftCard(c))}>{ink >= cost ? `Craft · ${fmt(cost)} Ink` : `Need ${fmt(cost - ink)} more Ink to craft`}</button>
        )}
        <button type="button" className="btn sec" ref={shut} data-focus onClick={close}>Close</button>
      </div>
    </>
  )
}
