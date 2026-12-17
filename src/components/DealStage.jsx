import { useEffect, useRef, useState } from 'react'
import { R } from '../data/game.js'
import { dealOrder, rimSteps } from '../state/opening.js'
import { play } from '../audio/sound.js'
import { buzz } from '../audio/haptics.js'
import { useTimers } from './useStage.js'
import FlipCard from './FlipCard.jsx'
import Walkout from './Walkout.jsx'

const RIM_FX = { 2: ['--rare', '--cyan', '--white'], 3: ['--epic', '--violet', '--pink', '--white'] }

// Deal and turn: cards arrive face down (a guaranteed card last), each flips on tap or key press.
// Before a Rare or better flips its rim steps up one rarity at a time with a shiver. Epic gets its
// moment (rim and foil sweep, sting3); a Legendary gets the walkout, then lands face up in the row.
// Under reduced motion every card fades in face up at once, with plaques and stamps still shown.
export default function DealStage({ heading, pulls, tier, theme, ms, reduced, haptics, fx, auto, say, onDone }) {
  const later = useTimers()
  const n = pulls.length
  const order = useRef(dealOrder(pulls.map((p) => p.c.ri), tier)).current
  const [up, setUp] = useState(() => pulls.map(() => reduced))
  const [rim, setRim] = useState({})
  const [step, setStep] = useState({})
  const [hit, setHit] = useState({})
  const [walk, setWalk] = useState([]) // Legendaries waiting for (or in) their walkout, by pack index
  const busy = useRef(new Set())
  const els = useRef([])
  const next = useRef(null)

  const at = (i) => { // where card i sits in the window, 0 to 1, for the flecks (the canvas covers the window)
    const el = els.current[i]
    if (!el) return {}
    const a = el.getBoundingClientRect()
    return { x: (a.left + a.width / 2) / window.innerWidth, y: (a.top + a.height / 2) / window.innerHeight }
  }
  const landed = (list) => { // flip done: the best card's sting, a buzz, and the Rare or Epic moment
    const best = Math.max(...list.map((i) => pulls[i].c.ri))
    play('sting' + best)
    buzz(best, haptics)
    list.forEach((i) => {
      const ri = pulls[i].c.ri
      if (ri === 3) setHit((h) => ({ ...h, [i]: true }))
      if (RIM_FX[ri]) fx.current?.({ ...at(i), n: ri === 3 ? 46 : 18, colors: RIM_FX[ri], power: ri === 3 ? 0.9 : 0.6 })
    })
  }
  const show = (list) => { // turn these (never Legendaries: they walk out first)
    if (!list.length) return
    setUp((u) => { const x = [...u]; list.forEach((i) => { x[i] = true }); return x })
    play('flip')
    later(() => landed(list), ms('sting'))
  }
  const reveal = (i) => {
    if (pulls[i].c.ri === 4) { say(`Legendary! ${pulls[i].c.n}`); setWalk((w) => [...w, i]) }
    else show([i])
  }
  const turn = (i) => {
    if (up[i] || busy.current.has(i)) return
    busy.current.add(i)
    const steps = rimSteps(pulls[i].c.ri)
    steps.forEach((r, k) => later(() => { setRim((m) => ({ ...m, [i]: r })); setStep((m) => ({ ...m, [i]: k + 1 })); play('tap') }, k * ms('rim')))
    later(() => reveal(i), steps.length * ms('rim'))
  }
  const all = () => {
    const left = order.filter((i) => !up[i] && !busy.current.has(i))
    left.forEach((i) => busy.current.add(i))
    show(left.filter((i) => pulls[i].c.ri !== 4))
    const legs = left.filter((i) => pulls[i].c.ri === 4)
    if (legs.length) { say(`Legendary! ${legs.map((i) => pulls[i].c.n).join(', ')}`); setWalk((w) => [...w, ...legs]) }
  }
  const walked = () => {
    const i = walk[0]
    const last = walk.length === 1 && up.every((u, k) => u || k === i) // nothing left: "See the haul" takes focus instead
    setUp((u) => { const x = [...u]; x[i] = true; return x })
    setWalk((w) => w.slice(1))
    if (!last) later(() => els.current[i]?.focus(), 0)
  }

  useEffect(() => {
    if (reduced) { landed(pulls.map((_, i) => i)); return } // still: one sting and buzz for the best card
    if (auto) later(() => turn(0), ms('deal') + ms('flip') * 0.6) // after the reel: the landed card turns by itself
  }, [])

  const done = up.every(Boolean) && !walk.length
  useEffect(() => { if (done) { say(`All ${n === 1 ? 'turned' : n + ' cards turned'}. Best: ${R[Math.max(...pulls.map((p) => p.c.ri))].name}.`); next.current?.focus() } }, [done])

  return (
    <>
      <h2 id="rip-title" className="misreg">{heading}<small>{theme.name}. {done ? 'All turned.' : n === 1 ? 'Turn it over.' : 'Turn each card over.'}</small></h2>
      <div className={'pull' + (reduced ? '' : ' dealt') + (n > 5 ? ' many' : '') + (n === 1 ? ' one' : '')}>
        {order.map((i, k) => (
          <FlipCard key={i} ref={(el) => { els.current[i] = el }} p={pulls[i]} n={k} up={up[i]} rim={rim[i]} step={step[i]} hit={hit[i]} fade={reduced}
            autoFocus={!reduced && k === 0} onTurn={() => turn(i)} />
        ))}
      </div>
      <div className="acts">
        {done
          ? <button type="button" className="btn" ref={next} onClick={onDone}>See the haul</button>
          : <>
              <button type="button" className="btn" data-snd="none" onClick={all}>Reveal all</button>
              <button type="button" className="btn sec" onClick={onDone}>Skip</button>
            </>}
      </div>
      {walk.length > 0 && <Walkout key={walk[0]} p={pulls[walk[0]]} theme={theme} ms={ms} haptics={haptics} fx={fx} onEnd={walked} />}
    </>
  )
}
