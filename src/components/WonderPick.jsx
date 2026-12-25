import { useEffect, useRef, useState } from 'react'
import { R } from '../data/game.js'
import { WONDER } from '../data/economy.js'
import { useGame, own, wonderCharges, untilWonderCharge, wonderOffers, wonderOpen, wonderStart, wonderTake } from '../state/game.js'
import { play } from '../audio/sound.js'
import { useTimers, useReduced, useMs, msVars } from './useStage.js'
import Card from './Card.jsx'
import FlipCard from './FlipCard.jsx'
import CpuTag from './CpuTag.jsx'
import XpGain from './XpGain.jsx'

const clock = (ms) => {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// Wonder Pick. Three CPU packs are on show and the player chooses which one to play for. It shows face up for WONDER.ms.peek (skippable), the cards turn down and
// shuffle (only for show), and the player turns one over. The card is decided at that moment (game.js wonderTake).
// A deal left half way (a refresh) comes back at the pick: it is in the save, and nothing is charged twice.
export default function WonderPick() {
  const S = useGame()
  const later = useTimers(), reduced = useReduced(), ms = useMs()
  const [, beat] = useState(0)
  useEffect(() => { const id = setInterval(() => beat((n) => n + 1), 1000); return () => clearInterval(id) }, [])
  const speed = S.settings.speed === 'fast' ? 0.5 : 1
  const [left] = useState(wonderOpen) // a deal waiting from before a refresh
  const [phase, setPhase] = useState(left ? 'pick' : 'idle') // idle, peek, shuffle, pick, result
  const [pack, setPack] = useState(left)
  const [slots, setSlots] = useState(left ? left.cards : []) // the card behind each slot (only the peek and the result show them)
  const [ups, setUps] = useState(left ? left.cards.map(() => false) : [])
  const [pickAt, setPickAt] = useState(-1)
  const [res, setRes] = useState(null)
  const run = useRef(0) // a new game or a skip makes older timers do nothing
  const firstCard = useRef(null)

  const n = wonderCharges(), wait = untilWonderCharge()

  const startShuffle = (id) => {
    if (id !== run.current) return
    run.current++
    const now = run.current
    setUps((u) => u.map(() => false))
    if (reduced) { setPhase('pick'); return }
    play('flip')
    later(() => { if (now !== run.current) return; setPhase('shuffle'); play('tap') }, ms('flip'))
    later(() => { if (now !== run.current) return; setPhase('pick') }, ms('flip') + WONDER.ms.shuffle * speed)
  }
  const start = (i) => {
    const p = wonderStart(i)
    if (!p) return
    run.current++
    const id = run.current
    setPack(p); setSlots(p.cards); setRes(null); setPickAt(-1)
    setUps(p.cards.map(() => true))
    setPhase('peek')
    later(() => startShuffle(id), WONDER.ms.peek * (reduced ? 1 : speed))
  }
  const skip = () => startShuffle(run.current)

  useEffect(() => { if (phase === 'pick') firstCard.current?.focus() }, [phase])

  const take = (slot) => {
    if (phase !== 'pick') return
    const r = wonderTake(slot)
    if (!r) { again(); return } // already taken in another tab
    run.current++
    const id = run.current
    setRes(r); setSlots(r.slots); setPickAt(slot); setPhase('result')
    const flipUp = (i) => setUps((u) => u.map((x, k) => (k === i ? true : x)))
    flipUp(slot)
    play('sting' + r.c.ri)
    const others = r.slots.map((c, i) => i).filter((i) => i !== slot)
    others.forEach((i, k) => later(() => { if (id !== run.current) return; flipUp(i); play('flip') }, reduced ? 0 : ms('flip') + WONDER.ms.gap * speed * (k + 1)))
  }
  const again = () => { run.current++; setPhase('idle'); setPack(null); setRes(null) }

  const offers = phase === 'idle' ? wonderOffers() : []
  const say = {
    idle: n ? 'Choose a pack. It costs one charge, and you keep one of its five cards.' : 'No charge is ready. Come back when the timer runs out.',
    peek: `${pack?.handle}, a CPU player, opened a ${pack?.theme.name} pack. Look at the five cards. They turn over soon.`,
    shuffle: 'The cards are being shuffled.',
    pick: 'Pick a card. Each one is equally likely to be yours.',
    result: res ? `You got ${res.c.n}, ${R[res.c.ri].name}${res.isNew ? ', new to your binder' : ''}. The other four are revealed.` : '',
  }[phase]

  return (
    <section className={'game g-wonder sticker ph-' + phase} style={msVars(ms)} aria-labelledby="gw-h">
      <div className="g-bg" aria-hidden="true" />
      <div className="g-ht" aria-hidden="true" />
      <header className="g-head">
        <h3 id="gw-h" className="misreg">Wonder Pick</h3>
        <p>Choose a CPU player’s pack. Its five cards shuffle face down, you turn one over, and it is yours, free. Each card is equally likely.</p>
      </header>

      <div className="g-box g-meter">
        <span className="pips" aria-hidden="true">{Array.from({ length: WONDER.max }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>
        <p><b className="num">{n}</b> of {WONDER.max} ready{wait != null && <span aria-hidden="true">. Next in {clock(wait)}.</span>}</p>
        <p className="g-fine">One charge every {WONDER.every / 3600000} hours, up to {WONDER.max}, also while the game is closed.</p>
      </div>

      {phase === 'idle' && (
        <ul className="wp-offers" aria-label="Packs to choose from">
          {offers.map((o, i) => {
            const fresh = new Set(o.cards.filter((c) => !own(c)).map((c) => c.key)).size, best = Math.max(...o.cards.map((c) => c.ri))
            return (
              <li key={o.handle + i} style={{ '--ta': o.theme.a, '--tb': o.theme.b }}>
                <p className="wo-h"><CpuTag handle={o.handle} /></p>
                <h4>{o.theme.name}</h4>
                <div className="wo-cards" role="img" aria-label={o.cards.map((c) => `${c.n}, ${R[c.ri].name}${own(c) ? '' : ', new'}`).join('; ')}>{o.cards.map((c, k) => <span key={k} className={own(c) ? '' : 'new-one'}><Card c={c} /></span>)}</div>
                <p className="wo-f"><b className="num">{fresh}</b> of 5 new to you <span className="wo-best" data-r={R[best].id}>{R[best].name}</span></p>
                <button type="button" className="btn" disabled={!n} onClick={() => start(i)}>{n ? 'Play for this' : 'No charge ready'}<span className="vh">: {o.theme.name} pack</span></button>
              </li>
            )
          })}
        </ul>
      )}

      {phase !== 'idle' && pack && (
        <div className="g-stage">
          <p className="g-by"><CpuTag handle={pack.handle} /> opened a {pack.theme.name} pack</p>
          <div className={'wp-row' + (phase === 'shuffle' ? ' shuffling' : '')} data-pick={pickAt >= 0 ? pickAt : undefined} style={{ '--shuf': WONDER.ms.shuffle * speed + 'ms' }} role="group" aria-label="The five cards">
            {slots.map((c, i) => (
              <FlipCard key={i} ref={i === 0 ? firstCard : null} p={{ c, isNew: res && i === pickAt ? res.isNew : false }} n={i} up={ups[i]}
                hit={res && i === pickAt && c.ri === 3} label={phase === 'pick' ? `Pick card ${i + 1} of 5` : `Card ${i + 1} of 5, face down`}
                onTurn={phase === 'pick' ? () => take(i) : undefined} />
            ))}
          </div>
          {phase === 'peek' && (
            <div className="wp-timer" aria-hidden="true"><i style={{ animationDuration: WONDER.ms.peek * (reduced ? 1 : speed) + 'ms' }} /></div>
          )}
          {phase === 'result' && (
            <div className="g-result">
              <p className="g-big num">You got <span>{res.c.n}</span></p>
              <XpGain xp={res.xp} reduced={reduced} ms={ms} />
            </div>
          )}
        </div>
      )}

      <p role="status" className="g-say g-box">{say}</p>

      <div className="acts">
        {phase === 'peek' && <button type="button" className="btn sec" autoFocus onClick={skip}>Skip the preview</button>}
        {phase === 'result' && <button type="button" className="btn" onClick={again}>Done</button>}
      </div>
    </section>
  )
}
