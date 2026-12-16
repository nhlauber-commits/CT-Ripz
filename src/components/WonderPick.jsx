import { useEffect, useRef, useState } from 'react'
import { R } from '../data/game.js'
import { WONDER } from '../data/economy.js'
import { useGame, wonderCharges, untilWonderCharge, wonderStart, wonderTake } from '../state/game.js'
import { play } from '../audio/sound.js'
import { useTimers, useReduced, useMs, msVars } from './useStage.js'
import FlipCard from './FlipCard.jsx'
import CpuTag from './CpuTag.jsx'
import XpGain from './XpGain.jsx'

const clock = (ms) => {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// Wonder Pick. A CPU player's 5-card pack shows face up for WONDER.ms.peek (skippable), the cards turn down and
// shuffle (only for show), and the player turns one over. The card is decided at that moment (game.js wonderTake).
export default function WonderPick() {
  const S = useGame()
  const later = useTimers(), reduced = useReduced(), ms = useMs()
  const [, beat] = useState(0)
  useEffect(() => { const id = setInterval(() => beat((n) => n + 1), 1000); return () => clearInterval(id) }, [])
  const speed = S.settings.speed === 'fast' ? 0.5 : 1
  const [phase, setPhase] = useState('idle') // idle, peek, shuffle, pick, result
  const [pack, setPack] = useState(null)
  const [slots, setSlots] = useState([]) // the card behind each slot (only the peek and the result show them)
  const [ups, setUps] = useState([])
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
  const start = () => {
    const p = wonderStart()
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
    if (!r) return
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

  const say = {
    idle: n ? 'Use a charge to see a CPU player’s pack.' : 'No charge is ready. Come back when the timer runs out.',
    peek: `${pack?.handle}, a CPU player, opened a ${pack?.theme.name} pack. Look at the five cards. They turn over in 2 seconds.`,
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
        <p>A CPU player opens a 5-card pack. It shows for a moment, then shuffles face down. Pick one and it is yours, free.</p>
      </header>

      <div className="g-box g-meter">
        <span className="pips" aria-hidden="true">{Array.from({ length: WONDER.max }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>
        <p><b className="num">{n}</b> of {WONDER.max} ready{wait != null && <span aria-hidden="true">. Next in {clock(wait)}.</span>}</p>
        <p className="g-fine">One charge every {WONDER.every / 3600000} hours, up to {WONDER.max}, also while the game is closed.</p>
      </div>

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
        {phase === 'idle' && <button type="button" className="btn" disabled={!n} onClick={start}>{n ? 'Use a charge' : 'No charge ready'}</button>}
        {phase === 'peek' && <button type="button" className="btn sec" autoFocus onClick={skip}>Skip the preview</button>}
        {phase === 'result' && <button type="button" className="btn" onClick={again}>Done</button>}
      </div>
    </section>
  )
}
