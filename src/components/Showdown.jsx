import { useEffect, useRef, useState } from 'react'
import { R, T } from '../data/game.js'
import { SHOW, COMBOS, BOOSTS, POINTS } from '../data/economy.js'
import { useGame, found, showStart, showPlay, showSwap, showBoost, showQuit, showPaid, showTarget, scorePlay, cardOf, roundsOf, starsOf } from '../state/game.js'
import { ownedCount } from '../state/showdown.js'
import { rewardText } from '../state/progress.js'
import { play } from '../audio/sound.js'
import Card from './Card.jsx'

const fmt = (n) => n.toLocaleString('en-US')
const BOOST = Object.fromEntries(BOOSTS.map((b) => [b.id, b]))
const SORTS = {
  theme: ['Theme', (a, b) => T.indexOf(a.t) - T.indexOf(b.t) || a.k - b.k || b.ri - a.ri],
  rarity: ['Rarity', (a, b) => b.ri - a.ri || T.indexOf(a.t) - T.indexOf(b.t)],
}

// Showdown: play hands of the player's own cards to beat a rising target. Themes work like suits and rarities like
// ranks. The rules and every number are in showdown.js; the preview here is the same function that scores the play.
export default function Showdown() {
  const S = useGame(), run = S.show.run, on = !!run && !run.over
  const [sel, setSel] = useState([])
  const [sort, setSort] = useState('theme')
  const [cap, setCap] = useState(() => S.show.cap || T.reduce((a, t) => (found(t) > found(a) ? t : a), T[0]).id)
  const [last, setLast] = useState(null) // the play just made: { n, res, cleared, over, paid, r }
  const [quit, setQuit] = useState(false)
  const [note, setNote] = useState('')
  const spot = useRef(null) // where focus goes when the buttons under it are replaced
  const n = useRef(0)
  const paid = showPaid(), owned = ownedCount(S)

  const hand = on ? run.hand.map(cardOf).sort(SORTS[sort][1]) : []
  const picks = sel.filter((k) => on && run.hand.includes(k))
  const look = on && !run.offer ? scorePlay(S, run, picks) : null
  const goal = on || run ? showTarget(run.r) : 0
  const move = () => setTimeout(() => spot.current?.focus({ preventScroll: true }), 0)
  // Bring the whole board on screen when a run starts, so the hand is never hidden under the play bar.
  const show = () => setTimeout(() => spot.current?.closest('.game')?.scrollIntoView({ block: 'start' }), 0)
  useEffect(() => { setQuit(false) }, [run?.r, run?.plays, on])

  const toggle = (k) => {
    const live = (s) => s.filter((x) => run.hand.includes(x)) // read from the newest state, so quick taps never undo each other
    setNote(!picks.includes(k) && picks.length >= SHOW.max ? `${SHOW.max} cards at most. Put one back first.` : '')
    setSel((s) => (s.includes(k) ? live(s).filter((x) => x !== k) : live(s).length < SHOW.max ? [...live(s), k] : s))
  }
  const start = () => { const r = showStart(cap); if (!r.ok) return; setSel([]); setLast(null); setNote(''); play('sting2'); move(); show() }
  const swap = () => { const r = showSwap(picks); if (!r.ok) return; setNote(`Swapped ${picks.length}.`); setSel([]); play('flip'); move() }
  const go = () => {
    const r0 = run.r, r = showPlay(picks)
    if (!r.ok) return
    n.current++
    setLast({ n: n.current, r: r0, score: run.score, ...r }); setSel([]); setNote('')
    play(r.cleared ? (r.paid.length ? 'coin' : 'sting3') : r.over ? 'tap' : 'sting1'); move()
  }
  const keep = (id) => { if (!showBoost(id).ok) return; setLast(null); setNote(`${BOOST[id].name} is yours.`); play('sting2'); move() }
  const end = () => { showQuit(); setLast(null); setQuit(false); move() }

  const say = last
    ? `${last.res.combo.name}. ${fmt(last.res.points)} points times ${last.res.mult} is ${fmt(last.res.total)}. ${last.cleared ? `Round ${last.r} cleared.${last.paid.map((p) => ` ${rewardText(p.reward)} added.`).join('')}` : last.over ? 'Not enough. The run is over.' : `${fmt(Math.max(0, goal - run.score))} to go.`}`
    : note

  return (
    <section className={'game g-show sticker' + (on ? ' live' : '')} aria-labelledby="gs-h">
      <div className="g-bg" aria-hidden="true" />
      <div className="g-ht" aria-hidden="true" />
      <header className="g-head">
        <h3 id="gs-h" className="misreg">Showdown</h3>
        {!on && <p>Play your own cards for score. Themes are suits, rarities are ranks, stars hit harder. It is free, and you never lose a card.</p>}
      </header>

      {last && (
        <div className={'sd-slam' + (last.cleared ? ' clear' : last.over ? ' out' : '')} key={last.n} aria-hidden="true">
          <span className="sd-combo">{last.res.combo.name}</span>
          <span className="sd-sum num"><b>{fmt(last.res.points)}</b><i>×</i><b className="m">{last.res.mult}</b><i>=</i><b className="t">{fmt(last.res.total)}</b></span>
          {last.cleared && <span className="sd-clear">Round {last.r} cleared!</span>}
          {last.paid.map((p) => <span key={p.r} className="sd-paid">+ {rewardText(p.reward)}</span>)}
        </div>
      )}

      {on && (
        <div className="g-box sd-top">
          <p className="sd-round" ref={spot} tabIndex={-1}>Round <b className="num">{run.r}</b></p>
          <p className="sd-score"><b className="num">{fmt(run.score)}</b> of <b className="num">{fmt(goal)}</b></p>
          <span className="sd-bar" aria-hidden="true"><i style={{ transform: `scaleX(${Math.min(1, run.score / goal)})` }} />{look && look.total > 0 && <u style={{ left: Math.min(100, (run.score / goal) * 100) + '%', width: Math.min(100 - Math.min(100, (run.score / goal) * 100), (look.total / goal) * 100) + '%' }} />}</span>
          {!run.offer && <p className="sd-left"><b className="num">{run.plays}</b> play{run.plays === 1 ? '' : 's'} left · <b className="num">{run.swaps}</b> swap{run.swaps === 1 ? '' : 's'} left</p>}
          {run.boosts.length > 0 && <ul className="sd-boosts" aria-label="Your boosts">{run.boosts.map((id) => <li key={id} className={look?.notes.includes(id) ? 'hit' : ''}><b>{BOOST[id].name}</b><span>{BOOST[id].text}</span></li>)}</ul>}
        </div>
      )}

      {on && run.offer && (
        <div className="g-box sd-offer">
          <h4>Keep one boost for the rest of the run</h4>
          <ul>{run.offer.map((id) => <li key={id}><button type="button" data-snd="none" onClick={() => keep(id)}><b>{BOOST[id].name}</b><span>{BOOST[id].text}</span></button></li>)}</ul>
          <p className="g-fine">Next target: {fmt(showTarget(run.r + 1))}.</p>
        </div>
      )}

      {on && !run.offer && (
        <>
          <div className="sd-sort"><span id="sd-s">Sort by</span>
            <div className="filters" role="group" aria-labelledby="sd-s">{Object.entries(SORTS).map(([id, [name]]) => <button key={id} type="button" aria-pressed={sort === id} onClick={() => setSort(id)}>{name}</button>)}</div>
          </div>
          <ul className="sd-hand" aria-label="Your hand">
            {hand.map((c) => {
              const st = starsOf(S, c.key), pts = Math.round(SHOW.points[c.ri] * (1 + SHOW.star * st)), up = picks.includes(c.key)
              return (
                <li key={c.key}>
                  <button type="button" data-snd="tap" aria-pressed={up} style={{ '--ta': c.t.a, '--tb': c.t.b }} aria-label={`${c.n}, ${R[c.ri].name}, ${c.t.name}, ${c.t.g[c.k]}, ${pts} points${st ? `, ${st} stars` : ''}`} onClick={() => toggle(c.key)}>
                    <span className="sd-face"><Card c={c} stars={st} /><span className="sd-pts num">{pts}</span></span>
                    <span className="sd-suit"><b>{c.t.name}</b><small>{c.t.g[c.k]}</small></span>
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="sd-dock">
            <p className={'sd-look' + (look.total && run.score + look.total >= goal ? ' wins' : '')}>
              {picks.length
                ? <><b>{look.combo.name}</b><span className="num">{fmt(look.points)} × {look.mult} = {fmt(look.total)}</span><small>{run.score + look.total >= goal ? 'Clears the round' : look.links ? `includes +${look.links} from links` : `${fmt(goal - run.score - look.total)} short`}</small></>
                : <><b>Pick 1 to {SHOW.max} cards</b><small>The score shows here before you play.</small></>}
            </p>
            <div className="acts">
              <button type="button" className="btn hot" data-snd="none" disabled={!picks.length} onClick={go}>Play{picks.length ? ' ' + picks.length : ''}</button>
              <button type="button" className="btn sec" data-snd="none" disabled={!picks.length || !run.swaps || !run.draw.length} onClick={swap}>Swap{picks.length ? ' ' + picks.length : ''}</button>
            </div>
          </div>
        </>
      )}

      {run?.over && (
        <div className="g-box sd-end">
          <p className="banner" aria-hidden="true">{roundsOf(run) ? `${roundsOf(run)} cleared` : 'So close'}</p>
          <p><b>You cleared {roundsOf(run)} round{roundsOf(run) === 1 ? '' : 's'}.</b> Round {run.r} needed {fmt(goal)} and you had {fmt(run.score)}. Best play this run: {fmt(run.top)}.</p>
        </div>
      )}

      {!on && (
        <div className="g-box sd-setup">
          <div className="sd-rec">
            <p><b className="num">{S.show.best}</b>best round</p>
            <p><b className="num">{fmt(S.show.top)}</b>best play</p>
            <p><b className="num">+{(S.league.round || 0) * POINTS.round}</b>league points this week</p>
          </div>
          {owned < SHOW.need
            ? <p ref={spot} tabIndex={-1}><b>You need {SHOW.need} different cards to build a deck.</b> You have {owned}. A few packs will do it.</p>
            : (
              <>
                <h4 ref={spot} tabIndex={-1}>Pick a captain theme</h4>
                <p className="g-fine">Your deck is {SHOW.deck} of your own cards. Up to {SHOW.captain} come from the captain, so its combos turn up most.</p>
                <div className="sd-caps" role="group" aria-label="Captain theme">
                  {T.map((t) => <button key={t.id} type="button" aria-pressed={cap === t.id} style={{ '--ta': t.a, '--tb': t.b }} onClick={() => setCap(t.id)}>{t.name}<small>{found(t)} cards</small></button>)}
                </div>
                <div className="acts"><button type="button" className="btn hot" data-snd="none" onClick={start}>{run?.over ? 'Run it back' : 'Deal me in'}</button></div>
              </>
            )}
          <h4>Today’s ladder</h4>
          <ol className="sd-ladder">{SHOW.ladder.map((x, i) => <li key={x.r} className={i < paid ? 'got' : ''}><b>Round {x.r}</b><span>{i < paid ? 'Paid' : rewardText(x.reward)}</span></li>)}</ol>
        </div>
      )}

      <p role="status" className="g-say g-box">{say}</p>

      <details className="g-box sd-help" >
        <summary>Combos and scoring</summary>
        <p>A play scores its points times its multiplier. Only the best combo counts. Every extra card from the same category (such as two from Farm) links for +{SHOW.link}. Each star adds {SHOW.star * 100}% to a card’s points.</p>
        <ul>{COMBOS.map((c) => <li key={c.id} className={look?.total && look.combo.id === c.id ? 'now' : ''}><b>{c.name}</b><span>{c.text}</span><i className="num">×{c.mult}</i></li>)}</ul>
        <p>Points: {R.map((r, i) => `${r.name} ${SHOW.points[i]}`).join(', ')}.</p>
      </details>

      {on && (quit
        ? <div className="acts sd-quit"><button type="button" className="btn hot" onClick={end}>End this run</button><button type="button" className="btn sec" autoFocus onClick={() => setQuit(false)}>Keep playing</button></div>
        : <div className="acts sd-quit"><button type="button" className="btn sec" onClick={() => setQuit(true)}>Quit run</button></div>)}
    </section>
  )
}
