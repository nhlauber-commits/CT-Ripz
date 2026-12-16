import { useEffect, useRef, useState } from 'react'
import { R } from '../data/game.js'
import { TIERS } from '../data/economy.js'
import { useGame, own, sellOne, shredCard, craftCard, shredValue, craftCost } from '../state/game.js'
import { play } from '../audio/sound.js'
import Card from './Card.jsx'
import Logo from './Logo.jsx'
import Burst from './Burst.jsx'
import Pack from './Pack.jsx'
import HypeMeters from './HypeMeters.jsx'

const fmt = (n) => n.toLocaleString('en-US')
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const SHAKE = 1300 // how long the pack shakes before it bursts open (halved at Fast reveal speed)
const PRESS = 1100 // the Forge stamp press, in ms, before the new card is dealt (halved at Fast reveal speed)
const STING = 260 // the rarity sting lands as the flip finishes

// The stage. Two uses: a freshly opened pack (cards arrive face down and are turned over),
// and a single owned card looked at up close, where one duplicate can be sold.
export default function OpeningOverlay({ stage, onAgain, onClose }) {
  const S = useGame()
  const ref = useRef(null)
  // Which cards are face up, tied to the pack they belong to, so a new pack never shows the last one's state.
  const [upS, setUpS] = useState({ id: null, list: [] })
  const up = upS.id === stage?.id ? upS.list : []
  const setUp = (f) => setUpS((s) => ({ id: stage.id, list: typeof f == 'function' ? f(s.id === stage.id ? s.list : []) : f }))
  const done = useRef(null)
  const [ripped, setRipped] = useState(true)
  const fast = S.settings.speed === 'fast'
  // A new pack shakes first, then bursts into its cards. Clicking the pack skips the wait.
  useEffect(() => {
    if (stage?.kind !== 'pull' || (still() && !stage.forge)) { setRipped(true); return }
    setRipped(false) // a forge always shows its press, as still sparks under reduced motion
    const wait = stage.forge ? PRESS : SHAKE
    const id = setTimeout(() => setRipped(true), fast ? wait / 2 : wait)
    return () => clearTimeout(id)
  }, [stage?.id])
  // The tear sound plays once per pack, as it bursts open.
  const torn = useRef(null)
  useEffect(() => {
    if (stage?.kind === 'pull' && ripped && torn.current !== stage.id) { torn.current = stage.id; play('tear') }
  }, [stage?.id, ripped])
  useEffect(() => {
    const d = ref.current
    if (stage && !d.open) { d.showModal(); d.querySelector('[data-focus]')?.focus() } // never open with focus on a selling button
    if (!stage && d.open) d.close()
  }, [stage])

  // Turning cards over: one flip sound, then the sting of the best card just turned.
  const turn = (list) => {
    const fresh = list.filter((i) => !up[i])
    if (!fresh.length) return
    const best = Math.max(...fresh.map((i) => stage.pulls[i].c.ri))
    play('flip')
    setTimeout(() => play('sting' + best), fast ? STING / 2 : STING)
    setUp((u) => { const n = [...u]; fresh.forEach((i) => { n[i] = true }); return n })
  }

  const gold = stage?.kind === 'pull' && ripped && stage.pulls.some((p, i) => up[i] && p.c.ri === 4)
  let body = null
  if (stage?.kind === 'pull') {
    const tier = stage.forge ? { name: 'Forged', n: 1, cost: 0 } : TIERS[stage.ti], { pulls, rs } = stage
    const all = pulls.every((_, i) => up[i]), best = Math.max(...rs)
    const fresh = pulls.filter((p) => p.isNew).length, dupes = tier.n - fresh, can = !stage.forge && S.coins >= tier.cost
    body = !ripped ? (
      <>
        <h2 id="rip-title" className="misreg">{stage.forge ? 'Forging' : tier.name + ' pack'}<small role="status">{stage.theme.name}. {stage.forge ? 'Pressing 5 into 1.' : 'Ripping it open.'}</small></h2>
        {stage.forge ? (
          <button type="button" className="press" autoFocus aria-label="Skip the forge animation" data-snd="none" onClick={() => setRipped(true)}>
            <span className="stamp" aria-hidden="true"><i /><b /></span>
            <span className="plate" aria-hidden="true" />
            <span className="sparks" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></span>
          </button>
        ) : (
          <button type="button" className="shaker" autoFocus aria-label="Open the pack now" onClick={() => setRipped(true)}>
            <Pack t={stage.theme} tier={tier} />
          </button>
        )}
      </>
    ) : (
      <>
        <h2 id="rip-title" className="misreg">{stage.forge ? 'Forged' : tier.name + ' pack'}<small>{stage.free ? 'Free. ' : ''}{stage.theme.name}. {all ? 'All cards turned.' : 'Turn each card over.'}</small></h2>
        {gold && <div className="flash" aria-hidden="true" />}
        <div className="pull dealt">
          {pulls.map((p, i) => (
            <button key={stage.id + ':' + i} type="button" className={'flip' + (p.c.ri === 4 ? ' legend' : '')} style={{ '--i': i }} aria-pressed={!!up[i]} autoFocus={i === 0}
              aria-label={up[i] ? `${p.c.n}, ${R[p.c.ri].name}${p.isNew ? ', new' : ''}` : 'Face-down card. Turn over'}
              onClick={() => turn([i])}>
              <span className="inner">
                <span className="face backface">
                  <Burst />
                  <span className="mark"><Logo /></span>
                </span>
                <span className="face front"><Card c={p.c} /></span>
              </span>
              {up[i] && p.c.ri === 4 && <span className="legtag" aria-hidden="true">Legendary!</span>}
              {up[i] && p.isNew && <span className="new">New</span>}
            </button>
          ))}
        </div>
        <p className="result" data-r={R[best].id} role="status">
          {all && (
            <>
              <b>{tier.n === 1 ? R[best].name : 'Best pull: ' + R[best].name}</b>
              {tier.n === 1
                ? pulls[0].c.n + (fresh ? ' is new to your binder.' : `: you now have ${own(pulls[0].c)}.`)
                : `${fresh} new, ${dupes} duplicate${dupes === 1 ? '' : 's'}.`}
            </>
          )}
        </p>
        {all && !stage.forge && <HypeMeters compact />}
        <div className="acts">
          {!all && <button type="button" className="btn" data-snd="none" onClick={() => { turn(pulls.map((_, i) => i)); done.current?.focus() }}>Reveal all</button>}
          {all && !stage.forge && <button type="button" className="btn" disabled={!can} onClick={onAgain}>{can ? `Open another ${tier.name} · ${tier.cost}` : 'Not enough coins for another'}</button>}
          <button type="button" className="btn sec" ref={done} onClick={() => ref.current.close()}>Done</button>
        </div>
      </>
    )
  } else if (stage?.kind === 'card') {
    const c = stage.c, r = R[c.ri], n = own(c), ink = S.ink || 0, cost = craftCost(c.ri), shred = shredValue(c.ri)
    // After a craft or a shred the buttons change, so focus moves to Close rather than falling off the page.
    const after = (f) => () => { f(); setTimeout(() => ref.current?.querySelector('[data-focus]')?.focus(), 0) }
    body = (
      <>
        <h2 id="rip-title" className="misreg">{c.n}<small>{c.t.name}, {c.t.g[c.k]}</small></h2>
        <div className="pull"><span className={'flip solo' + (c.ri === 4 && n ? ' legend up' : '') + (n ? '' : ' ghost')}><Card c={c} /></span></div>
        {n ? (
          <p className="result" data-r={r.id} role="status"><b>{r.name}</b>You own {n}. Each spare sells for {fmt(r.sell)} coins or shreds into {fmt(shred)} Ink. You have {fmt(ink)} Ink.</p>
        ) : (
          <p className="result" data-r={r.id} role="status"><b>{r.name}, not owned</b>Craft it for {fmt(cost)} Ink. You have {fmt(ink)} Ink{ink < cost ? `, so you need ${fmt(cost - ink)} more` : ''}.</p>
        )}
        <div className="acts">
          {n ? (
            <>
              <button type="button" className="btn" data-snd="coin" disabled={n < 2} onClick={() => sellOne(c)}>{n > 1 ? `Sell one · +${fmt(r.sell)} coins` : 'Only copy, nothing to sell'}</button>
              <button type="button" className="btn" data-snd="tear" disabled={n < 2} onClick={() => shredCard(c, 1)}>{n > 1 ? `Shred one · +${fmt(shred)} Ink` : 'Only copy, nothing to shred'}</button>
            </>
          ) : (
            <button type="button" className="btn" data-snd={'sting' + c.ri} disabled={ink < cost} onClick={after(() => craftCard(c))}>{ink >= cost ? `Craft · ${fmt(cost)} Ink` : `Need ${fmt(cost - ink)} more Ink to craft`}</button>
          )}
          <button type="button" className="btn sec" data-focus onClick={() => ref.current.close()}>Close</button>
        </div>
      </>
    )
  }

  return (
    <dialog className="rip" ref={ref} aria-labelledby="rip-title" onClose={onClose}>
      {stage && (
        <div className="stage">
          <div className={'rays' + (gold ? ' gold' : '')} aria-hidden="true" />
          <div className="ht" aria-hidden="true" />
          {body}
        </div>
      )}
    </dialog>
  )
}
