import { useEffect, useRef, useState } from 'react'
import { R } from '../data/game.js'
import { useGame, found, sellPackDupes, shredPackDupes, packPays, starCheck, starCard, starsOf } from '../state/game.js'
import { bestFirst, pullTotals } from '../state/opening.js'
import { useTimers } from './useStage.js'
import Card from './Card.jsx'
import HypeMeters from './HypeMeters.jsx'
import XpGain from './XpGain.jsx'

const fmt = (n) => n.toLocaleString('en-US')
const SHOW = 20 // cards pictured in an Open x10 summary; the rest are in the rarity counts

// The pull summary after every pack (and after Open x10): the cards best first with New stamps, the
// theme's collection bar ticking up, the Hype meters, one-tap sell or shred of this pack's duplicates,
// the XP gained and any level-up, then "Open another" and "Done".
export default function PullSummary({ theme, title, pulls, forge, xp, fx, ms, reduced, again, onAgain, onClose }) {
  const S = useGame()
  const later = useTimers()
  const [tot] = useState(() => pullTotals(pulls)) // worked out once, on the first render
  const [list] = useState(() => bestFirst(pulls))
  const after = found(theme), total = theme.cards.length
  const [before] = useState(() => after - pulls.filter((p) => p.isNew).length)
  const [shown, setShown] = useState(reduced ? after : before) // the ticking count and bar
  const [res, setRes] = useState(null) // what a sell or shred paid
  const lead = useRef(null), top = useRef(null)
  const pay = packPays(pulls) // now, less any copies kept for stars
  const starry = forge ? [] : [...new Map(pulls.map((p) => [p.c.key, p.c])).values()].filter((c) => starCheck(S, c.key).ok)
  const [starred, setStarred] = useState(0)
  const starUp = () => { let n = 0; starry.forEach((c) => { if (starCard(c).ok) n++ }); setStarred((k) => k + n); later(() => lead.current?.focus({ preventScroll: true }), 0) }
  // Focus goes to the main button at the bottom; the page still starts at the cards.
  useEffect(() => { const d = top.current?.closest('dialog'); if (d) d.scrollTop = 0 }, [])

  useEffect(() => {
    if (reduced || after === before) return
    const steps = Math.min(20, after - before)
    for (let k = 1; k <= steps; k++) later(() => setShown(Math.round(before + ((after - before) * k) / steps)), ms('flip') * 0.6 + (ms('tick') * k) / steps)
  }, [])

  const cash = (f, kind) => {
    const r = f(pulls)
    setRes(r.ok ? { kind, count: r.count, coins: r.coins, ink: r.ink } : { kind: 'none' })
    later(() => lead.current?.focus({ preventScroll: true }), 0) // the buttons go, so focus moves on rather than falling off the page
  }
  const more = pulls.length > SHOW ? pulls.length - SHOW : 0

  return (
    <div className="sum" ref={top}>
      <h2 id="rip-title" className="misreg">The haul<small>{title}</small></h2>
      <ul className="sum-tot" aria-label="Totals">
        <li><b className="num">{tot.cards}</b> card{tot.cards === 1 ? '' : 's'}</li>
        <li className="fresh"><b className="num">{tot.fresh}</b> new</li>
        <li><b className="num">{tot.dupes}</b> dupe{tot.dupes === 1 ? '' : 's'}</li>
        {R.map((r, ri) => tot.byRarity[ri] > 0 && ri >= 2 && <li key={r.id} className="rr" data-r={r.id}><b className="num">{tot.byRarity[ri]}</b> {r.name}</li>)}
      </ul>
      <ol className={'sum-cards' + (pulls.length > 5 ? ' tight' : '')} aria-label="Cards, best first">
        {list.slice(0, SHOW).map((p, k) => (
          <li key={k} style={{ '--i': k }} className={p.c.ri === 4 ? 'leg' : ''}>
            <Card c={p.c} stars={starsOf(S, p.c.key)} />
            {p.isNew && (p.c.ri === 4 ? <span className="stamp-new">New to the binder</span> : <span className="new">New</span>)}
            {!p.isNew && <span className="vh">(duplicate)</span>}
          </li>
        ))}
        {more > 0 && <li className="sum-more"><b className="num">+{more}</b> more</li>}
      </ol>
      <div className="sum-col" style={{ '--ta': theme.a, '--tb': theme.b }}>
        <span className="sum-col-name">{theme.name}</span>
        <span className="sum-col-bar" aria-hidden="true"><i style={{ transform: `scaleX(${shown / total})` }} /></span>
        <span className="sum-col-num num">{shown}<i>/{total}</i></span>
        <span className="vh">{after} of {total} collected</span>
      </div>
      {!forge && <HypeMeters compact />}
      {xp && <XpGain xp={xp} fx={fx} reduced={reduced} ms={ms} />}
      {starry.length > 0 && (
        <div className="acts sum-star"><button type="button" className="btn" data-snd="sting2" onClick={starUp}>★ Add {starry.length === 1 ? `a star to ${starry[0].n}` : `${starry.length} stars`}</button></div>
      )}
      {!forge && tot.dupes > 0 && !res && pay.count === 0 && <p className="sum-kept">{S.settings.keep ? 'These duplicates are kept for stars.' : 'No spare copies left from this pack.'}</p>}
      {!forge && pay.count > 0 && !res && (
        <div className="acts sum-dupes">
          <button type="button" className="btn coin" data-snd="coin" onClick={() => cash(sellPackDupes, 'sell')}>Sell dupes +{fmt(pay.coins)}</button>
          <button type="button" className="btn ink" data-snd="tear" onClick={() => cash(shredPackDupes, 'shred')}>Shred dupes +{fmt(pay.ink)} Ink</button>
        </div>
      )}
      <p className="sum-res" role="status">
        {starred > 0 && `Added ${starred} star${starred === 1 ? '' : 's'}. `}{res && (res.kind === 'none' ? 'Nothing left to sell.' : res.kind === 'sell'
          ? `Sold ${res.count} dupe${res.count === 1 ? '' : 's'} for ${fmt(res.coins)} coins.`
          : `Shredded ${res.count} dupe${res.count === 1 ? '' : 's'} into ${fmt(res.ink)} Ink.`)}
      </p>
      <div className="acts sum-go">
        {!forge && <button type="button" className="btn" ref={again.can ? lead : null} autoFocus={again.can} disabled={!again.can} onClick={onAgain}>{again.can ? again.label : 'Not enough coins for another'}</button>}
        <button type="button" className="btn sec" ref={again.can && !forge ? null : lead} autoFocus={!again.can || forge} onClick={onClose}>Done</button>
      </div>
    </div>
  )
}
