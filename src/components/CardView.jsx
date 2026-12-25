import { useRef } from 'react'
import { R } from '../data/game.js'
import { useGame, own, sellOne, shredCard, craftCard, shredValue, craftCost, starsOf, starCheck, starCard, setChase } from '../state/game.js'
import Card from './Card.jsx'
import Stars from './Stars.jsx'
import { STARS, SHOW, SCORE } from '../data/economy.js'
import { useTimers } from './useStage.js'

const fmt = (n) => n.toLocaleString('en-US')

// One owned (or missing) card up close: sell or shred one spare, or craft it with Ink.
export default function CardView({ c, close }) {
  const S = useGame()
  const later = useTimers()
  const shut = useRef(null)
  const r = R[c.ri], n = own(c), ink = S.ink || 0, cost = craftCost(c.ri), shred = shredValue(c.ri)
  const st = starsOf(S, c.key), up = starCheck(S, c.key), chasing = S.chase?.key === c.key
  // When an action changes or disables the buttons, focus moves to Close rather than falling off the page.
  const toClose = () => later(() => shut.current?.focus(), 0)
  const after = (f) => () => { f(); toClose() }
  const spare = (f) => () => { const last = n === 2; f(); if (last) toClose() } // the button disables on the last spare
  return (
    <>
      <h2 id="rip-title" className="misreg">{c.n}<small>{c.t.name}, {c.t.g[c.k]}</small></h2>
      <div className="pull"><span className={'flip solo' + (c.ri === 4 && n ? ' legend up' : '') + (n ? '' : ' ghost')} data-r={r.id}><Card c={c} stars={st} /></span></div>
      {n ? (
        <p className="result" data-r={r.id} role="status"><b>{r.name}</b>You own {n}. Each spare sells for {fmt(r.sell)} coins or shreds into {fmt(shred)} Ink. You have {fmt(ink)} Ink.</p>
      ) : (
        <p className="result" data-r={r.id} role="status"><b>{r.name}, not owned</b>Craft it for {fmt(cost)} Ink. You have {fmt(ink)} Ink{ink < cost ? `, so you need ${fmt(cost - ink)} more` : ''}.</p>
      )}
      {n > 0 && (
        <div className="cv-stars">
          <Stars n={st} />
          <p>{st >= STARS.max ? 'Fully starred.' : <>Next star: {up.cost.copies} spare{up.cost.copies === 1 ? '' : 's'} and {fmt(up.cost.ink)} Ink. It adds {SCORE[c.ri]} to your score and +{SHOW.star * 100}% in Showdown.</>}</p>
          {st < STARS.max && <button type="button" className="btn" data-snd={'sting' + Math.min(3, st + 1)} disabled={!up.ok} onClick={() => { starCard(c); toClose() }}>{up.ok ? `Add star ${st + 1}` : up.why === 'copies' ? `Need ${up.cost.copies - (n - 1)} more spare${up.cost.copies - (n - 1) === 1 ? '' : 's'}` : `Need ${fmt(up.cost.ink - ink)} more Ink`}</button>}
        </div>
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
        {c.ri === 4 && <button type="button" className="btn sec" aria-pressed={chasing} onClick={() => setChase(chasing ? null : c.key)}>{chasing ? 'Stop chasing' : 'Make it my chase card'}</button>}
        <button type="button" className="btn sec" ref={shut} data-focus onClick={close}>Close</button>
      </div>
    </>
  )
}
