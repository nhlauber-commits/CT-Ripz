import { useEffect, useRef, useState } from 'react'
import { R, T } from '../data/game.js'
import { TIERS, BATTLE_BONUS, BATTLE } from '../data/economy.js'
import { useGame, unlocked, battleStart, battleSettle } from '../state/game.js'
import { runningTotals } from '../state/arcade.js'
import { play } from '../audio/sound.js'
import { useTimers, useReduced, useMs, msVars } from './useStage.js'
import Card from './Card.jsx'
import CpuTag from './CpuTag.jsx'
import XpGain from './XpGain.jsx'

const fmt = (n) => n.toLocaleString('en-US')

// Rip Battle: pay for a pack, a CPU rival rips the same pack, and the two are revealed side by side with running totals.
// Everything is decided (and saved) by game.js when the battle starts; the reveal only shows it. The win bonus is paid
// when the reveal ends.
export default function RipBattle() {
  const S = useGame()
  const later = useTimers(), reduced = useReduced(), ms = useMs()
  const speed = S.settings.speed === 'fast' ? 0.5 : 1
  const [themeId, setThemeId] = useState(T[0].id)
  const [ti, setTi] = useState(0)
  const [b, setB] = useState(null) // the battle in play
  const [k, setK] = useState(0) // card pairs shown so far
  const [paid, setPaid] = useState(0)
  const run = useRef(0)
  const doneRef = useRef(null)
  const theme = T.find((t) => t.id === themeId)
  const tier = TIERS[ti]
  const afford = S.coins >= tier.cost
  const n = b ? b.tier.n : 0
  const done = !!b && k >= n

  const finish = (bb) => {
    const got = battleSettle()
    setPaid(got)
    play(bb.outcome === 'win' ? (got > 0 ? 'coin' : 'sting3') : 'tap')
  }
  const step = (id, bb, i) => {
    if (id !== run.current) return
    setK(i); play('flip')
    if (i >= bb.tier.n) { finish(bb); return }
    later(() => step(id, bb, i + 1), BATTLE.ms.card * speed)
  }
  const fight = () => {
    const bb = battleStart(theme, ti)
    if (!bb) return
    run.current++
    const id = run.current
    setB({ ...bb, theme }); setK(0); setPaid(0)
    later(() => step(id, bb, 1), reduced ? BATTLE.ms.startReduced : BATTLE.ms.start * speed)
  }
  const skip = () => { if (b && k < n) { run.current++; setK(n); finish(b) } }
  const again = () => { run.current++; setB(null); setK(0); setPaid(0) }
  useEffect(() => { if (done) doneRef.current?.focus() }, [done])

  const tot = b ? runningTotals(b.me, b.rival, k) : { mine: 0, theirs: 0 }
  const last = b && k > 0 ? { me: b.me[k - 1], rival: b.rival[k - 1] } : null
  const say = done
    ? b.outcome === 'win' ? `You win, ${fmt(b.mine)} to ${fmt(b.theirs)}. ${paid ? `Bonus ${fmt(paid)} coins.` : 'No bonus this time.'}`
      : b.outcome === 'tie' ? `A tie at ${fmt(b.mine)}. A tie pays no bonus.` : `You lose, ${fmt(b.mine)} to ${fmt(b.theirs)}. A loss pays no bonus.`
    : ''
  const pct = Math.round(BATTLE_BONUS[tier.id] * 100)

  const side = (who, list, total, label) => (
    <div className={'bt-side ' + who + (done && ((who === 'me' && b.outcome === 'win') || (who === 'rival' && b.outcome === 'loss')) ? ' top' : '')}>
      <h4>{label}</h4>
      <p className="bt-total num"><span className="vh">Total </span>{fmt(total)}</p>
      <ul className="bt-cards" aria-label={who === 'me' ? 'Your cards' : 'Rival cards'}>
        {list.map((p, i) => (i < k
          ? <li key={i} data-r={R[p.ri].id} className="shown" aria-label={`${p.c.n}, ${R[p.ri].name}, worth ${R[p.ri].sell}`}><Card c={p.c} /><b>+{R[p.ri].sell}</b></li>
          : <li key={i} className="blank" aria-hidden="true" />))}
      </ul>
    </div>
  )

  return (
    <section className="game g-battle sticker" style={msVars(ms)} aria-labelledby="gb-h">
      <div className="g-bg" aria-hidden="true" />
      <header className="g-head">
        <h3 id="gb-h" className="misreg">Rip Battle</h3>
        <p>Rip the same pack as a CPU rival. The higher total sell value wins a coin bonus. You keep your own cards either way.</p>
      </header>

      {!b && (
        <div className="g-box bt-setup">
          <label className="arc-sel"><span>Theme</span>
            <select value={themeId} onChange={(e) => setThemeId(e.target.value)}>
              {T.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <div className="filters" role="group" aria-label="Pack tier">
            {TIERS.map((x, i) => {
              const lock = !unlocked(x.lvl)
              return (
                <button key={x.id} type="button" aria-pressed={ti === i} disabled={lock} onClick={() => setTi(i)}>
                  {x.name} <b>{lock ? `Lvl ${x.lvl}` : fmt(x.cost)}</b>
                </button>
              )
            })}
          </div>
          <p className="g-fine">{tier.n} {tier.n === 1 ? 'card' : 'cards'} each{tier.min ? `, one ${R[tier.min].name} or better guaranteed` : ''}. A win pays {pct}% of the rival’s total in coins. Your chase card and the Hot Drop count. The Hype meter does not.</p>
          <div className="acts">
            <button type="button" className="btn hot" disabled={!afford} onClick={fight}>{afford ? `Pay ${fmt(tier.cost)} and battle` : `${fmt(tier.cost - S.coins)} coins short`}</button>
          </div>
        </div>
      )}

      {b && (
        <div className="g-stage">
          <p className="g-by"><b>You</b> vs <CpuTag handle={b.handle} /> · {b.theme.name} {b.tier.name}</p>
          <div className="bt-now" aria-hidden="true">
            {last
              ? <><div className="bt-big" key={'m' + k} data-r={R[last.me.ri].id}><Card c={last.me.c} /></div><span className="vs">VS</span><div className="bt-big" key={'r' + k} data-r={R[last.rival.ri].id}><Card c={last.rival.c} /></div></>
              : <><div className="bt-big ghost" /><span className="vs">VS</span><div className="bt-big ghost" /></>}
          </div>
          <div className="bt-cols">
            {side('me', b.me, tot.mine, 'You')}
            {side('rival', b.rival, tot.theirs, <CpuTag handle={b.handle} />)}
          </div>
          {!done && <div className="acts"><button type="button" className="btn sec" onClick={skip}>Skip to the result</button></div>}
        </div>
      )}

      <div className={'bt-banner' + (done ? ' on ' + b.outcome : '')}>
        {done && <p className="banner" aria-hidden="true">{b.outcome === 'win' ? 'You win!' : b.outcome === 'tie' ? 'Tie' : 'You lose'}</p>}
        {done && b.outcome === 'win' && <p className="bt-bonus num" aria-hidden="true">+{fmt(paid || b.bonus)}<i> coins</i></p>}
      </div>
      <p role="status" className="g-say g-box">{say}</p>
      {done && (
        <div className="g-box bt-after"><XpGain xp={b.xp} reduced={reduced} ms={ms} /></div>
      )}
      {done && <div className="acts"><button type="button" className="btn" ref={doneRef} onClick={again}>Battle again</button></div>}
    </section>
  )
}
