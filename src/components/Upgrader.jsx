import { useEffect, useRef, useState } from 'react'
import { R, T } from '../data/game.js'
import { UPGRADER } from '../data/economy.js'
import { useGame, BY, upgradeCards } from '../state/game.js'
import { upgradeChance, upgradeTargets, upgradeCheck, chanceText } from '../state/arcade.js'
import { play } from '../audio/sound.js'
import { useTimers, useReduced, useMs, msVars } from './useStage.js'
import Card from './Card.jsx'
import Dial from './Dial.jsx'

const SHOW = 24 // duplicates listed before "Show more"

// Upgrader: stake a spare copy, pick a rarer card in the same theme, see the chance, confirm on the page, then the dial.
// The result is decided and saved by game.js when the dial starts; the needle only lands where it was already decided.
export default function Upgrader() {
  const S = useGame()
  const later = useTimers(), reduced = useReduced(), ms = useMs()
  const speed = S.settings.speed === 'fast' ? 0.5 : 1
  const [themeId, setThemeId] = useState('all')
  const [more, setMore] = useState(false)
  const [stakeKey, setStakeKey] = useState(null)
  const [targetRi, setTargetRi] = useState(null)
  const [targetKey, setTargetKey] = useState(null)
  const [step, setStep] = useState('pick') // pick, confirm, spin, done
  const [res, setRes] = useState(null)
  const [ang, setAng] = useState(0)
  const [note, setNote] = useState('')
  const run = useRef(0)
  const confirmRef = useRef(null)
  const doneRef = useRef(null)

  // Worked out every time: S.owned is changed in place, so a memo on it would go stale after a pack.
  const dupes = (() => {
    const out = []
    T.forEach((t) => { if (themeId === 'all' || themeId === t.id) t.cards.forEach((c) => { if ((S.owned[c.key] || 0) > 1 && c.ri < 4) out.push(c) }) })
    return out.sort((a, b) => b.ri - a.ri)
  })()
  const stake = stakeKey ? BY[stakeKey] : null
  const stakeOk = stake && (S.owned[stakeKey] || 0) > 1
  const target = targetKey ? BY[targetKey] : null
  const ready = stakeOk && target ? upgradeCheck(S, stakeKey, targetKey) : null

  useEffect(() => { if (step === 'confirm') confirmRef.current?.focus() }, [step])
  useEffect(() => { if (step === 'confirm' && !ready?.ok) setStep('pick') }, [step, ready?.ok]) // the picks stopped being allowed
  useEffect(() => { if (step === 'done') doneRef.current?.focus() }, [step])

  const pickStake = (c) => { setStakeKey(c && c.key); setTargetRi(null); setTargetKey(null); setNote('') }
  const pickRarity = (ri) => { setTargetRi(ri); setTargetKey(null); setNote('') }
  const reset = () => { run.current++; setStep('pick'); setRes(null); setAng(0); setTargetKey(null); setTargetRi(null); setNote('') }

  const spin = () => {
    if (!ready?.ok) { setNote('That upgrade is not allowed. Pick a spare copy and a rarer card in the same theme.'); setStep('pick'); return }
    const r = upgradeCards(stakeKey, targetKey) // decided and saved here
    if (!r.ok) { setNote('That upgrade was refused. Check your picks and try again.'); setStep('pick'); return }
    run.current++
    const id = run.current
    const end = r.roll * 360, d = UPGRADER.ms.spin * speed
    setRes(r)
    if (reduced) { setAng(end); setStep('done'); play(r.win ? 'sting3' : 'tap'); return }
    setStep('spin'); setAng(0)
    requestAnimationFrame(() => requestAnimationFrame(() => setAng(360 * 4 + end)))
    later(() => { if (id === run.current) land(r) }, d + 80)
  }
  const land = (r) => { setStep('done'); play(r.win ? (r.target.ri >= 3 ? 'sting4' : 'sting3') : 'tap') }
  const skip = () => { if (res) { run.current++; setAng(res.roll * 360); land(res) } }

  const chance = ready?.ok ? ready.chance : null
  const shown = res ? res.chance : chance
  const rarities = stake ? [0, 1, 2, 3, 4].filter((x) => x > stake.ri) : []
  const cards = stake && targetRi != null ? upgradeTargets(stake.t, stake.ri).filter((c) => c.ri === targetRi) : []

  const say = step === 'done' && res
    ? (res.win ? `You won. ${res.target.n} is yours${res.isNew ? ' and new to your binder' : ''}. The stake, ${res.stake.n}, is gone.` : `No luck. The roll missed the ${chanceText(res.chance)} win zone, and ${res.stake.n} is gone.`)
    : ''

  return (
    <section className="game g-upgrader sticker" style={msVars(ms)} aria-labelledby="gu-h">
      <div className="g-bg" aria-hidden="true" />
      <header className="g-head">
        <h3 id="gu-h" className="misreg">Upgrader</h3>
        <p>Stake a spare copy. Pick a rarer card in the same theme. The dial shows your real chance: {UPGRADER.edge} × stake value ÷ target value, never above {Math.round(UPGRADER.cap * 100)}%.</p>
      </header>

      {step === 'pick' && (
        <>
          <div className="g-box">
            <div className="g-row">
              <h4>1. Stake a spare copy</h4>
              <label className="arc-sel"><span>Theme</span>
                <select value={themeId} onChange={(e) => { setThemeId(e.target.value); setMore(false); if (stake && e.target.value !== 'all' && stake.t.id !== e.target.value) pickStake(null) }}>
                  <option value="all">All themes</option>
                  {T.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </label>
            </div>
            {dupes.length === 0
              ? <p className="g-empty">No spare copies here yet. A spare is a second copy of a card: open more packs, then come back. Legendaries cannot be upgraded.</p>
              : (
                <ul className="up-list" aria-label="Spare copies">
                  {(more ? dupes : dupes.slice(0, SHOW)).map((c) => (
                    <li key={c.key} data-r={R[c.ri].id}>
                      <button type="button" aria-pressed={stakeKey === c.key} aria-label={`${c.n}, ${R[c.ri].name}, ${S.owned[c.key] - 1} spare`} onClick={() => pickStake(c)}>
                        <Card c={c} /><span className="up-n">×{S.owned[c.key] - 1}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            {dupes.length > SHOW && !more && <button type="button" className="btn sec" onClick={() => setMore(true)}>Show all {dupes.length}</button>}
          </div>

          {stakeOk && (
            <div className="g-box">
              <h4>2. Pick a target in {stake.t.name}</h4>
              <div className="filters" role="group" aria-label="Target rarity">
                {rarities.map((x) => (
                  <button key={x} type="button" data-r={R[x].id} aria-pressed={targetRi === x} onClick={() => pickRarity(x)}>
                    {R[x].name} <b>{chanceText(upgradeChance(stake.ri, x))}</b>
                  </button>
                ))}
              </div>
              {targetRi == null
                ? <p className="g-fine">Choose a rarity to see its cards. The percentage is your chance to win one.</p>
                : (
                  <ul className="up-list" aria-label={`${R[targetRi].name} cards in ${stake.t.name}`}>
                    {cards.map((c) => (
                      <li key={c.key} data-r={R[c.ri].id}>
                        <button type="button" aria-pressed={targetKey === c.key} aria-label={`${c.n}, ${R[c.ri].name}${S.owned[c.key] ? ', you own it' : ', new'}`} onClick={() => { setTargetKey(c.key); setNote(''); setStep('confirm') }}>
                          <Card c={c} />{!S.owned[c.key] && <span className="up-new">New</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
            </div>
          )}
        </>
      )}

      {step === 'confirm' && ready?.ok && (
        <div className="g-box up-confirm" role="group" aria-labelledby="gu-conf">
          <h4 id="gu-conf">3. Confirm the upgrade</h4>
          <div className="up-pair">
            <div className="up-side"><span>Stake</span><div className="up-card"><Card c={ready.stake} /></div><b>{ready.stake.n}</b></div>
            <span className="up-arrow" aria-hidden="true">→</span>
            <div className="up-side"><span>Target</span><div className="up-card"><Card c={ready.target} /></div><b>{ready.target.n}</b></div>
          </div>
          <p className="up-chance num" aria-label={`Chance to win: ${chanceText(ready.chance)}`}>{chanceText(ready.chance)}<i> chance</i></p>
          <Dial chance={ready.chance} label={`Dial. The win zone is ${chanceText(ready.chance)} of the circle.`} />
          <p className="g-fine">Win: you gain {ready.target.n} and lose the stake. Lose: you lose the stake. One copy of {ready.stake.n} stays in your binder either way.</p>
          <div className="acts">
            <button type="button" className="btn" ref={confirmRef} data-snd="tear" onClick={spin}>Spin the dial</button>
            <button type="button" className="btn sec" onClick={() => setStep('pick')}>Change picks</button>
          </div>
        </div>
      )}

      {(step === 'spin' || step === 'done') && res && (
        <div className={'g-box up-spin ' + (step === 'done' ? (res.win ? 'won' : 'lost') : '')}>
          <p className="up-chance num" aria-hidden="true">{chanceText(shown)}<i> chance</i></p>
          <Dial chance={res.chance} angle={ang} ms={reduced || step === 'done' ? 0 : UPGRADER.ms.spin * speed} label={step === 'done' ? `The dial landed in the ${res.win ? 'win' : 'lose'} zone. The win zone is ${chanceText(res.chance)}.` : 'The dial is spinning.'} />
          {step === 'spin' && <div className="acts"><button type="button" className="btn sec" onClick={skip}>Skip</button></div>}
          {step === 'done' && (
            <div className="up-end">
              <p className="banner">{res.win ? 'Upgraded!' : 'Missed!'}</p>
              <div className="up-card big"><Card c={res.win ? res.target : res.stake} /></div>
              <div className="acts"><button type="button" className="btn" ref={doneRef} onClick={reset}>Upgrade again</button></div>
            </div>
          )}
        </div>
      )}

      <p role="status" className="g-say g-box">{say || note}</p>
    </section>
  )
}
